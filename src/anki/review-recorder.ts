import { AnkiGrade } from "src/anki/anki-types";
import { resolveQuestionId } from "src/anki/obsidian-id";
import { ReviewSyncStateStore } from "src/anki/review-sync-state";

export interface ReviewEvent {
    notePath: string;
    /** The question's block id as parsed from the note (with or without `^`), if any. */
    blockId: string | null;
    cardIdx: number;
    /** null for responses that are not a grade (e.g. "Reset"). */
    grade: AnkiGrade | null;
    /** epoch ms */
    at: number;
}

/**
 * Process-wide recorder the review screen reports to. It is a no-op until the Anki sync
 * installs a store AND the user enabled review syncing, so the review flow is unaffected
 * (and needs no changes to its constructor or tests) when the feature is off.
 */
export class AnkiReviewRecorder {
    private static store: ReviewSyncStateStore | null = null;
    private static enabled: () => boolean = () => false;

    static install(store: ReviewSyncStateStore, enabled: () => boolean): void {
        this.store = store;
        this.enabled = enabled;
    }

    static uninstall(): void {
        this.store = null;
        this.enabled = () => false;
    }

    static isActive(): boolean {
        return this.store !== null && this.enabled();
    }

    /** Never throws: a bookkeeping problem must not interrupt a review session. */
    static async record(event: ReviewEvent): Promise<void> {
        try {
            if (!this.isActive() || event.grade === null) return;
            const obsidianId = resolveQuestionId(event.notePath, event.blockId);
            // Cards without an id have never been synced to Anki, so there is nothing to match.
            if (obsidianId === null) return;
            await this.store!.addPending({
                obsidianId,
                cardIdx: event.cardIdx,
                grade: event.grade,
                at: event.at,
            });
        } catch (e) {
            console.error("SR: could not record review for Anki sync", e);
        }
    }
}
