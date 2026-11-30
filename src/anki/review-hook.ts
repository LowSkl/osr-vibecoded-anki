import { AnkiGrade } from "src/anki/anki-types";
import { AnkiReviewRecorder } from "src/anki/review-recorder";
import { Card } from "src/data/data-structures/card/card";
import { Question } from "src/data/data-structures/card/questions/question";
import { ReviewResponse } from "src/scheduling/algorithms/base/repetition-item";

/** Plugin response -> Anki ease. "Reset" is not a grade and is never sent to Anki. */
export function reviewResponseToGrade(response: ReviewResponse): AnkiGrade | null {
    switch (response) {
        case ReviewResponse.Again:
            return 1;
        case ReviewResponse.Hard:
            return 2;
        case ReviewResponse.Good:
            return 3;
        case ReviewResponse.Easy:
            return 4;
        default:
            return null;
    }
}

export function gradeToReviewResponse(grade: AnkiGrade): ReviewResponse {
    switch (grade) {
        case 1:
            return ReviewResponse.Again;
        case 2:
            return ReviewResponse.Hard;
        case 3:
            return ReviewResponse.Good;
        default:
            return ReviewResponse.Easy;
    }
}

/**
 * Called by the review screen after a card's schedule was updated.
 * Obsidian-coupled glue (excluded from coverage); the logic lives in AnkiReviewRecorder.
 */
export function recordReviewForAnki(
    question: Question,
    card: Card,
    response: ReviewResponse,
): void {
    if (!AnkiReviewRecorder.isActive()) return;
    try {
        void AnkiReviewRecorder.record({
            notePath: question.note.filePath,
            blockId: question.questionText.obsidianBlockId,
            cardIdx: card.cardIdx,
            grade: reviewResponseToGrade(response),
            at: Date.now(),
        });
    } catch (e) {
        console.error("SR: could not record review for Anki sync", e);
    }
}
