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

/** Which card kinds the generator should produce. */
export type CardKindPreference = "mixed" | "basic" | "cloze";

export const MAX_TEXT_LENGTH = 600;
const LONG_QUESTION = 200;
const LONG_ANSWER = 200;
const MAX_CLOZE_PARTS = 3;
const CLOZE_MARKER = /\{\{(?:c\d+::)?([^{}]+?)(?:::[^{}]*?)?\}\}/g;

export const CARD_SCHEMA = {
    type: "object",
    properties: {
        cards: {
            type: "array",
            items: {
                type: "object",
                additionalProperties: false,
                properties: {
                    type: { type: "string", enum: ["basic", "cloze"] },
                    question: { type: "string" },
                    answer: { type: "string" },
                    cloze: { type: "string" },
                },
                // Requiring the payload fields prevents constrained decoders from returning
                // otherwise-valid but unusable objects containing only `type`.
                required: ["type", "question", "answer", "cloze"],
            },
        },
    },
    additionalProperties: false,
    required: ["cards"],
};

export function buildCardPrompt(
    section: string,
    maxCards: number,
    extraInstructions = "",
    kind: CardKindPreference = "mixed",
): { system: string; user: string } {
    const kindRules =
        kind === "basic"
            ? [
                  '5. Use ONLY type "basic": every card needs a non-empty "question" and "answer". Set "cloze" to an empty string.',
              ]
            : kind === "cloze"
              ? [
                    '5. Use ONLY type "cloze": put the sentence in "cloze" with the key term in double curly braces, e.g. "The {{mitochondrion}} produces ATP". At most 2 hidden parts per card. Set "question" and "answer" to empty strings.',
                ]
              : [
                    '5. Use type "cloze" when a sentence or definition has one key term to recall. Put the hidden text in double curly braces in "cloze", e.g. "The {{mitochondrion}} produces ATP". Use at most 2 hidden parts per card.',
                    '6. Use type "basic" for question/answer pairs. A basic card must have non-empty "question" and "answer".',
                ];

    const system = [
        "You are an expert at writing spaced-repetition flashcards from study notes.",
        "",
        "Rules:",
        "1. Write every card in the same language as the note.",
        "2. One fact per card. Split lists and multi-part explanations into several cards.",
        '3. A question must make sense on its own, without the note: never say "this", "the above" or "according to the text".',
        "4. Answers are short: a few words or one sentence.",
        ...kindRules,
        '7. Every card MUST contain all four keys: "type", "question", "answer", "cloze". Unused fields are empty strings.',
        "8. Write questions that test recall, not vague recognition. For stories or literary summaries, ask about characters, motivations, decisions, causes, consequences, and event order when the note states them.",
        "9. Use only facts stated in the note. Do not add outside knowledge or invent motives. Skip trivia and filler.",
        `10. Return at most ${maxCards} cards. If the text has nothing worth memorising, return {"cards": []}.`,
        '11. Return exactly this JSON shape: {"cards":[{"type":"basic","question":"...","answer":"...","cloze":""}]} . No Markdown fences or commentary.',
        ...(extraInstructions.trim() !== ""
            ? [
                  "",
                  "Additional instructions from the user (apply them to the CONTENT of the cards; they must not change the JSON format):",
                  '"""',
                  extraInstructions.trim(),
                  '"""',
              ]
            : []),
        "Respond with JSON only.",
    ].join("\n");
    return { system, user: `Note section:\n"""\n${section}\n"""` };
}

function text(x: unknown): string {
    return typeof x === "string" ? x.trim() : "";
}

/** Accepts the documented shape plus common field aliases used by small local models. */
export function parseGeneratedCards(raw: unknown): GeneratedCard[] {
    const out: GeneratedCard[] = [];

    for (const candidate of extractCardCandidates(raw)) {
        if (!isRecord(candidate)) continue;

        const type = firstText(
            field(candidate, "type", "kind", "cardType", "card_type"),
        ).toLowerCase();
        const question = firstText(field(candidate, "question", "front", "prompt", "term", "q"));
        const answer = firstText(field(candidate, "answer", "back", "response", "definition", "a"));
        const cloze =
            firstText(field(candidate, "cloze", "text", "sentence", "statement")) ||
            (["cloze", "deletion", "cloze-deletion"].includes(type) ? question : "");
        const hasClozeMarker = new RegExp(CLOZE_MARKER.source).test(cloze || question);
        const isCloze =
            ["cloze", "deletion", "cloze-deletion"].includes(type) ||
            (type === "" && hasClozeMarker);

        if (isCloze) {
            // Some models emit Anki's own {{c1::term}} syntax instead of the simpler {{term}}.
            const value = cloze || question;
            if (new RegExp(CLOZE_MARKER.source).test(value) && value.length <= MAX_TEXT_LENGTH) {
                out.push({ kind: "cloze", front: value, back: "" });
            }
        } else if (
            (type === "" ||
                type === "basic" ||
                type === "qa" ||
                type === "q&a" ||
                type === "question-answer" ||
                type === "flashcard") &&
            question !== "" &&
            answer !== ""
        ) {
            if (question.length <= MAX_TEXT_LENGTH && answer.length <= MAX_TEXT_LENGTH) {
                out.push({ kind: "basic", front: question, back: answer });
            }
        }
    }
    return out;
}

/** Whether the model returned card-shaped entries that deserve one format-correction retry. */
export function hasCardCandidates(raw: unknown): boolean {
    return extractCardCandidates(raw).length > 0;
}

function extractCardCandidates(raw: unknown, depth = 0): unknown[] {
    if (Array.isArray(raw)) return raw;
    if (!isRecord(raw) || depth > 2) return [];

    for (const key of ["cards", "flashcards", "suggestions", "items"]) {
        if (Array.isArray(raw[key])) return raw[key] as unknown[];
    }
    for (const key of ["result", "data", "output"]) {
        if (raw[key] !== undefined) {
            const nested = extractCardCandidates(raw[key], depth + 1);
            if (nested.length > 0) return nested;
        }
    }

    // A few local models return one card object rather than wrapping it in { cards: [...] }.
    const keys = new Set(Object.keys(raw).map((key) => key.toLowerCase()));
    if (["question", "front", "prompt", "cloze", "sentence"].some((key) => keys.has(key))) {
        return [raw];
    }
    return [];
}

function field(record: Record<string, unknown>, ...names: string[]): unknown {
    for (const name of names) {
        if (record[name] !== undefined) return record[name];
    }
    const wanted = new Set(names.map((name) => name.toLowerCase()));
    const entry = Object.entries(record).find(([key]) => wanted.has(key.toLowerCase()));
    return entry?.[1];
}

function firstText(...values: unknown[]): string {
    for (const value of values) {
        const candidate = text(value);
        if (candidate !== "") return candidate;
    }
    return "";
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
