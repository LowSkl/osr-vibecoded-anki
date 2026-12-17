import { earnedBadges } from "src/study/badges";
import { ReviewLogEntry } from "src/study/review-log";

const e = (at: number): ReviewLogEntry => ({ key: "k", deck: "d", grade: 3, at });
const day = 86_400_000;

describe("badges", () => {
    test("streak badge fires at 3 days, not 7", () => {
        const now = 100 * day;
        const log = [e(now), e(now - day), e(now - 2 * day)];
        const earned = earnedBadges(log, now);
        expect(earned).toContain("streak3");
        expect(earned).not.toContain("streak7");
        expect(earned).not.toContain("day10");
    });
    test("100 reviews badge", () => {
        const log = Array.from({ length: 100 }, (_, i) => e(i));
        expect(earnedBadges(log, 100 * day)).toContain("reviews100");
    });
});
