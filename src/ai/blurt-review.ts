import { isRecord } from "src/ai/ollama-client";

/**
 * AI feedback for a blurting session. Unlike the keyword comparison it judges meaning, so it can
 * recognise a paraphrase and spot a statement that contradicts the note. It can also be wrong,
 * which is why the UI labels it as such and the note stays the source of truth.
 */

export interface BlurtReview {
    summary: string;
    remembered: string[];
    missing: string[];
    mistakes: { said: string; correct: string }[];
}

const MAX_ITEMS = 12;
const MAX_SUMMARY = 600;

export const BLURT_REVIEW_SCHEMA = {
    type: "object",
    properties: {
        summary: { type: "string" },
        remembered: { type: "array", items: { type: "string" } },
        missing: { type: "array", items: { type: "string" } },
        mistakes: {
            type: "array",
            items: {
                type: "object",
                properties: { said: { type: "string" }, correct: { type: "string" } },
                required: ["said", "correct"],
            },
        },
    },
    required: ["summary", "remembered", "missing", "mistakes"],
};

export function buildBlurtReviewPrompt(
    note: string,
    recall: string,
): { system: string; user: string } {
    const system = [
        "You are a strict but encouraging tutor. A student tried to recall a study note from memory.",
        "Compare the STUDENT'S RECALL with the NOTE by meaning, not by exact wording.",
        "",
        "Rules:",
        "- The note is the only source of truth.",
        '- "remembered": key ideas of the note that the student expressed correctly (short phrases).',
        '- "missing": important ideas of the note that the student did not mention (short phrases, most important first, at most 8).',
        '- "mistakes": statements by the student that contradict the note, as {"said": what the student wrote, "correct": what the note says}. Do not list wording differences or things the note does not cover.',
        '- "summary": one or two sentences of overall feedback.',
        "- Write in the same language as the note.",
        "Respond with JSON only.",
    ].join("\n");
    const user = `NOTE:\n"""\n${note}\n"""\n\nSTUDENT'S RECALL:\n"""\n${recall}\n"""`;
    return { system, user };
}

function strings(x: unknown): string[] {
    if (!Array.isArray(x)) return [];
    return x
        .filter((s): s is string => typeof s === "string" && s.trim() !== "")
        .map((s) => s.trim())
        .slice(0, MAX_ITEMS);
}

/** Returns null when the reply is not an object at all; otherwise a cleaned, bounded review. */
export function parseBlurtReview(raw: unknown): BlurtReview | null {
    if (!isRecord(raw)) return null;

    const mistakes: BlurtReview["mistakes"] = [];
    if (Array.isArray(raw.mistakes)) {
        for (const m of raw.mistakes) {
            if (!isRecord(m)) continue;
            const said = typeof m.said === "string" ? m.said.trim() : "";
            const correct = typeof m.correct === "string" ? m.correct.trim() : "";
            if (said && correct) mistakes.push({ said, correct });
            if (mistakes.length >= MAX_ITEMS) break;
        }
    }

    return {
        summary: typeof raw.summary === "string" ? raw.summary.trim().slice(0, MAX_SUMMARY) : "",
        remembered: strings(raw.remembered),
        missing: strings(raw.missing),
        mistakes,
    };
}
