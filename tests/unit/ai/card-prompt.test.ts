import { buildCardPrompt } from "src/ai/card-generation";

describe("buildCardPrompt options", () => {
    test("extra instructions are appended to the system prompt", () => {
        const { system } = buildCardPrompt("text", 5, "focus on dates");
        expect(system).toContain("focus on dates");
        expect(system).toContain("Additional instructions");
    });

    test("no instructions block when empty", () => {
        expect(buildCardPrompt("text", 5).system).not.toContain("Additional instructions");
    });

    test("kind basic forbids cloze, kind cloze forbids basic", () => {
        expect(buildCardPrompt("t", 5, "", "basic").system).toContain('ONLY type "basic"');
        expect(buildCardPrompt("t", 5, "", "cloze").system).toContain('ONLY type "cloze"');
    });
});
