import { Notice, requestUrl, TFile } from "obsidian";

import { AiCardsModal } from "src/ai/ai-cards-modal";
import { ANSWER_EXPLAIN_SCHEMA, buildExplainPrompt, parseExplain } from "src/ai/answer-explain";
import {
    ANSWER_REVIEW_SCHEMA,
    AnswerReview,
    buildAnswerReviewPrompt,
    parseAnswerReview,
} from "src/ai/answer-review";
import {
    BLURT_REVIEW_SCHEMA,
    BlurtReview,
    buildBlurtReviewPrompt,
    parseBlurtReview,
} from "src/ai/blurt-review";
import { CardKindPreference, CardSyntax } from "src/ai/card-generation";
import {
    DEFAULT_PIPELINE,
    generateCardsFromNote,
    PipelineOptions,
    PipelineResult,
} from "src/ai/card-pipeline";
import { DEFAULT_NUM_CTX, OllamaClient, OllamaError, OllamaTransport } from "src/ai/ollama-client";
import { OpenAiCompatClient } from "src/ai/openai-client";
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
        headers: request.headers,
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
    private backgroundJob: { cancel: () => void } | null = null;

    constructor(private readonly plugin: SRPlugin) {}

    private get settings(): SRSettings {
        return this.plugin.dataManager.settingsManager.settings;
    }

    get model(): string {
        return this.settings.aiProvider === "openai"
            ? this.settings.openaiModel.trim()
            : this.settings.ollamaModel.trim();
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

    createClient(): OllamaClient | OpenAiCompatClient {
        if (this.settings.aiProvider === "openai") {
            return new OpenAiCompatClient(obsidianTransport, {
                baseUrl: this.settings.openaiBaseUrl,
                apiKey: this.settings.openaiApiKey,
                model: this.model,
            });
        }
        return new OllamaClient(obsidianTransport, {
            baseUrl: this.settings.ollamaUrl,
            model: this.model,
            numCtx: this.settings.ollamaNumCtx > 0 ? this.settings.ollamaNumCtx : DEFAULT_NUM_CTX,
        });
    }

    /** Short tutor explanation of why a typed answer was wrong. Errors propagate. */
    async explainMistake(question: string, expected: string, typed: string): Promise<string> {
        const { system, user } = buildExplainPrompt(
            question.slice(0, MAX_REVIEW_CHARS),
            expected.slice(0, MAX_REVIEW_CHARS),
            typed.slice(0, MAX_REVIEW_CHARS),
        );
        const raw = await this.createClient().chatJson(system, user, ANSWER_EXPLAIN_SCHEMA);
        const text = parseExplain(raw);
        if (text === null) throw new OllamaError(msg("AI_ERR_BAD_JSON"), "bad-json");
        return text;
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
        this.openGeneratorFor(file, noteText);
    }

    private openGeneratorFor(file: TFile, noteText: string, result?: PipelineResult): void {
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
            initialKind: this.settings.aiCardKind,
            initialInstructions: this.settings.aiCardPrompt,
            result,
            saveDefaults: async (kind, extraInstructions) => {
                this.settings.aiCardKind = kind;
                this.settings.aiCardPrompt = extraInstructions;
                await this.plugin.dataManager.settingsManager.save();
            },
            startBackground: (kind, extraInstructions) =>
                this.startBackgroundGeneration(file, noteText, kind, extraInstructions),
        }).open();
    }

    /** Stops a running background generation (called on plugin unload). */
    cancelBackground(): void {
        this.backgroundJob?.cancel();
    }

    /** Generates cards without blocking the UI: progress lives in the status bar, ✕ cancels. */
    startBackgroundGeneration(
        file: TFile,
        noteText: string,
        kind: CardKindPreference,
        extraInstructions: string,
    ): void {
        if (this.backgroundJob !== null) {
            new Notice(msg("AI_BG_BUSY"), 6000);
            return;
        }
        const item = this.plugin.addStatusBarItem();
        let cancelled = false;
        this.backgroundJob = { cancel: () => (cancelled = true) };

        const render = (text: string) => {
            item.empty();
            item.createSpan({ text });
            const x = item.createSpan({ cls: "sr-ai-status-cancel", text: "✕" });
            x.addEventListener("click", () => (cancelled = true));
        };
        render(msg("AI_BG_PROGRESS", { i: 1, n: 1 }));

        const pipeline: PipelineOptions = { ...this.pipelineOptions(), kind, extraInstructions };
        void (async () => {
            try {
                const result = await generateCardsFromNote(
                    this.createClient(),
                    noteText,
                    pipeline,
                    ({ done, total }) =>
                        render(msg("AI_BG_PROGRESS", { i: Math.min(done + 1, total), n: total })),
                    () => cancelled,
                );
                if (cancelled) return;
                new Notice(msg("AI_BG_DONE", { n: result.cards.length, note: file.basename }));
                this.openGeneratorFor(file, noteText, result);
            } catch (e) {
                if (!cancelled) {
                    new Notice(
                        msg("AI_FAILED", { reason: e instanceof Error ? e.message : String(e) }),
                        10000,
                    );
                }
            } finally {
                item.remove();
                this.backgroundJob = null;
            }
        })();
    }

    /** Judges a typed answer by meaning. Errors propagate to the caller (shown as a notice). */
    async reviewAnswer(question: string, expected: string, typed: string): Promise<AnswerReview> {
        const { system, user } = buildAnswerReviewPrompt(
            question.slice(0, MAX_REVIEW_CHARS),
            expected.slice(0, MAX_REVIEW_CHARS),
            typed.slice(0, MAX_REVIEW_CHARS),
        );
        const raw = await this.createClient().chatJson(system, user, ANSWER_REVIEW_SCHEMA);
        const review = parseAnswerReview(raw);
        if (review === null) throw new OllamaError(msg("AI_ERR_BAD_JSON"), "bad-json");
        return review;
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
