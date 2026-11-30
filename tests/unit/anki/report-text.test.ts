import { reviewStatusLines } from "src/anki/report-text";
import { ReviewSyncReport } from "src/anki/review-sync-engine";

const report = (over: Partial<ReviewSyncReport> = {}): ReviewSyncReport => ({
    dryRun: false,
    pulledReviews: 0,
    pulledCards: 0,
    pushedReviews: 0,
    waiting: 0,
    discarded: 0,
    problems: [],
    ...over,
});

describe("reviewStatusLines", () => {
    test("disabled is stated explicitly, with where to switch it on", () => {
        const lines = reviewStatusLines(undefined, false);
        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain("OFF");
        expect(lines[0]).toContain("Settings → Data → Anki sync");
    });

    test("an error is reported and says content was still synchronised", () => {
        const lines = reviewStatusLines(undefined, true, "unsupported action: getReviewsOfCards");
        expect(lines[0]).toContain("could NOT be synchronised");
        expect(lines[0]).toContain("getReviewsOfCards");
        expect(lines[1]).toContain("Card content was synchronised");
    });

    test("an error wins over everything else", () => {
        expect(reviewStatusLines(report(), true, "x")[0]).toContain("NOT");
    });

    test("enabled but nothing to exchange", () => {
        expect(reviewStatusLines(report(), true)).toEqual([
            "Review history: no new reviews on either side.",
        ]);
        expect(reviewStatusLines(report({ dryRun: true }), true)).toEqual([
            "Review history: no new reviews on either side.",
        ]);
    });

    test("dry run wording differs from the real run", () => {
        const dry = reviewStatusLines(
            report({ dryRun: true, pulledReviews: 2, pulledCards: 1, pushedReviews: 3 }),
            true,
        );
        expect(dry[0]).toBe(
            "Review history: would apply 2 review(s) from Anki to 1 card(s) and send 3 review(s) to Anki.",
        );
        const real = reviewStatusLines(
            report({ pulledReviews: 2, pulledCards: 1, pushedReviews: 3 }),
            true,
        );
        expect(real[0]).toBe(
            "Review history: applied 2 review(s) from Anki to 1 card(s); sent 3 review(s) to Anki.",
        );
    });

    test("waiting and discarded are explained", () => {
        const lines = reviewStatusLines(report({ waiting: 2, discarded: 1 }), true);
        expect(lines).toHaveLength(3);
        expect(lines[1]).toContain("waiting");
        expect(lines[2]).toContain("explicitly numbered cloze");
    });
});
