import { App, Modal } from "obsidian";

import { reviewStatusLines } from "src/anki/report-text";
import { SyncReport } from "src/anki/sync-engine";
import { summarizePlan } from "src/anki/sync-planner";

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
            text: report.dryRun ? "Anki sync – preview (nothing was changed)" : "Anki sync – done",
        });

        contentEl.createEl("p", { text: summarizePlan(report.plan) });
        if (!report.dryRun) {
            contentEl.createEl("p", {
                text: `Created ${report.created}, updated ${report.updated}, deleted ${report.deleted}, images ${report.mediaStored}.`,
            });
        }
        if (this.newIdCount > 0) {
            contentEl.createEl("p", {
                text: report.dryRun
                    ? `${this.newIdCount} card(s) will get a block id (^sr-id-…) appended to their line in your notes on the first real sync.`
                    : `${this.newIdCount} card(s) received a block id (^sr-id-…) in your notes.`,
            });
        }

        contentEl.createEl("h4", { text: "Review history" });
        for (const line of reviewStatusLines(report.reviews, report.reviewsEnabled, report.reviewError)) {
            contentEl.createEl("p", { text: line });
        }

        this.list("Will be created", report.plan.create.map((d) => `${d.sourcePath}:${d.lineNo + 1}`));
        this.list(
            "Will be updated",
            report.plan.update.map((u) => `${u.draft.sourcePath}:${u.draft.lineNo + 1}`),
        );
        this.list(
            "In Anki but no longer in Obsidian",
            [...report.plan.orphans, ...report.plan.remove].map(
                (n) => n.fields["ObsidianID"] ?? String(n.noteId),
            ),
        );
        this.list("Problems", report.problems.map((p) => p.message));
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
            ul.createEl("li", { text: `… and ${items.length - MAX_LISTED} more` });
        }
    }
}
