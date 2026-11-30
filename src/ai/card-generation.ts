import { isRecord } from "src/ai/ollama-client";
import { normalizeText, stripMarkdown } from "src/study/text-utils";

/**
 * Turns a language model's suggestions into flashcards in this plugin's syntax.
 *
 * Models are unreliable, so nothing here trusts them: replies are validated, near-duplicates and
 * oversized cards are flagged, and the caller always shows the cards to the user for approval
 * before anything is written to a note.
 */

export interface GeneratedCard {
    kind: "basic" | "cloze";
    /** Question, or (for cloze) the sentence with the hidden part wrapped in {{double braces}}. */
    front: string;
    /** Answer; empty for cloze cards. */
    back: string;
}

export type CardWarning = "long-question" | "long-answer" | "many-cloze";

export interface PreparedCard {
    card: GeneratedCard;
    warnings: CardWarning[];
    /** Same question already exists in the note (or earlier in this batch is kept, later dropped). */
    duplicate: boolean;
}

export interface CardSyntax {
    singleLineSeparator: string;
    singleLineReversedSeparator: string;
    multilineSeparator: string;
    /** First entry of the user's cloze patterns, e.g. "==[123;;]answer[;;hint]==" */
    clozePattern: string;
}

export const MAX_TEXT_LENGTH = 600;
const LONG_QUESTION = 200;
const LONG_ANSWER = 200;
const MAX_CLOZE_PARTS = 3;
const CLOZE_MARKER = /\{\{([^{}]+)\}\}/g;

export const CARD_SCHEMA = {
    type: "object",
    properties: {
        cards: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    type: { type: "string", enum: ["basic", "cloze"] },
                    question: { type: "string" },
                    answer: { type: "string" },
                    cloze: { type: "string" },
                },
                required: ["type"],
            },
        },
    },
    required: ["cards"],
};

export function buildCardPrompt(
    section: string,
    maxCards: number,
): { system: string; user: string } {
    const system = [
        "You are an expert at writing spaced-repetition flashcards from study notes.",
        "",
        "Rules:",
        "1. Write every card in the same language as the note.",
        "2. One fact per card. Split lists and multi-part explanations into several cards.",
        '3. A question must make sense on its own, without the note: never say "this", "the above" or "according to the text".',
        "4. Answers are short: a few words or one sentence.",
        '5. Use type "cloze" when a sentence or definition has one key term to recall. Put the hidden part in double curly braces in the "cloze" field, e.g. "The {{mitochondrion}} produces ATP". At most 2 hidden parts per cloze.',
        '6. Use type "basic" for question/answer pairs, with "question" and "answer".',
        "7. Use only facts stated in the note. Do not add outside knowledge. Skip trivia, examples and filler.",
        `8. Return at most ${maxCards} cards. If the text has nothing worth memorising, return {"cards": []}.`,
        "Respond with JSON only.",
    ].join("\n");
    return { system, user: `Note section:\n"""\n${section}\n"""` };
}

function text(x: unknown): string {
    return typeof x === "string" ? x.trim() : "";
}

/** Accepts {"cards": [...]} or a bare array; silently drops anything unusable. */
export function parseGeneratedCards(raw: unknown): GeneratedCard[] {
    const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.cards)
          ? raw.cards
          : [];
    const out: GeneratedCard[] = [];

    for (const item of list) {
        if (!isRecord(item)) continue;
        const type = text(item.type).toLowerCase();
        const question = text(item.question);
        const answer = text(item.answer);
        const cloze = text(item.cloze) || (type === "cloze" ? question : "");

        if (type === "cloze" || (cloze !== "" && question === "")) {
            const hasMarker = new RegExp(CLOZE_MARKER.source).test(cloze);
            if (hasMarker && cloze.length <= MAX_TEXT_LENGTH) {
                out.push({ kind: "cloze", front: cloze, back: "" });
            }
        } else if (question !== "" && answer !== "") {
            if (question.length <= MAX_TEXT_LENGTH && answer.length <= MAX_TEXT_LENGTH) {
                out.push({ kind: "basic", front: question, back: answer });
            }
        }
    }
    return out;
}

/** Key used to recognise "the same card": the question, normalised. */
export function cardKey(card: GeneratedCard): string {
    return normalizeText(
        card.kind === "cloze" ? card.front.replace(CLOZE_MARKER, "$1") : card.front,
    );
}

/**
 * Questions that already exist in a note, so suggestions can be flagged as duplicates.
 * Understands single-line cards (`question :: answer`), multi-line cards (question lines, a lone
 * separator line, answer lines) and cloze lines (`==term==`).
 */
export function existingCardKeys(note: string, syntax: CardSyntax): Set<string> {
    const keys = new Set<string>();
    const lines = note.replace(/\r\n/g, "\n").split("\n");
    const add = (raw: string) => {
        const key = normalizeText(stripMarkdown(raw));
        if (key) keys.add(key);
    };

    lines.forEach((line, i) => {
        const trimmed = line.trim();
        if (syntax.singleLineSeparator && trimmed.includes(syntax.singleLineSeparator)) {
            add(trimmed.split(syntax.singleLineSeparator)[0]);
        } else if (trimmed.includes("==")) {
            add(trimmed);
        }
        if (syntax.multilineSeparator && trimmed === syntax.multilineSeparator) {
            const question: string[] = [];
            for (let j = i - 1; j >= 0 && lines[j].trim() !== ""; j--) question.unshift(lines[j]);
            add(question.join(" "));
        }
    });
    return keys;
}

/**
 * Validates and annotates suggestions: drops cards whose answer repeats the question and later
 * copies of the same question; flags oversized cards and cards that already exist in the note.
 */
export function prepareCards(cards: GeneratedCard[], existing: Set<string>): PreparedCard[] {
    const seen = new Set<string>();
    const out: PreparedCard[] = [];

    for (const card of cards) {
        const key = cardKey(card);
        if (key === "" || seen.has(key)) continue;
        if (card.kind === "basic" && normalizeText(card.back) === key) continue;
        seen.add(key);

        const warnings: CardWarning[] = [];
        if (card.kind === "basic") {
            if (card.front.length > LONG_QUESTION) warnings.push("long-question");
            if (card.back.length > LONG_ANSWER) warnings.push("long-answer");
        } else if ((card.front.match(CLOZE_MARKER) ?? []).length > MAX_CLOZE_PARTS) {
            warnings.push("many-cloze");
        }
        out.push({ card, warnings, duplicate: existing.has(key) });
    }
    return out;
}

/** Applies the user's cloze pattern ("==[123;;]answer[;;hint]==") to one hidden term. */
export function applyClozePattern(pattern: string, term: string): string {
    let literal = "";
    let i = 0;
    while (i < pattern.length) {
        const ch = pattern[i];
        if (ch === "\\") {
            while (pattern[i] === "\\") i++;
            if (i < pattern.length) literal += pattern[i++];
        } else if (ch === "[") {
            // optional number / hint block: not needed for a plain deletion
            i++;
            while (i < pattern.length && pattern[i] !== "]") {
                if (pattern[i] === "\\") while (pattern[i] === "\\") i++;
                i++;
            }
            i++;
        } else {
            literal += ch;
            i++;
        }
    }
    if (!literal.includes("answer")) literal = "==answer==";
    return literal.replace("answer", () => term);
}

/** One card as it should appear in a note. */
export function formatCard(card: GeneratedCard, syntax: CardSyntax): string {
    if (card.kind === "cloze") {
        return card.front.replace(CLOZE_MARKER, (_m, term: string) =>
            applyClozePattern(syntax.clozePattern, term.trim()),
        );
    }

    const front = card.front.trim();
    const back = card.back.trim();
    const separators = [syntax.singleLineSeparator, syntax.singleLineReversedSeparator].filter(
        (s) => s.length > 0,
    );
    const needsMultiline =
        /\n/.test(front) ||
        /\n/.test(back) ||
        separators.some((s) => front.includes(s) || back.includes(s));

    return needsMultiline
        ? `${front}\n${syntax.multilineSeparator}\n${back}`
        : `${front} ${syntax.singleLineSeparator} ${back}`;
}

/** Text to append to a note: an optional flashcard tag, then the cards, one per paragraph. */
export function buildInsertBlock(formatted: string[], tag: string | null): string {
    const parts = [...(tag ? [tag] : []), ...formatted];
    return `\n\n${parts.join("\n\n")}\n`;
}
