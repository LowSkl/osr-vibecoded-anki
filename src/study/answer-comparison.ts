import { charSimilarity, normalizeText, stripMarkdown, tokenize } from "src/study/text-utils";

/**
 * Compares what the learner typed with the card's answer and suggests a rating.
 *
 * Easy is never suggested: "that was effortless" is the learner's call, not something a string
 * comparison can know. The suggestion only highlights a button, it never answers for the learner.
 */

export type SuggestedGrade = "again" | "hard" | "good";

export interface DiffSegment {
    kind: "same" | "extra";
    text: string;
}

export interface AnswerComparison {
    /** Same words after normalisation (case, punctuation, ё/е, Latin accents ignored). */
    exact: boolean;
    /** 0..1 */
    similarity: number;
    /** The typed answer, word by word, marked as matching the expected answer or not. */
    typedSegments: DiffSegment[];
    /** Words of the expected answer that were not found in the typed one. */
    missingWords: string[];
    /** null when nothing was typed. */
    suggestion: SuggestedGrade | null;
}

export const GOOD_THRESHOLD = 0.85;
export const HARD_THRESHOLD = 0.5;

/** Above this many cells the exact LCS table is replaced by a cheaper order-insensitive diff. */
const MAX_LCS_CELLS = 250_000;
/** Levenshtein on huge strings is pointless; compare words instead. */
const MAX_CHAR_COMPARE = 600;

interface Unit {
    /** as displayed */
    text: string;
    /** normalised key used for matching */
    key: string;
}

function toUnits(text: string): Unit[] {
    return text
        .split(/\s+/)
        .map((piece) => ({ text: piece, key: tokenize(piece).join(" ") }))
        .filter((u) => u.key.length > 0);
}

/**
 * @param expectedMarkdown the card's answer exactly as written in the note
 * @param typed what the learner typed
 * @returns null when the expected answer has no words to compare against (e.g. only an image)
 */
export function compareAnswers(expectedMarkdown: string, typed: string): AnswerComparison | null {
    const expectedText = stripMarkdown(expectedMarkdown).replace(/\s+/g, " ");
    const expected = toUnits(expectedText);
    if (expected.length === 0) return null;

    const typedUnits = toUnits(typed.replace(/\s+/g, " "));
    if (typedUnits.length === 0) {
        return {
            exact: false,
            similarity: 0,
            typedSegments: [],
            missingWords: expected.map((u) => u.text),
            suggestion: null,
        };
    }

    const { matchedExpected, matchedTyped } = match(expected, typedUnits);
    const common = matchedTyped.filter(Boolean).length;

    const typedSegments = segments(typedUnits, matchedTyped);
    const missingWords = expected.filter((_u, i) => !matchedExpected[i]).map((u) => u.text);

    const exact = normalizeText(expectedText) === normalizeText(typed);
    const similarity = exact ? 1 : score(expected, typedUnits, common, expectedText, typed);

    return {
        exact,
        similarity,
        typedSegments,
        missingWords,
        suggestion:
            similarity >= GOOD_THRESHOLD ? "good" : similarity >= HARD_THRESHOLD ? "hard" : "again",
    };
}

function score(
    expected: Unit[],
    typed: Unit[],
    common: number,
    expectedText: string,
    typedText: string,
): number {
    const precision = common / typed.length;
    const recall = common / expected.length;
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

    const a = normalizeText(expectedText);
    const b = normalizeText(typedText);
    const chars =
        a.length <= MAX_CHAR_COMPARE && b.length <= MAX_CHAR_COMPARE ? charSimilarity(a, b) : 0;

    // Everything expected is there, plus extra words: a right answer phrased as a sentence, unless
    // it is a word dump. Short answers ("Paris") are often given as a sentence ("It is Paris"),
    // so the allowance grows with the expected length but never drops below a few words.
    const extraWords = typed.length - common;
    const contained =
        recall === 1 ? (extraWords <= Math.max(6, 2 * expected.length) ? 0.85 : 0.5) : 0;

    let similarity = Math.max(f1, chars, contained);

    // A wrong number is a wrong answer, however similar the rest looks ("1914" vs "1941").
    const typedKeys = new Set(typed.map((u) => u.key));
    const numbers = expected.filter((u) => /^\d+$/.test(u.key));
    if (numbers.some((u) => !typedKeys.has(u.key))) similarity = Math.min(similarity, 0.49);

    return similarity;
}

/**
 * Longest-common-subsequence match between expected and typed words.
 * Falls back to an order-insensitive multiset match for very long answers.
 */
function match(
    expected: Unit[],
    typed: Unit[],
): { matchedExpected: boolean[]; matchedTyped: boolean[] } {
    const n = expected.length;
    const m = typed.length;
    const matchedExpected = new Array<boolean>(n).fill(false);
    const matchedTyped = new Array<boolean>(m).fill(false);

    if (n * m > MAX_LCS_CELLS) {
        const available = new Map<string, number>();
        for (const u of typed) available.set(u.key, (available.get(u.key) ?? 0) + 1);
        const used = new Map<string, number>();
        expected.forEach((u, i) => {
            if ((available.get(u.key) ?? 0) > 0) {
                available.set(u.key, available.get(u.key) - 1);
                matchedExpected[i] = true;
                used.set(u.key, (used.get(u.key) ?? 0) + 1);
            }
        });
        typed.forEach((u, j) => {
            if ((used.get(u.key) ?? 0) > 0) {
                used.set(u.key, used.get(u.key) - 1);
                matchedTyped[j] = true;
            }
        });
        return { matchedExpected, matchedTyped };
    }

    const width = m + 1;
    const table = new Uint16Array((n + 1) * width);
    for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
            table[i * width + j] =
                expected[i - 1].key === typed[j - 1].key
                    ? table[(i - 1) * width + (j - 1)] + 1
                    : Math.max(table[(i - 1) * width + j], table[i * width + (j - 1)]);
        }
    }

    let i = n;
    let j = m;
    while (i > 0 && j > 0) {
        if (expected[i - 1].key === typed[j - 1].key) {
            matchedExpected[i - 1] = true;
            matchedTyped[j - 1] = true;
            i--;
            j--;
        } else if (table[(i - 1) * width + j] >= table[i * width + (j - 1)]) {
            i--;
        } else {
            j--;
        }
    }
    return { matchedExpected, matchedTyped };
}

function segments(typed: Unit[], matched: boolean[]): DiffSegment[] {
    const out: DiffSegment[] = [];
    typed.forEach((u, idx) => {
        const kind: DiffSegment["kind"] = matched[idx] ? "same" : "extra";
        const last = out[out.length - 1];
        if (last && last.kind === kind) last.text += ` ${u.text}`;
        else out.push({ kind, text: u.text });
    });
    return out;
}
