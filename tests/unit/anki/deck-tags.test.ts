import { buildDraft, deckTag, DraftOptions } from "src/anki/note-draft-builder";

const opts: DraftOptions = {
    rootDeck: "Obsidian",
    stripRootTags: ["flashcards"],
    tagPrefix: "obs",
    includeContext: false,
};

describe("deckTag / tags mode", () => {
    test("deckTag strips root and joins hierarchy", () => {
        expect(deckTag(["flashcards", "ЕГЭИС", "Физика", "12"], ["flashcards"])).toBe(
            "ЕГЭИС::Физика::12",
        );
    });
    test("extraTags land on the single draft", () => {
        const r = buildDraft(
            {
                obsidianId: "id1",
                type: "basic",
                front: "q",
                back: "a",
                topicPath: ["flashcards", "a"],
                notePath: "n.md",
                noteBasename: "n",
                lineNo: 0,
                extraTags: ["a::b", "c"],
            },
            opts,
        );
        expect(r.ok).toBe(true);
        if (r.ok) expect(r.draft.tags).toContain("a::b");
        if (r.ok) expect(r.draft.tags).toContain("c");
    });
});
