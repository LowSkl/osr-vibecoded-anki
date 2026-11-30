import { App, Modal } from "obsidian";

import { reviewStatusLines } from "src/anki/report-text";
import { SyncReport } from "src/anki/sync-engine";
import { summarizePlan } from "src/anki/sync-planner";
import { msg } from "src/lang/messages/translate";

const MAX_LISTED = 50;

/** Shows what a sync did (or, for a dry run, would do). Obsidian-coupled; not unit tested. */
export class AnkiReportModal extends Modal {
    constructor(
        app: App,
        private readonly report: SyncReport,
        private readonly newIdCount: number,
    ) {
        super(app);
    }

    onOpen(): void {
        const { contentEl, report } = this;
        contentEl.empty();
        contentEl.createEl("h2", {
            text: msg(report.dryRun ? "ANKI_REPORT_TITLE_PREVIEW" : "ANKI_REPORT_TITLE_DONE"),
        });

        contentEl.createEl("p", { text: summarizePlan(report.plan) });
        if (!report.dryRun) {
            contentEl.createEl("p", {
                text: msg("ANKI_REPORT_COUNTS", {
                    created: report.created,
                    updated: report.updated,
                    deleted: report.deleted,
                    media: report.mediaStored,
                }),
            });
        }
        if (this.newIdCount > 0) {
            contentEl.createEl("p", {
                text: msg(report.dryRun ? "ANKI_REPORT_IDS_PREVIEW" : "ANKI_REPORT_IDS_DONE", {
                    n: this.newIdCount,
                }),
            });
        }

        contentEl.createEl("h4", { text: msg("ANKI_REPORT_REVIEW_HEADING") });
        for (const line of reviewStatusLines(
            report.reviews,
            report.reviewsEnabled,
            report.reviewError,
        )) {
            contentEl.createEl("p", { text: line });
        }

        this.list(
            msg("ANKI_REPORT_LIST_CREATE"),
            report.plan.create.map((d) => `${d.sourcePath}:${d.lineNo + 1}`),
        );
        this.list(
            msg("ANKI_REPORT_LIST_UPDATE"),
            report.plan.update.map((u) => `${u.draft.sourcePath}:${u.draft.lineNo + 1}`),
        );
        this.list(
            msg("ANKI_REPORT_LIST_ORPHANS"),
            [...report.plan.orphans, ...report.plan.remove].map(
                (n) => n.fields["ObsidianID"] ?? String(n.noteId),
            ),
        );
        this.list(
            msg("ANKI_REPORT_LIST_PROBLEMS"),
            report.problems.map((p) => p.message),
        );
    }

    onClose(): void {
        this.contentEl.empty();
    }

    private list(title: string, items: string[]): void {
        if (items.length === 0) return;
        this.contentEl.createEl("h4", { text: `${title} (${items.length})` });
        const ul = this.contentEl.createEl("ul");
        for (const item of items.slice(0, MAX_LISTED)) ul.createEl("li", { text: item });
        if (items.length > MAX_LISTED) {
            ul.createEl("li", { text: msg("ANKI_REPORT_MORE", { n: items.length - MAX_LISTED }) });
        }
    }
}
