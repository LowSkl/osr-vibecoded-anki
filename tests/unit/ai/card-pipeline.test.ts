import { CardSyntax } from "src/ai/card-generation";
import { generateCardsFromNote, JsonChat, PipelineOptions } from "src/ai/card-pipeline";
import { OllamaError } from "src/ai/ollama-client";

const SYNTAX: CardSyntax = {
    singleLineSeparator: "::",
    singleLineReversedSeparator: ":::",
    multilineSeparator: "?",
    clozePattern: "==answer==",
};
const OPTIONS: PipelineOptions = {
    maxCharsPerChunk: 60,
    maxChunks: 3,
    maxCardsPerChunk: 5,
    syntax: SYNTAX,
};
const NOTE =
    "# One\nFirst section text here.\n# Two\nSecond section text here.\n# Three\nThird section text here.\n# Four\nFourth section text here.";

class FakeChat implements JsonChat {
    prompts: string[] = [];
    constructor(private readonly responder: (n: number, user: string) => unknown) {}
    async chatJson(_system: string, user: string): Promise<unknown> {
        this.prompts.push(user);
        return this.responder(this.prompts.length, user);
    }
}

describe("generateCardsFromNote", () => {
    test("asks once per part and collects the cards", async () => {
        const chat = new FakeChat((n) => ({
            cards: [{ type: "basic", question: `Question ${n}?`, answer: "yes" }],
        }));
        const result = await generateCardsFromNote(chat, NOTE, OPTIONS);
        expect(chat.prompts).toHaveLength(3);
        expect(result.cards.map((c) => c.card.front)).toEqual([
            "Question 1?",
            "Question 2?",
            "Question 3?",
        ]);
        expect(result.processed).toBe(3);
        expect(result.unreadableParts).toBe(0);
    });

    test("notes longer than maxChunks are truncated and say so", async () => {
        const chat = new FakeChat(() => ({ cards: [] }));
        const result = await generateCardsFromNote(chat, NOTE, OPTIONS);
        expect(result.truncated).toBe(true);
        const all = await generateCardsFromNote(new FakeChat(() => ({ cards: [] })), NOTE, {
            ...OPTIONS,
            maxChunks: 10,
        });
        expect(all.truncated).toBe(false);
    });

    test("an unreadable reply is retried once before the part is skipped", async () => {
        const chat = new FakeChat((n) => {
            if (n === 2) throw new OllamaError("not json", "bad-json");
            return { cards: [{ type: "basic", question: `Q${n}?`, answer: "a" }] };
        });
        const result = await generateCardsFromNote(chat, NOTE, OPTIONS);
        expect(result.unreadableParts).toBe(0);
        expect(result.cards).toHaveLength(3);
        expect(result.processed).toBe(3);
        expect(chat.prompts).toHaveLength(4);
    });

    test("a card-shaped but unusable response is retried with corrective instructions", async () => {
        const chat = new FakeChat((n) =>
            n === 1
                ? { cards: [{ type: "basic", question: "", answer: "" }] }
                : {
                      cards: [
                          { type: "basic", question: "What makes ATP?", answer: "Mitochondria" },
                      ],
                  },
        );
        const result = await generateCardsFromNote(chat, NOTE, {
            ...OPTIONS,
            maxCharsPerChunk: 1000,
            maxChunks: 1,
        });
        expect(chat.prompts).toHaveLength(2);
        expect(result.cards.map((c) => c.card.front)).toEqual(["What makes ATP?"]);
    });

    test("a legitimate empty cards array is not retried", async () => {
        const chat = new FakeChat(() => ({ cards: [] }));
        const result = await generateCardsFromNote(chat, NOTE, {
            ...OPTIONS,
            maxCharsPerChunk: 1000,
            maxChunks: 1,
        });
        expect(chat.prompts).toHaveLength(1);
        expect(result.cards).toHaveLength(0);
    });

    test("a server failure aborts everything", async () => {
        const chat = new FakeChat(() => {
            throw new OllamaError("down", "unreachable");
        });
        await expect(generateCardsFromNote(chat, NOTE, OPTIONS)).rejects.toThrow("down");
        expect(chat.prompts).toHaveLength(1);
        const plain = new FakeChat(() => {
            throw new Error("weird");
        });
        await expect(generateCardsFromNote(plain, NOTE, OPTIONS)).rejects.toThrow("weird");
    });

    test("cards already in the note are flagged as duplicates", async () => {
        const note = "Capital of France :: Paris\n\n# Facts\nParis is the capital of France.";
        const chat = new FakeChat(() => ({
            cards: [
                { type: "basic", question: "Capital of France", answer: "Paris" },
                { type: "basic", question: "New one?", answer: "x" },
            ],
        }));
        const result = await generateCardsFromNote(chat, note, {
            ...OPTIONS,
            maxCharsPerChunk: 500,
        });
        expect(result.cards.map((c) => c.duplicate)).toEqual([true, false]);
    });

    test("progress is reported and cancellation stops further requests", async () => {
        const seen: string[] = [];
        let cancelled = false;
        const chat = new FakeChat((n) => {
            if (n === 1) cancelled = true;
            return { cards: [] };
        });
        const result = await generateCardsFromNote(
            chat,
            NOTE,
            OPTIONS,
            (p) => seen.push(`${p.done}/${p.total}`),
            () => cancelled,
        );
        expect(chat.prompts).toHaveLength(1);
        expect(result.processed).toBe(1);
        expect(seen[0]).toBe("0/3");
    });

    test("an empty note makes no requests", async () => {
        const chat = new FakeChat(() => ({ cards: [] }));
        const result = await generateCardsFromNote(chat, "---\na: b\n---\n", OPTIONS);
        expect(chat.prompts).toHaveLength(0);
        expect(result).toEqual({
            cards: [],
            truncated: false,
            processed: 0,
            unreadableParts: 0,
            replySample: null,
        });
    });
});
