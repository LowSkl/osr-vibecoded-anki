import {
    buildCardPrompt,
    CARD_SCHEMA,
    CardKindPreference,
    CardSyntax,
    existingCardKeys,
    GeneratedCard,
    hasCardCandidates,
    parseGeneratedCards,
    prepareCards,
    PreparedCard,
} from "src/ai/card-generation";
import { OllamaError } from "src/ai/ollama-client";
import { splitIntoChunks } from "src/ai/text-chunks";

/** Anything that can answer a JSON question; OllamaClient does, and so does a test double. */
export interface JsonChat {
    chatJson(system: string, user: string, schema: object): Promise<unknown>;
}

export interface PipelineOptions {
    /** Characters of note per request. Small pieces give small models better cards. */
    maxCharsPerChunk: number;
    /** Safety limit on requests per note. */
    maxChunks: number;
    maxCardsPerChunk: number;
    syntax: CardSyntax;
    /** Which card kinds to keep; "mixed" (the default) keeps both. */
    kind?: CardKindPreference;
    /** User instructions appended to every prompt. */
    extraInstructions?: string;
}

export const DEFAULT_PIPELINE = {
    maxCharsPerChunk: 4000,
    maxChunks: 10,
    maxCardsPerChunk: 8,
};

export interface PipelineProgress {
    done: number;
    total: number;
}

export interface PipelineResult {
    cards: PreparedCard[];
    /** The note had more parts than maxChunks; the rest was not processed. */
    truncated: boolean;
    /** How many parts were processed. */
    processed: number;
    /** Parts whose answer could not be read; the others are still returned. */
    unreadableParts: number;
    /** First raw reply (truncated), shown when nothing usable came back, for diagnostics. */
    replySample: string | null;
}

/**
 * Reads a note part by part and collects flashcard suggestions.
 *
 * Malformed JSON or card-shaped but unusable output gets one corrective retry. A server problem
 * (unreachable, HTTP error, timeout) aborts everything: retrying every part against a dead server
 * would only waste minutes.
 */
export async function generateCardsFromNote(
    chat: JsonChat,
    note: string,
    options: PipelineOptions,
    onProgress?: (progress: PipelineProgress) => void,
    isCancelled?: () => boolean,
): Promise<PipelineResult> {
    const allChunks = splitIntoChunks(note, options.maxCharsPerChunk);
    const chunks = allChunks.slice(0, options.maxChunks);
    const collected: GeneratedCard[] = [];
    let unreadable = 0;
    let processed = 0;
    let replySample: string | null = null;

    for (const chunk of chunks) {
        if (isCancelled?.()) break;
        onProgress?.({ done: processed, total: chunks.length });

        const prompt = buildCardPrompt(
            chunk,
            options.maxCardsPerChunk,
            options.extraInstructions ?? "",
            options.kind ?? "mixed",
        );
        const retry = async (): Promise<unknown> =>
            chat.chatJson(
                `${prompt.system}\n\nIMPORTANT: Your previous output was not usable. Return only non-empty flashcards in the exact JSON schema. Do not return an explanation.`,
                `${prompt.user}\n\nReturn valid cards now. Basic: non-empty question and answer, cloze: non-empty cloze text containing {{hidden text}}. Use the exact property names from the schema.`,
                CARD_SCHEMA,
            );

        let reply: unknown;
        try {
            reply = await chat.chatJson(prompt.system, prompt.user, CARD_SCHEMA);
        } catch (e) {
            if (!(e instanceof OllamaError && e.kind === "bad-json")) throw e;
            if (isCancelled?.()) {
                processed++;
                break;
            }
            try {
                reply = await retry();
            } catch (retryError) {
                if (retryError instanceof OllamaError && retryError.kind === "bad-json") {
                    unreadable++;
                    processed++;
                    continue;
                }
                throw retryError;
            }
        }

        if (isCancelled?.()) {
            processed++;
            break;
        }
        let parsed = parseGeneratedCards(reply);
        // JSON mode on older Ollama versions does not enforce the schema. Give a model one chance
        // to repair card-shaped but unusable output instead of silently showing an empty result.
        if (parsed.length === 0 && hasCardCandidates(reply) && !isCancelled?.()) {
            try {
                parsed = parseGeneratedCards(await retry());
            } catch (e) {
                if (e instanceof OllamaError && e.kind === "bad-json") unreadable++;
                else throw e;
            }
        }
        if (replySample === null) replySample = sampleOf(reply);
        const kind = options.kind ?? "mixed";
        if (kind !== "mixed") parsed = parsed.filter((c) => c.kind === kind);
        collected.push(...parsed);
        processed++;
    }
    onProgress?.({ done: processed, total: chunks.length });

    return {
        cards: prepareCards(collected, existingCardKeys(note, options.syntax)),
        truncated: allChunks.length > options.maxChunks,
        processed,
        unreadableParts: unreadable,
        replySample,
    };
}

function sampleOf(reply: unknown): string {
    const text = typeof reply === "string" ? reply : JSON.stringify(reply);
    return (text ?? "").slice(0, 400);
}
