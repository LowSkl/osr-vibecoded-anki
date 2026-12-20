import { compareAnswers, type SuggestedGrade } from "src/study/answer-comparison";
import { normalizeText, stripMarkdown } from "src/study/text-utils";

/**
 * Judging the answers typed into cloze input fields (setting "convert cloze patterns to inputs").
 * Pure logic. The original plugin compared the typed text with the rendered answer character
 * for character, which made formulas impossible to type (the rendered `$\frac{a}{b}$` is MathML
 * text, not what you write). Here the comparison uses the answer as written in the note, ignores
 * case/punctuation/ё for words, and ignores spacing and notation variants for LaTeX.
 */

export type ClozeVerdict = "exact" | "close" | "wrong" | "empty";

/** The raw answer of every cloze blank, in order, from the rendered card back. */
export function extractClozeAnswers(back: string): string[] {
    const out: string[] = [];
    for (const m of back.matchAll(/<span class="cloze-answer"[^>]*>([\s\S]*?)<\/span>/g)) {
        out.push(m[1].trim());
    }
    return out;
}

export function looksLikeFormula(s: string): boolean {
    return /\$[^$]+\$|\\[a-zA-Z]{2,}/.test(s);
}

/**
 * Canonical form of a LaTeX answer: delimiters, spacing commands and purely cosmetic notation
 * (\dfrac/\frac, \cdot/*, {2}/2, \left/\right, \text{…}/…) are removed. Case is kept: T and t differ.
 */
export function normalizeFormula(s: string): string {
    return s
        .replace(/\$+/g, "")
        .replace(/\{,\}/g, ",")
        .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g, "$1")
        .replace(/\\(?:left|right|big|Big|bigg|Bigg)(?![a-zA-Z])/g, "")
        .replace(/\\[dt]frac/g, "\\frac")
        .replace(/\\(?:,|;|:|!|quad|qquad)|\\ /g, "")
        .replace(/\\(?:cdot|times)(?![a-zA-Z])/g, "*")
        .replace(/\\le(?![a-zA-Z])/g, "\\leq")
        .replace(/\\ge(?![a-zA-Z])/g, "\\geq")
        .replace(/([\^_])\{(\w)\}/g, "$1$2")
        .replace(/\s+/g, "")
        .replace(/,/g, ".");
}

export function judgeClozeAnswer(expectedMarkdown: string, typed: string): ClozeVerdict {
    if (typed.trim() === "") return "empty";
    if (looksLikeFormula(expectedMarkdown)) {
        return normalizeFormula(expectedMarkdown) === normalizeFormula(typed) ? "exact" : "wrong";
    }
    const expectedText = stripMarkdown(expectedMarkdown);
    if (normalizeText(expectedText) === normalizeText(typed)) return "exact";
    const cmp = compareAnswers(expectedMarkdown, typed);
    return cmp !== null && cmp.suggestion === "good" ? "close" : "wrong";
}

/** Suggested grade for the whole card from the per-blank verdicts (never Easy). */
export function suggestFromVerdicts(verdicts: ClozeVerdict[]): SuggestedGrade | null {
    if (verdicts.every((v) => v === "empty")) return null;
    const score =
        verdicts.reduce((a, v) => a + (v === "exact" ? 1 : v === "close" ? 0.5 : 0), 0) /
        verdicts.length;
    return score >= 0.85 ? "good" : score >= 0.5 ? "hard" : "again";
}

/**
 * What the AI sees for a cloze card: the sentence with the blanks marked, the reference answers
 * and the student's answers, each numbered. Formulas stay as LaTeX.
 */
export function buildClozeAiPayload(
    front: string,
    answers: string[],
    typed: string[],
): { question: string; expected: string; typed: string } {
    let n = 0;
    const question = front
        .replace(/<input[^>]*>/g, () => `[blank ${++n}]`)
        .replace(/<[^>]+>/g, "")
        .trim();
    const numbered = (xs: string[], empty: string) =>
        xs.map((x, i) => `${i + 1}) ${x.trim() === "" ? empty : x.trim()}`).join("\n");
    return {
        question,
        expected: numbered(answers, "?"),
        typed: numbered(typed, "(no answer)"),
    };
}

/**
 * A typed answer to a card whose answer is a formula. Word-by-word comparison of LaTeX is
 * meaningless (it would list `\\Delta`, `\\frac` as "missing words"), so only an exact formula
 * match counts locally; anything else is left to the learner or the AI check.
 */
export function formulaAnswerMatches(expectedMarkdown: string, typed: string): boolean {
    return normalizeFormula(expectedMarkdown) === normalizeFormula(typed);
}
