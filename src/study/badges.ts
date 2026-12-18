import { MessageKey } from "src/lang/messages/en";
import { msg } from "src/lang/messages/translate";
import { streakNow } from "src/study/gamification";
import { localDay, ReviewLogEntry } from "src/study/review-log";

export type BadgeMetric = "streak" | "reviews" | "today";
export const BADGE_METRICS: BadgeMetric[] = ["streak", "reviews", "today"];

/** A user-defined badge, stored in data.json under settings.customBadges. */
export interface CustomBadgeDef {
    id: string;
    icon: string;
    title: string;
    metric: BadgeMetric;
    target: number;
}

export interface Badge {
    id: string;
    icon: string;
    name: string;
    desc: string;
    target: number;
    custom: boolean;
    value: (log: ReviewLogEntry[], now: number) => number;
}

const todayCount = (log: ReviewLogEntry[], now: number) => {
    const today = localDay(now);
    return log.filter((e) => localDay(e.at) === today).length;
};
const total = (l: ReviewLogEntry[]) => l.length;

const METRIC_FN: Record<BadgeMetric, Badge["value"]> = {
    streak: streakNow,
    reviews: total,
    today: todayCount,
};
const METRIC_DESC: Record<BadgeMetric, MessageKey> = {
    streak: "BADGE_DESC_STREAK",
    reviews: "BADGE_DESC_REVIEWS",
    today: "BADGE_DESC_TODAY",
};
export const METRIC_LABEL: Record<BadgeMetric, MessageKey> = {
    streak: "BADGE_METRIC_STREAK",
    reviews: "BADGE_METRIC_REVIEWS",
    today: "BADGE_METRIC_TODAY",
};

const BUILTIN: {
    id: string;
    icon: string;
    name: MessageKey;
    metric: BadgeMetric;
    target: number;
}[] = [
    { id: "streak3", icon: "🔥", name: "BADGE_NAME_STREAK3", metric: "streak", target: 3 },
    { id: "streak7", icon: "🌟", name: "BADGE_NAME_STREAK7", metric: "streak", target: 7 },
    { id: "streak30", icon: "🏆", name: "BADGE_NAME_STREAK30", metric: "streak", target: 30 },
    { id: "reviews100", icon: "🎯", name: "BADGE_NAME_REVIEWS100", metric: "reviews", target: 100 },
    {
        id: "reviews1000",
        icon: "🧠",
        name: "BADGE_NAME_REVIEWS1000",
        metric: "reviews",
        target: 1000,
    },
    { id: "day10", icon: "⚡", name: "BADGE_NAME_DAY10", metric: "today", target: 10 },
];

/** Drops malformed entries from hand-edited data.json. */
export function sanitizeCustomBadges(raw: unknown): CustomBadgeDef[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>(BUILTIN.map((b) => b.id));
    const out: CustomBadgeDef[] = [];
    for (const r of raw as Record<string, unknown>[]) {
        if (typeof r !== "object" || r === null) continue;
        const metric = r.metric as BadgeMetric;
        const target = Number(r.target);
        const title = typeof r.title === "string" ? r.title.trim() : "";
        if (!BADGE_METRICS.includes(metric) || !Number.isFinite(target) || target < 1 || !title)
            continue;
        let id = typeof r.id === "string" && r.id ? r.id : `custom-${out.length + 1}`;
        while (seen.has(id)) id += "_";
        seen.add(id);
        out.push({
            id,
            icon: typeof r.icon === "string" && r.icon.trim() ? r.icon.trim().slice(0, 4) : "🏅",
            title,
            metric,
            target: Math.floor(target),
        });
    }
    return out;
}

export function getBadges(custom: unknown): Badge[] {
    const mk = (
        id: string,
        icon: string,
        name: string,
        metric: BadgeMetric,
        target: number,
        isCustom: boolean,
    ): Badge => ({
        id,
        icon,
        name,
        desc: msg(METRIC_DESC[metric], { n: target }),
        target,
        custom: isCustom,
        value: METRIC_FN[metric],
    });
    return [
        ...BUILTIN.map((b) => mk(b.id, b.icon, msg(b.name), b.metric, b.target, false)),
        ...sanitizeCustomBadges(custom).map((c) =>
            mk(c.id, c.icon, c.title, c.metric, c.target, true),
        ),
    ];
}

export function earnedBadges(log: ReviewLogEntry[], now: number, custom: unknown = []): string[] {
    return getBadges(custom)
        .filter((b) => b.value(log, now) >= b.target)
        .map((b) => b.id);
}
