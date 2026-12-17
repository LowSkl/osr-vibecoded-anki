import type { Deck } from "src/data/data-structures/deck/deck";
import { RepItemState } from "src/scheduling/algorithms/base/repetition-item";

/**
 * "Knowledge coverage" profile of a deck: one axis per subdeck, built from the cards' schedules.
 * Pure data logic (unit-tested); the radar chart itself lives in the statistics page.
 *
 * Coverage is schedule-based (new vs young vs mature), not review-accuracy: Obsidian does not keep
 * a per-review log, so a decayed error rate like Anki's is not available here.
 */

/** Same mature threshold as Stats.update(). */
export const MATURE_INTERVAL_DAYS = 32;

export interface MasteryAxis {
    name: string;
    total: number;
    newCount: number;
    youngCount: number;
    matureCount: number;
    /** 0..100: share of cards that are no longer new. */
    coverage: number;
    /** 0..100: share of cards with interval >= MATURE_INTERVAL_DAYS. */
    matureShare: number;
    /** 0 when nothing is scheduled yet. */
    averageEase: number;
    averageInterval: number;
}

export interface MasteryProfile {
    axes: MasteryAxis[];
    /** Aggregated over the whole profiled root (distinct cards, no double counting). */
    total: MasteryAxis;
}

function emptyAxis(name: string): MasteryAxis {
    return {
        name,
        total: 0,
        newCount: 0,
        youngCount: 0,
        matureCount: 0,
        coverage: 0,
        matureShare: 0,
        averageEase: 0,
        averageInterval: 0,
    };
}

function finalize(a: MasteryAxis, easeSum: number, intervalSum: number): MasteryAxis {
    const scheduled = a.youngCount + a.matureCount;
    a.coverage = a.total === 0 ? 0 : (scheduled / a.total) * 100;
    a.matureShare = a.total === 0 ? 0 : (a.matureCount / a.total) * 100;
    a.averageEase = scheduled === 0 ? 0 : easeSum / scheduled;
    a.averageInterval = scheduled === 0 ? 0 : intervalSum / scheduled;
    return a;
}

function axisFor(deck: Deck): MasteryAxis {
    const a = emptyAxis(deck.deckName);
    let easeSum = 0;
    let intervalSum = 0;
    const distinct = new Set(deck.getFlattenedRepItemArray(RepItemState.AnyItem, true));
    for (const card of distinct) {
        a.total++;
        if (card.isNew || card.scheduleInfo === null) {
            a.newCount++;
            continue;
        }
        const interval = card.scheduleInfo.interval;
        if (interval >= MATURE_INTERVAL_DAYS) a.matureCount++;
        else a.youngCount++;
        easeSum += card.scheduleInfo.latestEase;
        intervalSum += interval;
    }
    return finalize(a, easeSum, intervalSum);
}

function merge(axes: MasteryAxis[], name: string): MasteryAxis {
    const out = emptyAxis(name);
    let easeSum = 0;
    let intervalSum = 0;
    for (const a of axes) {
        out.total += a.total;
        out.newCount += a.newCount;
        out.youngCount += a.youngCount;
        out.matureCount += a.matureCount;
        const scheduled = a.youngCount + a.matureCount;
        easeSum += a.averageEase * scheduled;
        intervalSum += a.averageInterval * scheduled;
    }
    return finalize(out, easeSum, intervalSum);
}

/**
 * Profiles the immediate subdecks of `root` (or `root` itself when it has none). The biggest
 * decks get their own axis; the tail is merged into one "other" axis so the radar stays readable.
 */
export function buildMasteryProfile(root: Deck, otherLabel: string, maxAxes = 12): MasteryProfile {
    if (root.subdecks.length === 1 && root.subdecks[0].subdecks.length > 0) root = root.subdecks[0];
    const decks = root.subdecks.length > 0 ? [...root.subdecks] : [root];
    if (root.subdecks.length > 0 && (root.newRepItems.length > 0 || root.dueRepItems.length > 0))
        decks.push(root);
    const axes = decks.map(axisFor).sort((a, b) => b.total - a.total);

    let shown = axes;
    if (axes.length > maxAxes && maxAxes >= 2) {
        shown = [...axes.slice(0, maxAxes - 1), merge(axes.slice(maxAxes - 1), otherLabel)];
    }
    return { axes: shown, total: axisFor(root) };
}
