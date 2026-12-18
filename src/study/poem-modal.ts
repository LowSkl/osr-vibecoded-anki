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
    private hintLevel = 0;
    private cueOnly = false;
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
            const lbl2 = opts.createEl("label");
            const box2 = lbl2.createEl("input", { attr: { type: "checkbox" } });
            box2.checked = this.cueOnly;
            box2.addEventListener("change", () => {
                this.cueOnly = box2.checked;
                this.draw();
            });
            lbl2.createSpan({ text: ` ${msg("STUDY_POEM_CUE")}` });
        }
        const done = contentEl.createDiv({ cls: "sr-blurt-markup" });
        for (let i = this.cueOnly ? Math.max(0, this.idx - 1) : 0; i < this.idx; i++)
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
        const hintBox = contentEl.createDiv({ cls: "sr-blurt-hint" });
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
            if (ok && this.hintLevel === 0) this.correct++;
            feedback.empty();
            if (ok) {
                feedback.setText(msg("STUDY_VERDICT_MATCH"));
            } else {
                feedback.createDiv({
                    text: `${msg("STUDY_VERDICT_WRONG")} → ${this.lines[this.idx]}`,
                });
                if (cmp !== null && input.value.trim() !== "") {
                    const typed = feedback.createDiv({ cls: "sr-blurt-markup" });
                    for (const seg of cmp.typedSegments)
                        typed.createSpan({
                            cls:
                                seg.kind === "same"
                                    ? "sr-blurt-seg-recalled"
                                    : "sr-blurt-seg-other",
                            text: `${seg.text} `,
                        });
                    if (cmp.missingWords.length > 0)
                        feedback.createDiv({
                            cls: "sr-blurt-seg-missing",
                            text: msg("STUDY_POEM_MISSING", { words: cmp.missingWords.join(" ") }),
                        });
                }
            }
            input.disabled = true;
            check.disabled = true;
            next.disabled = false;
            next.focus();
        };
        hint.addEventListener("click", () => {
            const words = this.lines[this.idx].split(/\s+/);
            this.hintLevel = Math.min(2, this.hintLevel + 1);
            hintBox.setText(
                this.hintLevel === 1
                    ? `${words[0]} …`
                    : words.map((w) => `${Array.from(w)[0] ?? ""}…`).join(" "),
            );
            hint.setText(msg("STUDY_POEM_HINT_2"));
            hint.disabled = this.hintLevel >= 2;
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
        this.hintLevel = 0;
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
            this.hintLevel = 0;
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
