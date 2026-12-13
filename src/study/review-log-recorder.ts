import { Card } from "src/data/data-structures/card/card";
import { Question } from "src/data/data-structures/card/questions/question";
import { Deck } from "src/data/data-structures/deck/deck";
import { ReviewResponse } from "src/scheduling/algorithms/base/repetition-item";
import { appendEntry, cardKeyOf, LogGrade, parseLog, ReviewLogEntry } from "src/study/review-log";

export interface ReviewLogIO {
    read(): Promise<unknown>;
    write(log: ReviewLogEntry[]): Promise<void>;
}

function gradeOf(response: ReviewResponse): LogGrade | null {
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

function topLevelDeck(deck: Deck | null): string {
    let d = deck;
    while (d && !d.isRootDeck && d.parent) d = d.parent;
    return d && !d.isRootDeck ? d.deckName : "";
}

/** Process-wide recorder; a no-op until the plugin installs an IO. Never throws into review. */
export class ReviewLogRecorder {
    private static io: ReviewLogIO | null = null;
    private static queue: Promise<unknown> = Promise.resolve();

    static install(io: ReviewLogIO): void {
        this.io = io;
    }
    static uninstall(): void {
        this.io = null;
    }
    static isActive(): boolean {
        return this.io !== null;
    }

    static record(entry: ReviewLogEntry): void {
        const io = this.io;
        if (io === null) return;
        this.queue = this.queue
            .then(async () => {
                const current = parseLog(await io.read());
                await io.write(appendEntry(current, entry));
            })
            .catch((): void => undefined);
    }

    static async snapshot(): Promise<ReviewLogEntry[]> {
        return this.io === null ? [] : parseLog(await this.io.read());
    }
}

/** Called by the review sequencer next to the Anki hook; independent of Anki sync. */
export function recordReviewForLog(
    question: Question,
    card: Card,
    response: ReviewResponse,
    deck: Deck | null,
): void {
    const grade = gradeOf(response);
    if (grade === null) return;
    try {
        ReviewLogRecorder.record({
            key: cardKeyOf(question.note.filePath, card.cardIdx, card.front),
            deck: topLevelDeck(deck),
            grade,
            at: Date.now(),
        });
    } catch (e) {
        console.error("SR: could not record review log", e);
    }
}
