import {
    emptyState,
    MAX_PENDING_REVIEWS,
    parseState,
    PendingReview,
    ReviewSyncStateStore,
    serializeState,
    StateIO,
    withPendingAdded,
} from "src/anki/review-sync-state";

const review = (over: Partial<PendingReview> = {}): PendingReview => ({
    obsidianId: "sr-id-a",
    cardIdx: 0,
    grade: 3,
    at: 1000,
    ...over,
});

class MemoryIO implements StateIO {
    text: string | null = null;
    writes = 0;
    failNextWrite = false;
    async read() {
        return this.text;
    }
    async write(t: string) {
        if (this.failNextWrite) {
            this.failNextWrite = false;
            throw new Error("disk full");
        }
        this.text = t;
        this.writes++;
    }
}

describe("parseState", () => {
    test("null, garbage and wrong shapes give a fresh state", () => {
        expect(parseState(null)).toEqual(emptyState());
        expect(parseState("")).toEqual(emptyState());
        expect(parseState("{nope")).toEqual(emptyState());
        expect(parseState("42")).toEqual(emptyState());
        expect(parseState("null")).toEqual(emptyState());
    });

    test("roundtrip", () => {
        const s = { ...emptyState(), watermark: 5, ignoredRevlogIds: [7, 9], pending: [review()] };
        expect(parseState(serializeState(s))).toEqual(s);
    });

    test("invalid fields are dropped individually", () => {
        const parsed = parseState(
            JSON.stringify({
                watermark: -3,
                ignoredRevlogIds: [1, "x", null, 2],
                pending: [
                    review(),
                    { obsidianId: "", cardIdx: 0, grade: 3, at: 1 },
                    { obsidianId: "a", cardIdx: -1, grade: 3, at: 1 },
                    { obsidianId: "a", cardIdx: 1.5, grade: 3, at: 1 },
                    { obsidianId: "a", cardIdx: 0, grade: 5, at: 1 },
                    { obsidianId: "a", cardIdx: 0, grade: 3, at: "now" },
                    null,
                    "x",
                ],
            }),
        );
        expect(parsed.watermark).toBe(0);
        expect(parsed.ignoredRevlogIds).toEqual([1, 2]);
        expect(parsed.pending).toEqual([review()]);
    });
});

describe("withPendingAdded", () => {
    test("appends and caps, dropping the oldest", () => {
        let s = emptyState();
        s = withPendingAdded(s, review({ at: 1 }));
        expect(s.pending).toHaveLength(1);
        const full = {
            ...emptyState(),
            pending: Array.from({ length: MAX_PENDING_REVIEWS }, (_, i) => review({ at: i })),
        };
        const next = withPendingAdded(full, review({ at: -1 }));
        expect(next.pending).toHaveLength(MAX_PENDING_REVIEWS);
        expect(next.pending[next.pending.length - 1].at).toBe(-1);
        expect(next.pending[0].at).toBe(1);
    });
});

describe("ReviewSyncStateStore", () => {
    test("loads lazily and only once", async () => {
        const io = new MemoryIO();
        io.text = serializeState({ ...emptyState(), watermark: 42 });
        const store = new ReviewSyncStateStore(io);
        expect((await store.load()).watermark).toBe(42);
        io.text = serializeState({ ...emptyState(), watermark: 1 });
        expect((await store.load()).watermark).toBe(42);
    });

    test("concurrent addPending calls are all kept", async () => {
        const io = new MemoryIO();
        const store = new ReviewSyncStateStore(io);
        await Promise.all([1, 2, 3, 4, 5].map((i) => store.addPending(review({ at: i }))));
        expect(parseState(io.text).pending.map((p) => p.at)).toEqual([1, 2, 3, 4, 5]);
    });

    test("update sees reviews recorded in the meantime", async () => {
        const io = new MemoryIO();
        const store = new ReviewSyncStateStore(io);
        await store.addPending(review({ at: 1 }));
        const snapshot = await store.load();
        await store.addPending(review({ at: 2 })); // recorded while "a sync is running"
        await store.update((cur) => ({
            ...cur,
            pending: cur.pending.filter((p) => p.at !== 1),
            watermark: 9,
        }));
        const saved = parseState(io.text);
        expect(snapshot.pending.length >= 1).toBe(true);
        expect(saved.pending.map((p) => p.at)).toEqual([2]);
        expect(saved.watermark).toBe(9);
    });

    test("a failed write does not poison the queue", async () => {
        const io = new MemoryIO();
        const store = new ReviewSyncStateStore(io);
        io.failNextWrite = true;
        await expect(store.addPending(review({ at: 1 }))).rejects.toThrow("disk full");
        await store.addPending(review({ at: 2 }));
        expect(io.writes).toBe(1);
    });
});
