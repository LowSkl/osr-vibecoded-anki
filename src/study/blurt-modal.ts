import "src/study/blurt-modal.css";

import { App, Modal, Notice, TFile } from "obsidian";

import {
    analyzeBlurt,
    BlurtSuggestion,
    calibrate,
    formatGapsAsChecklist,
} from "src/study/blurting";

const RATING_LABEL: Record<BlurtSuggestion, string> = {
    again: "Again (most of it was forgotten)",
    hard: "Hard (you remembered part of it)",
    good: "Good (you remembered most of it)",
    easy: "Easy (you remembered nearly everything)",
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

    private drawRecall(): void {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass("sr-blurt");

        contentEl.createEl("h2", { text: `Blurting: ${this.file.basename}` });
        contentEl.createEl("p", {
            cls: "sr-blurt-hint",
            text: "Write down everything you remember about this note without looking at it. Wording and order do not matter; gaps are the point.",
        });

        const predictRow = contentEl.createDiv({ cls: "sr-blurt-row" });
        predictRow.createEl("label", { text: "How much do you expect to recall? (%)" });
        const prediction = predictRow.createEl("input", {
            attr: { type: "number", min: "0", max: "100", step: "5", placeholder: "optional" },
        });

        const textarea = contentEl.createEl("textarea", {
            cls: "sr-blurt-input",
            attr: { rows: "14", placeholder: "Start writing…" },
        });

        const footer = contentEl.createDiv({ cls: "sr-blurt-row" });
        const timer = footer.createSpan({ cls: "sr-blurt-timer", text: "0:00" });
        const checkButton = footer.createEl("button", {
            cls: "mod-cta",
            text: "Check against the note",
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

    private drawResult(recall: string, predicted: number | null, elapsedMs: number): void {
        const { contentEl } = this;
        contentEl.empty();

        const result = analyzeBlurt(this.noteText, recall);
        contentEl.createEl("h2", { text: `Result: ${this.file.basename}` });

        if (result.suggestion === null) {
            contentEl.createEl("p", { text: "This note has no text to compare against." });
            this.drawButtons(null);
            return;
        }

        contentEl.createDiv({
            cls: "sr-blurt-score",
            text: `${Math.round(result.coverage * 100)}% of the key points recalled`,
        });
        contentEl.createDiv({
            cls: "sr-blurt-sub",
            text: `${result.recalledTerms} of ${result.totalTerms} key terms · ${formatElapsed(elapsedMs)}`,
        });

        const calibration = calibrate(predicted, result.coverage);
        if (calibration !== null) {
            const text =
                calibration.verdict === "overconfident"
                    ? `You expected ${calibration.predicted}% but recalled ${calibration.actual}%: you overestimated by ${calibration.gap} points. Feeling familiar is not the same as being able to recall, so test yourself earlier next time.`
                    : calibration.verdict === "underconfident"
                      ? `You expected ${calibration.predicted}% but recalled ${calibration.actual}%: you know more than you think.`
                      : `Your estimate (${calibration.predicted}%) was close to the result (${calibration.actual}%).`;
            contentEl.createEl("p", {
                cls: `sr-blurt-${calibration.verdict === "overconfident" ? "over" : calibration.verdict === "underconfident" ? "under" : "ok"}`,
                text,
            });
        }

        contentEl.createEl("p", {
            text: `Suggested self-rating: ${RATING_LABEL[result.suggestion]}. Keyword matching cannot judge meaning, so use your own judgement.`,
        });

        if (result.missed.length > 0) {
            contentEl.createEl("h4", { text: `Missed (${result.missed.length})` });
            const list = contentEl.createEl("ul", { cls: "sr-blurt-missed" });
            for (const unit of result.missed) {
                const item = list.createEl("li", { text: unit.text });
                if (unit.missingTerms.length > 0) {
                    item.createSpan({
                        cls: "sr-blurt-missing-terms",
                        text: ` (missing: ${unit.missingTerms.join(", ")})`,
                    });
                }
            }
        } else {
            contentEl.createEl("p", { text: "Nothing substantial was missed." });
        }

        if (result.unknownTerms.length > 0) {
            contentEl.createEl("h4", { text: "Check these words (not found in the note)" });
            contentEl.createEl("p", {
                cls: "sr-blurt-sub",
                text: `${result.unknownTerms.join(", ")}. They may be paraphrases, or mistakes.`,
            });
        }

        this.drawButtons(
            result.missed.length > 0
                ? formatGapsAsChecklist(
                      result,
                      `Gaps from blurting (${window.moment().format("YYYY-MM-DD")})`,
                  )
                : null,
        );
    }

    private drawButtons(checklist: string | null): void {
        const row = this.contentEl.createDiv({ cls: "sr-blurt-row" });

        if (checklist) {
            const copy = row.createEl("button", { text: "Copy gaps as checklist" });
            copy.addEventListener("click", () => {
                void navigator.clipboard.writeText(checklist).then(() => {
                    new Notice("Gaps copied to the clipboard");
                });
            });
        }
        const again = row.createEl("button", { text: "Try again" });
        again.addEventListener("click", () => this.drawRecall());

        const close = row.createEl("button", { cls: "mod-cta", text: "Close" });
        close.addEventListener("click", () => this.close());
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
