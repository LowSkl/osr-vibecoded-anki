import {
    buildCardPrompt,
    CARD_SCHEMA,
    CardSyntax,
    existingCardKeys,
    GeneratedCard,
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
}

/**
 * Reads a note part by part and collects flashcard suggestions.
 *
 * A part whose reply is not valid JSON is skipped (small models do this occasionally), but a
 * server problem (unreachable, HTTP error, timeout) aborts everything: retrying every part
 * against a dead server would only waste minutes.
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

    for (const chunk of chunks) {
        if (isCancelled?.()) break;
        onProgress?.({ done: processed, total: chunks.length });

        try {
            const prompt = buildCardPrompt(chunk, options.maxCardsPerChunk);
            const reply = await chat.chatJson(prompt.system, prompt.user, CARD_SCHEMA);
            collected.push(...parseGeneratedCards(reply));
        } catch (e) {
            if (e instanceof OllamaError && e.kind === "bad-json") unreadable++;
            else throw e;
        }
        processed++;
    }
    onProgress?.({ done: processed, total: chunks.length });

    return {
        cards: prepareCards(collected, existingCardKeys(note, options.syntax)),
        truncated: allChunks.length > options.maxChunks,
        processed,
        unreadableParts: unreadable,
    };
}
