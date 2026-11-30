import {
    AnkiConnectClient,
    AnkiConnectError,
    AnkiUnreachableError,
    chunked,
    DEFAULT_ANKI_CONNECT_URL,
} from "src/anki/anki-connect-client";

import { FakeAnki } from "./fake-anki";

describe("AnkiConnectClient", () => {
    test("sends action, version, params and api key", async () => {
        let seen: any = null;
        let seenUrl = "";
        const client = new AnkiConnectClient(
            async (url, body) => {
                seenUrl = url;
                seen = JSON.parse(body);
                return { status: 200, text: JSON.stringify({ result: 6, error: null }) };
            },
            { apiKey: " secret " },
        );
        expect(await client.getVersion()).toBe(6);
        expect(seenUrl).toBe(DEFAULT_ANKI_CONNECT_URL);
        expect(seen).toEqual({ action: "version", version: 6, params: {}, key: "secret" });
    });

    test("custom url and no key by default", async () => {
        let seen: any = null;
        let url = "";
        const client = new AnkiConnectClient(
            async (u, body) => {
                url = u;
                seen = JSON.parse(body);
                return { status: 200, text: JSON.stringify({ result: [], error: null }) };
            },
            { url: "http://localhost:9999" },
        );
        await client.deckNames();
        expect(url).toBe("http://localhost:9999");
        expect("key" in seen).toBe(false);
    });

    test("transport failure becomes AnkiUnreachableError with a helpful message", async () => {
        const client = new AnkiConnectClient(async () => {
            throw new Error("ECONNREFUSED");
        });
        let err: any = null;
        try {
            await client.getVersion();
        } catch (e) {
            err = e;
        }
        expect(err instanceof AnkiUnreachableError).toBe(true);
        expect(err.message).toContain("Is Anki running");
        expect(err.message).toContain("ECONNREFUSED");
    });

    test("non-2xx, bad json, bad shape and api errors", async () => {
        const make = (status: number, text: string) =>
            new AnkiConnectClient(async () => ({ status, text }));
        await expect(make(500, "").getVersion()).rejects.toThrow("HTTP 500");
        await expect(make(200, "not json").getVersion()).rejects.toThrow("non-JSON");
        await expect(make(200, "[]").getVersion()).rejects.toThrow("Unexpected");
        await expect(make(200, '{"result":1}').getVersion()).rejects.toThrow("Unexpected");
        await expect(make(200, "null").getVersion()).rejects.toThrow("Unexpected");
        await expect(make(200, '{"result":null,"error":"boom"}').getVersion()).rejects.toThrow(
            "boom",
        );
    });

    test("errors carry the action name", async () => {
        const client = new AnkiConnectClient(async () => ({
            status: 200,
            text: '{"result":null,"error":"x"}',
        }));
        let err: any = null;
        try {
            await client.deckNames();
        } catch (e) {
            err = e;
        }
        expect(err instanceof AnkiConnectError).toBe(true);
        expect(err.action).toBe("deckNames");
    });

    test("notesInfo normalises fields, skips empty entries and chunks requests", async () => {
        const fake = new FakeAnki();
        fake.decks.add("D");
        const client = new AnkiConnectClient(fake.transport);
        const ids = await client.addNotes(
            [1, 2, 3].map((i) => ({
                deckName: "D",
                modelName: "M",
                fields: { Front: `f${i}` },
                tags: ["t"],
            })),
        );
        const infos = await client.notesInfo([...ids, 424242], 2);
        expect(infos).toHaveLength(3);
        expect(infos[0].fields).toEqual({ Front: "f1" });
        expect(fake.calls.filter((c) => c === "notesInfo")).toHaveLength(2);
    });

    test("cardDecks maps card ids to deck names", async () => {
        const fake = new FakeAnki();
        fake.decks.add("D");
        const client = new AnkiConnectClient(fake.transport);
        const [id] = await client.addNotes([
            { deckName: "D", modelName: "M", fields: {}, tags: [] },
        ]);
        const map = await client.cardDecks([id * 10]);
        expect(map.get(id * 10)).toBe("D");
    });

    test("thin wrappers hit the right actions", async () => {
        const fake = new FakeAnki();
        const client = new AnkiConnectClient(fake.transport);
        await client.createDeck("X");
        await client.createModel({
            modelName: "M",
            inOrderFields: ["A"],
            css: "",
            isCloze: false,
            cardTemplates: [],
        });
        expect(await client.modelNames()).toEqual(["M"]);
        expect(await client.modelFieldNames("M")).toEqual(["A"]);
        await client.storeMediaFile("a.png", "QQ==");
        expect(fake.media.get("a.png")).toBe("QQ==");
        expect(await client.findNotes('"note:M"')).toEqual([]);
    });
});

describe("chunked", () => {
    test("splits and validates", () => {
        expect(chunked([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
        expect(chunked([], 3)).toEqual([]);
        expect(() => chunked([1], 0)).toThrow("chunk size");
    });
});
