import "src/ai/ai-modal.css";
import { App, Modal, Notice, TFile } from "obsidian";

import {
    buildInsertBlock,
    CardKindPreference,
    CardWarning,
    formatCard,
    PreparedCard,
} from "src/ai/card-generation";
import { generateCardsFromNote, PipelineOptions, PipelineResult } from "src/ai/card-pipeline";
import { OllamaClient } from "src/ai/ollama-client";
import { MessageKey } from "src/lang/messages/en";
import { msg } from "src/lang/messages/translate";

export interface AiCardsModalOptions {
    file: TFile;
    noteText: string;
    client: OllamaClient;
    model: string;
    pipeline: PipelineOptions;
    /** A flashcard tag to put above the cards, or null if the note already has one. */
    tagToAdd: string | null;
    initialKind: CardKindPreference;
    initialInstructions: string;
    /** Run the job in the background (status-bar progress) instead of inside this modal. */
    startBackground: (kind: CardKindPreference, extraInstructions: string) => void;
    /** Persist the chosen kind/instructions as the new defaults. */
    saveDefaults: (kind: CardKindPreference, extraInstructions: string) => Promise<void>;
    /** When set (a background job finished), open straight on the result. */
    result?: PipelineResult;
}

const WARNING_TEXT: Record<CardWarning, MessageKey> = {
    "long-question": "AI_WARN_LONG_Q",
    "long-answer": "AI_WARN_LONG_A",
    "many-cloze": "AI_WARN_MANY_CLOZE",
};

interface Row {
    checkbox: HTMLInputElement;
    text: HTMLTextAreaElement;
}

/**
 * Shows the cards a local model suggests for a note and inserts the ones the user approves.
 * Nothing is written to the note without an explicit click. Obsidian-coupled UI (excluded from
 * unit test coverage); the generation logic lives in src/ai/*.ts.
 */
export class AiCardsModal extends Modal {
    private cancelled = false;
    private progress: HTMLElement | null = null;
    private kind: CardKindPreference;
    private instructions: string;

    constructor(
        app: App,
        private readonly options: AiCardsModalOptions,
    ) {
        super(app);
        this.kind = options.initialKind;
        this.instructions = options.initialInstructions;
    }

    onOpen(): void {
        this.contentEl.addClass("sr-ai");
        if (this.options.result) this.drawResult(this.options.result);
        else this.drawSetup();
    }

    onClose(): void {
        this.cancelled = true;
        this.contentEl.empty();
    }

    private title(): void {
        this.contentEl.createEl("h2", {
            text: msg("AI_CARDS_TITLE", { note: this.options.file.basename }),
        });
    }

    // ---- step 0: choose kind + instructions, then generate (here or in the background) ----

    private drawSetup(): void {
        const { contentEl } = this;
        contentEl.empty();
        this.title();
        contentEl.createEl("p", { cls: "sr-ai-hint", text: msg("AI_CARDS_SETUP_HINT") });

        const kindRow = contentEl.createDiv({ cls: "sr-ai-row" });
        kindRow.createEl("label", { text: msg("AI_KIND_LABEL") });
        const select = kindRow.createEl("select");
        const kinds: [CardKindPreference, MessageKey][] = [
            ["mixed", "AI_KIND_MIXED"],
            ["basic", "AI_KIND_BASIC"],
            ["cloze", "AI_KIND_CLOZE"],
        ];
        for (const [value, key] of kinds) {
            const option = select.createEl("option", { text: msg(key) });
            option.value = value;
        }
        select.value = this.kind;
        select.addEventListener("change", () => (this.kind = select.value as CardKindPreference));

        contentEl.createEl("label", { text: msg("AI_PROMPT_LABEL") });
        const prompt = contentEl.createEl("textarea", {
            cls: "sr-ai-text",
            attr: { rows: "3", placeholder: msg("AI_PROMPT_PLACEHOLDER") },
        });
        prompt.value = this.instructions;
        prompt.addEventListener("input", () => (this.instructions = prompt.value));

        const row = contentEl.createDiv({ cls: "sr-ai-row" });
        const bg = row.createEl("button", { cls: "mod-cta", text: msg("AI_CARDS_GENERATE_BG") });
        bg.addEventListener("click", () => {
            void this.options.saveDefaults(this.kind, this.instructions);
            this.options.startBackground(this.kind, this.instructions);
            this.close();
        });
        const here = row.createEl("button", { text: msg("AI_CARDS_GENERATE") });
        here.addEventListener("click", () => {
            void this.options.saveDefaults(this.kind, this.instructions);
            this.options.pipeline = {
                ...this.options.pipeline,
                kind: this.kind,
                extraInstructions: this.instructions,
            };
            this.cancelled = false;
            this.drawWorking();
            void this.run();
        });
        row.createEl("button", { text: msg("AI_CARDS_CANCEL") }).addEventListener("click", () =>
            this.close(),
        );
    }

    private drawWorking(): void {
        const { contentEl } = this;
        contentEl.empty();
        this.title();
        this.progress = contentEl.createEl("p", { cls: "sr-ai-progress", text: "…" });
        contentEl
            .createEl("button", { text: msg("AI_CARDS_CANCEL") })
            .addEventListener("click", () => this.close());
    }

    private async run(): Promise<void> {
        try {
            const result = await generateCardsFromNote(
                this.options.client,
                this.options.noteText,
                this.options.pipeline,
                ({ done, total }) => {
                    this.progress?.setText(
                        msg("AI_CARDS_WORKING", {
                            i: Math.min(done + 1, total),
                            n: total,
                            model: this.options.model,
                        }),
                    );
                },
                () => this.cancelled,
            );
            if (!this.cancelled) this.drawResult(result);
        } catch (e) {
            if (!this.cancelled) this.drawError(e);
        }
    }

    private drawError(e: unknown): void {
        const { contentEl } = this;
        contentEl.empty();
        this.title();
        contentEl.createEl("p", {
            cls: "sr-ai-error",
            text: msg("AI_FAILED", { reason: e instanceof Error ? e.message : String(e) }),
        });
        this.retryAndClose();
    }

    private retryAndClose(): void {
        const row = this.contentEl.createDiv({ cls: "sr-ai-row" });
        row.createEl("button", { text: msg("AI_CARDS_RETRY") }).addEventListener("click", () => {
            this.cancelled = false;
            this.drawSetup();
        });
        row.createEl("button", { text: msg("AI_CARDS_CLOSE") }).addEventListener("click", () =>
            this.close(),
        );
    }

    private drawResult(result: PipelineResult): void {
        const { contentEl } = this;
        contentEl.empty();
        this.title();

        if (result.cards.length === 0) {
            contentEl.createEl("p", { text: msg("AI_CARDS_NONE") });
            contentEl.createEl("p", {
                cls: "sr-ai-hint",
                text: msg("AI_CARDS_NONE_HINT", {
                    processed: result.processed,
                    unreadable: result.unreadableParts,
                }),
            });
            if (result.replySample !== null) {
                const details = contentEl.createEl("details");
                details.createEl("summary", { text: msg("AI_CARDS_SAMPLE") });
                details.createEl("pre", { cls: "sr-ai-sample", text: result.replySample });
            }
            this.retryAndClose();
            return;
        }

        contentEl.createEl("p", { text: msg("AI_CARDS_FOUND", { n: result.cards.length }) });
        if (result.truncated) {
            contentEl.createEl("p", {
                cls: "sr-ai-hint",
                text: msg("AI_CARDS_TRUNC", { n: result.processed }),
            });
        }

        const list = contentEl.createDiv({ cls: "sr-ai-list" });
        const rows: Row[] = [];
        const insert = contentEl.createEl("button", { cls: "mod-cta" });
        const refreshCount = () => {
            const n = rows.filter((r) => r.checkbox.checked && r.text.value.trim() !== "").length;
            insert.setText(msg("AI_CARDS_INSERT", { n }));
            insert.disabled = n === 0;
        };
        for (const prepared of result.cards) rows.push(this.drawCard(list, prepared, refreshCount));
        refreshCount();

        insert.addEventListener("click", () => void this.insertSelected(rows));
        contentEl
            .createEl("button", { text: msg("AI_CARDS_CLOSE") })
            .addEventListener("click", () => this.close());
    }

    private drawCard(list: HTMLElement, prepared: PreparedCard, onChange: () => void): Row {
        const card = list.createDiv({ cls: "sr-ai-card" });
        const header = card.createDiv({ cls: "sr-ai-card-header" });
        const checkbox = header.createEl("input", { attr: { type: "checkbox" } });
        // an existing card is probably not wanted again, but the user may overrule that
        checkbox.checked = !prepared.duplicate;
        checkbox.addEventListener("change", onChange);
        header.createSpan({
            cls: "sr-ai-kind",
            text: msg(prepared.card.kind === "cloze" ? "AI_CARD_CLOZE" : "AI_CARD_BASIC"),
        });
        const warnings = prepared.warnings.map((w) => msg(WARNING_TEXT[w]));
        if (prepared.duplicate) warnings.push(msg("AI_WARN_DUP"));
        for (const warning of warnings) header.createSpan({ cls: "sr-ai-warning", text: warning });

        const formatted = formatCard(prepared.card, this.options.pipeline.syntax);
        const text = card.createEl("textarea", {
            cls: "sr-ai-text",
            attr: { rows: String(Math.max(2, formatted.split("\n").length)) },
        });
        text.value = formatted;
        text.addEventListener("input", onChange);
        return { checkbox, text };
    }

    private async insertSelected(rows: Row[]): Promise<void> {
        const cards = rows
            .filter((r) => r.checkbox.checked)
            .map((r) => r.text.value.trim())
            .filter((t) => t !== "");
        if (cards.length === 0) return;

        const block = buildInsertBlock(cards, this.options.tagToAdd);
        // process() reads and writes atomically, so edits made meanwhile are not overwritten
        await this.app.vault.process(this.options.file, (data) => data.replace(/\s+$/, "") + block);

        new Notice(msg("AI_CARDS_INSERTED", { n: cards.length, note: this.options.file.basename }));
        this.close();
    }
}
