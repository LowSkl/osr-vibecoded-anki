import { RemoteNote } from "src/anki/anki-types";
import { msg } from "src/lang/messages/translate";

/**
 * Minimal, typed client for AnkiConnect (https://git.sr.ht/~foosoft/anki-connect).
 *
 * The HTTP layer is injected. Inside Obsidian pass a transport built on `requestUrl`
 * (it bypasses CORS, which a plain `fetch` from `app://obsidian.md` would not).
 */

export interface HttpResponse {
    status: number;
    text: string;
}

export type HttpTransport = (url: string, body: string) => Promise<HttpResponse>;

export class AnkiConnectError extends Error {
    constructor(
        message: string,
        public readonly action?: string,
    ) {
        super(message);
        this.name = "AnkiConnectError";
    }
}

/** Anki is not running, AnkiConnect is not installed, or the URL/port is wrong. */
export class AnkiUnreachableError extends AnkiConnectError {
    constructor(message: string) {
        super(message);
        this.name = "AnkiUnreachableError";
    }
}

export const DEFAULT_ANKI_CONNECT_URL = "http://127.0.0.1:8765";
export const ANKI_CONNECT_API_VERSION = 6;

export interface AnkiConnectOptions {
    url?: string;
    apiKey?: string;
}

export interface AnkiModelTemplate {
    Name: string;
    Front: string;
    Back: string;
}

export interface AnkiCreateModelParams {
    modelName: string;
    inOrderFields: string[];
    css: string;
    isCloze: boolean;
    cardTemplates: AnkiModelTemplate[];
}

export interface AnkiAddNoteParams {
    deckName: string;
    modelName: string;
    fields: Record<string, string>;
    tags: string[];
    options?: { allowDuplicate?: boolean; duplicateScope?: string };
}

interface RawNoteInfo {
    noteId: number;
    modelName: string;
    tags: string[];
    fields: Record<string, { value: string; order: number }>;
    cards: number[];
}

interface RawCardInfo {
    cardId: number;
    deckName: string;
    ord: number;
    note: number;
}

/** One row of Anki's revlog as returned by `getReviewsOfCards`. */
export interface RawRevlogEntry {
    /** Review time, epoch milliseconds (also the primary key of the revlog row). */
    id: number;
    /** 1-4; 0 for manual reschedules. */
    ease: number;
    /** 0 learn, 1 review, 2 relearn, 3 filtered/cram, 4 manual. */
    type: number;
}

export interface CardInfo {
    cardId: number;
    deckName: string;
    ord: number;
    noteId: number;
}

export class AnkiConnectClient {
    private readonly url: string;
    private readonly apiKey: string | undefined;

    constructor(
        private readonly transport: HttpTransport,
        options: AnkiConnectOptions = {},
    ) {
        this.url = options.url?.trim() || DEFAULT_ANKI_CONNECT_URL;
        this.apiKey = options.apiKey?.trim() || undefined;
    }

    /** Low level call. Throws AnkiConnectError / AnkiUnreachableError. */
    async invoke<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
        const payload: Record<string, unknown> = {
            action,
            version: ANKI_CONNECT_API_VERSION,
            params,
        };
        if (this.apiKey) payload.key = this.apiKey;

        let response: HttpResponse;
        try {
            response = await this.transport(this.url, JSON.stringify(payload));
        } catch (e) {
            throw new AnkiUnreachableError(
                msg("ANKI_ERR_UNREACHABLE", { url: this.url, reason: errorMessage(e) }),
            );
        }

        if (response.status < 200 || response.status >= 300) {
            throw new AnkiConnectError(msg("ANKI_ERR_HTTP", { status: response.status }), action);
        }

        let parsed: unknown;
        try {
            parsed = JSON.parse(response.text);
        } catch {
            throw new AnkiConnectError(msg("ANKI_ERR_NON_JSON"), action);
        }

        if (
            typeof parsed !== "object" ||
            parsed === null ||
            !("error" in parsed) ||
            !("result" in parsed)
        ) {
            throw new AnkiConnectError(msg("ANKI_ERR_BAD_SHAPE"), action);
        }

        const { error, result } = parsed as { error: unknown; result: T };
        if (error !== null && error !== undefined) {
            throw new AnkiConnectError(String(error), action);
        }
        return result;
    }

    getVersion(): Promise<number> {
        return this.invoke<number>("version");
    }

    deckNames(): Promise<string[]> {
        return this.invoke<string[]>("deckNames");
    }

    async createDeck(deck: string): Promise<void> {
        await this.invoke<number>("createDeck", { deck });
    }

    modelNames(): Promise<string[]> {
        return this.invoke<string[]>("modelNames");
    }

    modelFieldNames(modelName: string): Promise<string[]> {
        return this.invoke<string[]>("modelFieldNames", { modelName });
    }

    async createModel(params: AnkiCreateModelParams): Promise<void> {
        await this.invoke<unknown>("createModel", { ...params });
    }

    findNotes(query: string): Promise<number[]> {
        return this.invoke<number[]>("findNotes", { query });
    }

    /** Fetches notes in chunks and normalises AnkiConnect's field format. */
    async notesInfo(noteIds: number[], chunkSize = 200): Promise<Omit<RemoteNote, "deckName">[]> {
        const result: Omit<RemoteNote, "deckName">[] = [];
        for (const chunk of chunked(noteIds, chunkSize)) {
            const raw = await this.invoke<RawNoteInfo[]>("notesInfo", { notes: chunk });
            for (const info of raw) {
                // AnkiConnect returns {} for ids that no longer exist.
                if (!info || typeof info.noteId !== "number") continue;
                const fields: Record<string, string> = {};
                for (const [name, f] of Object.entries(info.fields ?? {})) fields[name] = f.value;
                result.push({
                    noteId: info.noteId,
                    modelName: info.modelName,
                    fields,
                    tags: info.tags ?? [],
                    cardIds: info.cards ?? [],
                });
            }
        }
        return result;
    }

    async cardsInfo(cardIds: number[], chunkSize = 500): Promise<CardInfo[]> {
        const result: CardInfo[] = [];
        for (const chunk of chunked(cardIds, chunkSize)) {
            const raw = await this.invoke<RawCardInfo[]>("cardsInfo", { cards: chunk });
            for (const info of raw) {
                // AnkiConnect returns {} for ids that no longer exist.
                if (info && typeof info.cardId === "number") {
                    result.push({
                        cardId: info.cardId,
                        deckName: info.deckName,
                        ord: info.ord,
                        noteId: info.note,
                    });
                }
            }
        }
        return result;
    }

    /** Returns a cardId -> deckName map. */
    async cardDecks(cardIds: number[], chunkSize = 500): Promise<Map<number, string>> {
        const infos = await this.cardsInfo(cardIds, chunkSize);
        return new Map(infos.map((i) => [i.cardId, i.deckName]));
    }

    /** Full review history of the given cards, keyed by card id. */
    async getReviewsOfCards(
        cardIds: number[],
        chunkSize = 200,
    ): Promise<Map<number, RawRevlogEntry[]>> {
        const result = new Map<number, RawRevlogEntry[]>();
        for (const chunk of chunked(cardIds, chunkSize)) {
            const raw = await this.invoke<Record<string, RawRevlogEntry[]>>("getReviewsOfCards", {
                cards: chunk,
            });
            for (const [cardId, entries] of Object.entries(raw ?? {})) {
                result.set(Number(cardId), entries ?? []);
            }
        }
        return result;
    }

    /**
     * Answers cards in Anki "now" (ease 1-4). Returns one boolean per answer. The review is
     * stamped with the current time; AnkiConnect cannot back-date it.
     */
    answerCards(answers: { cardId: number; ease: number }[]): Promise<boolean[]> {
        return this.invoke<boolean[]>("answerCards", { answers });
    }

    /** Returns one id per input note; null where Anki refused the note. */
    addNote(note: AnkiAddNoteParams): Promise<number | null> {
        return this.invoke<number | null>("addNote", { note });
    }

    addNotes(notes: AnkiAddNoteParams[]): Promise<(number | null)[]> {
        return this.invoke<(number | null)[]>("addNotes", { notes });
    }

    async updateNoteFields(id: number, fields: Record<string, string>): Promise<void> {
        await this.invoke<unknown>("updateNoteFields", { note: { id, fields } });
    }

    async updateNoteTags(note: number, tags: string[]): Promise<void> {
        await this.invoke<unknown>("updateNoteTags", { note, tags });
    }

    async changeDeck(cards: number[], deck: string): Promise<void> {
        await this.invoke<unknown>("changeDeck", { cards, deck });
    }

    async deleteNotes(notes: number[]): Promise<void> {
        await this.invoke<unknown>("deleteNotes", { notes });
    }

    async getTags(): Promise<string[]> {
        return await this.invoke<string[]>("getTags", {});
    }

    /** Drops tags from Anki's tag list that no note uses any more. */
    async clearUnusedTags(): Promise<void> {
        await this.invoke<unknown>("clearUnusedTags", {});
    }

    /** `tags` is a space-separated list. */
    async removeTags(noteIds: number[], tags: string): Promise<void> {
        await this.invoke<unknown>("removeTags", { notes: noteIds, tags });
    }

    /** Opens Anki's card browser with a search query (e.g. `nid:123`). */
    async guiBrowse(query: string): Promise<void> {
        await this.invoke<unknown>("guiBrowse", { query });
    }

    /** `dataBase64` is the file content, base64 encoded. */
    async storeMediaFile(filename: string, dataBase64: string): Promise<void> {
        await this.invoke<unknown>("storeMediaFile", { filename, data: dataBase64 });
    }
}

export function chunked<T>(items: readonly T[], size: number): T[][] {
    if (size < 1) throw new Error("chunk size must be >= 1");
    const out: T[][] = [];
    for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
    return out;
}

function errorMessage(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
}
