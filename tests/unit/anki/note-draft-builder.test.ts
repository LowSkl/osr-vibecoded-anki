import {
    buildDraft,
    buildTags,
    deckNameFromTopicPath,
    DraftOptions,
    QuestionInput,
} from "src/anki/note-draft-builder";

const OPTS: DraftOptions = {
    rootDeck: "Obsidian",
    stripRootTags: ["flashcards"],
    tagPrefix: "obsidian",
    includeContext: true,
};

const base: QuestionInput = {
    obsidianId: "sr-id-aaaa1111",
    type: "basic",
    front: "What is **ATP**?",
    back: "Adenosine triphosphate",
    topicPath: ["flashcards", "biology", "cells"],
    notePath: "Bio/Cells.md",
    noteBasename: "Cells",
    lineNo: 4,
    sourceUri: "obsidian://open?vault=V&file=Bio%2FCells.md",
    context: ["Energy", "Mitochondria"],
};

describe("buildDraft", () => {
    test("basic card", () => {
        const r = buildDraft(base, OPTS);
        if (!r.ok) throw new Error("expected ok");
        expect(r.draft.kind).toBe("basic");
        expect(r.draft.deckName).toBe("Obsidian::biology::cells");
        expect(r.draft.fields["Front"]).toBe("What is <b>ATP</b>?");
        expect(r.draft.fields["Back"]).toBe("Adenosine triphosphate");
        expect(r.draft.fields["Source"]).toBe(
            '<a href="obsidian://open?vault=V&amp;file=Bio%2FCells.md">Cells › Energy › Mitochondria</a>',
        );
        expect(r.draft.tags).toEqual(["obsidian", "obsidian::Cells"]);
        expect(r.draft.obsidianId).toBe("sr-id-aaaa1111");
        expect(r.draft.sourcePath).toBe("Bio/Cells.md");
        expect(r.draft.lineNo).toBe(4);
    });

    test("reversed card keeps its kind", () => {
        const r = buildDraft({ ...base, type: "reversed" }, OPTS);
        expect(r.ok && r.draft.kind).toBe("reversed");
    });

    test("cloze card", () => {
        const r = buildDraft(
            {
                ...base,
                type: "cloze",
                front: undefined,
                back: undefined,
                clozeText: "The ==mitochondrion== makes ==ATP==",
                clozePatterns: ["==[123;;]answer[;;hint]=="],
            },
            OPTS,
        );
        if (!r.ok) throw new Error("expected ok");
        expect(r.draft.fields["Text"]).toBe("The {{c1::mitochondrion}} makes {{c2::ATP}}");
        expect(r.draft.fields["Back Extra"]).toBe("");
        expect(r.draft.cardOrds).toEqual([0, 1]);
    });

    test("explicit cloze numbering keeps ordinal mapping, including gaps", () => {
        const r = buildDraft(
            {
                ...base,
                type: "cloze",
                clozeText: "==1;;first== and ==3;;third==",
                clozePatterns: ["==[123;;]answer[;;hint]=="],
            },
            OPTS,
        );
        if (!r.ok) throw new Error("expected ok");
        expect(r.draft.fields["Text"]).toBe("{{c1::first}} and {{c3::third}}");
        expect(r.draft.cardOrds).toEqual([0, null, 2]);
    });

    test("unsupported cloze is reported, not thrown", () => {
        const r = buildDraft(
            {
                ...base,
                type: "cloze",
                clozeText: "==a;;x== ==h;;y==",
                clozePatterns: ["==[123;;]answer[;;hint]=="],
            },
            OPTS,
        );
        expect(r).toEqual({
            ok: false,
            reason: "unsupported-cloze",
            detail: "generalised overlapping clozes (a/h/s) have no Anki equivalent",
        });
        for (const [text, detail] of [
            ["==1;;a== ==b==", "numbered and un-numbered clozes are mixed in one card"],
            ["==0;;a==", "cloze numbers must be 1 or greater"],
        ] as const) {
            const x = buildDraft(
                {
                    ...base,
                    type: "cloze",
                    clozeText: text,
                    clozePatterns: ["==[123;;]answer[;;hint]=="],
                },
                OPTS,
            );
            expect(x.ok === false && x.detail).toBe(detail);
        }
    });

    test("cloze without any cloze is an empty card", () => {
        const r = buildDraft(
            { ...base, type: "cloze", clozeText: "nothing", clozePatterns: ["==answer=="] },
            OPTS,
        );
        expect(r.ok === false && r.reason).toBe("empty-card");
    });

    test("empty sides are rejected", () => {
        expect(buildDraft({ ...base, back: "  " }, OPTS).ok).toBe(false);
        expect(buildDraft({ ...base, front: undefined }, OPTS).ok).toBe(false);
    });

    test("media is collected and de-duplicated", () => {
        const r = buildDraft({ ...base, front: "![[a.png]] ![[a.png]]", back: "![[b.png]]" }, OPTS);
        if (!r.ok) throw new Error("expected ok");
        expect(r.draft.media.map((m) => m.filename)).toEqual(["a.png", "b.png"]);
    });

    test("syncHash changes with content and not with id/line", () => {
        const h = (i: QuestionInput) => {
            const r = buildDraft(i, OPTS);
            return r.ok ? r.draft.syncHash : "";
        };
        expect(h(base)).toBe(h({ ...base, lineNo: 99, obsidianId: "sr-id-zzzz9999" }));
        expect(h(base) === h({ ...base, back: "changed" })).toBe(false);
        expect(h(base) === h({ ...base, type: "reversed" })).toBe(false);
        expect(h(base) === h({ ...base, noteBasename: "Renamed" })).toBe(false);
    });

    test("source without uri or context", () => {
        const r = buildDraft({ ...base, sourceUri: undefined, context: [] }, OPTS);
        expect(r.ok && r.draft.fields["Source"]).toBe("Cells");
        const r2 = buildDraft(
            { ...base, sourceUri: undefined },
            { ...OPTS, includeContext: false },
        );
        expect(r2.ok && r2.draft.fields["Source"]).toBe("Cells");
    });

    test("null id stays null (dry run)", () => {
        const r = buildDraft({ ...base, obsidianId: null }, OPTS);
        expect(r.ok && r.draft.obsidianId).toBeNull();
    });
});

describe("deckNameFromTopicPath", () => {
    test("strips only a configured root tag", () => {
        expect(deckNameFromTopicPath(["flashcards", "a", "b"], "Root", ["flashcards"])).toBe(
            "Root::a::b",
        );
        expect(deckNameFromTopicPath(["other", "a"], "Root", ["flashcards"])).toBe(
            "Root::other::a",
        );
    });
    test("root only / empty path", () => {
        expect(deckNameFromTopicPath(["flashcards"], "Root", ["flashcards"])).toBe("Root");
        expect(deckNameFromTopicPath([], "Root", [])).toBe("Root");
        expect(deckNameFromTopicPath([], "", [])).toBe("Obsidian");
    });
    test("illegal deck characters are cleaned", () => {
        expect(deckNameFromTopicPath(['a"b', "c:d"], "R", [])).toBe("R::a b::c d");
    });
});

describe("buildTags", () => {
    test("spaces become underscores", () => {
        expect(buildTags("My note: part 1", "my tag")).toEqual([
            "my_tag",
            "my_tag::My_note_part_1",
        ]);
    });
    test("empty prefix disables tags, empty note keeps prefix", () => {
        expect(buildTags("x", " ")).toEqual([]);
        expect(buildTags(" ", "p")).toEqual(["p"]);
    });
});
