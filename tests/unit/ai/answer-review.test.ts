import { buildAnswerReviewPrompt, parseAnswerReview } from "src/ai/answer-review";

describe("buildAnswerReviewPrompt", () => {
    test("includes question, reference and typed answer", () => {
        const { system, user } = buildAnswerReviewPrompt("Q?", "Paris", "it is paris");
        expect(system).toContain("by meaning");
        expect(user).toContain("Q?");
        expect(user).toContain("Paris");
        expect(user).toContain("it is paris");
    });
});

describe("parseAnswerReview", () => {
    test("accepts a well-formed review", () => {
        const r = parseAnswerReview({ grade: "good", summary: "ok", missing: [], wrong: [] });
        expect(r).toEqual({ grade: "good", summary: "ok", missing: [], wrong: [] });
    });

    test("maps common grade aliases", () => {
        expect(parseAnswerReview({ grade: "correct" })?.grade).toBe("good");
        expect(parseAnswerReview({ grade: "partial" })?.grade).toBe("hard");
        expect(parseAnswerReview({ grade: "wrong" })?.grade).toBe("again");
    });

    test("rejects garbage and unknown grades", () => {
        expect(parseAnswerReview(null)).toBeNull();
        expect(parseAnswerReview([])).toBeNull();
        expect(parseAnswerReview({ grade: "maybe" })).toBeNull();
        expect(parseAnswerReview({ summary: "no grade" })).toBeNull();
    });

    test("clamps lists and summary, drops non-strings", () => {
        const r = parseAnswerReview({
            grade: "hard",
            summary: "x".repeat(900),
            missing: ["a", 3, "", "b", "c", "d", "e", "f", "g", "h", "i"],
            wrong: "not an array",
        });
        expect(r).not.toBeNull();
        expect(r?.summary.length).toBe(400);
        expect(r?.missing).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"]);
        expect(r?.wrong).toEqual([]);
    });
});
