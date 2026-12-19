import { AnkiGrade } from "src/anki/anki-types";

/**
 * Persistent bookkeeping for review synchronisation.
 *
 *  - `pending`   reviews done in Obsidian that Anki has not seen yet
 *  - `watermark` every Anki revlog id <= watermark has been handled (applied, ignored or skipped)
 *  - `ignoredRevlogIds` Anki revlog rows above the watermark that must not be applied (again):
 *                  rows WE created by pushing a review, and rows already applied to Obsidian while
 *                  the watermark was held back by a failure. Only ids above the watermark are kept.
 */

export interface PendingReview {
    obsidianId: string;
    /** Index of the card inside the Obsidian question (0 for basic cards). */
    cardIdx: number;
    grade: AnkiGrade;
    /** When the review happened, epoch ms. */
    at: number;
}

export interface ReviewSyncState {
    version: 1;
    watermark: number;
    ignoredRevlogIds: number[];
    /**
     * Revlog rows created by OUR pushes (stamped with the push time, not the real review time).
     * Kept (bounded) so they never count as "a newer review made in Anki".
     */
    ownRevlogIds?: number[];
    pending: PendingReview[];
}

export const MAX_OWN_REVLOG_IDS = 5000;

/** Safety valve if Anki is never reachable: oldest reviews are dropped first. */
export const MAX_PENDING_REVIEWS = 20000;

export function emptyState(): ReviewSyncState {
    return { version: 1, watermark: 0, ignoredRevlogIds: [], pending: [] };
}

/** Tolerant parser: anything unreadable yields a fresh state instead of throwing. */
export function parseState(text: string | null): ReviewSyncState {
    if (!text) return emptyState();
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        return emptyState();
    }
    if (typeof raw !== "object" || raw === null) return emptyState();
    const o = raw as Record<string, unknown>;

    const state = emptyState();
    if (typeof o.watermark === "number" && Number.isFinite(o.watermark) && o.watermark >= 0) {
        state.watermark = o.watermark;
    }
    if (Array.isArray(o.ignoredRevlogIds)) {
        state.ignoredRevlogIds = o.ignoredRevlogIds.filter(
            (x): x is number => typeof x === "number" && Number.isFinite(x),
        );
    }
    if (Array.isArray(o.ownRevlogIds)) {
        state.ownRevlogIds = o.ownRevlogIds.filter(
            (x): x is number => typeof x === "number" && Number.isFinite(x),
        );
    }
    if (Array.isArray(o.pending)) {
        state.pending = o.pending.filter(isPendingReview);
    }
    return state;
}

function isPendingReview(x: unknown): x is PendingReview {
    if (typeof x !== "object" || x === null) return false;
    const r = x as Record<string, unknown>;
    return (
        typeof r.obsidianId === "string" &&
        r.obsidianId.length > 0 &&
        typeof r.cardIdx === "number" &&
        Number.isInteger(r.cardIdx) &&
        r.cardIdx >= 0 &&
        typeof r.at === "number" &&
        Number.isFinite(r.at) &&
        (r.grade === 1 || r.grade === 2 || r.grade === 3 || r.grade === 4)
    );
}

export function serializeState(state: ReviewSyncState): string {
    return JSON.stringify(state);
}

export function withPendingAdded(state: ReviewSyncState, review: PendingReview): ReviewSyncState {
    let pending = [...state.pending, review];
    if (pending.length > MAX_PENDING_REVIEWS) {
        pending = pending.slice(pending.length - MAX_PENDING_REVIEWS);
    }
    return { ...state, pending };
}

export interface StateIO {
    read(): Promise<string | null>;
    write(text: string): Promise<void>;
}

/**
 * Loads once, keeps the state in memory and serialises all mutations, so a review recorded while
 * a sync is running cannot be lost by a read-modify-write race.
 */
export class ReviewSyncStateStore {
    private state: ReviewSyncState | null = null;
    private queue: Promise<unknown> = Promise.resolve();

    constructor(private readonly io: StateIO) {}

    async load(): Promise<ReviewSyncState> {
        return this.enqueue(async () => this.ensureLoaded());
    }

    async addPending(review: PendingReview): Promise<void> {
        await this.enqueue(async () => {
            const current = await this.ensureLoaded();
            this.state = withPendingAdded(current, review);
            await this.io.write(serializeState(this.state));
        });
    }

    /**
     * Atomically transforms the state. `fn` receives the CURRENT state (including reviews recorded
     * while the sync was running) and must return the new one.
     */
    async update(fn: (current: ReviewSyncState) => ReviewSyncState): Promise<ReviewSyncState> {
        return this.enqueue(async () => {
            const current = await this.ensureLoaded();
            this.state = fn(current);
            await this.io.write(serializeState(this.state));
            return this.state;
        });
    }

    private async ensureLoaded(): Promise<ReviewSyncState> {
        if (this.state === null) this.state = parseState(await this.io.read());
        return this.state;
    }

    private enqueue<T>(task: () => Promise<T>): Promise<T> {
        const run = this.queue.then(task, task);
        // keep the chain alive even if a task fails
        this.queue = run.catch((): void => undefined);
        return run;
    }
}
