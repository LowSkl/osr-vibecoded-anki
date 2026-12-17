import { buildYearHeatmap, heatLevel } from "src/study/heatmap";
import { ReviewLogEntry } from "src/study/review-log";

const e = (at: number): ReviewLogEntry => ({ key: "k", deck: "d", grade: 3, at });

describe("heatmap", () => {
    test("levels", () => {
        expect(heatLevel(0)).toBe(0);
        expect(heatLevel(2)).toBe(1);
        expect(heatLevel(5)).toBe(2);
        expect(heatLevel(9)).toBe(3);
        expect(heatLevel(10)).toBe(4);
    });
    test("grid is weeks of 7 days and counts land on the right day", () => {
        const now = new Date("2026-06-15T12:00:00").getTime();
        const weeks = buildYearHeatmap([e(now), e(now)], now, 30);
        expect(weeks.every((w) => w.length === 7)).toBe(true);
        const flat = weeks.flat().filter((c) => c.inRange);
        expect(flat.length).toBe(30);
        const today = flat[flat.length - 1];
        expect(today.count).toBe(2);
        expect(today.level).toBe(1);
    });
});
