/**
 * Shared types for the Anki sync layer.
 *
 * Everything under src/anki/ EXCEPT `anki-sync-service.ts` and `anki-report-modal.ts`
 * is deliberately free of `obsidian` imports so it can be unit tested in isolation.
 */

/** The three Anki note types the plugin manages. */
export type AnkiNoteKind = "basic" | "reversed" | "cloze";

/** Field names that exist on every managed Anki note type. */
export const FIELD_OBSIDIAN_ID = "ObsidianID";
export const FIELD_SYNC_HASH = "SyncHash";
export const FIELD_SOURCE = "Source";

/** An image (or other media file) referenced from a card. */
export interface AnkiMediaRef {
    /** File name as it will be stored in Anki's media collection. */
    filename: string;
    /** The link target as written in the note (used to resolve the vault file). */
    linkTarget: string;
}

/**
 * What one Obsidian question looks like when translated to an Anki note.
 *
 * `fields` holds ONLY the content fields. `ObsidianID` and `SyncHash` are added by the
 * sync engine, so the draft stays comparable and testable.
 */
export interface AnkiNoteDraft {
    /** Stable id stored in the note as a block id (`^sr-id-xxxx`). Null = not assigned yet. */
    obsidianId: string | null;
    kind: AnkiNoteKind;
    deckName: string;
    /** Content fields keyed by Anki field name (HTML). */
    fields: Record<string, string>;
    tags: string[];
    media: AnkiMediaRef[];
    /** Hash of everything that, if changed, requires the Anki note to be rewritten. */
    syncHash: string;
    /**
     * Anki card ordinal for each Obsidian card of the question (index aligned with
     * `question.cards`). A null entry means that this Obsidian sibling has no matching Anki card
     * (for example, an unused gap in explicit cloze numbering); null for the whole array means
     * that the mapping is unknown.
     */
    cardOrds?: Array<number | null> | null;
    sourcePath: string;
    /** Zero based line number of the question inside the note. */
    lineNo: number;
}

/** A note as it currently exists in Anki. */
export interface RemoteNote {
    noteId: number;
    modelName: string;
    fields: Record<string, string>;
    tags: string[];
    cardIds: number[];
    /** Deck of the first card, if known. */
    deckName: string | null;
}

/**
 * Anki says a card belongs somewhere else than Obsidian does. Report only: the plugin never
 * writes Anki-side membership into the vault.
 */
export interface MembershipConflict {
    obsidianId: string;
    noteId: number;
    sourcePath: string;
    lineNo: number;
    /** Deck the card is in according to Obsidian / according to Anki. */
    obsidianDeck: string;
    ankiDeck: string | null;
    /** `deck::…` tags present in Anki but not derived from Obsidian. */
    extraDeckTags: string[];
}

export interface SyncProblem {
    kind:
        | "duplicate-id"
        | "unsupported-cloze"
        | "empty-card"
        | "duplicate-remote"
        | "id-not-assignable"
        | "review-sync-failed"
        | "empty-scan-delete-blocked"
        | "note-failed"
        | "media-missing";
    message: string;
    obsidianId?: string | null;
    sourcePath?: string;
    lineNo?: number;
}

/** One Anki card, as needed for review synchronisation. */
export interface AnkiCardRef {
    cardId: number;
    obsidianId: string;
    /** Template ordinal (0 = first card of the note). */
    ord: number;
}

/** Anki ease buttons: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type AnkiGrade = 1 | 2 | 3 | 4;

/** A review taken from Anki's revlog. `id` is the review time in epoch milliseconds. */
export interface AnkiReview {
    id: number;
    cardId: number;
    grade: AnkiGrade;
}
