import { cardDeckPairs, pairKey } from "src/anki/multi-deck";
import { Card } from "src/data/data-structures/card/card";
import { Deck } from "src/data/data-structures/deck/deck";
import { TopicPath } from "src/data/data-structures/deck/topic-path";

describe("cardDeckPairs", () => {
    test("a card in two decks yields two pairs (parity with Obsidian)", () => {
        const tree = new Deck("root", null);
        const card = new Card({ front: "q", back: "a" });
        const d1 = tree.getOrCreateDeck(new TopicPath(["physics", "12"]));
        const d2 = tree.getOrCreateDeck(new TopicPath(["physics", "emi"]));
        d1.appendRepItemSingleTopic(TopicPath.emptyPath, card);
        d2.appendRepItemSingleTopic(TopicPath.emptyPath, card);
        const pairs = cardDeckPairs(tree);
        expect(pairs.length).toBe(2);
        expect(pairs.every((p) => p.card === card)).toBe(true);
        expect(new Set(pairs.map((p) => p.deck.deckName))).toEqual(new Set(["12", "emi"]));
    });

    test("pairKey separates decks for the same id", () => {
        expect(pairKey("sr-id-x", "a")).not.toBe(pairKey("sr-id-x", "b"));
    });
});
