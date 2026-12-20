import { msg } from "src/lang/messages/translate";

/**
 * Minimal client for a local Ollama server (https://github.com/ollama/ollama/blob/main/docs/api.md).
 *
 * The HTTP layer is injected: inside Obsidian pass a transport built on `requestUrl`, which is not
 * subject to CORS. Everything stays on the user's machine; nothing is sent anywhere else.
 */

export const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";
export const DEFAULT_NUM_CTX = 8192;
/** Local models can be slow; this only bounds how long we WAIT, it cannot abort the server. */
export const DEFAULT_TIMEOUT_MS = 180_000;

/** Ollama's own (snake_case) name of the context-window option. */
const NUM_CTX_OPTION = "num_ctx";

export interface OllamaRequest {
    url: string;
    method: "GET" | "POST";
    body?: string;
    headers?: Record<string, string>;
}

export interface OllamaResponse {
    status: number;
    text: string;
}

export type OllamaTransport = (request: OllamaRequest) => Promise<OllamaResponse>;

export type OllamaErrorKind = "unreachable" | "http" | "bad-json" | "timeout";

export class OllamaError extends Error {
    constructor(
        message: string,
        public readonly kind: OllamaErrorKind,
        public readonly status?: number,
    ) {
        super(message);
        this.name = "OllamaError";
    }
}

export interface OllamaConfig {
    baseUrl: string;
    model: string;
    /** Context window to request. Ollama's own default is small and silently truncates long input. */
    numCtx?: number;
    temperature?: number;
    timeoutMs?: number;
}

export class OllamaClient {
    private readonly baseUrl: string;

    constructor(
        private readonly transport: OllamaTransport,
        private readonly config: OllamaConfig,
    ) {
        this.baseUrl = (config.baseUrl.trim() || DEFAULT_OLLAMA_URL).replace(/\/+$/, "");
    }

    /** Names of the models installed on the server. */
    async listModels(): Promise<string[]> {
        const response = await this.send({ url: `${this.baseUrl}/api/tags`, method: "GET" });
        const parsed = parseEnvelope(response.text);
        const models = Array.isArray(parsed.models) ? parsed.models : [];
        return models
            .map((m: unknown) => (isRecord(m) && typeof m.name === "string" ? m.name : ""))
            .filter((name: string) => name.length > 0)
            .sort();
    }

    /**
     * Asks the model for a JSON answer that follows `schema` and returns it parsed (but NOT
     * validated: the caller must check the shape, models do not always obey).
     */
    async chatJson(system: string, user: string, schema: object): Promise<unknown> {
        const url = `${this.baseUrl}/api/chat`;
        const body = (format: unknown): string =>
            JSON.stringify({
                model: this.config.model,
                stream: false,
                format,
                messages: [
                    { role: "system", content: system },
                    { role: "user", content: user },
                ],
                options: {
                    temperature: this.config.temperature ?? 0.2,
                    [NUM_CTX_OPTION]: this.config.numCtx ?? DEFAULT_NUM_CTX,
                },
            });

        // Servers older than structured outputs reject a schema with a 400 about "format";
        // plain "json" mode still works there, so retry once before giving up.
        let response = await this.send({ url, method: "POST", body: body(schema) }, true);
        if (response.status === 400) {
            response = await this.send({ url, method: "POST", body: body("json") });
        }

        const envelope = parseEnvelope(response.text);
        const message = isRecord(envelope.message) ? envelope.message : null;
        const content = message && typeof message.content === "string" ? message.content : "";
        return extractJson(content);
    }

    private async send(
        request: OllamaRequest,
        tolerateFormatError = false,
    ): Promise<OllamaResponse> {
        const timeoutMs = this.config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<never>((_resolve, reject) => {
            timer = setTimeout(
                () =>
                    reject(
                        new OllamaError(
                            msg("AI_ERR_TIMEOUT", { seconds: Math.round(timeoutMs / 1000) }),
                            "timeout",
                        ),
                    ),
                timeoutMs,
            );
        });

        let response: OllamaResponse;
        try {
            response = await Promise.race([this.transport(request), timeout]);
        } catch (e) {
            if (e instanceof OllamaError) throw e;
            throw new OllamaError(
                msg("AI_ERR_UNREACHABLE", {
                    url: this.baseUrl,
                    reason: e instanceof Error ? e.message : String(e),
                }),
                "unreachable",
            );
        } finally {
            if (timer !== undefined) clearTimeout(timer);
        }

        if (response.status < 200 || response.status >= 300) {
            // Ollama reports problems as {"error": "..."}; fall back to the raw text.
            let detail = response.text.slice(0, 300);
            try {
                const body = JSON.parse(response.text);
                if (isRecord(body) && typeof body.error === "string") detail = body.error;
            } catch {
                /* keep the raw text */
            }
            const formatRejected = response.status === 400 && /format/i.test(response.text);
            if (!(tolerateFormatError && formatRejected)) {
                throw new OllamaError(
                    msg("AI_ERR_HTTP", { status: response.status, detail }),
                    "http",
                    response.status,
                );
            }
        }
        return response;
    }
}

export function parseEnvelope(text: string): Record<string, unknown> {
    try {
        const parsed = JSON.parse(text);
        if (isRecord(parsed)) return parsed;
    } catch {
        /* fall through */
    }
    // The model's own reply is handled by extractJson; a broken envelope is a server problem.
    throw new OllamaError(msg("AI_ERR_BAD_JSON"), "bad-json");
}

/**
 * Pulls JSON out of a model reply. Models like to wrap JSON in markdown fences or add a sentence
 * before/after it, so try progressively more forgiving readings.
 */
/**
 * Models write LaTeX inside JSON strings with single backslashes (\Delta, \frac, \nu), which is
 * not valid JSON (or, worse, parses as a tab/newline/form feed). This doubles every backslash that
 * does not start a real JSON escape; `\n`, `\t` ... only count as escapes when no lowercase letter follows.
 */
export function repairBackslashes(json: string): string {
    return json.replace(
        /\\(\\|"|\/|u[0-9a-fA-F]{4}|[bfnrt](?![a-z])|)/g,
        (match: string, escape: string) => (escape === "" ? "\\\\" : match),
    );
}

export function extractJson(text: string): unknown {
    const trimmed = text.trim();
    const candidates: string[] = [trimmed];

    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
    if (fenced) candidates.push(fenced[1].trim());

    const firstBrace = Math.min(
        ...["{", "["].map((c) => (trimmed.indexOf(c) === -1 ? Infinity : trimmed.indexOf(c))),
    );
    const lastBrace = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
    if (firstBrace !== Infinity && lastBrace > firstBrace) {
        candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
    }

    for (const candidate of candidates.flatMap((c) => [repairBackslashes(c), c])) {
        try {
            return JSON.parse(candidate);
        } catch {
            /* try the next reading */
        }
    }
    throw new OllamaError(msg("AI_ERR_BAD_JSON"), "bad-json");
}

export function isRecord(x: unknown): x is Record<string, unknown> {
    return typeof x === "object" && x !== null && !Array.isArray(x);
}
