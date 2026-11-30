import { Notice, requestUrl, TFile } from "obsidian";

import { AiCardsModal } from "src/ai/ai-cards-modal";
import {
    BLURT_REVIEW_SCHEMA,
    BlurtReview,
    buildBlurtReviewPrompt,
    parseBlurtReview,
} from "src/ai/blurt-review";
import { CardSyntax } from "src/ai/card-generation";
import { DEFAULT_PIPELINE, PipelineOptions } from "src/ai/card-pipeline";
import { DEFAULT_NUM_CTX, OllamaClient, OllamaTransport } from "src/ai/ollama-client";
import { TopicPath } from "src/data/data-structures/deck/topic-path";
import { SRSettings } from "src/data/settings";
import { msg } from "src/lang/messages/translate";
import SRPlugin from "src/main";

/** Longest note / recall text sent for a blurting review. */
const MAX_REVIEW_CHARS = 12000;

const obsidianTransport: OllamaTransport = async (request) => {
    const response = await requestUrl({
        url: request.url,
        method: request.method,
        contentType: "application/json",
        body: request.body,
        throw: false,
    });
    return { status: response.status, text: response.text };
};

export interface RecallReview {
    review: BlurtReview | null;
    /** Set when the note was longer than what the model was given. */
    truncatedTo: number | null;
}

/**
 * Obsidian-facing glue for the local-AI features. The logic (prompts, parsing, validation,
 * chunking) lives in pure modules with unit tests; this file only connects them to the plugin.
 */
export class AiService {
    constructor(private readonly plugin: SRPlugin) {}

    private get settings(): SRSettings {
        return this.plugin.dataManager.settingsManager.settings;
    }

    get model(): string {
        return this.settings.ollamaModel.trim();
    }

    isConfigured(): boolean {
        return this.model !== "";
    }

    /** Tells the user how to finish the setup; returns false when no model is chosen yet. */
    ensureConfigured(): boolean {
        if (this.isConfigured()) return true;
        new Notice(msg("AI_NOT_CONFIGURED", { where: msg("AI_SETTINGS_PATH") }), 8000);
        return false;
    }

    createClient(): OllamaClient {
        return new OllamaClient(obsidianTransport, {
            baseUrl: this.settings.ollamaUrl,
            model: this.model,
            numCtx: this.settings.ollamaNumCtx > 0 ? this.settings.ollamaNumCtx : DEFAULT_NUM_CTX,
        });
    }

    /** Lists installed models; if there is exactly one and none is chosen yet, selects it. */
    async detectModels(): Promise<void> {
        try {
            const models = await this.createClient().listModels();
            if (models.length === 0) {
                new Notice(msg("AI_NOTICE_NO_MODELS"), 10000);
                return;
            }
            new Notice(msg("AI_NOTICE_MODELS", { models: models.join(", ") }), 10000);
            if (!this.isConfigured() && models.length === 1) {
                this.settings.ollamaModel = models[0];
                await this.plugin.dataManager.settingsManager.save();
                new Notice(msg("AI_NOTICE_PICKED", { model: models[0] }));
            }
        } catch (e) {
            new Notice(e instanceof Error ? e.message : String(e), 10000);
        }
    }

    private cardSyntax(): CardSyntax {
        const s = this.settings;
        return {
            singleLineSeparator: s.singleLineCardSeparator,
            singleLineReversedSeparator: s.singleLineReversedCardSeparator,
            multilineSeparator: s.multilineCardSeparator,
            clozePattern: s.clozePatterns[0] ?? "==answer==",
        };
    }

    private pipelineOptions(): PipelineOptions {
        const ctx = this.settings.ollamaNumCtx > 0 ? this.settings.ollamaNumCtx : DEFAULT_NUM_CTX;
        return {
            ...DEFAULT_PIPELINE,
            // roughly 0.8 characters per context token leaves room for the prompt and the answer
            maxCharsPerChunk: Math.max(
                1000,
                Math.min(DEFAULT_PIPELINE.maxCharsPerChunk, Math.floor(ctx * 0.8)),
            ),
            syntax: this.cardSyntax(),
        };
    }

    async openCardGenerator(file: TFile): Promise<void> {
        if (!this.ensureConfigured()) return;

        const noteText = await this.plugin.app.vault.cachedRead(file);
        const srFile = this.plugin.dataManager.createSRNoteTFile(file);
        const hasFlashcardTag = TopicPath.getTopicPathOfFile(srFile, this.settings).hasPath;

        new AiCardsModal(this.plugin.app, {
            file,
            noteText,
            client: this.createClient(),
            model: this.model,
            pipeline: this.pipelineOptions(),
            // without a flashcard tag the inserted cards would not be picked up by the plugin
            tagToAdd: hasFlashcardTag ? null : (this.settings.flashcardTags[0] ?? "#flashcards"),
        }).open();
    }

    /** Asks the model to judge a blurting attempt by meaning. Errors propagate to the caller. */
    async reviewRecall(note: string, recall: string): Promise<RecallReview> {
        const truncated = note.length > MAX_REVIEW_CHARS;
        const { system, user } = buildBlurtReviewPrompt(
            truncated ? note.slice(0, MAX_REVIEW_CHARS) : note,
            recall.slice(0, MAX_REVIEW_CHARS),
        );
        const raw = await this.createClient().chatJson(system, user, BLURT_REVIEW_SCHEMA);
        return { review: parseBlurtReview(raw), truncatedTo: truncated ? MAX_REVIEW_CHARS : null };
    }
}
