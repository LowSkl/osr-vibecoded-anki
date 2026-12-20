import {
    AnkiConnectClient,
    AnkiConnectError,
    AnkiUnreachableError,
    chunked,
} from "src/anki/anki-connect-client";
import { ensureModels, modelNamesFor } from "src/anki/anki-models";
import {
    AnkiMediaRef,
    AnkiNoteDraft,
    AnkiNoteKind,
    FIELD_OBSIDIAN_ID,
    FIELD_SYNC_HASH,
    RemoteNote,
    SyncProblem,
} from "src/anki/anki-types";
import { ReviewSyncReport } from "src/anki/review-sync-engine";
import { planSync, SyncPlan } from "src/anki/sync-planner";
import { msg } from "src/lang/messages/translate";

export const MIN_ANKI_CONNECT_VERSION = 6;

/** Returns the file content as base64, or null if the file cannot be found. */
export type MediaProvider = (ref: AnkiMediaRef, draft: AnkiNoteDraft) => Promise<string | null>;

export interface SyncOptions {
    modelPrefix: string;
    deleteOrphans: boolean;
    cleanMigrationDuplicates?: boolean;
    dryRun: boolean;
}

export interface SyncReport {
    dryRun: boolean;
    plan: SyncPlan;
    created: number;
    updated: number;
    deleted: number;
    mediaStored: number;
    /** Problems found while planning plus failures that happened while executing. */
    problems: SyncProblem[];
    /** Present when review syncing is enabled and succeeded. */
    reviews?: ReviewSyncReport;
    /** Whether the user enabled review syncing for this run. */
    reviewsEnabled: boolean;
    /** Set when review syncing was enabled but failed (content sync still completed). */
    reviewError?: string;
}

const ADD_CHUNK = 50;
const DELETE_CHUNK = 100;

export async function runSync(
    client: AnkiConnectClient,
    drafts: AnkiNoteDraft[],
    options: SyncOptions,
    mediaProvider: MediaProvider,
): Promise<SyncReport> {
    if (!options.dryRun && drafts.some((d) => d.obsidianId === null)) {
        throw new Error(msg("ANKI_ERR_NO_IDS"));
    }

    const version = await client.getVersion();
    if (version < MIN_ANKI_CONNECT_VERSION) {
        throw new Error(
            msg("ANKI_ERR_OLD_VERSION", { version, required: MIN_ANKI_CONNECT_VERSION }),
        );
    }

    const modelNames = modelNamesFor(options.modelPrefix);

    // Creating note types is the one write a dry run is allowed to skip: if they do not exist
    // yet there are simply no remote notes to fetch.
    const existingModels = new Set(await client.modelNames());
    const modelsExist = Object.values(modelNames).every((n) => existingModels.has(n));
    if (!options.dryRun) {
        await ensureModels(client, options.modelPrefix);
    }

    const remote = modelsExist || !options.dryRun ? await fetchRemoteNotes(client, modelNames) : [];

    const plan = planSync(drafts, remote, {
        deleteOrphans: options.deleteOrphans,
        cleanMigrationDuplicates: options.cleanMigrationDuplicates,
        modelNames,
    });

    const report: SyncReport = {
        dryRun: options.dryRun,
        plan,
        created: 0,
        updated: 0,
        deleted: 0,
        mediaStored: 0,
        problems: [...plan.problems],
        reviewsEnabled: false,
    };
    if (options.dryRun) return report;

    // ---- decks ----
    const neededDecks = new Set<string>();
    plan.create.forEach((d) => neededDecks.add(d.deckName));
    plan.update.filter((u) => u.deckChanged).forEach((u) => neededDecks.add(u.draft.deckName));
    const existingDecks = new Set(await client.deckNames());
    for (const deck of neededDecks) {
        if (!existingDecks.has(deck)) await client.createDeck(deck);
    }

    // ---- media ----
    const mediaDone = new Set<string>();
    const touched = [
        ...plan.create,
        ...plan.update.filter((u) => u.fieldsChanged).map((u) => u.draft),
    ];
    for (const draft of touched) {
        for (const ref of draft.media) {
            if (mediaDone.has(ref.filename)) continue;
            mediaDone.add(ref.filename);
            const data = await mediaProvider(ref, draft);
            if (data === null) {
                report.problems.push({
                    kind: "media-missing",
                    message: msg("ANKI_PROBLEM_MEDIA_MISSING", {
                        target: ref.linkTarget,
                        path: draft.sourcePath,
                    }),
                    sourcePath: draft.sourcePath,
                    lineNo: draft.lineNo,
                });
                continue;
            }
            await client.storeMediaFile(ref.filename, data);
            report.mediaStored++;
        }
    }

    // ---- deletions (replaced notes first, so the new note can reuse the same ObsidianID) ----
    const toDelete = [...plan.replace, ...plan.remove];
    for (const chunk of chunked(
        toDelete.map((n) => n.noteId),
        DELETE_CHUNK,
    )) {
        await client.deleteNotes(chunk);
    }
    report.deleted = plan.remove.length;

    // ---- creations ----
    for (const chunk of chunked(plan.create, ADD_CHUNK)) {
        // Anki rejects Basic notes that contain cloze markup ({{c1::…}}) with the unhelpful
        // "cannot create note for unknown reason"; catch that here and name the card instead.
        const sendable: AnkiNoteDraft[] = [];
        for (const d of chunk) {
            const clozeInBasic =
                d.kind !== "cloze" && Object.values(d.fields).some((v) => /\{\{c\d+::/i.test(v));
            if (clozeInBasic) {
                report.problems.push(noteFailed(d, msg("ANKI_PROBLEM_CLOZE_IN_BASIC")));
            } else {
                sendable.push(d);
            }
        }
        if (sendable.length === 0) continue;
        const toParams = (d: AnkiNoteDraft) => ({
            deckName: d.deckName,
            modelName: modelNames[d.kind],
            fields: withBookkeeping(d),
            tags: d.tags,
            options: { allowDuplicate: true },
        });

        let ids: (number | null)[];
        const reasons: (string | undefined)[] = [];
        try {
            ids = await client.addNotes(sendable.map(toParams));
        } catch (e) {
            if (!(e instanceof AnkiConnectError) || e instanceof AnkiUnreachableError) throw e;
            // One bad note must not sink the whole sync (newer AnkiConnect rejects the batch).
            // Retry one by one; skip notes a half-done batch already created.
            ids = [];
            for (let i = 0; i < sendable.length; i++) {
                const d = sendable[i];
                try {
                    const existing = await client.findNotes(
                        `"${FIELD_OBSIDIAN_ID}:${escapeSearch(d.obsidianId ?? "")}"`,
                    );
                    if (existing.length > 0 && d.obsidianId) {
                        ids.push(existing[0]);
                        continue;
                    }
                    ids.push(await client.addNote(toParams(d)));
                } catch (err) {
                    if (err instanceof AnkiUnreachableError) throw err;
                    ids.push(null);
                    reasons[i] = err instanceof Error ? err.message : String(err);
                }
            }
        }
        ids.forEach((id, i) => {
            if (id === null || id === undefined) {
                const reason = reasons[i];
                const text = reason
                    ? `${msg("ANKI_PROBLEM_CREATE_REFUSED")}: ${reason}${
                          /unknown reason/i.test(reason)
                              ? ` ${msg("ANKI_PROBLEM_UNKNOWN_HINT")}`
                              : ""
                      }`
                    : msg("ANKI_PROBLEM_CREATE_REFUSED");
                report.problems.push(noteFailed(sendable[i], text));
            } else {
                report.created++;
            }
        });
    }

    // ---- updates (sequential on purpose: one failing note must not hide the others) ----
    for (const u of plan.update) {
        try {
            if (u.fieldsChanged) await client.updateNoteFields(u.noteId, withBookkeeping(u.draft));
            if (u.tagsChanged) await client.updateNoteTags(u.noteId, u.mergedTags);
            if (u.deckChanged && u.cardIds.length > 0) {
                await client.changeDeck(u.cardIds, u.draft.deckName);
            }
            report.updated++;
        } catch (e) {
            report.problems.push(noteFailed(u.draft, e instanceof Error ? e.message : String(e)));
        }
    }

    return report;
}

/** Content fields plus the two bookkeeping fields every managed note carries. */
export function withBookkeeping(draft: AnkiNoteDraft): Record<string, string> {
    return {
        ...draft.fields,
        [FIELD_OBSIDIAN_ID]: draft.obsidianId ?? "",
        [FIELD_SYNC_HASH]: draft.syncHash,
    };
}

export async function fetchRemoteNotes(
    client: AnkiConnectClient,
    modelNames: Record<AnkiNoteKind, string>,
): Promise<RemoteNote[]> {
    const query =
        "(" +
        Object.values(modelNames)
            .map((n) => `"note:${n}"`)
            .join(" or ") +
        ")";
    const noteIds = await client.findNotes(query);
    if (noteIds.length === 0) return [];

    const infos = await client.notesInfo(noteIds);
    const firstCards = infos.map((n) => n.cardIds[0]).filter((c): c is number => c !== undefined);
    const decks = await client.cardDecks(firstCards);

    return infos.map((n) => ({
        ...n,
        deckName: n.cardIds.length > 0 ? (decks.get(n.cardIds[0]) ?? null) : null,
    }));
}

/** Escapes characters that are special inside a quoted Anki search term. */
function escapeSearch(s: string): string {
    return s.replace(/[\\"*_]/g, (c) => `\\${c}`);
}

function noteFailed(draft: AnkiNoteDraft, message: string): SyncProblem {
    return {
        kind: "note-failed",
        message: `${draft.sourcePath}:${draft.lineNo + 1}: ${message}`,
        obsidianId: draft.obsidianId,
        sourcePath: draft.sourcePath,
        lineNo: draft.lineNo,
    };
}
