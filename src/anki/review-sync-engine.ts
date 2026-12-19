import { AnkiConnectClient, chunked } from "src/anki/anki-connect-client";
import {
    AnkiCardRef,
    AnkiNoteDraft,
    AnkiNoteKind,
    FIELD_OBSIDIAN_ID,
    RemoteNote,
    SyncProblem,
} from "src/anki/anki-types";
import { OrdLookup, planReviewSync, PullItem, ReviewSyncPlan } from "src/anki/review-sync-planner";
import {
    MAX_OWN_REVLOG_IDS,
    PendingReview,
    ReviewSyncState,
    ReviewSyncStateStore,
} from "src/anki/review-sync-state";
import { msg } from "src/lang/messages/translate";

export interface ReviewSyncReport {
    dryRun: boolean;
    /** Anki reviews applied (or, in a dry run, that would be applied) to Obsidian cards. */
    pulledReviews: number;
    pulledCards: number;
    /** Obsidian reviews sent (or that would be sent) to Anki. */
    pushedReviews: number;
    /** Reviews still queued because their card is not in Anki yet. */
    waiting: number;
    /** Reviews dropped because the local card has no matching Anki card. */
    discarded: number;
    problems: SyncProblem[];
}

/** Applies Anki reviews to the matching Obsidian card. Throw to signal failure. */
export type ApplyPulled = (item: PullItem) => Promise<void>;

const ANSWER_CHUNK = 100;

/**
 * Builds the Anki card list (card id, ObsidianID, ordinal) for the managed notes.
 * Basic notes have exactly one card, so no extra request is needed for them; for notes with
 * several cards the ordinal is read from Anki instead of being inferred from list order.
 */
export async function buildCardRefs(
    client: AnkiConnectClient,
    remoteNotes: RemoteNote[],
    modelNames: Record<AnkiNoteKind, string>,
): Promise<AnkiCardRef[]> {
    const refs: AnkiCardRef[] = [];
    const multiCardNotes = new Map<number, string>(); // noteId -> obsidianId

    for (const note of remoteNotes) {
        const obsidianId = note.fields[FIELD_OBSIDIAN_ID];
        if (!obsidianId) continue;
        if (note.modelName === modelNames.basic) {
            if (note.cardIds.length > 0) {
                refs.push({ cardId: note.cardIds[0], obsidianId, ord: 0 });
            }
        } else {
            multiCardNotes.set(note.noteId, obsidianId);
        }
    }

    if (multiCardNotes.size > 0) {
        const cardIds = remoteNotes
            .filter((n) => multiCardNotes.has(n.noteId))
            .flatMap((n) => n.cardIds);
        for (const info of await client.cardsInfo(cardIds)) {
            const obsidianId = multiCardNotes.get(info.noteId);
            if (obsidianId) refs.push({ cardId: info.cardId, obsidianId, ord: info.ord });
        }
    }
    return refs;
}

/** (obsidianId, card index) -> Anki ordinal, from the drafts of the current vault scan. */
export function makeOrdLookup(drafts: AnkiNoteDraft[]): OrdLookup {
    const byId = new Map<string, AnkiNoteDraft>();
    for (const d of drafts) if (d.obsidianId) byId.set(d.obsidianId, d);
    return (obsidianId, cardIdx) => {
        const draft = byId.get(obsidianId);
        if (!draft) return undefined;
        if (!draft.cardOrds) return null;
        const ord = draft.cardOrds[cardIdx];
        return ord === undefined ? null : ord;
    };
}

/** Anki ordinal -> index of the Obsidian card, or -1 if it cannot be mapped. */
export function cardIdxForOrd(draft: AnkiNoteDraft, ord: number): number {
    return draft.cardOrds ? draft.cardOrds.indexOf(ord) : -1;
}

function key(p: PendingReview): string {
    return `${p.obsidianId}|${p.cardIdx}|${p.at}|${p.grade}`;
}

/** Removes ONE occurrence per entry of `remove` (multiset difference). */
function withoutPending(pending: PendingReview[], remove: PendingReview[]): PendingReview[] {
    const counts = new Map<string, number>();
    for (const r of remove) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1);
    return pending.filter((p) => {
        const n = counts.get(key(p)) ?? 0;
        if (n > 0) {
            counts.set(key(p), n - 1);
            return false;
        }
        return true;
    });
}

export async function runReviewSync(
    client: AnkiConnectClient,
    cards: AnkiCardRef[],
    ordOf: OrdLookup,
    store: ReviewSyncStateStore,
    applyPulled: ApplyPulled,
    options: { dryRun: boolean },
): Promise<ReviewSyncReport> {
    const state = await store.load();
    const cardIds = cards.map((c) => c.cardId);
    const raw = await client.getReviewsOfCards(cardIds);
    const plan = planReviewSync(cards, raw, state, ordOf);

    const report: ReviewSyncReport = {
        dryRun: options.dryRun,
        pulledReviews: 0,
        pulledCards: 0,
        pushedReviews: 0,
        waiting: plan.waiting.length,
        discarded: plan.discard.length,
        problems: [],
    };

    if (options.dryRun) {
        report.pulledReviews = plan.pull.reduce((n, p) => n + p.reviews.length, 0);
        report.pulledCards = plan.pull.length;
        report.pushedReviews = plan.push.reduce((n, p) => n + p.reviews.length, 0);
        return report;
    }

    // ---- 1. Anki -> Obsidian ----
    let lowestFailedId: number | null = null;
    // ids applied successfully; kept above a capped watermark so they are never applied twice
    const appliedIds: number[] = [];
    for (const item of plan.pull) {
        try {
            await applyPulled(item);
            report.pulledReviews += item.reviews.length;
            report.pulledCards++;
            for (const r of item.reviews) appliedIds.push(r.id);
        } catch (e) {
            const first = item.reviews[0].id;
            lowestFailedId = lowestFailedId === null ? first : Math.min(lowestFailedId, first);
            report.problems.push(
                problem(
                    msg("ANKI_PROBLEM_REVIEW_APPLY", { id: item.obsidianId, reason: errText(e) }),
                    item.obsidianId,
                ),
            );
        }
    }

    // ---- 2. Obsidian -> Anki ----
    const sent = await pushReviews(client, plan, report);

    // ---- 3. Mark what we just created in Anki as ours ----
    let ownIds: number[] = [];
    if (sent.length > 0) {
        try {
            const pushedCardIds = [...new Set(plan.push.map((p) => p.cardId))];
            const before = new Set<number>();
            for (const id of pushedCardIds) for (const e of raw.get(id) ?? []) before.add(e.id);
            const after = await client.getReviewsOfCards(pushedCardIds);
            for (const entries of after.values()) {
                for (const e of entries) if (!before.has(e.id)) ownIds.push(e.id);
            }
        } catch (e) {
            // Without this the pushed reviews could come back on the next sync. Be loud.
            report.problems.push(
                problem(msg("ANKI_PROBLEM_REVIEW_READBACK", { reason: errText(e) })),
            );
            ownIds = [];
        }
    }

    // ---- 4. Persist ----
    const discarded = plan.discard;
    await store.update((current: ReviewSyncState) => {
        let watermark = Math.max(current.watermark, plan.maxSeenId, ...ownIds, 0);
        if (lowestFailedId !== null) {
            // never skip past a review that could not be applied; retry it next time
            watermark = Math.max(current.watermark, Math.min(watermark, lowestFailedId - 1));
        }
        // "handled" ids above the watermark: our own pushes plus reviews already applied
        const ignored = [
            ...new Set([...current.ignoredRevlogIds, ...ownIds, ...appliedIds]),
        ].filter((id) => id > watermark);
        return {
            ...current,
            watermark,
            ignoredRevlogIds: ignored,
            ownRevlogIds: [...(current.ownRevlogIds ?? []), ...ownIds].slice(-MAX_OWN_REVLOG_IDS),
            pending: withoutPending(current.pending, [...sent, ...discarded]),
        };
    });

    return report;
}

/** Sends queued reviews oldest-first; returns the ones Anki accepted. */
async function pushReviews(
    client: AnkiConnectClient,
    plan: ReviewSyncPlan,
    report: ReviewSyncReport,
): Promise<PendingReview[]> {
    const jobs = plan.push.flatMap((item) =>
        item.reviews.map((review) => ({ cardId: item.cardId, review })),
    );
    const sent: PendingReview[] = [];

    for (const chunk of chunked(jobs, ANSWER_CHUNK)) {
        let results: boolean[];
        try {
            results = await client.answerCards(
                chunk.map((j) => ({ cardId: j.cardId, ease: j.review.grade })),
            );
        } catch (e) {
            report.problems.push(problem(msg("ANKI_PROBLEM_REVIEW_SEND", { reason: errText(e) })));
            break; // keep the rest queued
        }
        chunk.forEach((job, i) => {
            if (results[i] === true) {
                sent.push(job.review);
                report.pushedReviews++;
            } else {
                report.problems.push(
                    problem(
                        msg("ANKI_PROBLEM_REVIEW_REFUSED", { id: job.review.obsidianId }),
                        job.review.obsidianId,
                    ),
                );
            }
        });
    }
    return sent;
}

function problem(message: string, obsidianId?: string): SyncProblem {
    return { kind: "review-sync-failed", message, obsidianId };
}

function errText(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
}
