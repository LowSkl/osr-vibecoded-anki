import { OllamaRequest, OllamaResponse } from "src/ai/ollama-client";
import { OpenAiCompatClient } from "src/ai/openai-client";

function client(responder: (req: OllamaRequest, n: number) => OllamaResponse) {
    let n = 0;
    const seen: OllamaRequest[] = [];
    const c = new OpenAiCompatClient(
        async (req) => {
            seen.push(req);
            return responder(req, ++n);
        },
        { baseUrl: "http://x/v1/", apiKey: "K", model: "auto" },
    );
    return { c, seen };
}
const ok = (content: string): OllamaResponse => ({
    status: 200,
    text: JSON.stringify({ choices: [{ message: { content } }] }),
});

describe("OpenAiCompatClient", () => {
    test("sends bearer key, non-streaming, to /chat/completions and parses content", async () => {
        const { c, seen } = client(() => ok('{"cards":[]}'));
        const out = await c.chatJson("s", "u", {});
        expect(out).toEqual({ cards: [] });
        expect(seen[0].url).toBe("http://x/v1/chat/completions");
        expect(seen[0].headers?.Authorization).toBe("Bearer K");
        const body = JSON.parse(seen[0].body ?? "{}");
        expect(body.stream).toBe(false);
        expect(body.model).toBe("auto");
    });
    test("retries without response_format on 400", async () => {
        const { c, seen } = client((_r, n) =>
            n === 1
                ? { status: 400, text: '{"error":{"message":"response_format unsupported"}}' }
                : ok('{"a":1}'),
        );
        expect(await c.chatJson("s", "u", {})).toEqual({ a: 1 });
        expect(seen.length).toBe(2);
        expect(JSON.parse(seen[1].body ?? "{}").response_format).toBeUndefined();
    });
    test("listModels reads data ids", async () => {
        const { c } = client(() => ({
            status: 200,
            text: JSON.stringify({ data: [{ id: "b" }, { id: "a" }] }),
        }));
        expect(await c.listModels()).toEqual(["a", "b"]);
    });
});
