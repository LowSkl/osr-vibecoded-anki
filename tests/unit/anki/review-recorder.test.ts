import { AnkiReviewRecorder } from "src/anki/review-recorder";
import { parseState, ReviewSyncStateStore, StateIO } from "src/anki/review-sync-state";

class MemoryIO implements StateIO {
    text: string | null = null;
    fail = false;
    async read() {
        return this.text;
    }
    async write(t: string) {
        if (this.fail) throw new Error("boom");
        this.text = t;
    }
}

const event = (over: Record<string, unknown> = {}) => ({
    notePath: "a.md",
    blockId: "^sr-id-abcd1234",
    cardIdx: 1,
    grade: 3 as const,
    at: 500,
    ...over,
});

describe("AnkiReviewRecorder", () => {
    test("is a no-op until installed and enabled", async () => {
        AnkiReviewRecorder.uninstall();
        expect(AnkiReviewRecorder.isActive()).toBe(false);
        await AnkiReviewRecorder.record(event()); // must not throw

        const io = new MemoryIO();
        let enabled = false;
        AnkiReviewRecorder.install(new ReviewSyncStateStore(io), () => enabled);
        expect(AnkiReviewRecorder.isActive()).toBe(false);
        await AnkiReviewRecorder.record(event());
        expect(io.text).toBeNull();

        enabled = true;
        expect(AnkiReviewRecorder.isActive()).toBe(true);
        AnkiReviewRecorder.uninstall();
    });

    test("records graded reviews of cards that have an id", async () => {
        const io = new MemoryIO();
        AnkiReviewRecorder.install(new ReviewSyncStateStore(io), () => true);
        await AnkiReviewRecorder.record(event());
        expect(parseState(io.text).pending).toEqual([
            { obsidianId: "sr-id-abcd1234", cardIdx: 1, grade: 3, at: 500 },
        ]);
        AnkiReviewRecorder.uninstall();
    });

    test("ignores resets and cards without an id", async () => {
        const io = new MemoryIO();
        AnkiReviewRecorder.install(new ReviewSyncStateStore(io), () => true);
        await AnkiReviewRecorder.record(event({ grade: null }));
        await AnkiReviewRecorder.record(event({ blockId: null }));
        expect(io.text).toBeNull();
        AnkiReviewRecorder.uninstall();
    });

    test("foreign block ids get a path-namespaced id", async () => {
        const io = new MemoryIO();
        AnkiReviewRecorder.install(new ReviewSyncStateStore(io), () => true);
        await AnkiReviewRecorder.record(event({ blockId: "^intro" }));
        expect(parseState(io.text).pending[0].obsidianId).toMatch(/^ext-[a-z0-9]+-intro$/);
        AnkiReviewRecorder.uninstall();
    });

    test("storage failures never escape into the review flow", async () => {
        const io = new MemoryIO();
        io.fail = true;
        AnkiReviewRecorder.install(new ReviewSyncStateStore(io), () => true);
        const original = console.error;
        console.error = () => undefined;
        try {
            await AnkiReviewRecorder.record(event());
        } finally {
            console.error = original;
            AnkiReviewRecorder.uninstall();
        }
        expect(true).toBe(true);
    });
});
