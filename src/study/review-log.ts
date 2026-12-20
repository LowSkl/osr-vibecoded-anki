/**
 * Local, capped log of graded reviews. Pure logic (unit-tested); persistence lives in
 * review-log-recorder.ts. Powers the accuracy radar and leech ("problem card") detection.
 */
import type { Deck } from "src/data/data-structures/deck/deck";

export type LogGrade = 1 | 2 | 3 | 4;

export interface ReviewLogEntry {
    /** Stable per-card key (note path + card index + front text). */
    key: string;
    /** Top-level deck name, for grouping on the radar. */
    deck: string;
    grade: LogGrade;
    /** epoch ms */
    at: number;
    /** backfilled from schedules: counts for heatmap/streak, not for accuracy/leech */
    bf?: boolean;
    /** card state before the answer: new / learning (<1 day) / young / mature (>= 32 days) */
    st?: "n" | "l" | "y" | "m";
    /** interval in days after the answer */
    iv?: number;
}

export const MAX_LOG_ENTRIES = 20000;
/** Recent reviews weigh more; a review this old counts half. */
export const HALF_LIFE_DAYS = 60;
/** Consecutive "Again" grades that mark a card as a leech. */
export const LEECH_THRESHOLD = 4;

export function cardKeyOf(notePath: string, cardIdx: number, front: string): string {
    return `${notePath}#${cardIdx}#${front}`;
}

export function isEntry(x: unknown): x is ReviewLogEntry {
    if (typeof x !== "object" || x === null) return false;
    const r = x as Record<string, unknown>;
    return (
        typeof r.key === "string" &&
        r.key.length > 0 &&
        typeof r.deck === "string" &&
        typeof r.at === "number" &&
        Number.isFinite(r.at) &&
        (r.grade === 1 || r.grade === 2 || r.grade === 3 || r.grade === 4)
    );
}

export function parseLog(raw: unknown): ReviewLogEntry[] {
    return Array.isArray(raw) ? raw.filter(isEntry) : [];
}

export function appendEntry(log: ReviewLogEntry[], entry: ReviewLogEntry): ReviewLogEntry[] {
    const next = [...log, entry];
    return next.length > MAX_LOG_ENTRIES ? next.slice(next.length - MAX_LOG_ENTRIES) : next;
}

export function decayWeight(at: number, now: number): number {
    const days = Math.max(0, (now - at) / 86_400_000);
    return Math.pow(0.5, days / HALF_LIFE_DAYS);
}

/** Again=0, Hard=half credit, Good/Easy=full. */
export function successValue(grade: LogGrade): number {
    return grade >= 3 ? 1 : grade === 2 ? 0.5 : 0;
}

/** Decayed accuracy 0..100 per top-level deck. */
export function accuracyByDeck(log: ReviewLogEntry[], now: number): Map<string, number> {
    const weight = new Map<string, number>();
    const ok = new Map<string, number>();
    for (const e of log) {
        if (e.bf) continue;
        const w = decayWeight(e.at, now);
        weight.set(e.deck, (weight.get(e.deck) ?? 0) + w);
        ok.set(e.deck, (ok.get(e.deck) ?? 0) + w * successValue(e.grade));
    }
    const out = new Map<string, number>();
    for (const [deck, w] of weight) out.set(deck, w > 0 ? ((ok.get(deck) ?? 0) / w) * 100 : 0);
    return out;
}

/** Trailing consecutive "Again" grades for one card. */
export function leechStreak(log: ReviewLogEntry[], key: string): number {
    let streak = 0;
    for (let i = log.length - 1; i >= 0; i--) {
        if (log[i].key !== key) continue;
        if (log[i].grade === 1) streak++;
        else break;
    }
    return streak;
}

export function leechKeys(log: ReviewLogEntry[]): Set<string> {
    const streaks = new Map<string, number>();
    for (const e of log) {
        if (e.bf) continue;
        streaks.set(e.key, e.grade === 1 ? (streaks.get(e.key) ?? 0) + 1 : 0);
    }
    const out = new Set<string>();
    for (const [key, n] of streaks) if (n >= LEECH_THRESHOLD) out.add(key);
    return out;
}

/** Below this decayed accuracy a deck counts as weak. */
export const WEAK_ACCURACY_THRESHOLD = 70;

/** Weakest top-level decks (lowest decayed accuracy first), capped at maxDecks. */
export function weakDeckNames(
    tree: Deck,
    log: ReviewLogEntry[],
    now: number,
    maxDecks = 3,
): Set<string> {
    const acc = accuracyByDeck(log, now);
    const candidates = [...tree.subdecks];
    if (tree.newRepItems.length > 0 || tree.dueRepItems.length > 0) candidates.push(tree);
    const ranked = candidates
        .map((d) => ({ name: d.deckName, a: acc.get(d.deckName) }))
        .filter((x): x is { name: string; a: number } => x.a !== undefined)
        .sort((x, y) => x.a - y.a);
    const out = new Set<string>();
    for (const r of ranked) {
        if (out.size < maxDecks) out.add(r.name);
    }
    return out;
}

const DAY_MS = 86_400_000;
/** Local-calendar day index (not UTC), so streaks match the user's midnight. */
export function localDay(ms: number): number {
    return Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY_MS);
}

/** Consecutive local days with a review; today may still be empty (streak alive until midnight). */
export function currentStreak(
    log: ReviewLogEntry[],
    now: number,
    frozen: ReadonlySet<number> = new Set(),
): number {
    const days = new Set<number>();
    for (const e of log) days.add(localDay(e.at));
    const today = localDay(now);
    let day = days.has(today) ? today : today - 1;
    let streak = 0;
    // a frozen day keeps the streak alive but does not add to it
    while (days.has(day) || frozen.has(day)) {
        if (days.has(day)) streak++;
        day--;
    }
    return streak;
}

/** Top-level decks that contain at least one leech card. */
export function leechDecks(log: ReviewLogEntry[]): Set<string> {
    const leech = leechKeys(log);
    const out = new Set<string>();
    for (const e of log) if (!e.bf && leech.has(e.key) && e.deck !== "") out.add(e.deck);
    return out;
}

export interface RetentionRow {
    passed: number;
    total: number;
}

export interface RetentionStats {
    young: RetentionRow;
    mature: RetentionRow;
    all: RetentionRow;
}

/**
 * "True retention" as Anki defines it: of the answers given to cards that were already in the
 * review state (not new, not in learning steps), the share that was not "Again". Only entries that
 * carry a card state count, i.e. real reviews recorded after the state field was introduced.
 * `days` limits the window (0 = all time).
 */
export function retentionStats(log: ReviewLogEntry[], now: number, days = 0): RetentionStats {
    const from = days > 0 ? now - days * 86_400_000 : 0;
    const out: RetentionStats = {
        young: { passed: 0, total: 0 },
        mature: { passed: 0, total: 0 },
        all: { passed: 0, total: 0 },
    };
    for (const e of log) {
        if (e.bf || e.at < from || (e.st !== "y" && e.st !== "m")) continue;
        const rows = [e.st === "y" ? out.young : out.mature, out.all];
        for (const r of rows) {
            r.total++;
            if (e.grade > 1) r.passed++;
        }
    }
    return out;
}
