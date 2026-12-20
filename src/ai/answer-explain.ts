import { isRecord } from "src/ai/ollama-client";

export const ANSWER_EXPLAIN_SCHEMA = {
    type: "object",
    properties: { explanation: { type: "string" } },
    required: ["explanation"],
};

export function buildExplainPrompt(
    question: string,
    expected: string,
    typed: string,
): { system: string; user: string } {
    const system = [
        "You are a patient tutor. The student answered a flashcard incorrectly or incompletely.",
        "Explain briefly WHY their answer is wrong or what is missing, and state the correct idea.",
        "Use only the reference answer; do not add outside knowledge. At most 3 sentences.",
        "Answers may contain LaTeX formulas (keep them as LaTeX). Numbered answers fill numbered blanks of one sentence: say which blank is wrong.",
        "Write in the language of the reference answer.",
        "Write formulas as LaTeX inside $...$ and double every backslash inside the JSON string (\\\\Delta, \\\\frac).",
        'Respond with JSON only: {"explanation": "..."}',
    ].join("\n");
    const user = `QUESTION:\n"""\n${question}\n"""\n\nREFERENCE ANSWER:\n"""\n${expected}\n"""\n\nSTUDENT'S ANSWER:\n"""\n${typed}\n"""`;
    return { system, user };
}

export function parseExplain(raw: unknown): string | null {
    if (!isRecord(raw)) return null;
    const e = typeof raw.explanation === "string" ? raw.explanation.trim() : "";
    return e === "" ? null : e.slice(0, 1200);
}
