import {
    AnkiNoteDraft,
    AnkiNoteKind,
    FIELD_OBSIDIAN_ID,
    FIELD_SYNC_HASH,
    MembershipConflict,
    RemoteNote,
    SyncProblem,
} from "src/anki/anki-types";
import { msg } from "src/lang/messages/translate";

export interface PlannedUpdate {
    noteId: number;
    cardIds: number[];
    draft: AnkiNoteDraft;
    fieldsChanged: boolean;
    tagsChanged: boolean;
    deckChanged: boolean;
    /** Tags to write: existing remote tags plus any missing managed ones (user tags are kept). */
    mergedTags: string[];
}

export interface SyncPlan {
    create: AnkiNoteDraft[];
    update: PlannedUpdate[];
    /** Anki notes whose Obsidian card is gone AND deletion is enabled. */
    remove: RemoteNote[];
    /**
     * Anki notes whose card TYPE changed in Obsidian (e.g. basic -> cloze). Anki cannot convert
     * them in place, so they are deleted first and the draft (in `create`) is added fresh.
     * Review history of the old note is lost.
     */
    replace: RemoteNote[];
    /** Anki notes whose Obsidian card is gone but which are kept (deletion disabled/blocked). */
    orphans: RemoteNote[];
    /**
     * Leftover per-deck copies (`<id>::deckN`) whose base card is still synced: typical after
     * switching to "one note, decks as tags" mode. They are in `orphans`, or in `remove` when
     * `cleanMigrationDuplicates` is on.
     */
    migrationDuplicates: RemoteNote[];
    /** Cards whose deck or deck tags differ between Anki and Obsidian (report only). */
    membership: MembershipConflict[];
    unchanged: number;
    problems: SyncProblem[];
}

export interface PlanOptions {
    deleteOrphans: boolean;
    /** Expected Anki note type name for each kind; a mismatch means the card type changed. */
    modelNames: Record<AnkiNoteKind, string>;
    /** Delete migration duplicates automatically, even when deleteOrphans is off. */
    cleanMigrationDuplicates?: boolean;
}

export function planSync(
    drafts: AnkiNoteDraft[],
    remoteNotes: RemoteNote[],
    options: PlanOptions,
): SyncPlan {
    const plan: SyncPlan = {
        create: [],
        update: [],
        remove: [],
        replace: [],
        orphans: [],
        migrationDuplicates: [],
        membership: [],
        unchanged: 0,
        problems: [],
    };

    // ---- remote index (first note wins on duplicates) ----
    const remoteById = new Map<string, RemoteNote>();
    for (const note of remoteNotes) {
        const id = note.fields[FIELD_OBSIDIAN_ID];
        if (!id) continue;
        if (remoteById.has(id)) {
            plan.problems.push({
                kind: "duplicate-remote",
                message: msg("ANKI_PROBLEM_DUPLICATE_REMOTE", { id, noteId: note.noteId }),
                obsidianId: id,
            });
            continue;
        }
        remoteById.set(id, note);
    }

    // ---- local duplicates: skip every copy, they are ambiguous ----
    const localCount = new Map<string, number>();
    for (const d of drafts) {
        if (d.obsidianId) localCount.set(d.obsidianId, (localCount.get(d.obsidianId) ?? 0) + 1);
    }
    const ambiguous = new Set([...localCount.entries()].filter(([, n]) => n > 1).map(([id]) => id));
    for (const id of ambiguous) {
        plan.problems.push({
            kind: "duplicate-id",
            message: msg("ANKI_PROBLEM_DUPLICATE_ID", { id, count: localCount.get(id) ?? 0 }),
            obsidianId: id,
        });
    }

    // ---- classify local drafts ----
    const seenLocal = new Set<string>();
    for (const draft of drafts) {
        const id = draft.obsidianId;
        if (id && ambiguous.has(id)) continue;
        if (id) seenLocal.add(id);

        const remote = id ? remoteById.get(id) : undefined;
        if (!remote) {
            plan.create.push(draft);
            continue;
        }

        if (remote.modelName !== options.modelNames[draft.kind]) {
            plan.replace.push(remote);
            plan.create.push(draft);
            continue;
        }

        const fieldsChanged = remote.fields[FIELD_SYNC_HASH] !== draft.syncHash;
        const missingTags = draft.tags.filter((t) => !remote.tags.includes(t));
        const tagsChanged = missingTags.length > 0;
        const deckChanged = remote.deckName !== null && remote.deckName !== draft.deckName;

        const isDeckTag = (t: string) => /(^|::)deck::/.test(t);
        const wanted = new Set(draft.tags.filter(isDeckTag));
        const extraDeckTags = remote.tags.filter((t) => isDeckTag(t) && !wanted.has(t));
        if (deckChanged || extraDeckTags.length > 0) {
            plan.membership.push({
                obsidianId: draft.obsidianId ?? "",
                noteId: remote.noteId,
                sourcePath: draft.sourcePath,
                lineNo: draft.lineNo,
                obsidianDeck: draft.deckName,
                ankiDeck: remote.deckName,
                extraDeckTags,
            });
        }

        if (!fieldsChanged && !tagsChanged && !deckChanged) {
            plan.unchanged++;
            continue;
        }

        plan.update.push({
            noteId: remote.noteId,
            cardIds: remote.cardIds,
            draft,
            fieldsChanged,
            tagsChanged,
            deckChanged,
            mergedTags: [...remote.tags, ...missingTags],
        });
    }

    // ---- remote notes without a local counterpart ----
    let orphaned = [...remoteById.entries()]
        .filter(([id]) => !seenLocal.has(id) && !ambiguous.has(id))
        .map(([, note]) => note);

    const baseOf = (n: RemoteNote): string | null =>
        /^(.*)::deck\d+$/.exec(n.fields[FIELD_OBSIDIAN_ID] ?? "")?.[1] ?? null;
    plan.migrationDuplicates = orphaned.filter((n) => {
        const base = baseOf(n);
        return base !== null && seenLocal.has(base);
    });
    if (options.cleanMigrationDuplicates && drafts.length > 0) {
        plan.remove.push(...plan.migrationDuplicates);
        const gone = new Set(plan.migrationDuplicates);
        orphaned = orphaned.filter((n) => !gone.has(n));
    }

    if (orphaned.length > 0) {
        if (options.deleteOrphans && drafts.length === 0) {
            // A scan that finds nothing is far more likely to be a misconfiguration than
            // "the user deleted every card"; never wipe Anki in that case.
            plan.orphans.push(...orphaned);
            plan.problems.push({
                kind: "empty-scan-delete-blocked",
                message: msg("ANKI_PROBLEM_EMPTY_SCAN", { count: orphaned.length }),
            });
        } else if (options.deleteOrphans) {
            plan.remove.push(...orphaned);
        } else {
            plan.orphans.push(...orphaned);
        }
    }

    return plan;
}

export function summarizePlan(plan: SyncPlan): string {
    const parts = [
        msg("ANKI_SUMMARY_CREATE", { n: plan.create.length }),
        msg("ANKI_SUMMARY_UPDATE", { n: plan.update.length }),
        msg("ANKI_SUMMARY_UNCHANGED", { n: plan.unchanged }),
    ];
    if (plan.replace.length > 0)
        parts.push(msg("ANKI_SUMMARY_REPLACE", { n: plan.replace.length }));
    if (plan.remove.length > 0) parts.push(msg("ANKI_SUMMARY_DELETE", { n: plan.remove.length }));
    if (plan.orphans.length > 0)
        parts.push(msg("ANKI_SUMMARY_ORPHANS", { n: plan.orphans.length }));
    if (plan.problems.length > 0)
        parts.push(msg("ANKI_SUMMARY_PROBLEMS", { n: plan.problems.length }));
    return parts.join(", ");
}
