import {
    AnkiNoteDraft,
    AnkiNoteKind,
    FIELD_OBSIDIAN_ID,
    FIELD_SYNC_HASH,
    RemoteNote,
    SyncProblem,
} from "src/anki/anki-types";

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
    unchanged: number;
    problems: SyncProblem[];
}

export interface PlanOptions {
    deleteOrphans: boolean;
    /** Expected Anki note type name for each kind; a mismatch means the card type changed. */
    modelNames: Record<AnkiNoteKind, string>;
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
                message: `Anki has more than one note with ObsidianID "${id}" (note ${note.noteId} ignored)`,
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
    const ambiguous = new Set(
        [...localCount.entries()].filter(([, n]) => n > 1).map(([id]) => id),
    );
    for (const id of ambiguous) {
        plan.problems.push({
            kind: "duplicate-id",
            message: `Block id "^${id}" is used by ${localCount.get(id)} cards. Remove the duplicates (usually from copy-pasting a card) and sync again.`,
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
    const orphaned = [...remoteById.entries()]
        .filter(([id]) => !seenLocal.has(id) && !ambiguous.has(id))
        .map(([, note]) => note);

    if (orphaned.length > 0) {
        if (options.deleteOrphans && drafts.length === 0) {
            // A scan that finds nothing is far more likely to be a misconfiguration than
            // "the user deleted every card"; never wipe Anki in that case.
            plan.orphans.push(...orphaned);
            plan.problems.push({
                kind: "empty-scan-delete-blocked",
                message: `No flashcards were found in the vault, so ${orphaned.length} Anki note(s) were NOT deleted.`,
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
        `${plan.create.length} to create`,
        `${plan.update.length} to update`,
        `${plan.unchanged} unchanged`,
    ];
    if (plan.replace.length > 0) parts.push(`${plan.replace.length} to replace (type changed)`);
    if (plan.remove.length > 0) parts.push(`${plan.remove.length} to delete`);
    if (plan.orphans.length > 0) parts.push(`${plan.orphans.length} orphaned (kept)`);
    if (plan.problems.length > 0) parts.push(`${plan.problems.length} problem(s)`);
    return parts.join(", ");
}
