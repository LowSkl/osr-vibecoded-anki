import { HttpTransport } from "src/anki/anki-connect-client";

interface FakeNote {
    id: number;
    modelName: string;
    fields: Record<string, string>;
    tags: string[];
    cards: number[];
    /** ordinal of each entry of `cards` */
    ords: number[];
    deck: string;
}

export interface FakeRevlogEntry {
    id: number;
    usn: number;
    ease: number;
    ivl: number;
    lastIvl: number;
    factor: number;
    time: number;
    type: number;
}

/** In-memory stand-in for AnkiConnect, implementing just the actions the plugin uses. */
export class FakeAnki {
    notes = new Map<number, FakeNote>();
    decks = new Set<string>(["Default"]);
    models = new Map<string, string[]>();
    media = new Map<string, string>();
    calls: string[] = [];
    version = 6;
    failActions = new Set<string>();
    refuseNotesWithText: string | null = null;
    /** cardId -> revlog rows, like Anki's revlog table */
    revlog = new Map<number, FakeRevlogEntry[]>();
    /** Cards for which answerCards returns false. */
    unanswerableCards = new Set<number>();
    /** Current time of the fake collection; revlog ids are derived from it. */
    clock = 1_700_000_000_000;
    private nextId = 1000;
    private lastRevId = 0;

    /** Simulates the user answering a card inside Anki. Returns the revlog id. */
    reviewInAnki(cardId: number, ease: number, type = 1): number {
        this.clock += 1000;
        return this.addRevlog(cardId, ease, type, this.clock);
    }

    private addRevlog(cardId: number, ease: number, type: number, at: number): number {
        const id = Math.max(at, this.lastRevId + 1);
        this.lastRevId = id;
        const rows = this.revlog.get(cardId) ?? [];
        rows.push({ id, usn: -1, ease, ivl: 1, lastIvl: 0, factor: 2500, time: 1000, type });
        this.revlog.set(cardId, rows);
        return id;
    }

    private cardLayout(modelName: string, fields: Record<string, string>): number[] {
        if (modelName.includes("reversed")) return [0, 1];
        if (modelName.endsWith("Cloze")) {
            const nums = [...String(fields["Text"] ?? "").matchAll(/\{\{c(\d+)::/g)].map(
                (m) => parseInt(m[1], 10) - 1,
            );
            return [...new Set(nums)].sort((a, b) => a - b);
        }
        return [0];
    }

    transport: HttpTransport = async (_url, body) => {
        const req = JSON.parse(body);
        this.calls.push(req.action);
        if (this.failActions.has(req.action)) {
            return {
                status: 200,
                text: JSON.stringify({ result: null, error: `forced failure of ${req.action}` }),
            };
        }
        try {
            const result = this.handle(req.action, req.params ?? {});
            return { status: 200, text: JSON.stringify({ result, error: null }) };
        } catch (e) {
            return {
                status: 200,
                text: JSON.stringify({ result: null, error: (e as Error).message }),
            };
        }
    };

    private handle(action: string, p: any): unknown {
        switch (action) {
            case "version":
                return this.version;
            case "deckNames":
                return [...this.decks];
            case "createDeck":
                this.decks.add(p.deck);
                return 1;
            case "modelNames":
                return [...this.models.keys()];
            case "modelFieldNames":
                return this.models.get(p.modelName);
            case "createModel":
                this.models.set(p.modelName, p.inOrderFields);
                return {};
            case "findNotes": {
                const names = [...String(p.query).matchAll(/"note:([^"]+)"/g)].map((m) => m[1]);
                return [...this.notes.values()]
                    .filter((n) => names.includes(n.modelName))
                    .map((n) => n.id);
            }
            case "notesInfo":
                return p.notes.map((id: number) => {
                    const n = this.notes.get(id);
                    if (!n) return {};
                    const fields: any = {};
                    Object.entries(n.fields).forEach(
                        ([k, v], order) => (fields[k] = { value: v, order }),
                    );
                    return {
                        noteId: n.id,
                        modelName: n.modelName,
                        tags: n.tags,
                        fields,
                        cards: n.cards,
                    };
                });
            case "cardsInfo":
                return p.cards.map((cid: number) => {
                    const n = [...this.notes.values()].find((x) => x.cards.includes(cid));
                    return {
                        cardId: cid,
                        deckName: n.deck,
                        ord: n.ords[n.cards.indexOf(cid)],
                        note: n.id,
                    };
                });
            case "addNotes":
                return p.notes.map((n: any) => {
                    if (
                        this.refuseNotesWithText &&
                        JSON.stringify(n.fields).includes(this.refuseNotesWithText)
                    )
                        return null;
                    if (!this.decks.has(n.deckName))
                        throw new Error(`deck was not found: ${n.deckName}`);
                    const id = this.nextId++;
                    const ords = this.cardLayout(n.modelName, n.fields);
                    this.notes.set(id, {
                        id,
                        modelName: n.modelName,
                        fields: { ...n.fields },
                        tags: [...n.tags],
                        cards: ords.map((o) => id * 10 + o),
                        ords,
                        deck: n.deckName,
                    });
                    return id;
                });
            case "updateNoteFields": {
                const n = this.notes.get(p.note.id);
                if (!n) throw new Error("note not found");
                Object.assign(n.fields, p.note.fields);
                return null;
            }
            case "updateNoteTags":
                this.notes.get(p.note).tags = [...p.tags];
                return null;
            case "changeDeck":
                for (const n of this.notes.values())
                    if (n.cards.some((c) => p.cards.includes(c))) n.deck = p.deck;
                return null;
            case "deleteNotes":
                p.notes.forEach((id: number) => this.notes.delete(id));
                return null;
            case "getReviewsOfCards": {
                const out: Record<string, FakeRevlogEntry[]> = {};
                for (const cid of p.cards) out[String(cid)] = [...(this.revlog.get(cid) ?? [])];
                return out;
            }
            case "answerCards":
                return p.answers.map((a: { cardId: number; ease: number }) => {
                    const exists = [...this.notes.values()].some((n) => n.cards.includes(a.cardId));
                    if (!exists || this.unanswerableCards.has(a.cardId)) return false;
                    this.clock += 1000;
                    this.addRevlog(a.cardId, a.ease, 1, this.clock);
                    return true;
                });
            case "storeMediaFile":
                this.media.set(p.filename, p.data);
                return p.filename;
            default:
                throw new Error(`unsupported action: ${action}`);
        }
    }
}
