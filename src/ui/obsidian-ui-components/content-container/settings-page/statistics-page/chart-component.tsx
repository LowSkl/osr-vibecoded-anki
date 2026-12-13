import { Chart, ChartDataset, ChartTypeRegistry } from "chart.js";

import SettingsItemOverrideComponent from "src/ui/obsidian-ui-components/content-container/settings-page/statistics-page/settings-item-override-component";

/**
 * Represents a chart component.
 *
 * @class ChartComponent
 * @extends {SettingsItemOverrideComponent}
 */
export default class ChartComponent extends SettingsItemOverrideComponent {
    private canvasContainerEl: HTMLDivElement;
    private canvasEl: HTMLCanvasElement;
    private summaryEl: HTMLDivElement;
    private chart: Chart;

    constructor(
        parentContainerEl: HTMLElement,
        canvasId: string,
        summaryId: string,
        type: keyof ChartTypeRegistry,
        title: string,
        subtitle: string,
        labels: string[],
        data: number[],
        summary: string,
        seriesTitle = "",
        xAxisTitle = "",
        yAxisTitle = "",
        secondSeriesTitle = "",
        secondSeriesData: number[] | null = null,
        thirdSeriesTitle = "",
        thirdSeriesData: number[] | null = null,
    ) {
        super(parentContainerEl);
        this.containerEl.addClass("sr-chart-container");
        this.canvasContainerEl = this.containerEl.createDiv();
        this.canvasContainerEl.addClass("sr-chart-canvas-container");
        this.canvasEl = this.canvasContainerEl.createEl("canvas");
        this.canvasEl.id = canvasId;
        this.summaryEl = this.containerEl.createDiv();
        this.summaryEl.id = summaryId;

        const style = getComputedStyle(activeDocument.body);
        const textColor = style.getPropertyValue("--text-normal");

        const isRadar = type === "radar";
        const gridColor =
            style.getPropertyValue("--background-modifier-border").trim() ||
            "rgba(128,128,128,0.3)";

        let scales = {};
        let backgroundColor: string | string[] = ["#2196f3"];

        if (isRadar) {
            scales = {
                r: {
                    min: 0,
                    max: 100,
                    ticks: { stepSize: 25, color: textColor, backdropColor: "transparent" },
                    grid: { color: gridColor },
                    angleLines: { color: gridColor },
                    pointLabels: { color: textColor, font: { size: 11 } },
                },
            };
        } else if (type !== "pie") {
            scales = {
                x: {
                    title: {
                        display: xAxisTitle !== "",
                        text: xAxisTitle,
                        color: textColor,
                    },
                },
                y: {
                    title: {
                        display: yAxisTitle !== "",
                        text: yAxisTitle,
                        color: textColor,
                    },
                },
            };
        } else {
            backgroundColor = ["#2196f3", "#4caf50", "green"];
        }

        const shouldFilter = canvasId === "forecastChart" || canvasId === "intervalsChart";

        const datasets: ChartDataset[] = isRadar
            ? [
                  {
                      label: seriesTitle,
                      data,
                      backgroundColor: "rgba(33,150,243,0.25)",
                      borderColor: "#2196f3",
                      pointBackgroundColor: "#2196f3",
                      borderWidth: 2,
                      fill: true,
                  },
                  ...(secondSeriesData !== null
                      ? [
                            {
                                label: secondSeriesTitle,
                                data: secondSeriesData,
                                backgroundColor: "rgba(76,175,80,0.15)",
                                borderColor: "#4caf50",
                                pointBackgroundColor: "#4caf50",
                                borderWidth: 2,
                                fill: true,
                            },
                        ]
                      : []),
                  ...(thirdSeriesData !== null
                      ? [
                            {
                                label: thirdSeriesTitle,
                                data: thirdSeriesData,
                                backgroundColor: "rgba(255,152,0,0.15)",
                                borderColor: "#ff9800",
                                pointBackgroundColor: "#ff9800",
                                borderWidth: 2,
                                fill: true,
                            },
                        ]
                      : []),
              ]
            : [
                  {
                      label: seriesTitle,
                      backgroundColor,
                      data: shouldFilter ? data.slice(0, 31) : data,
                      borderRadius: 4,
                  },
              ];

        const statsChart = new Chart(activeDocument.getElementById(canvasId) as HTMLCanvasElement, {
            type,
            data: {
                labels: shouldFilter ? labels.slice(0, 31) : labels,
                datasets,
            },
            options: {
                scales,
                plugins: {
                    title: {
                        display: title !== "",
                        text: title,
                        font: {
                            size: 22,
                        },
                        color: textColor,
                    },
                    subtitle: {
                        display: subtitle !== "",
                        text: subtitle,
                        font: {
                            size: 16,
                            style: "italic",
                        },
                        color: textColor,
                        padding: { top: 0, bottom: 24 },
                    },
                    legend: {
                        display: isRadar,
                        position: "bottom",
                        labels: { color: textColor },
                    },
                },
                aspectRatio: isRadar ? 1.4 : 2,
                responsive: true,
                animation: {
                    duration: 0,
                },
            },
        });

        if (shouldFilter) {
            const chartPeriodEl = activeDocument.getElementById(
                "sr-chart-period",
            ) as HTMLSelectElement;
            chartPeriodEl.addEventListener("change", () => {
                let filteredLabels, filteredData;
                const chartPeriod = chartPeriodEl.value;
                if (chartPeriod === "month") {
                    filteredLabels = labels.slice(0, 31);
                    filteredData = data.slice(0, 31);
                } else if (chartPeriod === "quarter") {
                    filteredLabels = labels.slice(0, 91);
                    filteredData = data.slice(0, 91);
                } else if (chartPeriod === "year") {
                    filteredLabels = labels.slice(0, 366);
                    filteredData = data.slice(0, 366);
                } else {
                    filteredLabels = labels;
                    filteredData = data;
                }

                statsChart.data.labels = filteredLabels;
                statsChart.data.datasets[0] = {
                    ...statsChart.data.datasets[0],
                    label: seriesTitle,
                    backgroundColor,
                    data: filteredData,
                };
                statsChart.update();
            });
        }

        const canvasSummary: HTMLElement | null = activeDocument.getElementById(
            `${canvasId}Summary`,
        );

        if (canvasSummary) {
            canvasSummary.setText(summary);
            canvasSummary.setCssProps({
                "text-align": canvasId === "cardTypesChart" ? "right" : "center",
            });
        }
        this.chart = statsChart;
    }

    public destroy(): void {
        if (this.chart) this.chart.destroy();
        this.containerEl.empty();
    }
}
