import { isRecord } from "src/ai/ollama-client";
import { SuggestedGrade } from "src/study/answer-comparison";

/**
 * AI judgement of a typed answer by MEANING. The literal word-by-word comparison lives in
 * src/study/answer-comparison.ts and stays the default: poems, formulas and definitions often
 * must be exact, while theory can be answered in your own words. Like every AI output this can
 * be wrong, so it only suggests a grade; the learner still presses the rating button.
 */

export interface AnswerReview {
    grade: SuggestedGrade;
    /** One or two sentences, in the language of the reference answer. */
    summary: string;
    /** Essential points of the reference answer the student did not cover. */
    missing: string[];
    /** Statements that contradict the reference answer. */
    wrong: string[];
}

const MAX_ITEMS = 8;
const MAX_SUMMARY = 400;

export const ANSWER_REVIEW_SCHEMA = {
    type: "object",
    properties: {
        grade: { type: "string", enum: ["good", "hard", "again"] },
        summary: { type: "string" },
        missing: { type: "array", items: { type: "string" } },
        wrong: { type: "array", items: { type: "string" } },
    },
    required: ["grade", "summary", "missing", "wrong"],
};

export function buildAnswerReviewPrompt(
    question: string,
    expected: string,
    typed: string,
): { system: string; user: string } {
    const system = [
        "You are a fair examiner. Compare the STUDENT'S ANSWER with the REFERENCE ANSWER by meaning, not by exact wording.",
        "",
        "Rules:",
        "- Accept paraphrases, synonyms, different word order and different word forms as correct.",
        '- "good": every essential point of the reference is present and nothing contradicts it.',
        '- "hard": some essential points are present, but important ones are missing or the answer is vague.',
        '- "again": the answer is wrong, contradicts the reference, or misses its core.',
        "- A wrong number, name or date is a contradiction, not a wording difference.",
        "- Answers may contain LaTeX formulas. Judge them by mathematical equivalence: ignore $ signs, spacing, braces around single symbols and notation variants (\\dfrac/\\frac, \\cdot/*, a/b). A different symbol, index, exponent, sign or factor is a contradiction.",
        '- If the answers are numbered lists (1), 2), ...), they fill blanks of one sentence: judge each blank. "good" only if all are right, "hard" if some are right, "again" if most are wrong. Mention the numbers of wrong blanks in "wrong".',
        "- Do not require the reference's exact wording; do require its facts. Do not add outside knowledge.",
        '- "missing": essential points not covered (short phrases, most important first, at most 6).',
        '- "wrong": short quotes of statements that contradict the reference (empty if none).',
        '- "summary": one or two sentences of feedback. Write in the language of the reference answer.',
        "Write any formula in your feedback as LaTeX inside $...$, and double every backslash inside JSON strings (\\\\Delta, \\\\frac).",
        "Respond with JSON only.",
    ].join("\n");
    const user = `QUESTION:\n"""\n${question}\n"""\n\nREFERENCE ANSWER:\n"""\n${expected}\n"""\n\nSTUDENT'S ANSWER:\n"""\n${typed}\n"""`;
    return { system, user };
}

function strings(x: unknown): string[] {
    if (!Array.isArray(x)) return [];
    return x
        .filter((s): s is string => typeof s === "string" && s.trim() !== "")
        .map((s) => s.trim())
        .slice(0, MAX_ITEMS);
}

function grade(x: unknown): SuggestedGrade | null {
    const g = typeof x === "string" ? x.trim().toLowerCase() : "";
    if (g === "good" || g === "correct" || g === "match") return "good";
    if (g === "hard" || g === "partial" || g === "almost") return "hard";
    if (g === "again" || g === "wrong" || g === "incorrect" || g === "fail") return "again";
    return null;
}

/** Returns null when the reply is not a usable review; the caller turns that into an error. */
export function parseAnswerReview(raw: unknown): AnswerReview | null {
    if (!isRecord(raw)) return null;
    const g = grade(raw.grade);
    if (g === null) return null;
    return {
        grade: g,
        summary: typeof raw.summary === "string" ? raw.summary.trim().slice(0, MAX_SUMMARY) : "",
        missing: strings(raw.missing),
        wrong: strings(raw.wrong),
    };
}
