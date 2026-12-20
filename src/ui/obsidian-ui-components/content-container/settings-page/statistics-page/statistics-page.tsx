import "src/ui/obsidian-ui-components/content-container/settings-page/statistics-page/statistics-page.css";
import {
    ArcElement,
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Filler,
    Legend,
    LinearScale,
    LineElement,
    PieController,
    PointElement,
    RadarController,
    RadialLinearScale,
    SubTitle,
    Title,
    Tooltip,
} from "chart.js";
import { Notice, Setting, SettingGroup } from "obsidian";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import h from "vhtml";

import { DataManager } from "src/data/data-manager";
import {
    buildMasteryProfile,
    MasteryAxis,
    MasteryProfile,
} from "src/data/data-structures/deck/mastery-profile";
import { Stats } from "src/data/data-structures/deck/stats";
import { SRSettings } from "src/data/settings";
import { SettingsManager } from "src/data/settings-manager";
import { t } from "src/lang/helpers";
import { msg } from "src/lang/messages/translate";
import SRPlugin from "src/main";
import { SRAlgorithmType } from "src/scheduling/algorithms/base/isr-algorithm";
import { RepItemState } from "src/scheduling/algorithms/base/repetition-item";
import { SRAlgorithm } from "src/scheduling/algorithms/base/sr-algorithm";
import { textInterval } from "src/scheduling/algorithms/osr/note-scheduling";
import {
    BADGE_METRICS,
    BadgeMetric,
    getBadges,
    METRIC_LABEL,
    sanitizeCustomBadges,
} from "src/study/badges";
import { GameStateHolder, MAX_FREEZES, reviewsToday, streakNow } from "src/study/gamification";
import { buildYearHeatmap, dayKey, summarizeHeatmap } from "src/study/heatmap";
import { accuracyByDeck, retentionStats, ReviewLogEntry } from "src/study/review-log";
import { ReviewLogRecorder } from "src/study/review-log-recorder";
import { SettingsPage } from "src/ui/obsidian-ui-components/content-container/settings-page/settings-page";
import { SettingsPageType } from "src/ui/obsidian-ui-components/content-container/settings-page/settings-page-manager";
import ChartComponent from "src/ui/obsidian-ui-components/content-container/settings-page/statistics-page/chart-component";
import NoteStatsComponent from "src/ui/obsidian-ui-components/content-container/settings-page/statistics-page/note-stats-component";
import { getKeysPreserveType, getTypedObjectEntries, mapRecord } from "src/utils/types";

Chart.register(
    BarElement,
    BarController,
    Legend,
    Title,
    Tooltip,
    SubTitle,
    CategoryScale,
    LinearScale,
    PieController,
    ArcElement,
    RadarController,
    RadialLinearScale,
    PointElement,
    LineElement,
    Filler,
);

/**
 * Represents a statistics settings page.
 *
 * @class StatisticsPage
 * @extends {SettingsPage}
 */
export class StatisticsPage extends SettingsPage {
    private forecastChart: ChartComponent | null = null;
    private intervalsChart: ChartComponent | null = null;
    private easesChart: ChartComponent | null = null;
    private cardTypesChart: ChartComponent | null = null;
    private masteryChart: ChartComponent | null = null;
    private heatmapChart: ChartComponent | null = null;
    private heatmapYearChart: ChartComponent | null = null;
    private masteryDeck = "";
    private noteStatsGrid: NoteStatsComponent | null = null;

    constructor(
        pageContainerEl: HTMLElement,
        plugin: SRPlugin,
        settingsManager: SettingsManager,
        dataManager: DataManager,
        pageType: SettingsPageType,
        openPage: (pageType: SettingsPageType) => void,
        scrollListener: (scrollPosition: number) => void,
    ) {
        super(
            pageContainerEl,
            plugin,
            settingsManager,
            dataManager,
            pageType,
            () => {},
            () => {},
            openPage,
            scrollListener,
        );
        this.containerEl.addClass("sr-statistics-page");
        this.plugin = plugin;
    }

    render(): void {
        this.destroyCharts();
        void this.renderCharts();
    }

    /**
     * Destroys the StatisticsPagea and all its components.
     */
    destroy(): void {
        this.destroyCharts();
        this.containerEl.removeEventListener("scroll", (_) => {
            this.scrollListener(this.containerEl.scrollTop);
        });
    }

    destroyCharts(): void {
        if (this.forecastChart !== null) this.forecastChart.destroy();
        if (this.intervalsChart !== null) this.intervalsChart.destroy();
        if (this.easesChart !== null) this.easesChart.destroy();
        if (this.cardTypesChart !== null) this.cardTypesChart.destroy();
        if (this.masteryChart !== null) this.masteryChart.destroy();
        if (this.heatmapChart !== null) this.heatmapChart.destroy();
        if (this.heatmapYearChart !== null) this.heatmapYearChart.destroy();
        if (this.noteStatsGrid !== null) this.noteStatsGrid.destroy();

        this.forecastChart = null;
        this.intervalsChart = null;
        this.easesChart = null;
        this.cardTypesChart = null;
        this.masteryChart = null;
        this.heatmapChart = null;
        this.heatmapYearChart = null;
        this.noteStatsGrid = null;

        this.containerEl.empty();
    }

    private renderRetention(reviewLog: ReviewLogEntry[]): void {
        const now = Date.now();
        const settings = this.settingsManager.settings;
        const group = new SettingGroup(this.containerEl).setHeading(msg("STATS_RETENTION_TITLE"));
        const month = retentionStats(reviewLog, now, 30);
        const all = retentionStats(reviewLog, now, 0);
        if (all.all.total === 0) {
            group.addSetting((setting: Setting) => {
                setting.setDesc(msg("STATS_RETENTION_NONE"));
            });
            return;
        }
        const fmt = (r: { passed: number; total: number }): string =>
            r.total === 0
                ? "—"
                : msg("STATS_RETENTION_ROW", {
                      pct: Math.round((r.passed / r.total) * 100),
                      ok: r.passed,
                      n: r.total,
                  });
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_RETENTION_YOUNG"))
                .setDesc(`${fmt(month.young)}  ·  ${fmt(all.young)}`);
        });
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_RETENTION_MATURE"))
                .setDesc(`${fmt(month.mature)}  ·  ${fmt(all.mature)}`);
        });
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_RETENTION_ALL"))
                .setDesc(`${fmt(month.all)}  ·  ${fmt(all.all)}`);
        });
        const note =
            settings.algorithm === SRAlgorithmType.FSRS
                ? `${msg("STATS_RETENTION_DESC")} ${msg("STATS_RETENTION_TARGET", {
                      pct: Math.round(settings.fsrsDesiredRetention * 100),
                  })}`
                : msg("STATS_RETENTION_DESC");
        this.containerEl.createDiv({ cls: "setting-item-description", text: note });
    }

    private renderGamification(reviewLog: ReviewLogEntry[]): void {
        const settings = this.settingsManager.settings;
        const now = Date.now();
        const group = new SettingGroup(this.containerEl).setHeading(msg("STATS_GAME_TITLE"));
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_GAME_ENABLE"))
                .setDesc(msg("STATS_GAME_ENABLE_DESC"))
                .addToggle((toggle) =>
                    toggle.setValue(settings.gamificationEnabled).onChange(async (value) => {
                        settings.gamificationEnabled = value;
                        await this.settingsManager.save();
                        this.render();
                    }),
                );
        });
        if (!settings.gamificationEnabled) return;
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_GAME_GOAL"))
                .setDesc(msg("STATS_GAME_GOAL_DESC"))
                .addSlider((slider) =>
                    slider
                        .setLimits(0, 200, 5)
                        .setValue(settings.dailyGoal)
                        .setDynamicTooltip()
                        .onChange(async (value) => {
                            settings.dailyGoal = value;
                            await this.settingsManager.save();
                        }),
                );
        });
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_GAME_SESSION_LIMIT"))
                .setDesc(msg("STATS_GAME_SESSION_LIMIT_DESC"))
                .addSlider((slider) =>
                    slider
                        .setLimits(0, 100, 5)
                        .setValue(settings.weakSessionLimit)
                        .setDynamicTooltip()
                        .onChange(async (value) => {
                            settings.weakSessionLimit = value;
                            await this.settingsManager.save();
                        }),
                );
        });
        const done = reviewsToday(reviewLog, now);
        const info = this.containerEl.createDiv({ cls: "setting-item-description" });
        if (settings.dailyGoal > 0)
            info.createDiv({
                text: msg("STATS_GAME_TODAY", { done, goal: settings.dailyGoal }),
            });
        info.createDiv({
            text: msg("STATS_GAME_FREEZES", {
                n: GameStateHolder.state.freezes,
                max: MAX_FREEZES,
            }),
        });

        this.containerEl.createEl("h4", { text: msg("STATS_GAME_BADGES") });
        const gridEl = this.containerEl.createDiv({ cls: "sr-badge-grid" });
        for (const b of getBadges(settings.customBadges)) {
            const cur = Math.min(b.value(reviewLog, now), b.target);
            const earned = cur >= b.target;
            const card = gridEl.createDiv({ cls: `sr-badge${earned ? " sr-badge-earned" : ""}` });
            if (b.custom) {
                const del = card.createEl("button", { cls: "sr-badge-remove", text: "×" });
                del.setAttr("aria-label", msg("STATS_GAME_BADGE_REMOVE"));
                del.addEventListener("click", () => {
                    void (async () => {
                        settings.customBadges = sanitizeCustomBadges(settings.customBadges).filter(
                            (c) => c.id !== b.id,
                        );
                        await this.settingsManager.save();
                        this.render();
                    })();
                });
            }
            const medal = card.createDiv({ cls: "sr-badge-medal" });
            medal.setCssProps({ "--sr-badge-pct": `${Math.round((cur / b.target) * 100)}%` });
            medal.createDiv({ cls: "sr-badge-medal-inner", text: b.icon });
            card.createDiv({ cls: "sr-badge-name", text: b.name });
            card.createDiv({ cls: "sr-badge-desc", text: b.desc });
            card.createDiv({
                cls: "sr-badge-progress",
                text: msg("STATS_GAME_PROGRESS", { cur, target: b.target }),
            });
        }
        this.renderBadgeForm(settings);
    }

    private renderBadgeForm(settings: SRSettings): void {
        const draft = { icon: "🏅", title: "", metric: "streak" as BadgeMetric, target: 5 };
        const group = new SettingGroup(this.containerEl).setHeading(msg("STATS_GAME_CUSTOM_TITLE"));
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_GAME_CUSTOM_NAME"))
                .setDesc(msg("STATS_GAME_CUSTOM_DESC"))
                .addText((text) =>
                    text.setPlaceholder("🏅").onChange((v) => {
                        draft.icon = v;
                    }),
                )
                .addText((text) =>
                    text.setPlaceholder(msg("STATS_GAME_CUSTOM_PLACEHOLDER")).onChange((v) => {
                        draft.title = v;
                    }),
                );
        });
        group.addSetting((setting: Setting) => {
            setting
                .setName(msg("STATS_GAME_CUSTOM_RULE"))
                .addDropdown((dd) => {
                    for (const m of BADGE_METRICS) dd.addOption(m, msg(METRIC_LABEL[m]));
                    dd.setValue(draft.metric).onChange((v) => {
                        draft.metric = v as BadgeMetric;
                    });
                })
                .addText((text) =>
                    text.setValue(String(draft.target)).onChange((v) => {
                        draft.target = Number(v);
                    }),
                )
                .addButton((btn) =>
                    btn
                        .setButtonText(msg("STATS_GAME_CUSTOM_ADD"))
                        .setCta()
                        .onClick(async () => {
                            const list = sanitizeCustomBadges(settings.customBadges);
                            const next = sanitizeCustomBadges([
                                ...list,
                                { ...draft, id: `custom-${Date.now()}` },
                            ]);
                            if (next.length === list.length) {
                                new Notice(msg("STATS_GAME_CUSTOM_INVALID"));
                                return;
                            }
                            settings.customBadges = next;
                            await this.settingsManager.save();
                            this.render();
                        }),
                );
        });
    }

    private async renderCharts(): Promise<void> {
        await this.dataManager.sync();

        // TODO: Add a loading screen while it syncs

        // Add forecast
        const cardStats: Stats | null = this.dataManager.osrCore.cardStats;
        if (cardStats === null) {
            return;
        }

        let maxN: number = cardStats.delayedDays.getMaxValue();
        for (let dueOffset = 0; dueOffset <= maxN; dueOffset++) {
            cardStats.delayedDays.clearCountIfMissing(dueOffset);
        }

        const dueDatesFlashcardsCopy: Record<number, number> = { 0: 0 };
        for (const [dueOffset, dueCount] of getTypedObjectEntries(cardStats.delayedDays.dict)) {
            if (dueOffset <= 0) {
                dueDatesFlashcardsCopy[0] += dueCount;
            } else {
                dueDatesFlashcardsCopy[dueOffset] = dueCount;
            }
        }

        const scheduledCount: number = cardStats.youngCount + cardStats.matureCount;
        maxN = Math.max(maxN, 1);

        new Setting(this.containerEl)
            .setName(t("PERIOD_TITLE"))
            .setDesc(t("PERIOD_DESC"))
            .addDropdown((el) => {
                el.addOption("month", t("MONTH"))
                    .addOption("quarter", t("QUARTER"))
                    .addOption("year", t("YEAR"))
                    .addOption("lifetime", t("LIFETIME"))
                    .setValue("month");

                el.selectEl.setAttr("id", "sr-chart-period");
            });

        new SettingGroup(this.containerEl)
            .setHeading(t("FORECAST"))
            .addSetting((setting: Setting) => {
                this.forecastChart = new ChartComponent(
                    setting.settingEl,
                    "forecastChart",
                    "forecastChartSummary",
                    "bar",
                    "",
                    t("FORECAST_DESC"),
                    Object.keys(dueDatesFlashcardsCopy),
                    Object.values(dueDatesFlashcardsCopy),
                    t("REVIEWS_PER_DAY", { avg: (scheduledCount / maxN).toFixed(1) }),
                    t("SCHEDULED"),
                    t("DAYS"),
                    t("NUMBER_OF_CARDS"),
                );
            });

        maxN = cardStats.intervals.getMaxValue();
        for (let interval = 0; interval <= maxN; interval++) {
            cardStats.intervals.clearCountIfMissing(interval);
        }

        // Add intervals
        const averageInterval: string = textInterval(
            Math.round((cardStats.intervals.getTotalOfValueMultiplyCount() / scheduledCount) * 10) /
                10 || 0,
            false,
        );
        const longestInterval: string = textInterval(cardStats.intervals.getMaxValue(), false);

        new SettingGroup(this.containerEl)
            .setHeading(t("INTERVALS"))
            .addSetting((setting: Setting) => {
                this.intervalsChart = new ChartComponent(
                    setting.settingEl,
                    "intervalsChart",
                    "intervalsChartSummary",
                    "bar",
                    "",
                    t("INTERVALS_DESC"),
                    Object.keys(cardStats.intervals.dict),
                    Object.values(cardStats.intervals.dict),
                    t("INTERVALS_SUMMARY", { avg: averageInterval, longest: longestInterval }),
                    t("COUNT"),
                    t("DAYS"),
                    t("NUMBER_OF_CARDS"),
                );
            });

        // Add eases
        const eases: number[] = getKeysPreserveType(cardStats.eases.dict);
        for (let ease = Math.min(...eases); ease <= Math.max(...eases); ease++) {
            cardStats.eases.clearCountIfMissing(ease);
        }
        const averageEase: number =
            Math.round(cardStats.eases.getTotalOfValueMultiplyCount() / scheduledCount) || 0;

        new SettingGroup(this.containerEl).setHeading(t("EASES")).addSetting((setting: Setting) => {
            this.easesChart = new ChartComponent(
                setting.settingEl,
                "easesChart",
                "easesChartSummary",
                "bar",
                "",
                "",
                Object.keys(cardStats.eases.dict),
                Object.values(cardStats.eases.dict),
                t("EASES_SUMMARY", { avgEase: averageEase }),
                t("COUNT"),
                t("EASES"),
                t("NUMBER_OF_CARDS"),
            );
        });

        // Add card types
        const totalCardsCount: number =
            this.dataManager.osrCore.reviewableDeckTree.getDistinctRepItemCount(
                RepItemState.AnyItem,
                true,
            );

        new SettingGroup(this.containerEl)
            .setHeading(t("CARD_TYPES"))
            .addSetting((setting: Setting) => {
                this.cardTypesChart = new ChartComponent(
                    setting.settingEl,
                    "cardTypesChart",
                    "cardTypesChartSummary",
                    "pie",
                    "",
                    t("CARD_TYPES_DESC"),
                    [
                        `${t("CARD_TYPE_NEW")} - ${Math.round((cardStats.newCount / totalCardsCount) * 100)}%`,
                        `${t("CARD_TYPE_YOUNG")} - ${Math.round(
                            (cardStats.youngCount / totalCardsCount) * 100,
                        )}%`,
                        `${t("CARD_TYPE_MATURE")} - ${Math.round(
                            (cardStats.matureCount / totalCardsCount) * 100,
                        )}%`,
                    ],
                    [cardStats.newCount, cardStats.youngCount, cardStats.matureCount],
                    t("CARD_TYPES_SUMMARY", { totalCardsCount }),
                );
            });

        // Mastery profile (radar): coverage per subdeck of the chosen deck
        const tree = this.dataManager.osrCore.reviewableDeckTree;
        const root =
            this.masteryDeck === ""
                ? tree
                : (tree.subdecks.find((d) => d.deckName === this.masteryDeck) ?? tree);
        const profile = buildMasteryProfile(root, msg("STATS_MASTERY_OTHER"));
        const reviewLog = await ReviewLogRecorder.snapshot();
        const accuracy = accuracyByDeck(reviewLog, Date.now());

        new SettingGroup(this.containerEl)
            .setHeading(msg("STATS_MASTERY_TITLE"))
            .addSetting((setting: Setting) => {
                setting.setName(msg("STATS_MASTERY_DECK")).addDropdown((el) => {
                    el.addOption("", msg("STATS_MASTERY_ALL"));
                    for (const d of tree.subdecks) el.addOption(d.deckName, d.deckName);
                    el.setValue(this.masteryDeck);
                    el.onChange((v) => {
                        this.masteryDeck = v;
                        this.render();
                    });
                });
            })
            .addSetting((setting: Setting) => {
                if (profile.total.total === 0) {
                    setting.setDesc(msg("STATS_MASTERY_EMPTY"));
                    return;
                }
                this.masteryChart = new ChartComponent(
                    setting.settingEl,
                    "masteryChart",
                    "masteryChartSummary",
                    "radar",
                    "",
                    msg("STATS_MASTERY_DESC"),
                    profile.axes.map((a) => a.name),
                    profile.axes.map((a) => Math.round(a.coverage)),
                    msg("STATS_MASTERY_SUMMARY", {
                        coverage: Math.round(profile.total.coverage),
                        mature: Math.round(profile.total.matureShare),
                        total: profile.total.total,
                    }),
                    msg("STATS_MASTERY_COVERAGE"),
                    "",
                    "",
                    msg("STATS_MASTERY_MATURE"),
                    profile.axes.map((a) => Math.round(a.matureShare)),
                    msg("STATS_MASTERY_ACCURACY"),
                    reviewLog.length > 0
                        ? profile.axes.map((a) => Math.round(accuracy.get(a.name) ?? 0))
                        : null,
                );
                this.drawMasteryTable(setting.settingEl, profile, accuracy);
            });

        // Reviews per day (last 30 days) + current streak, from the local review log
        const pad = (n: number) => String(n).padStart(2, "0");
        const localKey = (d: Date) =>
            `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const perDay = new Map<string, number>();
        for (const e of reviewLog) {
            const d = new Date(e.at);
            d.setHours(0, 0, 0, 0);
            const k = localKey(d);
            perDay.set(k, (perDay.get(k) ?? 0) + 1);
        }
        const heatLabels: string[] = [];
        const heatData: number[] = [];
        for (let i = 29; i >= 0; i--) {
            const k = localKey(
                new Date(today.getFullYear(), today.getMonth(), today.getDate() - i),
            );
            heatLabels.push(k.slice(5));
            heatData.push(perDay.get(k) ?? 0);
        }
        const streak = streakNow(reviewLog, Date.now());
        new SettingGroup(this.containerEl)
            .setHeading(msg("STATS_HEATMAP_TITLE"))
            .addSetting((setting: Setting) => {
                this.heatmapChart = new ChartComponent(
                    setting.settingEl,
                    "heatmapChart",
                    "heatmapChartSummary",
                    "bar",
                    "",
                    msg("STATS_HEATMAP_DESC"),
                    heatLabels,
                    heatData,
                    msg("STATS_HEATMAP_SUMMARY", { streak, total: reviewLog.length }),
                    msg("STATS_HEATMAP_SERIES"),
                    t("DAYS"),
                    t("COUNT"),
                );
            });

        const yearLabels: string[] = [];
        const yearData: number[] = [];
        for (let i = 364; i >= 0; i--) {
            const k = localKey(
                new Date(today.getFullYear(), today.getMonth(), today.getDate() - i),
            );
            yearLabels.push(k.slice(5));
            yearData.push(perDay.get(k) ?? 0);
        }
        new SettingGroup(this.containerEl)
            .setHeading(msg("STATS_HEATMAP_YEAR_TITLE"))
            .addSetting((setting: Setting) => {
                this.heatmapYearChart = new ChartComponent(
                    setting.settingEl,
                    "heatmapYearChart",
                    "heatmapYearChartSummary",
                    "bar",
                    "",
                    msg("STATS_HEATMAP_YEAR_DESC"),
                    yearLabels,
                    yearData,
                    msg("STATS_HEATMAP_SUMMARY", { streak, total: reviewLog.length }),
                    msg("STATS_HEATMAP_SERIES"),
                    t("DAYS"),
                    t("COUNT"),
                );
            });

        this.containerEl.createEl("h4", { text: msg("STATS_HEATMAP_CAL_TITLE") });
        this.containerEl.createDiv({
            cls: "setting-item-description",
            text: msg("STATS_HEATMAP_CAL_DESC"),
        });
        const grid = this.containerEl.createDiv({ cls: "sr-heatmap" });
        grid.setCssProps({
            display: "flex",
            gap: "3px",
            "overflow-x": "auto",
            // the page is a flex column: without this the scroll container shrinks to 0 height
            flex: "0 0 auto",
            "min-height": "100px",
            "padding-bottom": "6px",
        });
        const palette = [
            "var(--background-modifier-border)",
            "#9be9a8",
            "#40c463",
            "#30a14e",
            "#216e39",
        ];
        const periodDays = (period: string): number => {
            if (period === "quarter") return 91;
            if (period === "year") return 366;
            if (period === "lifetime") {
                if (reviewLog.length === 0) return 31;
                const first = Math.min(...reviewLog.map((e) => e.at));
                return Math.min(
                    1830,
                    Math.max(31, Math.ceil((Date.now() - first) / 86_400_000) + 1),
                );
            }
            return 31;
        };
        const summary = this.containerEl.createDiv({ cls: "sr-heatmap-summary" });
        const detail = this.containerEl.createDiv({ cls: "sr-heatmap-detail" });
        const showDay = (date: string): void => {
            detail.empty();
            const entries = reviewLog.filter((e) => dayKey(new Date(e.at)) === date);
            if (entries.length === 0) {
                detail.createDiv({ text: msg("STATS_HEATMAP_DAY_EMPTY", { date }) });
                return;
            }
            const real = entries.filter((e) => !e.bf);
            const acc =
                real.length > 0
                    ? Math.round((real.filter((e) => e.grade >= 3).length / real.length) * 100)
                    : 100;
            detail.createDiv({
                cls: "sr-heatmap-detail-title",
                text: msg("STATS_HEATMAP_DAY", { date, count: entries.length, acc }),
            });
            const byDeck = new Map<string, number>();
            for (const e of entries)
                byDeck.set(e.deck || "—", (byDeck.get(e.deck || "—") ?? 0) + 1);
            const chips = detail.createDiv({ cls: "sr-heatmap-detail-chips" });
            for (const [deck, n] of [...byDeck.entries()].sort((a, b) => b[1] - a[1]))
                chips.createSpan({ cls: "sr-heatmap-chip", text: `${deck} · ${n}` });
        };
        const drawCalendar = (period: string): void => {
            detail.empty();
            grid.empty();
            let prevMonth = -1;
            const s = this.settingsManager.settings;
            const goal = s.gamificationEnabled ? s.dailyGoal : 0;
            const weeksData = buildYearHeatmap(reviewLog, Date.now(), periodDays(period), goal);
            const labels = grid.createDiv();
            labels.setCssProps({
                display: "flex",
                "flex-direction": "column",
                gap: "3px",
                flex: "0 0 auto",
                "padding-right": "4px",
            });
            labels.createDiv({ cls: "sr-heatmap-month" });
            for (let r = 0; r < 7; r++) {
                const l = labels.createDiv({
                    cls: "sr-heatmap-weekday",
                    text:
                        r % 2 === 0
                            ? new Date(2024, 0, 1 + r).toLocaleDateString(undefined, {
                                  weekday: "short",
                              })
                            : "",
                });
                l.setCssProps({ height: "11px", "line-height": "11px" });
            }
            const sm = summarizeHeatmap(weeksData);
            summary.setText(
                sm.activeDays === 0
                    ? ""
                    : msg("STATS_HEATMAP_STATS", {
                          days: sm.activeDays,
                          longest: sm.longestStreak,
                          best: sm.bestDay,
                          n: sm.bestCount,
                      }),
            );
            for (const week of weeksData) {
                const col = grid.createDiv({ cls: "sr-heatmap-week" });
                const first = week.find((c) => c.inRange) ?? week[0];
                const month = Number(first.date.slice(5, 7)) - 1;
                col.createDiv({
                    cls: "sr-heatmap-month",
                    text:
                        month !== prevMonth
                            ? new Date(2000, month, 1).toLocaleString(undefined, { month: "short" })
                            : "",
                });
                prevMonth = month;
                col.setCssProps({
                    display: "flex",
                    "flex-direction": "column",
                    gap: "3px",
                    flex: "0 0 auto",
                });
                for (const cell of week) {
                    const el = col.createDiv({
                        cls: `sr-heatmap-cell sr-heatmap-l${cell.level}`,
                    });
                    el.setCssProps({
                        width: "11px",
                        height: "11px",
                        "min-width": "11px",
                        "min-height": "11px",
                        flex: "0 0 auto",
                        "border-radius": "2px",
                        background: palette[cell.level],
                    });
                    if (!cell.inRange) el.addClass("sr-heatmap-out");
                    if (cell.today) el.addClass("sr-heatmap-today");
                    el.setAttr(
                        "title",
                        msg("STATS_HEATMAP_CELL", { date: cell.date, count: cell.count }),
                    );
                    if (cell.inRange) {
                        el.setCssProps({ cursor: "pointer" });
                        el.addEventListener("click", () => {
                            grid.querySelectorAll(".sr-heatmap-selected").forEach((n) =>
                                n.removeClass("sr-heatmap-selected"),
                            );
                            el.addClass("sr-heatmap-selected");
                            showDay(cell.date);
                        });
                    }
                }
            }
        };
        const legend = this.containerEl.createDiv({ cls: "sr-heatmap-legend" });
        legend.createSpan({ text: msg("STATS_HEATMAP_LESS") });
        for (const color of palette) {
            const sw = legend.createDiv();
            sw.setCssProps({
                width: "11px",
                height: "11px",
                "border-radius": "2px",
                background: color,
            });
        }
        legend.createSpan({ text: msg("STATS_HEATMAP_MORE") });
        const periodEl = activeDocument.getElementById(
            "sr-chart-period",
        ) as HTMLSelectElement | null;
        drawCalendar(periodEl?.value ?? "month");
        periodEl?.addEventListener("change", () => drawCalendar(periodEl.value));

        this.renderRetention(reviewLog);
        this.renderGamification(reviewLog);

        const noteEases = mapRecord(
            SRAlgorithm.getInstance().noteStats().dict,
            (key: string, value: number): [string, number] => {
                return [key.split(".")[0], Math.round(value)];
            },
        );

        new SettingGroup(this.containerEl).setHeading(t("NOTES")).addSetting((setting: Setting) => {
            this.noteStatsGrid = new NoteStatsComponent(setting.settingEl, noteEases);
        });
    }

    private drawMasteryTable(
        parent: HTMLElement,
        profile: MasteryProfile,
        accuracy: Map<string, number>,
    ): void {
        const wrap = parent.createDiv({ cls: "sr-mastery-table" });
        const cols: [string, (a: MasteryAxis) => number | string][] = [
            [msg("STATS_MASTERY_TABLE_DECK"), (a) => a.name],
            [msg("STATS_MASTERY_TABLE_CARDS"), (a) => a.total],
            [msg("STATS_MASTERY_TABLE_NEW"), (a) => a.newCount],
            [msg("STATS_MASTERY_TABLE_YOUNG"), (a) => a.youngCount],
            [msg("STATS_MASTERY_TABLE_MATURE"), (a) => a.matureCount],
            [msg("STATS_MASTERY_TABLE_COVERAGE"), (a) => Math.round(a.coverage)],
            [msg("STATS_MASTERY_TABLE_EASE"), (a) => Math.round(a.averageEase)],
            [msg("STATS_MASTERY_TABLE_ACCURACY"), (a) => Math.round(accuracy.get(a.name) ?? 0)],
        ];
        let sortIdx = 5; // weakest coverage first
        let asc = true;
        const draw = () => {
            wrap.empty();
            const table = wrap.createEl("table");
            const head = table.createEl("thead").createEl("tr");
            cols.forEach(([label], i) => {
                const th = head.createEl("th", {
                    text: label + (i === sortIdx ? (asc ? " ▲" : " ▼") : ""),
                });
                th.addEventListener("click", () => {
                    if (sortIdx === i) asc = !asc;
                    else {
                        sortIdx = i;
                        asc = true;
                    }
                    draw();
                });
            });
            const body = table.createEl("tbody");
            const rows = [...profile.axes].sort((a, b) => {
                const va = cols[sortIdx][1](a);
                const vb = cols[sortIdx][1](b);
                const cmp =
                    typeof va === "number" && typeof vb === "number"
                        ? va - vb
                        : String(va).localeCompare(String(vb));
                return asc ? cmp : -cmp;
            });
            for (const a of rows) {
                const tr = body.createEl("tr");
                for (const [, get] of cols) tr.createEl("td", { text: String(get(a)) });
            }
        };
        draw();
    }
}
