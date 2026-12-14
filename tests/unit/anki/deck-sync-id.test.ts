import { deckSyncId } from "src/anki/obsidian-id";

describe("deckSyncId", () => {
    test("primary deck keeps the id; extra decks are distinct", () => {
        expect(deckSyncId("sr-id-x", 0)).toBe("sr-id-x");
        expect(deckSyncId("sr-id-x", 1)).toBe("sr-id-x::deck1");
        expect(deckSyncId("sr-id-x", 2)).not.toBe(deckSyncId("sr-id-x", 1));
    });
});
