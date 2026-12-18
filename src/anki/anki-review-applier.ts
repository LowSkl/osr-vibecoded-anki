import moment from "moment";

import { AnkiReview } from "src/anki/anki-types";
import { isNewerThanLocal } from "src/anki/review-freshness";
import { gradeToReviewResponse } from "src/anki/review-hook";
import { DataStore } from "src/data/data-store/base/data-store";
import { Card } from "src/data/data-structures/card/card";
import { Question } from "src/data/data-structures/card/questions/question";
import { SRAlgorithmType } from "src/scheduling/algorithms/base/isr-algorithm";
import { RepItemScheduleInfo } from "src/scheduling/algorithms/base/rep-item-schedule-info";
import { SRAlgorithm } from "src/scheduling/algorithms/base/sr-algorithm";
import { RepItemScheduleInfoFsrs } from "src/scheduling/algorithms/fsrs/rep-item-schedule-info-fsrs";
import { RepItemScheduleInfoOsr } from "src/scheduling/algorithms/osr/rep-item-schedule-info-osr";
import { DueDateHistogram } from "src/scheduling/due-date-histogram";
import { recordAnkiReviewForLog } from "src/study/review-log-recorder";
import { runWithDateProvider, StaticDateProvider } from "src/utils/dates";

/**
 * Applies reviews that were done in Anki to the matching Obsidian card, using whichever
 * scheduling algorithm the user selected (SM-2 or FSRS) and the real time of each review.
 *
 * Obsidian-coupled glue (excluded from unit test coverage).
 */
export async function applyAnkiReviews(
    question: Question,
    card: Card,
    reviews: AnkiReview[],
): Promise<void> {
    const algorithm = SRAlgorithm.getInstance();
    const notePath = question.note.filePath;

    for (const review of reviews) {
        // Already reflected in the schedule (e.g. lost sync state, second device)? Skip it.
        if (!isNewerThanLocal(review.id, localLastReviewAt(card))) continue;

        const at = moment(review.id);
        recordAnkiReviewForLog(question, card, review.grade, review.id);
        const response = gradeToReviewResponse(review.grade);

        // The algorithms read "now" from the global date provider, so calculate as of the moment
        // the review happened, not as of the moment we sync.
        card.scheduleInfo = runWithDateProvider(new StaticDateProvider(at), () => {
            const histogram = new DueDateHistogram();
            if (!card.hasSchedule) {
                return algorithm.cardGetNewSchedule(response, notePath, histogram);
            }
            let current: RepItemScheduleInfo = card.scheduleInfo;
            if (
                algorithm.algorithmType === SRAlgorithmType.SM_2_OSR &&
                current instanceof RepItemScheduleInfoOsr
            ) {
                // SM-2 uses "days overdue at review time"; rebuild it relative to the review date.
                current = new RepItemScheduleInfoOsr(
                    current.dueDate,
                    current.interval,
                    current.latestEase,
                );
            }
            return algorithm.cardCalcUpdatedSchedule(response, current, histogram);
        });
    }

    await DataStore.getInstance().writeSchedule(question);
}

/** When Obsidian last saw this card reviewed (see review-freshness.ts for the granularity). */
function localLastReviewAt(card: Card): number | null {
    const schedule = card.scheduleInfo;
    if (!card.hasSchedule || !schedule) return null;
    if (schedule instanceof RepItemScheduleInfoFsrs) {
        return schedule.lastReview ? schedule.lastReview.valueOf() : null;
    }
    if (schedule.dueDate) {
        // SM-2: only due date + interval are stored, so the review day is due - interval.
        return schedule.dueDate.clone().subtract(schedule.interval, "d").startOf("day").valueOf();
    }
    return null;
}
