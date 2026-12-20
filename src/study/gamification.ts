import { currentStreak, localDay, ReviewLogEntry } from "src/study/review-log";

export interface GameState {
    /** streak freezes in stock */
    freezes: number;
    /** local day indices bridged by a freeze */
    frozenDays: number[];
    /** day a freeze was last granted (one per day max) */
    lastGrantDay: number;
    /** day the daily-goal notice was last shown */
    goalNoticeDay: number;
}

export const DEFAULT_GAME_STATE: GameState = {
    freezes: 0,
    frozenDays: [],
    lastGrantDay: 0,
    goalNoticeDay: 0,
};
export const MAX_FREEZES = 2;
export const FREEZE_EVERY_DAYS = 7;

export class GameStateHolder {
    static state: GameState = { ...DEFAULT_GAME_STATE };
    static load(raw: Partial<GameState> | undefined): void {
        this.state = {
            ...DEFAULT_GAME_STATE,
            ...raw,
            frozenDays: Array.isArray(raw?.frozenDays) ? [...raw.frozenDays] : [],
        };
    }
}

export function streakNow(log: ReviewLogEntry[], now: number): number {
    return currentStreak(log, now, new Set(GameStateHolder.state.frozenDays));
}

/**
 * Distinct cards reviewed today. Counting raw answers would let twenty "Again" on one card
 * satisfy a daily goal; distinct cards measure what actually moved through memory.
 */
export function reviewsToday(log: ReviewLogEntry[], now: number): number {
    const today = localDay(now);
    const cards = new Set<string>();
    for (const e of log) if (localDay(e.at) === today) cards.add(e.key);
    return cards.size;
}

export interface FreezeUpdate {
    state: GameState;
    used: boolean;
    granted: boolean;
}

/** Spends a freeze on a missed yesterday (if it saves a live streak); grants one per 7-day streak. */
export function advanceFreezes(log: ReviewLogEntry[], now: number, st: GameState): FreezeUpdate {
    const days = new Set<number>();
    for (const e of log) days.add(localDay(e.at));
    const today = localDay(now);
    const state: GameState = { ...st, frozenDays: [...st.frozenDays] };
    const covered = (d: number) => days.has(d) || state.frozenDays.includes(d);
    let used = false;
    let granted = false;

    const y = today - 1;
    if (!days.has(today) && !covered(y) && covered(y - 1) && state.freezes > 0) {
        state.freezes--;
        state.frozenDays.push(y);
        used = true;
    }
    if (days.has(today) && state.lastGrantDay !== today && state.freezes < MAX_FREEZES) {
        const streak = currentStreak(log, now, new Set(state.frozenDays));
        if (streak > 0 && streak % FREEZE_EVERY_DAYS === 0) {
            state.freezes++;
            state.lastGrantDay = today;
            granted = true;
        }
    }
    // keep the list small
    state.frozenDays = state.frozenDays.filter((d) => d > today - 400);
    return { state, used, granted };
}
