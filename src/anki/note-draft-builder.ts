import { CLOZE_EXTRA_FIELD, contentFieldNames } from "src/anki/anki-models";
import { AnkiMediaRef, AnkiNoteDraft, AnkiNoteKind, FIELD_SOURCE } from "src/anki/anki-types";
import { convertToAnkiCloze } from "src/anki/cloze-converter";
import { escapeHtml, markdownToAnkiHtml } from "src/anki/markdown-to-anki-html";
import { hashToString } from "src/anki/obsidian-id";
import { msg } from "src/lang/messages/translate";
import { hoistClozeOutOfMath, usesHighlightClozes } from "src/utils/cloze-math";

/** Plain data describing one Obsidian question; the Obsidian-coupled adapter fills it in. */
export interface QuestionInput {
    obsidianId: string | null;
    type: AnkiNoteKind;
    /** basic / reversed */
    front?: string;
    back?: string;
    /** cloze: the raw question text, still containing the plugin's cloze markers */
    clozeText?: string;
    clozePatterns?: string[];
    /** Deck path from the flashcard tag / folder, e.g. ["flashcards", "science", "physics"] */
    topicPath: string[];
    notePath: string;
    noteBasename: string;
    lineNo: number;
    /** obsidian://open?... link back to the note */
    sourceUri?: string;
    /** heading chain above the question */
    context?: string[];
    /** Extra Anki tags (all flashcards topics in tags mode). */
    extraTags?: string[];
}

export interface DraftOptions {
    rootDeck: string;
    /** First path segments that are only the flashcard marker (e.g. "flashcards") and are dropped. */
    stripRootTags: string[];
    tagPrefix: string;
    includeContext: boolean;
}

export type DraftResult =
    | { ok: true; draft: AnkiNoteDraft }
    | { ok: false; reason: "empty-card" | "unsupported-cloze"; detail: string };

export function buildDraft(input: QuestionInput, options: DraftOptions): DraftResult {
    const media: AnkiMediaRef[] = [];
    const fields: Record<string, string> = {};
    let cardOrds: Array<number | null> | null = input.type === "reversed" ? [0, 1] : [0];

    const convert = (md: string): string => {
        const r = markdownToAnkiHtml(md);
        media.push(...r.media);
        return r.html;
    };

    if (input.type === "cloze") {
        const patterns = input.clozePatterns ?? [];
        const raw = usesHighlightClozes(patterns)
            ? hoistClozeOutOfMath(input.clozeText ?? "")
            : (input.clozeText ?? "");
        const result = convertToAnkiCloze(raw, patterns);
        if (result.ok === false) {
            return {
                ok: false,
                reason: result.reason === "no-cloze" ? "empty-card" : "unsupported-cloze",
                detail: describeClozeFailure(result.reason),
            };
        }
        // ClozeCraft creates card positions in sequence-number order, and Anki's cloze ordinal
        // is the same number minus one. The converter marks missing explicit numbers as null.
        cardOrds = result.cardOrds;
        fields["Text"] = convert(result.text);
        if (!clozeIsWellFormed(fields["Text"])) {
            return {
                ok: false,
                reason: "unsupported-cloze",
                detail: msg("ANKI_CLOZE_MATH_OVERLAP"),
            };
        }
        fields[CLOZE_EXTRA_FIELD] = "";
    } else {
        const front = (input.front ?? "").trim();
        const back = (input.back ?? "").trim();
        if (front === "" || back === "") {
            return { ok: false, reason: "empty-card", detail: msg("ANKI_CLOZE_EMPTY_SIDE") };
        }
        fields["Front"] = convert(front);
        fields["Back"] = convert(back);
    }

    fields[FIELD_SOURCE] = buildSourceHtml(input, options.includeContext);

    const ordered = contentFieldNames(input.type).map((name) => fields[name] ?? "");
    const tags = [...buildTags(input.noteBasename, options.tagPrefix), ...(input.extraTags ?? [])];
    const syncHash = hashToString(JSON.stringify([input.type, ordered, tags]));

    return {
        ok: true,
        draft: {
            obsidianId: input.obsidianId,
            kind: input.type,
            deckName: deckNameFromTopicPath(
                input.topicPath,
                options.rootDeck,
                options.stripRootTags,
            ),
            fields,
            tags,
            media: dedupeMedia(media),
            syncHash,
            cardOrds,
            sourcePath: input.notePath,
            lineNo: input.lineNo,
        },
    };
}

/**
 * Anki does not end a cloze at a `}}` that sits inside a MathJax span (`\\( … \\)`), so a cloze
 * boundary that lands inside a formula (typically `==$x==$` instead of `==$x$==`) leaves the cloze
 * open and Anki refuses the note with "unknown reason". Detect that before sending.
 */
export function clozeIsWellFormed(html: string): boolean {
    let open = 0;
    let inMath = false;
    for (let i = 0; i < html.length;) {
        if (html.startsWith("\\(", i) || html.startsWith("\\[", i)) {
            inMath = true;
            i += 2;
        } else if (html.startsWith("\\)", i) || html.startsWith("\\]", i)) {
            inMath = false;
            i += 2;
        } else if (!inMath && /^\{\{c\d+::/.test(html.slice(i, i + 12))) {
            open++;
            i += html.slice(i).indexOf("::") + 2;
        } else if (!inMath && open > 0 && html.startsWith("}}", i)) {
            open--;
            i += 2;
        } else {
            i++;
        }
    }
    return open === 0 && !inMath;
}

function describeClozeFailure(reason: string): string {
    switch (reason) {
        case "no-cloze":
            return msg("ANKI_CLOZE_NONE");
        case "unsupported-overlap":
            return msg("ANKI_CLOZE_OVERLAP");
        case "mixed-numbering":
            return msg("ANKI_CLOZE_MIXED");
        default:
            return msg("ANKI_CLOZE_BADNUM");
    }
}

function buildSourceHtml(input: QuestionInput, includeContext: boolean): string {
    const parts = [input.noteBasename];
    if (includeContext && input.context && input.context.length > 0) parts.push(...input.context);
    const label = escapeHtml(parts.join(" › "));
    if (!input.sourceUri) return label;
    return `<a href="${escapeHtml(input.sourceUri).replace(/"/g, "&quot;")}">${label}</a>`;
}

/**
 * ["flashcards","science","physics"] + root "Obsidian" -> "Obsidian::science::physics"
 * Anki uses "::" as the sub-deck separator.
 */
export function deckNameFromTopicPath(
    path: string[],
    rootDeck: string,
    stripRootTags: string[],
): string {
    const segments = [...path];
    if (segments.length > 0 && stripRootTags.includes(segments[0])) segments.shift();
    const clean = [rootDeck, ...segments].map(sanitizeDeckSegment).filter((s) => s.length > 0);
    return clean.length > 0 ? clean.join("::") : "Obsidian";
}

function sanitizeDeckSegment(s: string): string {
    return s.replace(/["*:]/g, " ").replace(/\s+/g, " ").trim();
}

/** All flashcards topics of a card as one hierarchical Anki tag (tags mode, no duplicates). */
export function deckTag(path: string[], stripRootTags: string[]): string {
    const segments = [...path];
    if (segments.length > 0 && stripRootTags.includes(segments[0])) segments.shift();
    return segments
        .map((s) =>
            s
                .replace(/[\s:]+/g, "_")
                .replace(/["*]/g, "")
                .trim(),
        )
        .filter((s) => s.length > 0)
        .join("::");
}

/** Anki tags cannot contain spaces. */
export function buildTags(noteBasename: string, tagPrefix: string): string[] {
    const prefix = tagPrefix.trim().replace(/\s+/g, "_");
    if (prefix === "") return [];
    const note = noteBasename.trim().replace(/[\s:]+/g, "_");
    return note === "" ? [prefix] : [prefix, `${prefix}::${note}`];
}

function dedupeMedia(media: AnkiMediaRef[]): AnkiMediaRef[] {
    const seen = new Set<string>();
    return media.filter((m) => {
        const key = `${m.filename}|${m.linkTarget}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
