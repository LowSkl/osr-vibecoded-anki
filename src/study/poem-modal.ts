import "src/study/blurt-modal.css";
import { App, Modal, TFile } from "obsidian";

import { msg } from "src/lang/messages/translate";
import { compareAnswers } from "src/study/answer-comparison";
import { stripMarkdown } from "src/study/text-utils";

/**
 * Verbatim line-by-line recall trainer (poems, formulas, definitions). Unlike blurting it checks
 * each line word-for-word (case/punctuation/ё normalised) and keeps previous lines visible.
 * Obsidian-coupled UI; the comparison logic lives in answer-comparison.ts.
 */
export class PoemModal extends Modal {
    private lines: string[];
    private idx = 0;
    private correct = 0;
    private revealed = false;
    private hinted = false;
    private startIdx = 0;
    private strict = false;

    constructor(
        app: App,
        private readonly file: TFile,
        noteText: string,
    ) {
        super(app);
        const body = noteText.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---[ \t]*(\n|$)/, "");
        this.lines = body
            .split("\n")
            .filter((l) => !/^\s*#{1,6}\s/.test(l))
            .filter((l) => !/^\s*#[\w/-]+\s*$/.test(l))
            .filter((l) => !/^\s*<!--[\s\S]*?-->\s*$/.test(l))
            .map((l) => stripMarkdown(l).trim())
            .filter((l) => l.length > 0);
    }

    onOpen(): void {
        this.contentEl.addClass("sr-blurt");
        this.draw();
    }

    onClose(): void {
        this.contentEl.empty();
    }

    private draw(): void {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.createEl("h2", { text: msg("STUDY_POEM_TITLE", { note: this.file.basename }) });
        if (this.lines.length === 0) {
            contentEl.createEl("p", { text: msg("STUDY_POEM_EMPTY") });
            this.closeButton();
            return;
        }
        if (this.idx >= this.lines.length) {
            this.drawDone();
            return;
        }
        contentEl.createEl("p", { cls: "sr-blurt-hint", text: msg("STUDY_POEM_HINT") });
        if (this.idx === this.startIdx) {
            const opts = contentEl.createDiv({ cls: "sr-blurt-row" });
            opts.createSpan({ text: msg("STUDY_POEM_START") });
            const start = opts.createEl("input", { attr: { type: "number", min: "1" } });
            start.value = String(this.startIdx + 1);
            start.addEventListener("change", () => {
                const n = Math.min(
                    Math.max(1, Math.floor(Number(start.value) || 1)),
                    this.lines.length,
                );
                this.startIdx = n - 1;
                this.idx = this.startIdx;
                this.draw();
            });
            const lbl = opts.createEl("label");
            const box = lbl.createEl("input", { attr: { type: "checkbox" } });
            box.checked = this.strict;
            box.addEventListener("change", () => {
                this.strict = box.checked;
            });
            lbl.createSpan({ text: ` ${msg("STUDY_POEM_STRICT")}` });
        }
        const done = contentEl.createDiv({ cls: "sr-blurt-markup" });
        for (let i = 0; i < this.idx; i++)
            done.createDiv({ cls: "sr-blurt-unit", text: this.lines[i] });
        const target = contentEl.createDiv({ cls: "sr-blurt-unit" });
        target.createSpan({
            cls: "sr-blurt-seg-missing",
            text: msg("STUDY_POEM_LINE", { n: this.idx + 1 }),
        });
        const input = contentEl.createEl("textarea", {
            cls: "sr-blurt-input",
            attr: { rows: "2", placeholder: msg("STUDY_POEM_PLACEHOLDER") },
        });
        const row = contentEl.createDiv({ cls: "sr-blurt-row" });
        const check = row.createEl("button", { cls: "mod-cta", text: msg("STUDY_POEM_CHECK") });
        const hint = row.createEl("button", { text: msg("STUDY_POEM_HINT_BTN") });
        const next = row.createEl("button", { text: msg("STUDY_POEM_NEXT") });
        next.disabled = true;
        const feedback = contentEl.createDiv({ cls: "sr-blurt-help" });

        const submit = () => {
            if (this.revealed) return;
            this.revealed = true;
            const cmp = compareAnswers(this.lines[this.idx], input.value);
            const exact = this.strict
                ? input.value.trim() === this.lines[this.idx]
                : cmp !== null && cmp.exact;
            // a line recalled with a hint is shown as right but does not count as "exact"
            const ok = exact;
            if (ok && !this.hinted) this.correct++;
            feedback.setText(
                ok
                    ? msg("STUDY_VERDICT_MATCH")
                    : `${msg("STUDY_VERDICT_WRONG")} → ${this.lines[this.idx]}`,
            );
            input.disabled = true;
            check.disabled = true;
            next.disabled = false;
            next.focus();
        };
        hint.addEventListener("click", () => {
            this.hinted = true;
            const w = this.lines[this.idx].split(/\s+/)[0];
            if (input.value.trim() === "") input.value = `${w} `;
            input.focus();
        });
        check.addEventListener("click", submit);
        next.addEventListener("click", () => this.advance());
        input.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!this.revealed) submit();
                else this.advance();
            }
        });
        input.focus();
    }

    private advance(): void {
        this.idx++;
        this.revealed = false;
        this.hinted = false;
        this.draw();
    }

    private drawDone(): void {
        const { contentEl } = this;
        contentEl.createDiv({
            cls: "sr-blurt-score",
            text: msg("STUDY_POEM_SCORE", {
                correct: this.correct,
                total: this.lines.length - this.startIdx,
            }),
        });
        const row = contentEl.createDiv({ cls: "sr-blurt-row" });
        row.createEl("button", { text: msg("STUDY_BLURT_AGAIN") }).addEventListener("click", () => {
            this.idx = this.startIdx;
            this.correct = 0;
            this.revealed = false;
            this.hinted = false;
            this.draw();
        });
        this.closeButton(row);
    }

    private closeButton(row?: HTMLElement): void {
        const host = row ?? this.contentEl.createDiv({ cls: "sr-blurt-row" });
        host.createEl("button", {
            cls: "mod-cta",
            text: msg("STUDY_BLURT_CLOSE"),
        }).addEventListener("click", () => this.close());
    }
}
