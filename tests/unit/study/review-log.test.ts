import {
    accuracyByDeck,
    appendEntry,
    decayWeight,
    HALF_LIFE_DAYS,
    leechKeys,
    leechStreak,
    MAX_LOG_ENTRIES,
    parseLog,
    ReviewLogEntry,
} from "src/study/review-log";

const e = (key: string, grade: 1 | 2 | 3 | 4, at = 0, deck = "d"): ReviewLogEntry => ({
    key,
    deck,
    grade,
    at,
});

describe("review-log", () => {
    test("append caps the log", () => {
        let log: ReviewLogEntry[] = [];
        for (let i = 0; i < MAX_LOG_ENTRIES + 5; i++) log = appendEntry(log, e("k", 3, i));
        expect(log.length).toBe(MAX_LOG_ENTRIES);
    });
    test("parse is tolerant", () => {
        expect(parseLog(null)).toEqual([]);
        expect(parseLog([e("k", 3), { bad: 1 }, 42])).toEqual([e("k", 3)]);
    });
    test("decay halves after one half-life", () => {
        const now = 100 * 86_400_000;
        expect(decayWeight(now, now)).toBeCloseTo(1);
        expect(decayWeight(now - HALF_LIFE_DAYS * 86_400_000, now)).toBeCloseTo(0.5);
    });
    test("accuracy weights hard as half and again as zero", () => {
        const now = 0;
        const acc = accuracyByDeck([e("a", 3, now), e("a", 1, now), e("a", 2, now)], now);
        expect(acc.get("d")).toBeCloseTo(((1 + 0 + 0.5) / 3) * 100);
    });
    test("leech streak resets on a non-Again and threshold applies", () => {
        const log = [e("k", 1), e("k", 1), e("k", 3), e("k", 1), e("k", 1), e("k", 1), e("k", 1)];
        expect(leechStreak(log, "k")).toBe(4);
        expect(leechKeys(log).has("k")).toBe(true);
        expect(leechKeys([e("k", 1), e("k", 1)]).size).toBe(0);
    });
});
