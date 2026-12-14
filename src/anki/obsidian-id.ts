/**
 * Stable identifiers that link an Obsidian flashcard to its Anki note.
 *
 * The id lives in the note as an Obsidian block id (`... ^sr-id-k3j9x0ab`). This matches
 * the convention planned in src/data/data-store/README.md. The very same id is stored in
 * the `ObsidianID` field of the Anki note, so Anki itself is the lookup table and the plugin
 * needs no separate mapping file.
 */

export const OSR_ID_PREFIX = "sr-id-";
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 10;

/** `random` must return a number in [0, 1); injectable for tests. */
export function generateObsidianId(random: () => number = Math.random): string {
    let suffix = "";
    for (let i = 0; i < ID_LENGTH; i++) {
        suffix += ID_ALPHABET[Math.floor(random() * ID_ALPHABET.length)];
    }
    return OSR_ID_PREFIX + suffix;
}

export function isOsrId(id: string): boolean {
    return new RegExp(`^${OSR_ID_PREFIX}[a-z0-9]{4,}$`).test(id);
}

/** "^abc" -> "abc" (null / empty -> null) */
export function stripCaret(blockId: string | null | undefined): string | null {
    if (!blockId) return null;
    const stripped = blockId.startsWith("^") ? blockId.slice(1) : blockId;
    return stripped.length > 0 ? stripped : null;
}

/**
 * Decides which id represents a question.
 *
 *  - our own `^sr-id-…`             -> used as is (vault-unique)
 *  - any other user block id        -> an id derived from path + block id. Block ids are only
 *                                      unique per note, so the path is mixed in. Moving or
 *                                      renaming the note changes it; the sync then reports the
 *                                      old Anki note as an orphan rather than losing data.
 *  - no block id                    -> null (the caller generates a new one and writes it)
 */
export function resolveQuestionId(notePath: string, blockId: string | null): string | null {
    const id = stripCaret(blockId);
    if (id === null) return null;
    if (isOsrId(id)) return id;
    return `ext-${hash53(notePath).toString(36)}-${id}`;
}

/** cyrb53 – small, fast, good-enough non-cryptographic 53 bit hash. */
export function hash53(str: string, seed = 0): number {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

export function hashToString(str: string): string {
    return hash53(str).toString(36);
}

/** Derived Anki identity for the same Obsidian card placed in an extra deck (index > 0). */
export function deckSyncId(obsidianId: string, deckIndex: number): string {
    return deckIndex === 0 ? obsidianId : `${obsidianId}::deck${deckIndex}`;
}
