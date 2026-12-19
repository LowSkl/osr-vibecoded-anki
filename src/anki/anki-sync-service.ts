import { arrayBufferToBase64, normalizePath, Notice, requestUrl, TFile } from "obsidian";

import {
    AnkiConnectClient,
    AnkiUnreachableError,
    HttpTransport,
} from "src/anki/anki-connect-client";
import { modelNamesFor } from "src/anki/anki-models";
import { AnkiReportModal } from "src/anki/anki-report-modal";
import { applyAnkiReviews } from "src/anki/anki-review-applier";
import { AnkiNoteDraft, AnkiNoteKind, SyncProblem } from "src/anki/anki-types";
import { buildDraft, deckTag, DraftOptions, QuestionInput } from "src/anki/note-draft-builder";
import { deckSyncId, generateObsidianId, resolveQuestionId } from "src/anki/obsidian-id";
import { AnkiReviewRecorder } from "src/anki/review-recorder";
import {
    ApplyPulled,
    buildCardRefs,
    cardIdxForOrd,
    makeOrdLookup,
    ReviewSyncReport,
    runReviewSync,
} from "src/anki/review-sync-engine";
import { ReviewSyncStateStore } from "src/anki/review-sync-state";
import { fetchRemoteNotes, MediaProvider, runSync, SyncReport } from "src/anki/sync-engine";
import { CardType, Question } from "src/data/data-structures/card/questions/question";
import { TopicPath } from "src/data/data-structures/deck/topic-path";
import { SettingsUtil, SRSettings } from "src/data/settings";
import { msg } from "src/lang/messages/translate";
import SRPlugin from "src/main";

/**
 * Obsidian-facing glue for the Anki sync: walks the vault, turns questions into drafts,
 * assigns block ids and hands everything to the (pure, unit tested) sync engine.
 *
 * This file is intentionally excluded from unit test coverage (see jest.config.js) because it
 * depends on the Obsidian runtime, like the other *-manager / data-store file modifiers.
 */

interface CollectResult {
    drafts: AnkiNoteDraft[];
    problems: SyncProblem[];
    /** Cards that got (or, in a dry run, would get) a new block id written into their note. */
    newIdCount: number;
    /** Questions of this scan by their Anki id, needed to apply pulled reviews. */
    questions: Map<string, Question>;
}

const obsidianTransport: HttpTransport = async (url, body) => {
    const response = await requestUrl({
        url,
        method: "POST",
        contentType: "application/json",
        body,
        throw: false,
    });
    return { status: response.status, text: response.text };
};

const STATE_FILE_NAME = "anki-sync-state.json";

export class AnkiSyncService {
    private running = false;
    private readonly stateStore: ReviewSyncStateStore;

    constructor(private readonly plugin: SRPlugin) {
        const adapter = plugin.app.vault.adapter;
        // `manifest.dir` is optional in Obsidian's typings; fall back to the standard location.
        const statePath = (): string =>
            normalizePath(
                `${plugin.manifest.dir ?? `${plugin.app.vault.configDir}/plugins/${plugin.manifest.id}`}/${STATE_FILE_NAME}`,
            );
        this.stateStore = new ReviewSyncStateStore({
            read: async () =>
                (await adapter.exists(statePath())) ? adapter.read(statePath()) : null,
            write: async (text) => adapter.write(statePath(), text),
        });
        // From now on every graded card is queued for Anki (only while the setting is on).
        AnkiReviewRecorder.install(this.stateStore, () => this.settings.ankiSyncReviews);
    }

    private get settings(): SRSettings {
        return this.plugin.dataManager.settingsManager.settings;
    }

    private createClient(): AnkiConnectClient {
        return new AnkiConnectClient(obsidianTransport, {
            url: this.settings.ankiConnectUrl,
            apiKey: this.settings.ankiApiKey,
        });
    }

    /** Removes tags from Anki's tag list that no note uses (e.g. old `deck::…` tags). */
    async clearUnusedTags(silent = false): Promise<void> {
        try {
            const client = this.createClient();
            const before = (await client.getTags()).length;
            await client.clearUnusedTags();
            const after = (await client.getTags()).length;
            if (!silent) new Notice(msg("ANKI_TAGS_CLEARED", { n: Math.max(0, before - after) }));
        } catch (e) {
            if (!silent) new Notice(`Anki: ${e instanceof Error ? e.message : String(e)}`, 8000);
            else console.error("SR Anki: clearing unused tags failed", e);
        }
    }

    async testConnection(): Promise<void> {
        try {
            const version = await this.createClient().getVersion();
            new Notice(msg("ANKI_NOTICE_CONNECTED", { version }));
        } catch (e) {
            new Notice(`Anki: ${e instanceof Error ? e.message : String(e)}`, 10000);
        }
    }

    /**
     * @param dryRun when true nothing is written to Anki or to the vault.
     */
    async run(dryRun: boolean): Promise<SyncReport | null> {
        if (this.running) {
            new Notice(msg("ANKI_NOTICE_BUSY"));
            return null;
        }
        this.running = true;
        try {
            new Notice(msg(dryRun ? "ANKI_NOTICE_PREVIEWING" : "ANKI_NOTICE_SYNCING"));

            const collected = await this.collectDrafts(!dryRun);
            const report = await runSync(
                this.createClient(),
                collected.drafts,
                {
                    modelPrefix: this.settings.ankiModelPrefix,
                    deleteOrphans: this.settings.ankiDeleteOrphans,
                    cleanMigrationDuplicates: this.settings.ankiCleanMigrationDuplicates,
                    dryRun,
                },
                this.mediaProvider,
            );
            report.problems.unshift(...collected.problems);

            report.reviewsEnabled = this.settings.ankiSyncReviews;
            if (report.reviewsEnabled) {
                try {
                    report.reviews = await this.syncReviews(collected, dryRun);
                    report.problems.push(...report.reviews.problems);
                } catch (e) {
                    // Content is already synchronised; do not hide that behind a failure notice.
                    console.error("SR Anki review sync failed:", e);
                    report.reviewError = e instanceof Error ? e.message : String(e);
                }
            }

            // Block ids and schedules were written to notes behind the plugin's back: refresh its
            // in-memory deck tree so an open or next review session sees them.
            const touchedNotes =
                collected.newIdCount > 0 || (report.reviews?.pulledReviews ?? 0) > 0;
            if (!dryRun && touchedNotes) {
                await this.plugin.dataManager.sync();
            }

            if (!dryRun && this.settings.ankiClearUnusedTags) await this.clearUnusedTags(true);

            new AnkiReportModal(
                this.plugin.app,
                report,
                collected.newIdCount,
                async (ids) => {
                    await this.createClient().deleteNotes(ids);
                    new Notice(msg("ANKI_ORPHAN_DELETED", { n: ids.length }));
                },
                async (noteId) => {
                    try {
                        await this.createClient().guiBrowse(`nid:${noteId}`);
                    } catch (e) {
                        new Notice(`Anki: ${e instanceof Error ? e.message : String(e)}`, 8000);
                    }
                },
                async (items) => {
                    const client = this.createClient();
                    for (const it of items) await client.removeTags([it.noteId], it.tags.join(" "));
                    await client.clearUnusedTags();
                    new Notice(msg("ANKI_TAGS_REMOVED", { n: items.length }));
                },
            ).open();
            return report;
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            console.error("SR Anki sync failed:", e);
            new Notice(
                e instanceof AnkiUnreachableError
                    ? message
                    : msg("ANKI_NOTICE_FAILED", { reason: message }),
                10000,
            );
            return null;
        } finally {
            this.running = false;
        }
    }

    /**
     * Two-way exchange of review history. Anki -> Obsidian reviews are replayed on the card's
     * schedule with their real timestamps; Obsidian -> Anki reviews are answered in Anki now.
     */
    private async syncReviews(
        collected: CollectResult,
        dryRun: boolean,
    ): Promise<ReviewSyncReport> {
        const client = this.createClient();
        const modelNames = modelNamesFor(this.settings.ankiModelPrefix);
        const remote = await fetchRemoteNotes(client, modelNames);
        const cards = await buildCardRefs(client, remote, modelNames);

        const draftsById = new Map<string, AnkiNoteDraft>();
        for (const d of collected.drafts) if (d.obsidianId) draftsById.set(d.obsidianId, d);

        const applyPulled: ApplyPulled = async (item) => {
            const question = collected.questions.get(item.obsidianId);
            const draft = draftsById.get(item.obsidianId);
            // Card removed from the vault, or its mapping is unknown: nothing to update.
            if (!question || !draft) return;
            const idx = cardIdxForOrd(draft, item.ord);
            const card = idx >= 0 ? question.cards[idx] : undefined;
            if (!card) return;
            await applyAnkiReviews(question, card, item.reviews);
        };

        const report = await runReviewSync(
            client,
            cards,
            makeOrdLookup(collected.drafts),
            this.stateStore,
            applyPulled,
            { dryRun },
        );
        return report;
    }

    private readonly mediaProvider: MediaProvider = async (ref, draft) => {
        const { app } = this.plugin;
        const file = app.metadataCache.getFirstLinkpathDest(ref.linkTarget, draft.sourcePath);
        if (!(file instanceof TFile)) return null;
        return arrayBufferToBase64(await app.vault.readBinary(file));
    };

    private async collectDrafts(assignIds: boolean): Promise<CollectResult> {
        const { app, dataManager } = this.plugin;
        const settings = this.settings;
        const result: CollectResult = {
            drafts: [],
            problems: [],
            newIdCount: 0,
            questions: new Map<string, Question>(),
        };

        const draftOptions: DraftOptions = {
            rootDeck: settings.ankiRootDeck,
            stripRootTags: settings.ankiStripRootTag
                ? settings.flashcardTags.map((t) => t.replace(/^#/, "").split("/")[0])
                : [],
            tagPrefix: settings.ankiTagPrefix,
            includeContext: settings.ankiIncludeContext,
        };

        for (const file of app.vault.getMarkdownFiles()) {
            if (SettingsUtil.isPathInFoldersToIgnore(settings, file.path)) continue;

            const srFile = dataManager.createSRNoteTFile(file);
            if (SettingsUtil.isAnyTagIgnoredForFlashcards(settings, srFile.getAllTagsFromCache())) {
                continue;
            }
            if (!TopicPath.getTopicPathOfFile(srFile, settings).hasPath) continue;

            const note = await dataManager.loadNote(file);
            if (!note) continue;

            for (const question of note.questionList) {
                const input = this.toQuestionInput(
                    question,
                    file,
                    assignIds,
                    result,
                    app.vault.getName(),
                );
                if (!input) continue;

                // Parity with Obsidian: a card tagged with several flashcards topics lives in
                // several decks, so emit one Anki note per deck. Extra decks get a derived
                // ObsidianID suffix so they are distinct notes, not "duplicate id" problems.
                const paths =
                    question.topicPathList && question.topicPathList.list.length > 0
                        ? question.topicPathList.list
                        : [null];
                const tagMode = this.settings.ankiDeckMode === "tags";
                const emit = tagMode ? paths.slice(0, 1) : paths;
                const deckTags = tagMode
                    ? paths
                          .filter((x): x is TopicPath => x !== null)
                          .flatMap((x) => {
                              const stripped = deckTag(x.path, draftOptions.stripRootTags);
                              const raw = x.path.join("::");
                              const prefix = this.settings.ankiTagPrefix.trim();
                              const managed =
                                  stripped === ""
                                      ? []
                                      : [
                                            prefix === ""
                                                ? `deck::${stripped}`
                                                : `${prefix}::deck::${stripped}`,
                                        ];
                              return raw === "" ? managed : [...managed, raw];
                          })
                          .filter((t) => t.length > 0)
                    : [];
                emit.forEach((tp, i) => {
                    const syncId =
                        input.obsidianId === null ? null : deckSyncId(input.obsidianId, i);
                    const perDeck: QuestionInput = {
                        ...input,
                        obsidianId: syncId,
                        topicPath: tp ? tp.path : input.topicPath,
                        extraTags: deckTags,
                    };
                    // NB: the repo does not enable strictNullChecks, so `!built.ok` would not narrow.
                    const built = buildDraft(perDeck, draftOptions);
                    if (syncId) result.questions.set(syncId, question);

                    if (built.ok === false) {
                        result.problems.push({
                            kind:
                                built.reason === "empty-card" ? "empty-card" : "unsupported-cloze",
                            message: `${file.path}:${question.lineNo + 1}: ${built.detail}`,
                            sourcePath: file.path,
                            lineNo: question.lineNo,
                        });
                    } else {
                        result.drafts.push(built.draft);
                    }
                });
            }

            // Persist freshly assigned block ids (one write per note).
            if (assignIds && note.hasChanged) {
                await note.writeNoteFile(settings);
            }
        }

        return result;
    }

    private toQuestionInput(
        question: Question,
        file: TFile,
        assignIds: boolean,
        collected: CollectResult,
        vaultName: string,
    ): QuestionInput | null {
        const text = question.questionText;
        let id = resolveQuestionId(file.path, text.obsidianBlockId);

        if (id === null) {
            if (text.endsWithCodeBlock()) {
                // Obsidian does not accept a block id directly after a closing code fence.
                collected.problems.push({
                    kind: "id-not-assignable",
                    message: msg("ANKI_PROBLEM_ID_NOT_ASSIGNABLE", {
                        where: `${file.path}:${question.lineNo + 1}`,
                    }),
                    sourcePath: file.path,
                    lineNo: question.lineNo,
                });
                return null;
            }
            collected.newIdCount++;
            if (assignIds) {
                id = generateObsidianId();
                text.obsidianBlockId = `^${id}`;
                question.hasChanged = true;
            }
        }

        const type = kindOf(question.questionType);
        const base = {
            obsidianId: id,
            type,
            topicPath: question.topicPathList?.list[0]?.path ?? [],
            notePath: file.path,
            noteBasename: file.basename,
            lineNo: question.lineNo,
            sourceUri: `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(file.path)}`,
            context: question.questionContext ?? [],
        };

        if (type === "cloze") {
            return {
                ...base,
                clozeText: text.actualQuestion,
                clozePatterns: this.settings.clozePatterns,
            };
        }
        const card = question.cards?.[0];
        return { ...base, front: card?.front ?? "", back: card?.back ?? "" };
    }
}

function kindOf(type: CardType): AnkiNoteKind {
    switch (type) {
        case CardType.SingleLineReversed:
        case CardType.MultiLineReversed:
            return "reversed";
        case CardType.Cloze:
            return "cloze";
        default:
            return "basic";
    }
}
