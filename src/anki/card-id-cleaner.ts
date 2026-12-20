import { App, Notice, TFile } from "obsidian";

import { OSR_ID_PREFIX } from "src/anki/obsidian-id";
import { msg } from "src/lang/messages/translate";

const ID = `\\^${OSR_ID_PREFIX}[a-z0-9]{4,}`;
const ID_ALONE_ON_LINE = new RegExp(`^[ \\t]*${ID}[ \\t]*\\r?\\n`, "gm");
const ID_AT_LINE_END = new RegExp(`[ \\t]*${ID}[ \\t]*$`, "gm");

/** Removes the plugin's `^sr-id-…` block ids from text; returns the new text and how many went. */
export function stripCardIds(text: string): { text: string; removed: number } {
    let removed = 0;
    const count = (m: string) => {
        removed++;
        return m;
    };
    // an id alone on its line: drop the whole line
    let out = text.replace(ID_ALONE_ON_LINE, (m) => {
        count(m);
        return "";
    });
    // an id after the card text: drop just the id (and the space before it)
    out = out.replace(ID_AT_LINE_END, (m) => {
        count(m);
        return "";
    });
    return { text: out, removed };
}

/** Removes the card ids of one note. Anki notes that used them become orphans on the next sync. */
export async function removeCardIdsFromFile(app: App, file: TFile): Promise<number> {
    let removed = 0;
    await app.vault.process(file, (data) => {
        const res = stripCardIds(data);
        removed = res.removed;
        return res.text;
    });
    return removed;
}

export async function removeCardIdsFromVault(app: App): Promise<number> {
    let total = 0;
    for (const file of app.vault.getMarkdownFiles()) {
        const text = await app.vault.cachedRead(file);
        if (!text.includes(`^${OSR_ID_PREFIX}`)) continue;
        total += await removeCardIdsFromFile(app, file);
    }
    new Notice(msg("ANKI_CARDIDS_DONE", { n: total }), 8000);
    return total;
}
