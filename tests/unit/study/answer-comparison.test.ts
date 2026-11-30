import { compareAnswers, GOOD_THRESHOLD, HARD_THRESHOLD } from "src/study/answer-comparison";

const cmp = (expected: string, typed: string) => {
    const r = compareAnswers(expected, typed);
    if (r === null) throw new Error("expected a comparison");
    return r;
};

describe("compareAnswers", () => {
    test("identical answers match exactly", () => {
        const r = cmp("Adenosine triphosphate", "Adenosine triphosphate");
        expect(r.exact).toBe(true);
        expect(r.similarity).toBe(1);
        expect(r.suggestion).toBe("good");
        expect(r.missingWords).toEqual([]);
        expect(r.typedSegments).toEqual([{ kind: "same", text: "Adenosine triphosphate" }]);
    });

    test("case, punctuation and markdown are ignored", () => {
        const r = cmp("**Adenosine** triphosphate!", "adenosine, TRIPHOSPHATE");
        expect(r.exact).toBe(true);
    });

    test("Russian: ё equals е, punctuation ignored", () => {
        expect(cmp("Ёлка новогодняя", "елка, новогодняя").exact).toBe(true);
    });

    test("Russian: й is NOT folded into и (мой != мои)", () => {
        const r = cmp("мой", "мои");
        expect(r.exact).toBe(false);
    });

    test("Latin accents are ignored", () => {
        expect(cmp("café", "cafe").exact).toBe(true);
    });

    test("a typo still earns a good suggestion", () => {
        const r = cmp("Adenosine triphosphate", "Adenosine triphospate");
        expect(r.exact).toBe(false);
        expect(r.similarity >= GOOD_THRESHOLD).toBe(true);
        expect(r.suggestion).toBe("good");
    });

    test("half of the answer suggests hard", () => {
        const r = cmp(
            "mitochondria produce ATP through oxidative phosphorylation",
            "mitochondria produce ATP",
        );
        expect(r.similarity >= HARD_THRESHOLD && r.similarity < GOOD_THRESHOLD).toBe(true);
        expect(r.suggestion).toBe("hard");
        expect(r.missingWords).toEqual(["through", "oxidative", "phosphorylation"]);
    });

    test("a wrong answer suggests again", () => {
        const r = cmp("Paris", "Berlin");
        expect(r.suggestion).toBe("again");
        expect(r.missingWords).toEqual(["Paris"]);
        expect(r.typedSegments).toEqual([{ kind: "extra", text: "Berlin" }]);
    });

    test("nothing typed gives no suggestion and lists everything as missing", () => {
        const r = cmp("Paris is the capital", "   ");
        expect(r.suggestion).toBeNull();
        expect(r.similarity).toBe(0);
        expect(r.missingWords).toEqual(["Paris", "is", "the", "capital"]);
        expect(r.typedSegments).toEqual([]);
    });

    test("an answer without words (e.g. only an image) cannot be compared", () => {
        expect(compareAnswers("![[diagram.png]]", "anything")).toBeNull();
        expect(compareAnswers("", "x")).toBeNull();
    });

    test("a wrong number caps the result even when the rest is similar", () => {
        const r = cmp("World War I began in 1914", "World War I began in 1941");
        expect(r.similarity < HARD_THRESHOLD).toBe(true);
        expect(r.suggestion).toBe("again");
        expect(cmp("began in 1914", "began in 1914").suggestion).toBe("good");
    });

    test("the right idea inside a longer sentence is accepted", () => {
        const r = cmp("Paris", "I think the capital is Paris");
        expect(r.similarity).toBe(0.85);
        expect(r.suggestion).toBe("good");
        expect(r.typedSegments).toEqual([
            { kind: "extra", text: "I think the capital is" },
            { kind: "same", text: "Paris" },
        ]);
    });

    test("a word dump that merely contains the answer only earns hard", () => {
        const dump = "Paris " + Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
        const r = cmp("Paris", dump);
        expect(r.suggestion).toBe("hard");
    });

    test("extra words are marked, matching words are kept in order", () => {
        const r = cmp("red green blue", "red yellow green blue");
        expect(r.typedSegments).toEqual([
            { kind: "same", text: "red" },
            { kind: "extra", text: "yellow" },
            { kind: "same", text: "green blue" },
        ]);
        expect(r.missingWords).toEqual([]);
    });

    test("word order is respected by the diff", () => {
        const r = cmp("one two three", "three two one");
        // only a one-word subsequence can match in order
        expect(r.typedSegments.filter((s) => s.kind === "same")).toHaveLength(1);
        expect(r.missingWords).toHaveLength(2);
    });

    test("very long answers fall back to an order-insensitive match and still work", () => {
        const words = Array.from({ length: 600 }, (_, i) => `w${i}`);
        const expected = words.join(" ");
        const typedAll = [...words].reverse().join(" ");
        const r = cmp(expected, typedAll);
        expect(r.missingWords).toEqual([]);
        expect(r.suggestion).toBe("good");
        const typedHalf = words.slice(0, 300).join(" ");
        const half = cmp(expected, typedHalf);
        expect(half.missingWords).toHaveLength(300);
        expect(half.suggestion).toBe("hard");
    });

    test("duplicate words are matched at most as often as they occur", () => {
        const words = Array.from({ length: 600 }, () => "la").join(" ");
        const r = cmp(words, "la la la");
        expect(r.missingWords).toHaveLength(597);
    });

    test("pure punctuation tokens are ignored", () => {
        const r = cmp("a - b", "a b");
        expect(r.exact).toBe(true);
    });
});
