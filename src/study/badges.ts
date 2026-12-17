import { MessageKey } from "src/lang/messages/en";
import { currentStreak, ReviewLogEntry } from "src/study/review-log";

export interface Badge {
    id: string;
    icon: string;
    titleKey: MessageKey;
    test: (log: ReviewLogEntry[], now: number) => boolean;
}

const dayMs = 86_400_000;
const todayCount = (log: ReviewLogEntry[], now: number) => {
    const today = Math.floor(now / dayMs);
    return log.filter((e) => Math.floor(e.at / dayMs) === today).length;
};

export const BADGES: Badge[] = [
    {
        id: "streak3",
        icon: "🔥",
        titleKey: "BADGE_STREAK3",
        test: (l, n) => currentStreak(l, n) >= 3,
    },
    {
        id: "streak7",
        icon: "🔥",
        titleKey: "BADGE_STREAK7",
        test: (l, n) => currentStreak(l, n) >= 7,
    },
    {
        id: "streak30",
        icon: "🏆",
        titleKey: "BADGE_STREAK30",
        test: (l, n) => currentStreak(l, n) >= 30,
    },
    { id: "reviews100", icon: "💯", titleKey: "BADGE_REVIEWS100", test: (l) => l.length >= 100 },
    { id: "reviews1000", icon: "🧠", titleKey: "BADGE_REVIEWS1000", test: (l) => l.length >= 1000 },
    { id: "day10", icon: "⚡", titleKey: "BADGE_DAY10", test: (l, n) => todayCount(l, n) >= 10 },
];

export function earnedBadges(log: ReviewLogEntry[], now: number): string[] {
    return BADGES.filter((b) => b.test(log, now)).map((b) => b.id);
}
