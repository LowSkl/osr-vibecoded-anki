/**
 * Safety net against applying an Anki review twice.
 *
 * Card schedules live in the notes (and travel with the vault to other devices) while the sync
 * bookkeeping lives in a per-device file. If that file is lost or a second device starts with an
 * empty one, the whole Anki history would look "new". A review that is not newer than the last
 * review Obsidian already knows about is, by definition, already reflected in (or superseded by)
 * the card's schedule, so it is skipped.
 *
 * `localLastReviewAt` is epoch ms, or null when the card has never been reviewed in Obsidian.
 * SM-2 only stores a due date and an interval, so the caller passes the START of the day it was
 * last reviewed (SM-2 is day-granular); FSRS passes its exact `lastReview`.
 */
export function isNewerThanLocal(reviewAt: number, localLastReviewAt: number | null): boolean {
    return localLastReviewAt === null || reviewAt > localLastReviewAt;
}
