import { App, Modal, TFile } from "obsidian";

import { MembershipConflict, RemoteNote } from "src/anki/anki-types";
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
        private readonly onOpenInAnki?: (noteId: number) => Promise<void>,
        private readonly onRemoveTags?: (
            items: { noteId: number; tags: string[] }[],
        ) => Promise<void>,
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
        this.membershipList(report.plan.membership);
        this.orphanPicker(report.plan.orphans);
        this.list(
            msg("ANKI_REPORT_LIST_PROBLEMS"),
            report.problems.map((p) => p.message),
        );
    }

    onClose(): void {
        this.contentEl.empty();
    }

    /** Orphans are kept by default; the user ticks the ones to delete (per deck, all, or leftovers). */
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
        const dupes = new Set(this.report.plan.migrationDuplicates);
        const checks: { noteId: number; deck: string; dupe: boolean; el: HTMLInputElement }[] = [];
        const btn = this.onDeleteOrphans
            ? contentEl.createEl("button", { cls: "mod-warning" })
            : null;
        const refresh = () => {
            if (!btn) return;
            const n = checks.filter((c) => c.el.checked).length;
            btn.setText(msg("ANKI_ORPHAN_DELETE_SELECTED", { n }));
            btn.disabled = n === 0;
        };
        const setAll = (pred: (c: (typeof checks)[number]) => boolean, value: boolean) => {
            for (const c of checks) if (pred(c)) c.el.checked = value;
            refresh();
        };

        const bar = contentEl.createDiv({ cls: "sr-blurt-row" });
        bar.createEl("button", { text: msg("ANKI_ORPHAN_SELECT_ALL") }).addEventListener(
            "click",
            () => setAll(() => true, true),
        );
        bar.createEl("button", { text: msg("ANKI_ORPHAN_SELECT_NONE") }).addEventListener(
            "click",
            () => setAll(() => true, false),
        );
        if (dupes.size > 0)
            bar.createEl("button", {
                text: msg("ANKI_ORPHAN_SELECT_DUPES", { n: dupes.size }),
            }).addEventListener("click", () => {
                setAll(() => true, false);
                setAll((c) => c.dupe, true);
            });

        const byDeck = new Map<string, RemoteNote[]>();
        for (const n of orphans) {
            const deck = n.deckName ?? "?";
            byDeck.set(deck, [...(byDeck.get(deck) ?? []), n]);
        }
        const list = contentEl.createDiv();
        list.setCssProps({ "max-height": "320px", "overflow-y": "auto", flex: "0 0 auto" });
        for (const [deck, notes] of [...byDeck.entries()].sort((a, b) =>
            a[0].localeCompare(b[0]),
        )) {
            const head = list.createDiv();
            head.setCssProps({ "font-weight": "600", margin: "6px 0 2px" });
            const deckBox = head.createEl("input", { attr: { type: "checkbox" } });
            head.createSpan({ text: ` ${deck} (${notes.length})` });
            deckBox.addEventListener("change", () =>
                setAll((c) => c.deck === deck, deckBox.checked),
            );
            for (const n of notes) {
                const row = list.createDiv();
                row.setCssProps({ "padding-left": "18px" });
                const el = row.createEl("input", { attr: { type: "checkbox" } });
                const preview = (n.fields["Front"] ?? n.fields["Text"] ?? "")
                    .replace(/<[^>]*>/g, " ")
                    .replace(/\s+/g, " ")
                    .trim()
                    .slice(0, 60);
                row.createSpan({
                    text: ` ${preview || n.fields["ObsidianID"] || n.noteId}${dupes.has(n) ? " ·⧉" : ""}`,
                });
                el.addEventListener("change", refresh);
                checks.push({ noteId: n.noteId, deck, dupe: dupes.has(n), el });
            }
        }
        if (!btn) return;
        refresh();
        btn.addEventListener("click", () => {
            const ids = checks.filter((c) => c.el.checked).map((c) => c.noteId);
            if (ids.length === 0) return;
            btn.disabled = true;
            void this.onDeleteOrphans?.(ids).then(() => this.close());
        });
    }

    /** Report only: where Anki and Obsidian disagree about a card's deck, with jump buttons. */
    private membershipList(items: MembershipConflict[]): void {
        if (items.length === 0) return;
        const { contentEl } = this;
        contentEl.createEl("h4", {
            text: `${msg("ANKI_MEMBERSHIP_HEADING")} (${items.length})`,
        });
        contentEl.createEl("p", {
            cls: "setting-item-description",
            text: msg("ANKI_MEMBERSHIP_HINT"),
        });
        const stale = items.filter((c) => c.extraDeckTags.length > 0);
        if (this.onRemoveTags && stale.length > 0) {
            const all = contentEl.createEl("button", {
                cls: "mod-warning",
                text: msg("ANKI_MEMBERSHIP_REMOVE_ALL", { n: stale.length }),
            });
            all.addEventListener("click", () => {
                all.disabled = true;
                void this.onRemoveTags?.(
                    stale.map((c) => ({ noteId: c.noteId, tags: c.extraDeckTags })),
                );
            });
        }
        const box = contentEl.createDiv();
        box.setCssProps({ "max-height": "260px", "overflow-y": "auto", flex: "0 0 auto" });
        for (const c of items.slice(0, 200)) {
            const row = box.createDiv({ cls: "sr-blurt-row" });
            const info = row.createDiv();
            info.setCssProps({ flex: "1 1 auto" });
            info.createDiv({ text: `${c.sourcePath}:${c.lineNo + 1}` });
            const parts: string[] = [];
            if (c.ankiDeck !== null && c.ankiDeck !== c.obsidianDeck)
                parts.push(
                    msg("ANKI_MEMBERSHIP_DECK", { obsidian: c.obsidianDeck, anki: c.ankiDeck }),
                );
            if (c.extraDeckTags.length > 0)
                parts.push(msg("ANKI_MEMBERSHIP_TAGS", { tags: c.extraDeckTags.join(", ") }));
            const detail = info.createDiv({ text: parts.join(" · ") });
            detail.setCssProps({ color: "var(--text-muted)", "font-size": "12px" });
            row.createEl("button", { text: msg("ANKI_MEMBERSHIP_OPEN_NOTE") }).addEventListener(
                "click",
                () => void this.openNote(c),
            );
            if (this.onRemoveTags && c.extraDeckTags.length > 0) {
                const rm = row.createEl("button", { text: msg("ANKI_MEMBERSHIP_REMOVE_TAGS") });
                rm.addEventListener("click", () => {
                    rm.disabled = true;
                    void this.onRemoveTags?.([{ noteId: c.noteId, tags: c.extraDeckTags }]);
                });
            }
            if (this.onOpenInAnki)
                row.createEl("button", {
                    text: msg("ANKI_MEMBERSHIP_OPEN_ANKI"),
                }).addEventListener("click", () => void this.onOpenInAnki?.(c.noteId));
        }
        if (items.length > 200)
            contentEl.createEl("p", { text: msg("ANKI_REPORT_MORE", { n: items.length - 200 }) });
    }

    private async openNote(c: MembershipConflict): Promise<void> {
        const file = this.app.vault.getAbstractFileByPath(c.sourcePath);
        if (!(file instanceof TFile)) return;
        const leaf = this.app.workspace.getLeaf(false);
        await leaf.openFile(file, { eState: { line: c.lineNo } });
        this.close();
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
