import { ReviewSyncReport } from "src/anki/review-sync-engine";
import { msg } from "src/lang/messages/translate";

/**
 * Human-readable status of the review-history part of a sync. The report window always shows
 * these lines, so it is obvious whether review sync ran, was switched off, or failed.
 */
export function reviewStatusLines(
    reviews: ReviewSyncReport | undefined,
    enabled: boolean,
    error?: string,
): string[] {
    if (error) {
        return [msg("ANKI_REVIEW_ERROR", { reason: error }), msg("ANKI_REVIEW_ERROR_NOTE")];
    }
    if (!enabled || !reviews) {
        return [
            msg("ANKI_REVIEW_OFF", {
                setting: msg("ANKI_SET_REVIEWS_NAME"),
                where: msg("ANKI_SETTINGS_PATH"),
            }),
        ];
    }

    const lines: string[] = [];
    const nothing =
        reviews.pulledReviews === 0 &&
        reviews.pushedReviews === 0 &&
        reviews.waiting === 0 &&
        reviews.discarded === 0;
    const counts = {
        pulled: reviews.pulledReviews,
        cards: reviews.pulledCards,
        pushed: reviews.pushedReviews,
    };

    if (nothing) lines.push(msg("ANKI_REVIEW_NONE"));
    else lines.push(msg(reviews.dryRun ? "ANKI_REVIEW_DRY" : "ANKI_REVIEW_DONE", counts));

    if (reviews.waiting > 0) lines.push(msg("ANKI_REVIEW_WAITING", { n: reviews.waiting }));
    if (reviews.discarded > 0) lines.push(msg("ANKI_REVIEW_DISCARDED", { n: reviews.discarded }));
    return lines;
}
