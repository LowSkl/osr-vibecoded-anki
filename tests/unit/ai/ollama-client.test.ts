import {
    extractJson,
    OllamaClient,
    OllamaError,
    OllamaRequest,
    OllamaResponse,
} from "src/ai/ollama-client";

const reply = (content: string, status = 200): OllamaResponse => ({
    status,
    text: JSON.stringify({ message: { role: "assistant", content } }),
});

class FakeOllama {
    requests: OllamaRequest[] = [];
    constructor(
        private readonly responder: (
            r: OllamaRequest,
            n: number,
        ) => OllamaResponse | Promise<OllamaResponse>,
    ) {}
    transport = async (r: OllamaRequest): Promise<OllamaResponse> => {
        this.requests.push(r);
        return this.responder(r, this.requests.length);
    };
}

const client = (fake: FakeOllama, over: Record<string, unknown> = {}) =>
    new OllamaClient(fake.transport, { baseUrl: "http://localhost:11434/", model: "m1", ...over });

describe("OllamaClient.chatJson", () => {
    test("sends model, messages, schema, no streaming and the requested context size", async () => {
        const fake = new FakeOllama(() => reply('{"ok":true}'));
        const schema = { type: "object" };
        const result = await client(fake, { numCtx: 4096, temperature: 0.5 }).chatJson(
            "SYS",
            "USER",
            schema,
        );

        expect(result).toEqual({ ok: true });
        expect(fake.requests).toHaveLength(1);
        expect(fake.requests[0].url).toBe("http://localhost:11434/api/chat");
        expect(fake.requests[0].method).toBe("POST");
        const body = JSON.parse(fake.requests[0].body);
        expect(body.model).toBe("m1");
        expect(body.stream).toBe(false);
        expect(body.format).toEqual(schema);
        expect(body.messages).toEqual([
            { role: "system", content: "SYS" },
            { role: "user", content: "USER" },
        ]);
        expect(body.options).toEqual({ temperature: 0.5, ["num_ctx"]: 4096 });
    });

    test("defaults: low temperature and an 8k context", async () => {
        const fake = new FakeOllama(() => reply("{}"));
        await client(fake).chatJson("s", "u", {});
        expect(JSON.parse(fake.requests[0].body).options).toEqual({
            temperature: 0.2,
            ["num_ctx"]: 8192,
        });
    });

    test("an old server that rejects the schema is retried once with plain json mode", async () => {
        const fake = new FakeOllama((_r, n) =>
            n === 1
                ? { status: 400, text: '{"error":"invalid format: expected \\"json\\""}' }
                : reply('{"a":1}'),
        );
        expect(await client(fake).chatJson("s", "u", { type: "object" })).toEqual({ a: 1 });
        expect(fake.requests).toHaveLength(2);
        expect(JSON.parse(fake.requests[1].body).format).toBe("json");
    });

    test("a second format rejection is reported as an HTTP error", async () => {
        const fake = new FakeOllama(() => ({ status: 400, text: '{"error":"bad format"}' }));
        await expect(client(fake).chatJson("s", "u", {})).rejects.toThrow("HTTP 400: bad format");
        expect(fake.requests).toHaveLength(2);
    });

    test("other HTTP errors are reported with Ollama's own message", async () => {
        const fake = new FakeOllama(() => ({
            status: 404,
            text: '{"error":"model \'m1\' not found"}',
        }));
        await expect(client(fake).chatJson("s", "u", {})).rejects.toThrow("model 'm1' not found");
        const raw = new FakeOllama(() => ({ status: 500, text: "boom" }));
        await expect(client(raw).chatJson("s", "u", {})).rejects.toThrow("HTTP 500: boom");
    });

    test("an unreachable server gives a helpful error", async () => {
        const down = new OllamaClient(
            async () => {
                throw new Error("ECONNREFUSED");
            },
            { baseUrl: "http://x:1", model: "m" },
        );
        let err: unknown = null;
        try {
            await down.chatJson("s", "u", {});
        } catch (e) {
            err = e;
        }
        expect(err instanceof OllamaError && err.kind).toBe("unreachable");
        expect((err as Error).message).toContain("http://x:1");
        expect((err as Error).message).toContain("ECONNREFUSED");
    });

    test("waiting is bounded by a timeout", async () => {
        const slow = new FakeOllama(() => new Promise<OllamaResponse>(() => undefined));
        let err: unknown = null;
        try {
            await client(slow, { timeoutMs: 20 }).chatJson("s", "u", {});
        } catch (e) {
            err = e;
        }
        expect(err instanceof OllamaError && err.kind).toBe("timeout");
    });

    test("a broken envelope or an unreadable reply is a bad-json error", async () => {
        const noEnvelope = new FakeOllama(() => ({ status: 200, text: "<html>" }));
        await expect(client(noEnvelope).chatJson("s", "u", {})).rejects.toThrow("valid JSON");
        const prose = new FakeOllama(() => reply("I cannot do that"));
        await expect(client(prose).chatJson("s", "u", {})).rejects.toThrow("valid JSON");
        const missing = new FakeOllama(() => ({ status: 200, text: "{}" }));
        await expect(client(missing).chatJson("s", "u", {})).rejects.toThrow("valid JSON");
    });
});

describe("OllamaClient.listModels", () => {
    test("returns sorted model names via GET /api/tags", async () => {
        const fake = new FakeOllama(() => ({
            status: 200,
            text: JSON.stringify({
                models: [{ name: "qwen2.5:7b" }, { name: "llama3.1:8b" }, {}, null],
            }),
        }));
        expect(await client(fake).listModels()).toEqual(["llama3.1:8b", "qwen2.5:7b"]);
        expect(fake.requests[0].method).toBe("GET");
        expect(fake.requests[0].url).toBe("http://localhost:11434/api/tags");
    });

    test("no models key means an empty list; an empty base URL falls back to the default", async () => {
        const fake = new FakeOllama(() => ({ status: 200, text: "{}" }));
        const c = new OllamaClient(fake.transport, { baseUrl: "  ", model: "" });
        expect(await c.listModels()).toEqual([]);
        expect(fake.requests[0].url).toBe("http://127.0.0.1:11434/api/tags");
    });
});

describe("extractJson", () => {
    test("plain, fenced, and surrounded by prose", () => {
        expect(extractJson('{"a":1}')).toEqual({ a: 1 });
        expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
        expect(extractJson('Sure! Here you go:\n{"a":[1,2]}\nHope it helps.')).toEqual({
            a: [1, 2],
        });
        expect(extractJson('Here: [{"a":1}] done')).toEqual([{ a: 1 }]);
    });

    test("garbage throws", () => {
        expect(() => extractJson("no json here")).toThrow("valid JSON");
        expect(() => extractJson("")).toThrow("valid JSON");
        expect(() => extractJson("{broken")).toThrow("valid JSON");
    });
});
