import { ReviewSyncReport } from "src/anki/review-sync-engine";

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
        return [
            `Review history could NOT be synchronised: ${error}`,
            "Card content was synchronised normally.",
        ];
    }
    if (!enabled || !reviews) {
        return [
            "Review history sync is OFF, so reviews are not exchanged with Anki. " +
                "Turn on “Sync review history with Anki” in Settings → Data → Anki sync.",
        ];
    }

    const lines: string[] = [];
    const nothing =
        reviews.pulledReviews === 0 &&
        reviews.pushedReviews === 0 &&
        reviews.waiting === 0 &&
        reviews.discarded === 0;

    if (reviews.dryRun) {
        lines.push(
            nothing
                ? "Review history: no new reviews on either side."
                : `Review history: would apply ${reviews.pulledReviews} review(s) from Anki to ${reviews.pulledCards} card(s) and send ${reviews.pushedReviews} review(s) to Anki.`,
        );
    } else {
        lines.push(
            nothing
                ? "Review history: no new reviews on either side."
                : `Review history: applied ${reviews.pulledReviews} review(s) from Anki to ${reviews.pulledCards} card(s); sent ${reviews.pushedReviews} review(s) to Anki.`,
        );
    }
    if (reviews.waiting > 0) {
        lines.push(`${reviews.waiting} review(s) are waiting for their card to appear in Anki.`);
    }
    if (reviews.discarded > 0) {
        lines.push(
            `${reviews.discarded} review(s) were dropped: explicitly numbered cloze cards cannot be matched to Anki cards.`,
        );
    }
    return lines;
}
