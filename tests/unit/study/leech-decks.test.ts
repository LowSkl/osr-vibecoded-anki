import { leechDecks, ReviewLogEntry } from "src/study/review-log";

const e = (key: string, deck: string, grade: 1 | 3): ReviewLogEntry => ({
    key,
    deck,
    grade,
    at: 0,
});

describe("leechDecks", () => {
    test("returns decks of leech cards only", () => {
        const log = [
            e("k1", "a", 1),
            e("k1", "a", 1),
            e("k1", "a", 1),
            e("k1", "a", 1),
            e("k2", "b", 3),
        ];
        expect([...leechDecks(log)]).toEqual(["a"]);
    });
});
