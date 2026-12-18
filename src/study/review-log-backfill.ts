import type { Moment } from "moment";

// import type { Card } from "src/data/data-structures/card/card";
import type { Deck } from "src/data/data-structures/deck/deck";
import { RepItemScheduleInfoFsrs } from "src/scheduling/algorithms/fsrs/rep-item-schedule-info-fsrs";
import { cardKeyOf, ReviewLogEntry } from "src/study/review-log";
import { groupFromPath } from "src/study/review-log-recorder";

/** One synthetic "last review" per already-scheduled card; flagged bf (heatmap/streak only). */
export function buildBackfill(
    tree: Deck,
    existing: ReviewLogEntry[],
    now: number,
): ReviewLogEntry[] {
    const known = new Set(existing.map((e) => e.key));
    const out: ReviewLogEntry[] = [];
    const seen = new Set<unknown>();
    const walk = (deck: Deck): void => {
        for (const item of [...deck.newRepItems, ...deck.dueRepItems]) {
            if (seen.has(item)) continue;
            seen.add(item);
            const card = item;
            const info = card.scheduleInfo;
            if (card.isNew || !info || !card.question) continue;
            let last: Moment | null = null;
            if (info instanceof RepItemScheduleInfoFsrs && info.lastReview) last = info.lastReview;
            else if (info.dueDate)
                last = info.dueDate.clone().subtract(info.interval, "d").hour(12);
            if (!last || !last.isValid()) continue;
            const at = Math.min(last.valueOf(), now);
            if (at < 946_684_800_000) continue; // dummy "new" dates (2000-01-01)
            const key = cardKeyOf(card.question.note.filePath, card.cardIdx, card.front);
            if (known.has(key)) continue;
            known.add(key);
            out.push({
                key,
                deck: groupFromPath(deck.getTopicPath().path),
                grade: 3,
                at,
                bf: true,
            });
        }
        for (const sub of deck.subdecks) walk(sub);
    };
    walk(tree);
    return out.sort((a, b) => a.at - b.at);
}
