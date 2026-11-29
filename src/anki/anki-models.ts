import { AnkiConnectClient, AnkiCreateModelParams } from "src/anki/anki-connect-client";
import {
    AnkiNoteKind,
    FIELD_OBSIDIAN_ID,
    FIELD_SOURCE,
    FIELD_SYNC_HASH,
} from "src/anki/anki-types";

export const DEFAULT_MODEL_PREFIX = "Obsidian";

export const CLOZE_EXTRA_FIELD = "Back Extra";

/** Names of the three managed note types for a given prefix. */
export function modelNamesFor(prefix: string): Record<AnkiNoteKind, string> {
    const p = sanitizeModelPrefix(prefix);
    return {
        basic: `${p} Basic`,
        reversed: `${p} Basic (and reversed)`,
        cloze: `${p} Cloze`,
    };
}

/** Quotes would break the `note:"..."` search query, so they are not allowed. */
export function sanitizeModelPrefix(prefix: string): string {
    const cleaned = prefix.replace(/["\\*:_]/g, "").trim();
    return cleaned.length > 0 ? cleaned : DEFAULT_MODEL_PREFIX;
}

const CSS = `.card {
  font-family: arial, sans-serif;
  font-size: 20px;
  text-align: left;
  color: black;
  background-color: white;
}
.cloze { font-weight: bold; color: blue; }
.nightMode .cloze { color: lightblue; }
.card img { max-width: 100%; height: auto; }
.card pre { text-align: left; overflow-x: auto; padding: 0.5em; background: rgba(127,127,127,0.12); }
.card code { font-family: monospace; }
.card blockquote { margin-left: 0; padding-left: 0.8em; border-left: 3px solid rgba(127,127,127,0.5); }
.source { margin-top: 1.2em; font-size: 0.7em; opacity: 0.6; }
.source a { color: inherit; }`;

const SOURCE_BLOCK = `{{#${FIELD_SOURCE}}}<div class="source">{{${FIELD_SOURCE}}}</div>{{/${FIELD_SOURCE}}}`;

/** Full definition (as AnkiConnect `createModel` expects it) for each kind. */
export function buildModelDefinitions(prefix: string): Record<AnkiNoteKind, AnkiCreateModelParams> {
    const names = modelNamesFor(prefix);
    const tail = [FIELD_SOURCE, FIELD_OBSIDIAN_ID, FIELD_SYNC_HASH];

    return {
        basic: {
            modelName: names.basic,
            inOrderFields: ["Front", "Back", ...tail],
            css: CSS,
            isCloze: false,
            cardTemplates: [
                {
                    Name: "Card 1",
                    Front: "{{Front}}",
                    Back: `{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}\n${SOURCE_BLOCK}`,
                },
            ],
        },
        reversed: {
            modelName: names.reversed,
            inOrderFields: ["Front", "Back", ...tail],
            css: CSS,
            isCloze: false,
            cardTemplates: [
                {
                    Name: "Card 1",
                    Front: "{{Front}}",
                    Back: `{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}\n${SOURCE_BLOCK}`,
                },
                {
                    Name: "Card 2",
                    Front: "{{Back}}",
                    Back: `{{FrontSide}}\n\n<hr id=answer>\n\n{{Front}}\n${SOURCE_BLOCK}`,
                },
            ],
        },
        cloze: {
            modelName: names.cloze,
            inOrderFields: ["Text", CLOZE_EXTRA_FIELD, ...tail],
            css: CSS,
            isCloze: true,
            cardTemplates: [
                {
                    Name: "Cloze",
                    Front: "{{cloze:Text}}",
                    Back: `{{cloze:Text}}<br>\n{{${CLOZE_EXTRA_FIELD}}}\n${SOURCE_BLOCK}`,
                },
            ],
        },
    };
}

/** The content fields (those the user sees) for each kind, in order. */
export function contentFieldNames(kind: AnkiNoteKind): string[] {
    return kind === "cloze"
        ? ["Text", CLOZE_EXTRA_FIELD, FIELD_SOURCE]
        : ["Front", "Back", FIELD_SOURCE];
}

/**
 * Makes sure all three managed note types exist and carry the bookkeeping fields.
 * Existing models are never modified; if one is missing a required field we fail loudly
 * instead of guessing, because silently skipping would break the id mapping.
 */
export async function ensureModels(
    client: AnkiConnectClient,
    prefix: string,
    kinds: AnkiNoteKind[] = ["basic", "reversed", "cloze"],
): Promise<void> {
    const defs = buildModelDefinitions(prefix);
    const existing = new Set(await client.modelNames());

    for (const kind of kinds) {
        const def = defs[kind];
        if (!existing.has(def.modelName)) {
            await client.createModel(def);
            continue;
        }
        const fields = await client.modelFieldNames(def.modelName);
        const missing = def.inOrderFields.filter((f) => !fields.includes(f));
        if (missing.length > 0) {
            throw new Error(
                `Anki note type "${def.modelName}" exists but is missing field(s): ${missing.join(", ")}. ` +
                    `Rename or delete it in Anki (or change the model prefix in the plugin settings).`,
            );
        }
    }
}
