import { buildExplainPrompt, parseExplain } from "src/ai/answer-explain";

describe("answer-explain", () => {
    test("prompt embeds the three texts", () => {
        const { user } = buildExplainPrompt("Q?", "Paris", "Lyon");
        expect(user).toContain("Q?");
        expect(user).toContain("Paris");
        expect(user).toContain("Lyon");
    });
    test("parse accepts and rejects", () => {
        expect(parseExplain({ explanation: " because " })).toBe("because");
        expect(parseExplain({ explanation: "  " })).toBeNull();
        expect(parseExplain(null)).toBeNull();
        expect(parseExplain({})).toBeNull();
    });
});
