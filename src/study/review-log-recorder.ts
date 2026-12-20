import { Card } from "src/data/data-structures/card/card";
import { Question } from "src/data/data-structures/card/questions/question";
import { Deck } from "src/data/data-structures/deck/deck";
import { MATURE_INTERVAL_DAYS } from "src/data/data-structures/deck/mastery-profile";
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

let rootsProvider: () => string[] = () => ["flashcards"];
/** Configured flashcard root tags (e.g. ["#flashcards"]); used to find the "subject" level. */
export function setReviewLogRoots(fn: () => string[]): void {
    rootsProvider = fn;
}

/** Subject name for a deck path: strips the single configured root tag (wrapper), if any. */
export function groupFromPath(path: string[]): string {
    const roots = rootsProvider().map((r) => r.replace(/^#/, "").toLowerCase());
    if (roots.length === 1 && path.length > 1 && path[0].toLowerCase() === roots[0]) return path[1];
    return path[0] ?? "";
}

function topLevelDeck(deck: Deck | null): string {
    if (!deck) return "";
    return groupFromPath(deck.getTopicPath().path);
}

/** Process-wide recorder; a no-op until the plugin installs an IO. Never throws into review. */
export class ReviewLogRecorder {
    private static io: ReviewLogIO | null = null;
    private static queue: Promise<unknown> = Promise.resolve();

    static install(io: ReviewLogIO): void {
        this.io = io;
    }
    private static listener: ((log: ReviewLogEntry[]) => void) | null = null;
    static setListener(fn: (log: ReviewLogEntry[]) => void): void {
        this.listener = fn;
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
                const next = appendEntry(current, entry);
                await io.write(next);
                this.listener?.(next);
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
    /** the card's schedule before this answer (null/undefined = new card) */
    oldSchedule?: { interval: number } | null,
): void {
    const grade = gradeOf(response);
    if (grade === null) return;
    try {
        const st: ReviewLogEntry["st"] = !oldSchedule
            ? "n"
            : oldSchedule.interval < 1
              ? "l"
              : oldSchedule.interval < MATURE_INTERVAL_DAYS
                ? "y"
                : "m";
        ReviewLogRecorder.record({
            key: cardKeyOf(question.note.filePath, card.cardIdx, card.front),
            deck: topLevelDeck(deck),
            grade,
            at: Date.now(),
            st,
            iv: card.scheduleInfo ? Math.round(card.scheduleInfo.interval * 10) / 10 : undefined,
        });
    } catch (e) {
        console.error("SR: could not record review log", e);
    }
}

/** Reviews done in Anki and pulled into Obsidian (real review time = Anki revlog id). */
export function recordAnkiReviewForLog(
    question: Question,
    card: Card,
    grade: LogGrade,
    at: number,
): void {
    try {
        const path = question.topicPathList.list[0]?.path ?? [];
        ReviewLogRecorder.record({
            key: cardKeyOf(question.note.filePath, card.cardIdx, card.front),
            deck: groupFromPath(path),
            grade,
            at,
        });
    } catch (e) {
        console.error("SR: could not record anki review for log", e);
    }
}
