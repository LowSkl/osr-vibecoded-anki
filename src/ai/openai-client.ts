import {
    DEFAULT_TIMEOUT_MS,
    extractJson,
    isRecord,
    OllamaError,
    OllamaRequest,
    OllamaResponse,
    OllamaTransport,
    parseEnvelope,
} from "src/ai/ollama-client";
import { msg } from "src/lang/messages/translate";

/** Default self-hosted FreeLLMAPI gateway; any OpenAI-compatible base URL works. */
export const DEFAULT_OPENAI_URL = "http://localhost:3001/v1";

/** OpenAI wire name; kept out of camelcase lint via a computed key. */
const RESPONSE_FORMAT_OPTION = "response_format";

/** Gateway rate-limits / failover exhaustion are transient; retry a couple of times. */
const TRANSIENT_RETRIES = 2;
const TRANSIENT_BACKOFF_MS = 3000;
const TRANSIENT_STATUS = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface OpenAiConfig {
    baseUrl: string;
    apiKey: string;
    model: string;
    temperature?: number;
    timeoutMs?: number;
}

/**
 * OpenAI-compatible client (FreeLLMAPI, OpenRouter, LM Studio, ...). Shares the transport error
 * type with OllamaClient so the generation pipeline's bad-json retry works for both providers.
 */
export class OpenAiCompatClient {
    private readonly baseUrl: string;

    constructor(
        private readonly transport: OllamaTransport,
        private readonly config: OpenAiConfig,
    ) {
        this.baseUrl = (config.baseUrl.trim() || DEFAULT_OPENAI_URL).replace(/\/+$/, "");
    }

    private headers(): Record<string, string> {
        const h: Record<string, string> = {};
        if (this.config.apiKey.trim() !== "")
            h.Authorization = `Bearer ${this.config.apiKey.trim()}`;
        return h;
    }

    async listModels(): Promise<string[]> {
        const response = await this.send({
            url: `${this.baseUrl}/models?execution_status=ready`,
            method: "GET",
            headers: this.headers(),
        });
        const parsed = parseEnvelope(response.text);
        const data = Array.isArray(parsed.data) ? parsed.data : [];
        return data
            .map((m: unknown) => (isRecord(m) && typeof m.id === "string" ? m.id : ""))
            .filter((id: string) => id.length > 0)
            .sort();
    }

    async chatJson(system: string, user: string, _schema: object): Promise<unknown> {
        const url = `${this.baseUrl}/chat/completions`;
        const body = (withFormat: boolean): string =>
            JSON.stringify({
                model: this.config.model,
                stream: false,
                messages: [
                    { role: "system", content: system },
                    { role: "user", content: user },
                ],
                temperature: this.config.temperature ?? 0.2,
                ...(withFormat ? { [RESPONSE_FORMAT_OPTION]: { type: "json_object" } } : {}),
            });
        // Not every upstream behind a router accepts response_format; retry once without it.
        let response = await this.send(
            { url, method: "POST", body: body(true), headers: this.headers() },
            true,
        );
        if (response.status === 400) {
            response = await this.send({
                url,
                method: "POST",
                body: body(false),
                headers: this.headers(),
            });
        }
        const envelope = parseEnvelope(response.text);
        const choices = Array.isArray(envelope.choices) ? envelope.choices : [];
        const first = isRecord(choices[0]) ? choices[0] : null;
        const message = first && isRecord(first.message) ? first.message : null;
        const content = message && typeof message.content === "string" ? message.content : "";
        return extractJson(content);
    }

    private async send(
        request: OllamaRequest,
        tolerateFormatError = false,
    ): Promise<OllamaResponse> {
        for (let attempt = 0; ; attempt++) {
            try {
                return await this.sendOnce(request, tolerateFormatError);
            } catch (e) {
                const transient =
                    e instanceof OllamaError &&
                    e.kind === "http" &&
                    e.status !== undefined &&
                    TRANSIENT_STATUS.has(e.status);
                if (!transient || attempt >= TRANSIENT_RETRIES) throw e;
                await sleep(TRANSIENT_BACKOFF_MS * (attempt + 1));
            }
        }
    }

    private async sendOnce(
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
            let detail = response.text.slice(0, 300);
            try {
                const body: unknown = JSON.parse(response.text);
                if (
                    isRecord(body) &&
                    isRecord(body.error) &&
                    typeof body.error.message === "string"
                )
                    detail = body.error.message;
                else if (isRecord(body) && typeof body.error === "string") detail = body.error;
            } catch {
                /* keep raw text */
            }
            const formatRejected =
                response.status === 400 && /response_format|format/i.test(response.text);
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
