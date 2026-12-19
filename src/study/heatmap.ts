import { ReviewLogEntry } from "src/study/review-log";

export interface HeatCell {
    date: string;
    count: number;
    level: 0 | 1 | 2 | 3 | 4;
    /** false = padding cell outside the requested range */
    inRange: boolean;
    today: boolean;
}

/** With a daily goal the shades are relative to it: the darkest one means "goal reached". */
export function heatLevel(count: number, goal = 0): 0 | 1 | 2 | 3 | 4 {
    if (count <= 0) return 0;
    if (goal > 0) {
        const p = count / goal;
        if (p < 0.34) return 1;
        if (p < 0.67) return 2;
        if (p < 1) return 3;
        return 4;
    }
    if (count <= 2) return 1;
    if (count <= 5) return 2;
    if (count <= 9) return 3;
    return 4;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** GitHub-style year grid: columns = weeks (Mon..Sun), rows = 7 days. */
export function buildYearHeatmap(
    log: ReviewLogEntry[],
    now: number,
    days = 365,
    goal = 0,
): HeatCell[][] {
    const end = new Date(now);
    end.setHours(0, 0, 0, 0);
    const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1));
    const dow = (start.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - dow);
    const counts = new Map<string, number>();
    for (const e of log) {
        const k = dayKey(new Date(e.at));
        counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const weeks: HeatCell[][] = [];
    for (let w = 0; ; w++) {
        const weekStart = new Date(
            gridStart.getFullYear(),
            gridStart.getMonth(),
            gridStart.getDate() + w * 7,
        );
        if (weekStart.getTime() > end.getTime()) break;
        const week: HeatCell[] = [];
        for (let r = 0; r < 7; r++) {
            const d = new Date(
                weekStart.getFullYear(),
                weekStart.getMonth(),
                weekStart.getDate() + r,
            );
            const inRange = d.getTime() >= start.getTime() && d.getTime() <= end.getTime();
            const c = inRange ? (counts.get(dayKey(d)) ?? 0) : 0;
            week.push({
                date: dayKey(d),
                count: c,
                level: inRange ? heatLevel(c, goal) : 0,
                inRange,
                today: d.getTime() === end.getTime(),
            });
        }
        weeks.push(week);
    }
    return weeks;
}

export interface HeatSummary {
    activeDays: number;
    longestStreak: number;
    bestDay: string;
    bestCount: number;
}

/** Totals over the in-range cells of a grid built by buildYearHeatmap. */
export function summarizeHeatmap(weeks: HeatCell[][]): HeatSummary {
    const cells = weeks.flat().filter((c) => c.inRange);
    let activeDays = 0;
    let run = 0;
    let longestStreak = 0;
    let bestDay = "";
    let bestCount = 0;
    for (const c of cells) {
        if (c.count > 0) {
            activeDays++;
            run++;
            longestStreak = Math.max(longestStreak, run);
            if (c.count > bestCount) {
                bestCount = c.count;
                bestDay = c.date;
            }
        } else run = 0;
    }
    return { activeDays, longestStreak, bestDay, bestCount };
}
