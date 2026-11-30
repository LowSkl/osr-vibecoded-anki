import { buildBlurtReviewPrompt, parseBlurtReview } from "src/ai/blurt-review";

describe("buildBlurtReviewPrompt", () => {
    test("puts the note and the recall in clearly separated blocks and sets the rules", () => {
        const { system, user } = buildBlurtReviewPrompt("NOTE TEXT", "RECALL TEXT");
        expect(system).toContain("by meaning, not by exact wording");
        expect(system).toContain("The note is the only source of truth");
        expect(system).toContain("same language as the note");
        expect(user.indexOf("NOTE TEXT")).toBeLessThan(user.indexOf("RECALL TEXT"));
        expect(user).toContain("STUDENT'S RECALL");
    });
});

describe("parseBlurtReview", () => {
    test("a well-formed reply is returned cleaned", () => {
        expect(
            parseBlurtReview({
                summary: "  Good start. ",
                remembered: [" a ", "b"],
                missing: ["c"],
                mistakes: [{ said: "x", correct: "y" }],
            }),
        ).toEqual({
            summary: "Good start.",
            remembered: ["a", "b"],
            missing: ["c"],
            mistakes: [{ said: "x", correct: "y" }],
        });
    });

    test("non-objects are rejected", () => {
        expect(parseBlurtReview(null)).toBeNull();
        expect(parseBlurtReview("text")).toBeNull();
        expect(parseBlurtReview([1])).toBeNull();
    });

    test("missing or malformed parts become empty instead of failing", () => {
        expect(parseBlurtReview({})).toEqual({
            summary: "",
            remembered: [],
            missing: [],
            mistakes: [],
        });
        expect(
            parseBlurtReview({
                remembered: "nope",
                missing: [1, "", "  ", "ok"],
                mistakes: [null, { said: "x" }, { said: "", correct: "y" }, 7],
            }),
        ).toEqual({ summary: "", remembered: [], missing: ["ok"], mistakes: [] });
    });

    test("lists and the summary are bounded", () => {
        const many = Array.from({ length: 40 }, (_, i) => `item ${i}`);
        const r = parseBlurtReview({
            summary: "s".repeat(2000),
            remembered: many,
            missing: many,
            mistakes: many.map((m) => ({ said: m, correct: m })),
        });
        expect(r?.summary).toHaveLength(600);
        expect(r?.remembered).toHaveLength(12);
        expect(r?.missing).toHaveLength(12);
        expect(r?.mistakes).toHaveLength(12);
    });
});
