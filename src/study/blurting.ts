import { msg } from "src/lang/messages/translate";
import { stripMarkdown, tokenize } from "src/study/text-utils";

/**
 * Blurting: the learner writes down everything they remember about a note, WITHOUT looking at it;
 * the note is then compared against that recall to expose what was forgotten.
 *
 * The comparison is keyword based (it cannot judge meaning), so it is deliberately presented as
 * a mirror to look into, not as a grade. Paraphrases are partly caught by crude stemming.
 */

/** How well the note was recalled, in plain words. */
export type BlurtLevel = "excellent" | "good" | "partial" | "weak";

/** A piece of a note line: a key word the learner wrote, one they did not, or anything else. */
export interface BlurtSegment {
    text: string;
    status: "recalled" | "missing" | "other";
}

export interface BlurtUnitResult {
    /** One line / sentence of the note, as plain text. */
    text: string;
    /** The same text cut into pieces, so it can be shown with recalled/missing words coloured. */
    segments: BlurtSegment[];
    /** Share of this unit's key terms found in the recall, 0..1. */
    coverage: number;
    /** Key terms of the unit that were not recalled (original wording). */
    missingTerms: string[];
}

export interface BlurtResult {
    /** Share of the note's key terms that appear in the recall, 0..1. */
    coverage: number;
    totalTerms: number;
    recalledTerms: number;
    units: BlurtUnitResult[];
    /** Units with less than half of their terms recalled, in note order. */
    missed: BlurtUnitResult[];
    /** Words the learner wrote that occur nowhere in the note: possible mistakes, or paraphrases. */
    unknownTerms: string[];
    /** null when the note has no analysable content. */
    level: BlurtLevel | null;
}

export const STEM_LENGTH = 5;
export const MISSED_BELOW = 0.5;
const MIN_TERM_LENGTH = 3;
const MAX_UNITS = 400;
const MAX_MISSING_TERMS = 8;
const MAX_UNKNOWN_TERMS = 25;

const STOPWORDS = new Set(
    // English
    (
        "the and for are but not you all any can had her was one our out has have his how its may new now old see two " +
        "who did get let put say she too use that this with from they will would there their what when which been were " +
        "than then them these those into over such only also some very just more most much many each other about after " +
        // Russian
        "это как так что или для при без над под все всё его её они она оно мне нам вам вас них том тем чем уже еще ещё " +
        "был была были было быть есть нет мой моя мои наш наша наши ваш ваша ваши этот эта эти эту того этого тоже " +
        "если когда чтобы потому который которая которые которое также только можно нужно очень между после перед через " +
        "где куда там тут здесь они их ним ней ему ней мы вы ты"
    ).split(" "),
);

/** Crude language-agnostic stemming: long words are cut to a common prefix. */
export function stem(word: string): string {
    return word.length > STEM_LENGTH + 1 ? word.slice(0, STEM_LENGTH) : word;
}

interface Term {
    stem: string;
    /** original (normalised, lower-case) word, for display */
    word: string;
}

function termsOf(text: string): Term[] {
    const out: Term[] = [];
    for (const word of tokenize(text)) {
        if (STOPWORDS.has(word)) continue;
        if (word.length < MIN_TERM_LENGTH && !/^\d+$/.test(word)) continue;
        out.push({ stem: stem(word), word });
    }
    return out;
}

/** Cuts a note line into words and the text between them, marking each key word. */
function markUp(unit: string, recalledStems: Set<string>): BlurtSegment[] {
    const out: BlurtSegment[] = [];
    const push = (text: string, status: BlurtSegment["status"]) => {
        const last = out[out.length - 1];
        if (last && last.status === status) last.text += text;
        else out.push({ text, status });
    };

    for (const match of unit.matchAll(/[\p{L}\p{N}'’]+|[^\p{L}\p{N}'’]+/gu)) {
        const piece = match[0];
        const terms = /[\p{L}\p{N}]/u.test(piece) ? termsOf(piece) : [];
        if (terms.length !== 1)
            push(piece, "other"); // filler word, punctuation, spacing
        else push(piece, recalledStems.has(terms[0].stem) ? "recalled" : "missing");
    }
    return out;
}

/** Splits a note into the lines / sentences that carry its content. */
export function noteToUnits(noteMarkdown: string): string[] {
    let text = noteMarkdown.replace(/\r\n/g, "\n");
    text = text.replace(/^---\n[\s\S]*?\n---[ \t]*(\n|$)/, ""); // frontmatter
    text = stripMarkdown(text);
    text = text.replace(/(^|\s)#[\p{L}\p{N}_/-]+/gu, "$1"); // #tags
    text = text.replace(/:{2,3}/g, " "); // flashcard separators
    text = text.replace(/^\??\?$/gm, ""); // lone multi-line card separators

    const units: string[] = [];
    const seen = new Set<string>();
    for (const line of text.split("\n")) {
        const sentences = line.split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}])/u);
        for (const raw of sentences) {
            const unit = raw.trim();
            if (unit.length === 0 || seen.has(unit)) continue;
            if (termsOf(unit).length === 0) continue;
            seen.add(unit);
            units.push(unit);
            if (units.length >= MAX_UNITS) return units;
        }
    }
    return units;
}

export function analyzeBlurt(noteMarkdown: string, recall: string): BlurtResult {
    const recalled = new Set(termsOf(recall).map((t) => t.stem));

    const units: BlurtUnitResult[] = [];
    const noteStems = new Set<string>();
    let totalTerms = 0;
    let recalledTerms = 0;

    for (const text of noteToUnits(noteMarkdown)) {
        // unique terms per unit, remembering the first wording seen
        const byStem = new Map<string, string>();
        for (const t of termsOf(text)) if (!byStem.has(t.stem)) byStem.set(t.stem, t.word);

        let hit = 0;
        const missing: string[] = [];
        for (const [s, word] of byStem) {
            noteStems.add(s);
            if (recalled.has(s)) hit++;
            else missing.push(word);
        }
        totalTerms += byStem.size;
        recalledTerms += hit;
        units.push({
            text,
            segments: markUp(text, recalled),
            coverage: byStem.size === 0 ? 0 : hit / byStem.size,
            missingTerms: missing.slice(0, MAX_MISSING_TERMS),
        });
    }

    const unknown: string[] = [];
    const seenUnknown = new Set<string>();
    for (const t of termsOf(recall)) {
        if (t.word.length < 4 || noteStems.has(t.stem) || seenUnknown.has(t.stem)) continue;
        seenUnknown.add(t.stem);
        unknown.push(t.word);
        if (unknown.length >= MAX_UNKNOWN_TERMS) break;
    }

    const coverage = totalTerms === 0 ? 0 : recalledTerms / totalTerms;
    return {
        coverage,
        totalTerms,
        recalledTerms,
        units,
        missed: units.filter((u) => u.coverage < MISSED_BELOW),
        unknownTerms: unknown,
        level: totalTerms === 0 ? null : levelFor(coverage),
    };
}

export function levelFor(coverage: number): BlurtLevel {
    if (coverage >= 0.9) return "excellent";
    if (coverage >= 0.7) return "good";
    if (coverage >= 0.4) return "partial";
    return "weak";
}

export type CalibrationVerdict = "overconfident" | "underconfident" | "calibrated";

export interface Calibration {
    /** predicted - actual, in percentage points */
    gap: number;
    predicted: number;
    actual: number;
    verdict: CalibrationVerdict;
}

/** How far the learner's own forecast was from what they actually recalled. */
export function calibrate(
    predictedPercent: number | null,
    actualCoverage: number,
): Calibration | null {
    if (predictedPercent === null || !Number.isFinite(predictedPercent)) return null;
    const predicted = Math.min(100, Math.max(0, Math.round(predictedPercent)));
    const actual = Math.round(actualCoverage * 100);
    const gap = predicted - actual;
    return {
        gap,
        predicted,
        actual,
        verdict: gap > 15 ? "overconfident" : gap < -15 ? "underconfident" : "calibrated",
    };
}

/** Markdown checklist of what was missed, ready to paste into a note. */
export function formatGapsAsChecklist(result: BlurtResult, title: string): string {
    if (result.missed.length === 0) return "";
    const lines = result.missed.map((u) => {
        const hint =
            u.missingTerms.length > 0
                ? ` _(${msg("STUDY_BLURT_CHECKLIST_MISSING", { terms: u.missingTerms.join(", ") })})_`
                : "";
        return `- [ ] ${u.text}${hint}`;
    });
    return [`## ${title}`, "", ...lines, ""].join("\n");
}
