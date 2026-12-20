import { Notice, Plugin } from "obsidian";

import { CommandManager } from "src/command-manager";
import { DataManager } from "src/data/data-manager";
import { DebugLoggerInstance } from "src/data/debug-logger";
import { PluginDataError, PluginDataManager } from "src/data/plugin-data-manager";
import { SRSettings } from "src/data/settings";
import { SettingsManager } from "src/data/settings-manager";
import { t } from "src/lang/helpers";
import { LocaleManagerInstance } from "src/lang/locale-manager";
import { setTranslator } from "src/lang/messages/translate";
import { msg } from "src/lang/messages/translate";
import { NextNoteReviewHandler } from "src/note/next-note-review-handler";
import { NoteReviewQueue } from "src/note/note-review-queue";
import { RepItemState } from "src/scheduling/algorithms/base/repetition-item";
import { ReminderManager } from "src/scheduling/reminder-manager";
import { earnedBadges, getBadges } from "src/study/badges";
import { advanceFreezes, GameStateHolder, reviewsToday } from "src/study/gamification";
import { localDay, ReviewLogEntry } from "src/study/review-log";
import { buildBackfill } from "src/study/review-log-backfill";
import { ReviewLogRecorder, setReviewLogRoots } from "src/study/review-log-recorder";
import { REVIEW_QUEUE_VIEW_TYPE } from "src/ui/obsidian-ui-components/item-views/review-queue-list-view";
import { UIManager } from "src/ui/ui-manager";
import { TextDirection } from "src/utils/strings";

export default class SRPlugin extends Plugin {
    private _uiManager: UIManager | null = null;
    private _dataManager: DataManager | null = null;

    private _nextNoteReviewHandler: NextNoteReviewHandler | null = null;
    private _commandManager: CommandManager | null = null;
    private _reminderManager: ReminderManager | null = null;
    private logSaveTimer: number | null = null;
    private tickGame: (log: ReviewLogEntry[]) => void = () => undefined;
    private flushReviewLog: () => Promise<void> = () => Promise.resolve();
    private backfillReviewLog: () => Promise<void> = () => Promise.resolve();
    public isInitialized: boolean = false;

    async onload(): Promise<void> {
        try {
            // Load the plugin data and settings first, as other components depend on it being available during their initialization.
            const pluginDataManager = new PluginDataManager(this);
            await pluginDataManager.loadData();

            const settingsManager = new SettingsManager(
                pluginDataManager.pluginData.settings,
                async (settings: SRSettings) => {
                    await pluginDataManager.writeSettings(settings);
                },
            );

            // Texts of the Anki sync / study / local-AI features follow the plugin's language
            // setting (looked up on every call, so a later locale change is honoured).
            setTranslator((key, vars) => t(key, vars));

            this.dataManager = new DataManager(this, pluginDataManager, settingsManager);
            setReviewLogRoots(() => settingsManager.settings.flashcardTags);
            // The log can hold 20k entries: persist debounced instead of on every answer.
            this.flushReviewLog = async () => {
                if (this.logSaveTimer !== null) {
                    window.clearTimeout(this.logSaveTimer);
                    this.logSaveTimer = null;
                }
                await pluginDataManager.savePluginData();
            };
            ReviewLogRecorder.install({
                read: () => Promise.resolve(pluginDataManager.pluginData.reviewLog),
                write: (log) => {
                    pluginDataManager.pluginData.reviewLog = log;
                    if (this.logSaveTimer === null)
                        this.logSaveTimer = window.setTimeout(() => {
                            this.logSaveTimer = null;
                            void pluginDataManager.savePluginData();
                        }, 3000);
                    return Promise.resolve();
                },
            });
            this.backfillReviewLog = async () => {
                const pd = pluginDataManager.pluginData;
                if (pd.reviewLogBackfilled || this.dataManager.osrCore === null) return;
                const tree = this.dataManager.osrCore.reviewableDeckTree;
                // vault not scanned yet: try again on the next data-changed event
                if (tree.getRepItemCount(RepItemState.AnyItem, true) === 0) return;
                const extra = buildBackfill(tree, pd.reviewLog, Date.now());
                pd.reviewLog = [...extra, ...pd.reviewLog];
                pd.reviewLogBackfilled = true;
                // earned-by-history badges are granted silently (no notice storm on first run)
                pd.gamificationEarned = earnedBadges(
                    pd.reviewLog,
                    Date.now(),
                    settingsManager.settings.customBadges,
                );
                await pluginDataManager.savePluginData();
            };
            GameStateHolder.load(pluginDataManager.pluginData.gamificationState);
            const tickGame = (log: ReviewLogEntry[]): void => {
                const settings = settingsManager.settings;
                if (!settings.gamificationEnabled) return;
                const now = Date.now();
                const pd = pluginDataManager.pluginData;
                let dirty = false;

                const upd = advanceFreezes(log, now, GameStateHolder.state);
                if (upd.used || upd.granted) {
                    GameStateHolder.state = upd.state;
                    dirty = true;
                    if (upd.used) new Notice(msg("STATS_GAME_FREEZE_USED"), 6000);
                    if (upd.granted) new Notice(msg("STATS_GAME_FREEZE_EARNED"), 6000);
                }

                const today = localDay(now);
                const goal = settings.dailyGoal;
                if (
                    goal > 0 &&
                    GameStateHolder.state.goalNoticeDay !== today &&
                    reviewsToday(log, now) >= goal
                ) {
                    GameStateHolder.state = { ...GameStateHolder.state, goalNoticeDay: today };
                    dirty = true;
                    new Notice(msg("STATS_GAME_GOAL_DONE", { goal }), 6000);
                }

                const known = new Set(pd.gamificationEarned ?? []);
                const fresh = earnedBadges(log, now, settings.customBadges).filter(
                    (id) => !known.has(id),
                );
                if (fresh.length > 0) {
                    pd.gamificationEarned = [...known, ...fresh];
                    dirty = true;
                    for (const id of fresh) {
                        const b = getBadges(settings.customBadges).find((x) => x.id === id);
                        if (b)
                            new Notice(`${b.icon} ${msg("BADGE_EARNED", { name: b.name })}`, 6000);
                    }
                }
                if (dirty) {
                    pd.gamificationState = GameStateHolder.state;
                    void pluginDataManager.savePluginData();
                }
            };
            this.tickGame = tickGame;
            ReviewLogRecorder.setListener((log) => {
                tickGame(log);
                try {
                    if (settingsManager.settings.showStatusBar)
                        void this.uiManager.statusBarManager.refreshStreak();
                } catch {
                    /* UI not ready yet */
                }
            });
            const uiManager = new UIManager(this, settingsManager);
            this.uiManager = uiManager;
            this.commandManager = new CommandManager(this, settingsManager, uiManager);

            this.app.workspace.onLayoutReady(async () => {
                this.dataManager.loadData();

                // Set the preferred locale if it is not the default
                if (settingsManager.settings.preferredLocale !== "-") {
                    LocaleManagerInstance.getInstance().currentLocale =
                        settingsManager.settings.preferredLocale;
                }

                const noteReviewQueue = new NoteReviewQueue();
                this._nextNoteReviewHandler = new NextNoteReviewHandler(
                    this.app,
                    settingsManager.settings,
                    noteReviewQueue,
                );

                await this.dataManager.initOSRCore(noteReviewQueue, async () => {
                    await this.onOsrVaultDataChanged();
                });

                await this.uiManager.onLayoutReady();
                this.commandManager.onLayoutReady();
                this._reminderManager = new ReminderManager(this, this.uiManager, this.dataManager);

                this.isInitialized = true;
                this._reminderManager.restartReviewReminders();
            });
        } catch (error) {
            if (error instanceof PluginDataError || error instanceof Error) {
                console.warn("SRPlugin: Error in onLoad", error.message);
                DebugLoggerInstance.getInstance().log(
                    "SRPlugin: Error in onLoad: " + error.message,
                    "error",
                );
            } else {
                console.warn("SRPlugin: Error in onLoad");
                DebugLoggerInstance.getInstance().log("SRPlugin: Error in onLoad", "error");
            }
        }
    }

    get reminderManager(): ReminderManager {
        if (this._reminderManager === null) throw new Error("Reminder manager not initialized!!!");
        return this._reminderManager;
    }

    get uiManager(): UIManager {
        if (this._uiManager === null) throw new Error("UI manager not initialized!!!");
        return this._uiManager;
    }

    set uiManager(uiManager: UIManager) {
        this._uiManager = uiManager;
    }

    get nextNoteReviewHandler(): NextNoteReviewHandler {
        if (this._nextNoteReviewHandler === null)
            throw new Error("Next note review handler not initialized!!!");
        return this._nextNoteReviewHandler;
    }

    get commandManager(): CommandManager {
        if (this._commandManager === null) throw new Error("Command manager not initialized!!!");
        return this._commandManager;
    }

    set commandManager(commandManager: CommandManager) {
        this._commandManager = commandManager;
    }

    isUiManagerLoaded(): boolean {
        return this._uiManager !== null;
    }

    get dataManager(): DataManager {
        if (this._dataManager === null) throw new Error("Data manager not initialized!!!");
        return this._dataManager;
    }

    set dataManager(dataManager: DataManager) {
        this._dataManager = dataManager;
    }

    isDataManagerLoaded(): boolean {
        return this._dataManager !== null;
    }

    onunload(): void {
        // Persist first: the managers below are created in onLayoutReady and their getters throw
        // if the plugin is disabled before that, which must not lose the last review-log entries.
        void this.flushReviewLog();
        ReviewLogRecorder.uninstall();
        this._reminderManager?.stopReviewReminders();
        this.app.workspace.getLeavesOfType(REVIEW_QUEUE_VIEW_TYPE).forEach((leaf) => leaf.detach());
        this._uiManager?.destroy();
        this.commandManager?.onunload();
    }

    public addCustomHotkeys() {
        this.commandManager.addCustomHotkeys();
    }

    public removeCustomHotkeys() {
        this.commandManager.removeCustomHotkeys();
    }

    /**
     * Gets the text direction setting for the current Obsidian instance.
     */
    public getObsidianRtlSetting(): TextDirection {
        return activeDocument.body.hasClass("mod-rtl") ? TextDirection.Rtl : TextDirection.Ltr;
    }

    /**
     * Called when the OSR app core's data has changed.
     *
     * Anything that needs to be updated in the UI because of this change should be done here.
     */
    private async onOsrVaultDataChanged() {
        await this.backfillReviewLog();
        this.tickGame(await ReviewLogRecorder.snapshot());
        await this.uiManager.updateStatusBar();
        if (this.dataManager.data.settings.enableNoteReviewPaneOnStartup) {
            this.uiManager.sidebarManager.redraw();
        }
    }
}
