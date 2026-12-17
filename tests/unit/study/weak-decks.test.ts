import { Deck } from "src/data/data-structures/deck/deck";
import { TopicPath } from "src/data/data-structures/deck/topic-path";
import { ReviewLogEntry, weakDeckNames } from "src/study/review-log";

const e = (deck: string, grade: 1 | 2 | 3 | 4): ReviewLogEntry => ({
    key: deck,
    deck,
    grade,
    at: 0,
});

describe("weakDeckNames", () => {
    test("picks low-accuracy decks, weakest first, capped", () => {
        const tree = new Deck("root", null);
        for (const n of ["a", "b", "c", "d"]) tree.getOrCreateDeck(new TopicPath([n]));
        // a,d = 100% (good); b,c = 0% (again). b and c tie at 0 -> stable order b,c.
        const log = [e("a", 3), e("b", 1), e("c", 1), e("c", 1), e("d", 3), e("d", 3)];
        const weak = weakDeckNames(tree, log, 0, 2);
        expect([...weak]).toEqual(["b", "c"]);
    });

    test("picks the relatively weaker deck when capped to 1", () => {
        const tree = new Deck("root", null);
        tree.getOrCreateDeck(new TopicPath(["good"]));
        tree.getOrCreateDeck(new TopicPath(["bad"]));
        const log = [e("good", 3), e("good", 3), e("bad", 1)];
        expect([...weakDeckNames(tree, log, 0, 1)]).toEqual(["bad"]);
    });

    test("no log -> no weak decks", () => {
        const tree = new Deck("root", null);
        tree.getOrCreateDeck(new TopicPath(["a"]));
        expect(weakDeckNames(tree, [], 0).size).toBe(0);
    });
});
