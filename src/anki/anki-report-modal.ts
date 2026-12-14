import { App, Modal } from "obsidian";

import { RemoteNote } from "src/anki/anki-types";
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
        private readonly onDeleteOrphans?: (noteIds: number[]) => Promise<void>,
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
            report.plan.remove.map((n) => n.fields["ObsidianID"] ?? String(n.noteId)),
        );
        this.orphanPicker(report.plan.orphans);
        this.list(
            msg("ANKI_REPORT_LIST_PROBLEMS"),
            report.problems.map((p) => p.message),
        );
    }

    onClose(): void {
        this.contentEl.empty();
    }

    /** Orphans are kept by default; the user ticks the ones to delete and confirms. */
    private orphanPicker(orphans: RemoteNote[]): void {
        if (orphans.length === 0) return;
        const { contentEl } = this;
        contentEl.createEl("h4", {
            text: `${msg("ANKI_REPORT_LIST_ORPHANS")} (${orphans.length})`,
        });
        contentEl.createEl("p", {
            cls: "setting-item-description",
            text: msg("ANKI_ORPHAN_HINT"),
        });
        const checks: { noteId: number; el: HTMLInputElement }[] = [];
        for (const n of orphans.slice(0, MAX_LISTED)) {
            const row = contentEl.createDiv();
            const el = row.createEl("input", { attr: { type: "checkbox" } });
            el.checked = false;
            const preview = (n.fields["Front"] ?? n.fields["Text"] ?? "")
                .replace(/<[^>]*>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 60);
            row.createSpan({
                text: ` ${n.deckName ?? "?"} · ${preview || n.fields["ObsidianID"] || n.noteId}`,
            });
            checks.push({ noteId: n.noteId, el });
        }
        if (orphans.length > MAX_LISTED) {
            contentEl.createEl("p", {
                text: msg("ANKI_REPORT_MORE", { n: orphans.length - MAX_LISTED }),
            });
        }
        if (!this.onDeleteOrphans) return;
        const btn = contentEl.createEl("button", { cls: "mod-warning" });
        const refresh = () => {
            const n = checks.filter((c) => c.el.checked).length;
            btn.setText(msg("ANKI_ORPHAN_DELETE_SELECTED", { n }));
            btn.disabled = n === 0;
        };
        for (const c of checks) c.el.addEventListener("change", refresh);
        refresh();
        btn.addEventListener("click", () => {
            const ids = checks.filter((c) => c.el.checked).map((c) => c.noteId);
            if (ids.length === 0) return;
            btn.disabled = true;
            void this.onDeleteOrphans?.(ids).then(() => this.close());
        });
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
