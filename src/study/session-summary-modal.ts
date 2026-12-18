import { App, Modal } from "obsidian";

import { msg } from "src/lang/messages/translate";
import { ReviewLogEntry } from "src/study/review-log";

/** Shown when a smart (weak-cards) session ends: how much, how accurate, what to work on. */
export class SessionSummaryModal extends Modal {
    constructor(
        app: App,
        private readonly log: ReviewLogEntry[],
        private readonly since: number,
    ) {
        super(app);
    }

    onOpen(): void {
        const { contentEl } = this;
        contentEl.addClass("sr-session-summary");
        contentEl.createEl("h2", { text: msg("STUDY_SUMMARY_TITLE") });
        const session = this.log.filter((e) => e.at >= this.since && !e.bf);
        if (session.length === 0) {
            contentEl.createEl("p", { text: msg("STUDY_SUMMARY_EMPTY") });
        } else {
            const ok = session.filter((e) => e.grade >= 3).length;
            const minutes = Math.max(1, Math.round((Date.now() - this.since) / 60_000));
            const stats = contentEl.createDiv({ cls: "sr-summary-stats" });
            const tile = (value: string, label: string) => {
                const t = stats.createDiv({ cls: "sr-summary-tile" });
                t.createDiv({ cls: "sr-summary-value", text: value });
                t.createDiv({ cls: "sr-summary-label", text: label });
            };
            tile(String(session.length), msg("STUDY_SUMMARY_CARDS"));
            tile(`${Math.round((ok / session.length) * 100)}%`, msg("STUDY_SUMMARY_ACCURACY"));
            tile(`${minutes}`, msg("STUDY_SUMMARY_MINUTES"));

            const miss = new Map<string, { bad: number; all: number }>();
            for (const e of session) {
                const m = miss.get(e.deck) ?? { bad: 0, all: 0 };
                m.all++;
                if (e.grade < 3) m.bad++;
                miss.set(e.deck, m);
            }
            const focus = [...miss.entries()]
                .filter(([deck, m]) => deck !== "" && m.bad > 0)
                .sort((a, b) => b[1].bad / b[1].all - a[1].bad / a[1].all)
                .slice(0, 3)
                .map(([deck, m]) => `${deck} (${m.bad}/${m.all})`);
            contentEl.createEl("p", {
                text:
                    focus.length > 0
                        ? msg("STUDY_SUMMARY_FOCUS", { decks: focus.join(", ") })
                        : msg("STUDY_SUMMARY_CLEAN"),
            });
        }
        contentEl
            .createEl("button", { cls: "mod-cta", text: msg("STUDY_BLURT_CLOSE") })
            .addEventListener("click", () => this.close());
    }

    onClose(): void {
        this.contentEl.empty();
    }
}
