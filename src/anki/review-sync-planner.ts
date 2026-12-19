import { RawRevlogEntry } from "src/anki/anki-connect-client";
import { AnkiCardRef, AnkiReview } from "src/anki/anki-types";
import { PendingReview, ReviewSyncState } from "src/anki/review-sync-state";

/** `<id>::deckN` (extra-deck copy of a card) -> `<id>`. */
export const baseObsidianId = (id: string): string => id.replace(/::deck\d+$/, "");

/** Anki revlog types that change scheduling: 0 learn, 1 review, 2 relearn. */
const SCHEDULING_TYPES = new Set([0, 1, 2]);

/**
 * Keeps only real answers (ease 1-4 of learn/review/relearn rows). Cram/filtered rows (type 3)
 * and manual reschedules (type 4, ease 0) are dropped. Result is sorted oldest first.
 */
export function parseRevlog(raw: Map<number, RawRevlogEntry[]>): Map<number, AnkiReview[]> {
    const out = new Map<number, AnkiReview[]>();
    for (const [cardId, entries] of raw) {
        const reviews: AnkiReview[] = [];
        for (const e of entries) {
            if (!SCHEDULING_TYPES.has(e.type)) continue;
            if (e.ease !== 1 && e.ease !== 2 && e.ease !== 3 && e.ease !== 4) continue;
            reviews.push({ id: e.id, cardId, grade: e.ease });
        }
        reviews.sort((a, b) => a.id - b.id);
        out.set(cardId, reviews);
    }
    return out;
}

/** Highest revlog id in the raw data, whatever its type (filtered rows count as handled). */
export function maxRevlogId(raw: Map<number, RawRevlogEntry[]>): number {
    let max = 0;
    for (const entries of raw.values()) for (const e of entries) max = Math.max(max, e.id);
    return max;
}

export interface PullItem {
    obsidianId: string;
    ord: number;
    cardId: number;
    reviews: AnkiReview[];
}

export interface PushItem {
    obsidianId: string;
    ord: number;
    cardId: number;
    /** Oldest first. */
    reviews: PendingReview[];
}

export interface ReviewSyncPlan {
    pull: PullItem[];
    push: PushItem[];
    /** Pending reviews whose card is not in Anki (yet). They stay queued. */
    waiting: PendingReview[];
    /** Pending reviews that can never be matched (unknown card mapping). They are discarded. */
    discard: PendingReview[];
    maxSeenId: number;
}

/**
 * Maps a pending review's (obsidianId, cardIdx) to an Anki ordinal.
 *   number    -> the ordinal
 *   null      -> the card exists locally but has no corresponding Anki ordinal
 *   undefined -> the card is not known locally (deleted or not scanned)
 */
export type OrdLookup = (obsidianId: string, cardIdx: number) => number | null | undefined;

export function planReviewSync(
    cards: AnkiCardRef[],
    raw: Map<number, RawRevlogEntry[]>,
    state: ReviewSyncState,
    ordOf: OrdLookup,
): ReviewSyncPlan {
    const revlog = parseRevlog(raw);
    const ignored = new Set(state.ignoredRevlogIds);
    // Rows we created ourselves by pushing (answerCards stamps them with the push time, later than
    // the real Obsidian review) must not make a genuine Obsidian grade look "older than Anki".
    const own = new Set(state.ownRevlogIds ?? []);
    const newestAnki = new Map<number, number>();
    for (const [cardId, revs] of revlog) {
        const real = revs.filter((r) => !own.has(r.id));
        newestAnki.set(cardId, real.length > 0 ? real[real.length - 1].id : 0);
    }
    const plan: ReviewSyncPlan = {
        pull: [],
        push: [],
        waiting: [],
        discard: [],
        maxSeenId: maxRevlogId(raw),
    };

    // ---- Anki -> Obsidian ----
    for (const card of cards) {
        const fresh = (revlog.get(card.cardId) ?? []).filter(
            (r) => r.id > state.watermark && !ignored.has(r.id),
        );
        if (fresh.length > 0) {
            plan.pull.push({
                obsidianId: card.obsidianId,
                ord: card.ord,
                cardId: card.cardId,
                reviews: fresh,
            });
        }
    }

    // ---- Obsidian -> Anki ----
    // One Obsidian card can live in several Anki notes (one per deck: `<id>`, `<id>::deck1`, ...).
    // Anki cannot put a card in two decks, so every copy is a separate Anki card, and a grade
    // belongs to all of them.
    const copies = new Map<string, AnkiCardRef[]>();
    for (const c of cards) {
        const k = `${baseObsidianId(c.obsidianId)}#${c.ord}`;
        copies.set(k, [...(copies.get(k) ?? []), c]);
    }

    const pushByCard = new Map<number, PushItem>();
    const addPush = (card: AnkiCardRef, review: PendingReview): void => {
        let item = pushByCard.get(card.cardId);
        if (!item) {
            item = { obsidianId: card.obsidianId, ord: card.ord, cardId: card.cardId, reviews: [] };
            pushByCard.set(card.cardId, item);
            plan.push.push(item);
        }
        item.reviews.push(review);
    };

    const ordered = [...state.pending].sort((a, b) => a.at - b.at);
    for (const p of ordered) {
        const ord = ordOf(p.obsidianId, p.cardIdx);
        if (ord === null) {
            plan.discard.push(p);
            continue;
        }
        const targets = ord === undefined ? [] : (copies.get(`${p.obsidianId}#${ord}`) ?? []);
        if (targets.length === 0) {
            plan.waiting.push(p);
            continue;
        }
        let taken = false;
        for (const card of targets) {
            // LWW per copy: an Obsidian grade older than the newest Anki review of that copy is
            // superseded (answerCards stamps "now", so it would overwrite a newer review).
            if (p.at <= (newestAnki.get(card.cardId) ?? 0)) continue;
            addPush(card, p);
            taken = true;
        }
        if (!taken) plan.discard.push(p);
    }

    // ---- Anki -> sibling copies in Anki ----
    // A review done on one copy in Anki counts for the whole card: mirror it to the other copies
    // (unless a copy has reviews of its own in this batch, or a newer review than this one).
    const pulledCards = new Set(plan.pull.map((x) => x.cardId));
    for (const item of plan.pull) {
        const self = cards.find((c) => c.cardId === item.cardId);
        if (!self) continue;
        const key = `${baseObsidianId(self.obsidianId)}#${self.ord}`;
        for (const sib of copies.get(key) ?? []) {
            if (sib.cardId === self.cardId || pulledCards.has(sib.cardId)) continue;
            for (const r of item.reviews) {
                if (r.id <= (newestAnki.get(sib.cardId) ?? 0)) continue;
                addPush(sib, { obsidianId: sib.obsidianId, cardIdx: -1, grade: r.grade, at: r.id });
            }
        }
    }

    return plan;
}
