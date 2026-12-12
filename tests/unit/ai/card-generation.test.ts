import {
    applyClozePattern,
    buildCardPrompt,
    buildInsertBlock,
    cardKey,
    CardSyntax,
    existingCardKeys,
    formatCard,
    GeneratedCard,
    hasCardCandidates,
    parseGeneratedCards,
    prepareCards,
} from "src/ai/card-generation";

const SYNTAX: CardSyntax = {
    singleLineSeparator: "::",
    singleLineReversedSeparator: ":::",
    multilineSeparator: "?",
    clozePattern: "==[123;;]answer[;;hint]==",
};

const basic = (front: string, back: string): GeneratedCard => ({ kind: "basic", front, back });
const cloze = (front: string): GeneratedCard => ({ kind: "cloze", front, back: "" });

describe("buildCardPrompt", () => {
    test("states the rules, the card limit and embeds the note section", () => {
        const { system, user } = buildCardPrompt("Cells divide by mitosis.", 6);
        expect(system).toContain("same language as the note");
        expect(system).toContain("at most 6 cards");
        expect(system).toContain("JSON only");
        expect(user).toContain("Cells divide by mitosis.");
    });
});

describe("parseGeneratedCards", () => {
    test("accepts the object form and a bare array", () => {
        const items = [{ type: "basic", question: "Q?", answer: "A" }];
        expect(parseGeneratedCards({ cards: items })).toEqual([basic("Q?", "A")]);
        expect(parseGeneratedCards(items)).toEqual([basic("Q?", "A")]);
    });

    test("cloze cards need a {{marker}}; the text may come in `cloze` or `question`", () => {
        expect(
            parseGeneratedCards({
                cards: [
                    { type: "cloze", cloze: "The {{nucleus}} holds DNA" },
                    { type: "cloze", question: "The {{cell}} divides" },
                    { type: "cloze", cloze: "No marker here" },
                    { cloze: "Untyped but {{marked}}" },
                ],
            }),
        ).toEqual([
            cloze("The {{nucleus}} holds DNA"),
            cloze("The {{cell}} divides"),
            cloze("Untyped but {{marked}}"),
        ]);
    });

    test("untyped question/answer pairs are basic cards", () => {
        expect(parseGeneratedCards({ cards: [{ question: "Q", answer: "A" }] })).toEqual([
            basic("Q", "A"),
        ]);
    });

    test("accepts common small-model wrappers, aliases and case variations", () => {
        expect(
            parseGeneratedCards({
                result: {
                    flashcards: [
                        { kind: "Q&A", Question: "  Capital of France? ", Answer: "Paris" },
                        { type: "deletion", sentence: "The {{c1::nucleus::cell part}} stores DNA" },
                    ],
                },
            }),
        ).toEqual([
            basic("Capital of France?", "Paris"),
            cloze("The {{c1::nucleus::cell part}} stores DNA"),
        ]);
        expect(parseGeneratedCards({ front: "One?", back: "Yes" })).toEqual([basic("One?", "Yes")]);
        expect(parseGeneratedCards([{ Question: "Q", Answer: "A" }])).toEqual([basic("Q", "A")]);
    });

    test("detects malformed card-shaped output but not a legitimate empty result", () => {
        expect(hasCardCandidates({ cards: [{ type: "basic", front: "Q", back: "A" }] })).toBe(true);
        expect(hasCardCandidates({ cards: [] })).toBe(false);
        expect(hasCardCandidates({ status: "ok" })).toBe(false);
    });

    test("unusable entries are dropped silently", () => {
        expect(
            parseGeneratedCards({
                cards: [
                    null,
                    "text",
                    5,
                    [],
                    { type: "basic", question: "", answer: "A" },
                    { type: "basic", question: "Q", answer: "   " },
                    { type: "basic", question: "x".repeat(601), answer: "A" },
                    { type: "cloze", cloze: `{{a}} ${"x".repeat(601)}` },
                ],
            }),
        ).toEqual([]);
        expect(parseGeneratedCards(null)).toEqual([]);
        expect(parseGeneratedCards({ cards: "nope" })).toEqual([]);
        expect(parseGeneratedCards("string")).toEqual([]);
    });

    test("values are trimmed", () => {
        expect(parseGeneratedCards([{ type: "basic", question: "  Q ", answer: " A  " }])).toEqual([
            basic("Q", "A"),
        ]);
    });
});

describe("prepareCards", () => {
    test("later copies of the same question are dropped, case and punctuation ignored", () => {
        const out = prepareCards(
            [basic("What is ATP?", "x"), basic("what is atp", "y"), basic("Other?", "z")],
            new Set(),
        );
        expect(out.map((c) => c.card.front)).toEqual(["What is ATP?", "Other?"]);
    });

    test("a card whose answer repeats the question is dropped", () => {
        expect(prepareCards([basic("ATP", "atp!")], new Set())).toEqual([]);
    });

    test("cards that already exist in the note are flagged, not dropped", () => {
        const existing = new Set([cardKey(basic("What is ATP?", ""))]);
        const out = prepareCards([basic("What is ATP?", "energy"), basic("New?", "yes")], existing);
        expect(out.map((c) => c.duplicate)).toEqual([true, false]);
    });

    test("a cloze and a plain sentence count as the same card", () => {
        expect(cardKey(cloze("The {{nucleus}} holds DNA"))).toBe(
            cardKey(basic("The nucleus holds DNA", "")),
        );
    });

    test("oversized cards get warnings", () => {
        const long = "word ".repeat(60);
        const out = prepareCards(
            [
                basic(long, "a"),
                basic("Q?", long),
                cloze("{{a}} {{b}} {{c}} {{d}} are listed"),
                cloze("{{a}} only"),
            ],
            new Set(),
        );
        expect(out.map((c) => c.warnings)).toEqual([
            ["long-question"],
            ["long-answer"],
            ["many-cloze"],
            [],
        ]);
    });
});

describe("existingCardKeys", () => {
    test("understands single-line, multi-line and cloze cards", () => {
        const note = [
            "Capital of France :: Paris",
            "",
            "What makes ATP",
            "in cells",
            "?",
            "Mitochondria",
            "",
            "The ==nucleus== holds DNA",
            "plain text without cards",
        ].join("\n");
        const keys = existingCardKeys(note, SYNTAX);
        expect(keys.has("capital of france")).toBe(true);
        expect(keys.has("what makes atp in cells")).toBe(true);
        expect(keys.has("the nucleus holds dna")).toBe(true);
        expect(keys.has("plain text without cards")).toBe(false);
    });

    test("empty separators do not match everything", () => {
        const keys = existingCardKeys("a line", {
            ...SYNTAX,
            singleLineSeparator: "",
            multilineSeparator: "",
        });
        expect(keys.size).toBe(0);
    });
});

describe("applyClozePattern", () => {
    test("default pattern drops the optional number and hint blocks", () => {
        expect(applyClozePattern("==[123;;]answer[;;hint]==", "ATP")).toBe("==ATP==");
    });
    test("other patterns, escapes and a pattern without `answer`", () => {
        expect(applyClozePattern("**answer**", "x")).toBe("**x**");
        expect(applyClozePattern("{{[123::]answer[::hint]}}", "x")).toBe("{{x}}");
        expect(applyClozePattern("==answer==[^\\[hint\\]][\\[^123\\]]", "x")).toBe("==x==");
        expect(applyClozePattern("nonsense", "x")).toBe("==x==");
    });
    test("a term containing $ patterns is inserted literally", () => {
        expect(applyClozePattern("==answer==", "$& $1")).toBe("==$& $1==");
    });
});

describe("formatCard", () => {
    test("single-line card", () => {
        expect(formatCard(basic("Capital of France?", "Paris"), SYNTAX)).toBe(
            "Capital of France? :: Paris",
        );
    });
    test("multi-line when a side has a newline or contains a separator", () => {
        expect(formatCard(basic("Q", "line1\nline2"), SYNTAX)).toBe("Q\n?\nline1\nline2");
        expect(formatCard(basic("What does a::b mean?", "x"), SYNTAX)).toBe(
            "What does a::b mean?\n?\nx",
        );
        expect(formatCard(basic("Q", "a ::: b"), SYNTAX)).toBe("Q\n?\na ::: b");
    });
    test("custom separators are honoured", () => {
        expect(formatCard(basic("Q", "A"), { ...SYNTAX, singleLineSeparator: ";;" })).toBe(
            "Q ;; A",
        );
    });
    test("cloze uses the user's pattern", () => {
        expect(formatCard(cloze("The {{nucleus}} holds {{DNA}}"), SYNTAX)).toBe(
            "The ==nucleus== holds ==DNA==",
        );
    });
});

describe("buildInsertBlock", () => {
    test("cards are separated by blank lines, with an optional tag first", () => {
        expect(buildInsertBlock(["a :: b", "c :: d"], null)).toBe("\n\na :: b\n\nc :: d\n");
        expect(buildInsertBlock(["a :: b"], "#flashcards")).toBe("\n\n#flashcards\n\na :: b\n");
    });
});
