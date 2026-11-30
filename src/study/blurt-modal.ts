import "src/study/blurt-modal.css";
import { App, Modal, Notice, TFile } from "obsidian";

import { AiService } from "src/ai/ai-service";
import { BlurtReview } from "src/ai/blurt-review";
import { MessageKey } from "src/lang/messages/en";
import { msg } from "src/lang/messages/translate";
import {
    analyzeBlurt,
    BlurtLevel,
    BlurtResult,
    calibrate,
    formatGapsAsChecklist,
} from "src/study/blurting";

const LEVEL_TEXT: Record<BlurtLevel, MessageKey> = {
    excellent: "STUDY_BLURT_LEVEL_EXCELLENT",
    good: "STUDY_BLURT_LEVEL_GOOD",
    partial: "STUDY_BLURT_LEVEL_PARTIAL",
    weak: "STUDY_BLURT_LEVEL_WEAK",
};

const NEXT_STEP_TEXT: Record<BlurtLevel, MessageKey> = {
    excellent: "STUDY_BLURT_NEXT_EXCELLENT",
    good: "STUDY_BLURT_NEXT_MIDDLE",
    partial: "STUDY_BLURT_NEXT_MIDDLE",
    weak: "STUDY_BLURT_NEXT_WEAK",
};

/**
 * Blurting: recall a note from memory, then compare with what the note really says.
 * Obsidian-coupled UI (excluded from unit test coverage); the analysis lives in blurting.ts.
 */
export class BlurtModal extends Modal {
    private timerId: number | null = null;
    private startedAt = 0;

    constructor(
        app: App,
        private readonly file: TFile,
        private readonly noteText: string,
        private readonly ai: AiService,
    ) {
        super(app);
    }

    onOpen(): void {
        this.drawRecall();
    }

    onClose(): void {
        this.stopTimer();
        this.contentEl.empty();
    }

    // ---- step 1: write what you remember ----

    private drawRecall(): void {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass("sr-blurt");

        contentEl.createEl("h2", { text: msg("STUDY_BLURT_TITLE", { note: this.file.basename }) });
        contentEl.createEl("p", { cls: "sr-blurt-hint", text: msg("STUDY_BLURT_INTRO") });

        const predictRow = contentEl.createDiv({ cls: "sr-blurt-row" });
        predictRow.createEl("label", { text: msg("STUDY_BLURT_PREDICT") });
        const prediction = predictRow.createEl("input", {
            attr: {
                type: "number",
                min: "0",
                max: "100",
                step: "5",
                placeholder: msg("STUDY_BLURT_PREDICT_PLACEHOLDER"),
            },
        });

        const textarea = contentEl.createEl("textarea", {
            cls: "sr-blurt-input",
            attr: { rows: "14", placeholder: msg("STUDY_BLURT_PLACEHOLDER") },
        });

        const footer = contentEl.createDiv({ cls: "sr-blurt-row" });
        const timer = footer.createSpan({ cls: "sr-blurt-timer", text: "0:00" });
        const checkButton = footer.createEl("button", {
            cls: "mod-cta",
            text: msg("STUDY_BLURT_CHECK"),
        });

        this.startedAt = Date.now();
        this.timerId = window.setInterval(() => {
            timer.setText(formatElapsed(Date.now() - this.startedAt));
        }, 1000);

        checkButton.addEventListener("click", () => {
            const raw = prediction.value.trim();
            const predicted = raw === "" ? null : Number(raw);
            this.stopTimer();
            this.drawResult(textarea.value, predicted, Date.now() - this.startedAt);
        });

        textarea.focus();
    }

    // ---- step 2: result ----

    private drawResult(recall: string, predicted: number | null, elapsedMs: number): void {
        const { contentEl } = this;
        contentEl.empty();

        const result = analyzeBlurt(this.noteText, recall);
        contentEl.createEl("h2", {
            text: msg("STUDY_BLURT_RESULT_TITLE", { note: this.file.basename }),
        });

        if (result.level === null) {
            contentEl.createEl("p", { text: msg("STUDY_BLURT_NO_TEXT") });
            this.drawButtons(result, recall, null);
            return;
        }

        // 1. the number, what it means, and what to do next
        contentEl.createDiv({
            cls: ["sr-blurt-score", `sr-blurt-level-${result.level}`],
            text: msg("STUDY_BLURT_SCORE", { percent: Math.round(result.coverage * 100) }),
        });
        contentEl.createDiv({
            cls: "sr-blurt-sub",
            text: msg("STUDY_BLURT_SCORE_SUB", {
                recalled: result.recalledTerms,
                total: result.totalTerms,
                time: formatElapsed(elapsedMs),
            }),
        });
        contentEl.createEl("p", {
            cls: ["sr-blurt-verdict", `sr-blurt-level-${result.level}`],
            text: msg(LEVEL_TEXT[result.level]),
        });
        contentEl.createEl("p", { text: msg(NEXT_STEP_TEXT[result.level]) });

        // 2. how accurate the learner's own forecast was
        const calibration = calibrate(predicted, result.coverage);
        if (calibration !== null) {
            const key: MessageKey =
                calibration.verdict === "overconfident"
                    ? "STUDY_BLURT_CAL_OVER"
                    : calibration.verdict === "underconfident"
                      ? "STUDY_BLURT_CAL_UNDER"
                      : "STUDY_BLURT_CAL_OK";
            contentEl.createEl("p", {
                cls: `sr-blurt-cal-${calibration.verdict}`,
                text: msg(key, {
                    predicted: calibration.predicted,
                    actual: calibration.actual,
                    gap: calibration.gap,
                }),
            });
        }

        // 3. the note itself, with what was and was not recalled coloured
        contentEl.createEl("h4", { text: msg("STUDY_BLURT_MARKUP_TITLE") });
        contentEl.createDiv({ cls: "sr-blurt-help", text: msg("STUDY_BLURT_LEGEND") });
        const markup = contentEl.createDiv({ cls: "sr-blurt-markup" });
        for (const unit of result.units) {
            const line = markup.createDiv({ cls: "sr-blurt-unit" });
            for (const segment of unit.segments) {
                line.createSpan({ cls: `sr-blurt-seg-${segment.status}`, text: segment.text });
            }
        }
        contentEl.createDiv({ cls: "sr-blurt-help", text: msg("STUDY_BLURT_KEYWORDS_HELP") });

        // 4. words that are not in the note
        if (result.unknownTerms.length > 0) {
            contentEl.createEl("h4", { text: msg("STUDY_BLURT_UNKNOWN_TITLE") });
            contentEl.createEl("p", { text: result.unknownTerms.join(", ") });
            contentEl.createDiv({ cls: "sr-blurt-help", text: msg("STUDY_BLURT_UNKNOWN_HELP") });
        }

        const aiBox = contentEl.createDiv({ cls: "sr-blurt-ai" });
        this.drawButtons(result, recall, aiBox);
    }

    private drawButtons(result: BlurtResult, recall: string, aiBox: HTMLElement | null): void {
        const row = this.contentEl.createDiv({ cls: "sr-blurt-row" });

        if (aiBox !== null) {
            const aiButton = row.createEl("button", { text: msg("AI_BLURT_BUTTON") });
            aiButton.addEventListener(
                "click",
                () => void this.runAiReview(aiButton, aiBox, recall),
            );
        }

        const checklist =
            result.missed.length > 0
                ? formatGapsAsChecklist(
                      result,
                      msg("STUDY_BLURT_CHECKLIST_TITLE", {
                          date: window.moment().format("YYYY-MM-DD"),
                      }),
                  )
                : "";
        if (checklist !== "") {
            row.createEl("button", { text: msg("STUDY_BLURT_COPY") }).addEventListener(
                "click",
                () => {
                    void navigator.clipboard.writeText(checklist).then(() => {
                        new Notice(msg("STUDY_BLURT_COPIED"));
                    });
                },
            );
        }

        row.createEl("button", { text: msg("STUDY_BLURT_AGAIN") }).addEventListener("click", () =>
            this.drawRecall(),
        );
        row.createEl("button", { cls: "mod-cta", text: msg("STUDY_BLURT_CLOSE") }).addEventListener(
            "click",
            () => this.close(),
        );
    }

    // ---- optional: review by meaning with a local model ----

    private async runAiReview(
        button: HTMLButtonElement,
        box: HTMLElement,
        recall: string,
    ): Promise<void> {
        if (!this.ai.ensureConfigured()) return;

        button.disabled = true;
        box.empty();
        box.createDiv({
            cls: "sr-blurt-help",
            text: msg("AI_BLURT_WORKING", { model: this.ai.model }),
        });

        try {
            const { review, truncatedTo } = await this.ai.reviewRecall(this.noteText, recall);
            box.empty();
            this.drawAiReview(box, review, truncatedTo);
        } catch (e) {
            box.empty();
            new Notice(
                msg("AI_FAILED", { reason: e instanceof Error ? e.message : String(e) }),
                10000,
            );
            button.disabled = false;
        }
    }

    private drawAiReview(
        box: HTMLElement,
        review: BlurtReview | null,
        truncatedTo: number | null,
    ): void {
        box.createEl("h4", { text: msg("AI_BLURT_TITLE") });
        box.createDiv({ cls: "sr-blurt-help", text: msg("AI_BLURT_WARNING") });
        if (truncatedTo !== null) {
            box.createDiv({
                cls: "sr-blurt-help",
                text: msg("AI_BLURT_TRUNC", { n: truncatedTo }),
            });
        }

        const empty =
            review === null ||
            (review.summary === "" &&
                review.remembered.length === 0 &&
                review.missing.length === 0 &&
                review.mistakes.length === 0);
        if (empty || review === null) {
            box.createEl("p", { text: msg("AI_BLURT_EMPTY") });
            return;
        }

        if (review.summary !== "") box.createEl("p", { text: review.summary });
        this.drawList(box, msg("AI_BLURT_REMEMBERED"), review.remembered, "sr-blurt-seg-recalled");
        this.drawList(box, msg("AI_BLURT_MISSING"), review.missing, "sr-blurt-seg-missing");
        this.drawList(
            box,
            msg("AI_BLURT_MISTAKES"),
            review.mistakes.map((m) => msg("AI_BLURT_SAID", { said: m.said, correct: m.correct })),
            "sr-blurt-seg-missing",
        );
    }

    private drawList(box: HTMLElement, title: string, items: string[], cls: string): void {
        if (items.length === 0) return;
        box.createEl("h5", { text: title });
        const ul = box.createEl("ul");
        for (const item of items) ul.createEl("li").createSpan({ cls, text: item });
    }

    private stopTimer(): void {
        if (this.timerId !== null) {
            window.clearInterval(this.timerId);
            this.timerId = null;
        }
    }
}

function formatElapsed(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
