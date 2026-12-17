import { AnkiConnectClient } from "src/anki/anki-connect-client";
import { modelNamesFor } from "src/anki/anki-models";
import { AnkiNoteDraft } from "src/anki/anki-types";
import {
    buildCardRefs,
    cardIdxForOrd,
    makeOrdLookup,
    runReviewSync,
} from "src/anki/review-sync-engine";
import { PullItem } from "src/anki/review-sync-planner";
import { parseState, ReviewSyncStateStore, StateIO } from "src/anki/review-sync-state";
import { fetchRemoteNotes, runSync } from "src/anki/sync-engine";

import { FakeAnki } from "./fake-anki";

const MODELS = modelNamesFor("Obsidian");

const draft = (
    id: string,
    kind: AnkiNoteDraft["kind"] = "basic",
    over: Partial<AnkiNoteDraft> = {},
): AnkiNoteDraft => ({
    obsidianId: id,
    kind,
    deckName: "Obsidian::d",
    fields:
        kind === "cloze"
            ? { Text: "{{c1::a}} {{c2::b}}", "Back Extra": "", Source: "" }
            : { Front: `f-${id}`, Back: "b", Source: "" },
    tags: [],
    media: [],
    syncHash: `h-${id}`,
    sourcePath: "n.md",
    lineNo: 0,
    cardOrds: kind === "reversed" ? [0, 1] : kind === "cloze" ? [0, 1] : [0],
    ...over,
});

class MemoryIO implements StateIO {
    text: string | null = null;
    async read() {
        return this.text;
    }
    async write(t: string) {
        this.text = t;
    }
}

async function setup(drafts: AnkiNoteDraft[]) {
    const fake = new FakeAnki();
    const client = new AnkiConnectClient(fake.transport);
    await runSync(
        client,
        drafts,
        { modelPrefix: "Obsidian", deleteOrphans: false, dryRun: false },
        async () => null,
    );
    const io = new MemoryIO();
    const store = new ReviewSyncStateStore(io);
    const applied: PullItem[] = [];
    const run = async (opts: { dryRun?: boolean; apply?: (i: PullItem) => Promise<void> } = {}) => {
        const remote = await fetchRemoteNotes(client, MODELS);
        const cards = await buildCardRefs(client, remote, MODELS);
        return runReviewSync(
            client,
            cards,
            makeOrdLookup(drafts),
            store,
            opts.apply ??
                (async (i) => {
                    applied.push(i);
                }),
            { dryRun: opts.dryRun ?? false },
        );
    };
    const cardOf = (obsidianId: string, ord = 0) => {
        const note = [...fake.notes.values()].find((n) => n.fields["ObsidianID"] === obsidianId);
        return note.cards[note.ords.indexOf(ord)];
    };
    return { fake, client, store, io, applied, run, cardOf };
}

describe("runReviewSync", () => {
    test("Anki reviews are pulled once and the watermark moves on", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("a")]);
        const rid = fake.reviewInAnki(cardOf("a"), 3);

        const first = await run();
        expect(first.pulledReviews).toBe(1);
        expect(applied).toHaveLength(1);
        expect(applied[0].obsidianId).toBe("a");
        expect(applied[0].ord).toBe(0);
        expect(applied[0].reviews.map((r) => [r.id, r.grade])).toEqual([[rid, 3]]);
        expect((await store.load()).watermark).toBe(rid);

        const second = await run();
        expect(second.pulledReviews).toBe(0);
        expect(applied).toHaveLength(1);
    });

    test("an Obsidian review is sent to Anki and removed from the queue", async () => {
        const { fake, store, run, cardOf } = await setup([draft("a")]);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 4, at: 111 });

        const report = await run();
        expect(report.pushedReviews).toBe(1);
        const log = fake.revlog.get(cardOf("a"));
        expect(log).toHaveLength(1);
        expect(log[0].ease).toBe(4);
        expect((await store.load()).pending).toEqual([]);
    });

    test("LOOP PREVENTION: a review we pushed is never pulled back", async () => {
        const { store, applied, run } = await setup([draft("a")]);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 1 });

        await run();
        const again = await run();
        const third = await run();
        expect(applied).toHaveLength(0);
        expect(again.pulledReviews + third.pulledReviews).toBe(0);
        expect(again.pushedReviews + third.pushedReviews).toBe(0);
    });

    test("a genuine Anki review next to our own pushed one is still pulled", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("a"), draft("b")]);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 1 });
        const theirs = fake.reviewInAnki(cardOf("b"), 2);

        const report = await run();
        expect(report.pushedReviews).toBe(1);
        expect(report.pulledReviews).toBe(1);
        expect(applied.map((p) => p.obsidianId)).toEqual(["b"]);

        await run();
        expect(applied).toHaveLength(1);
        expect((await store.load()).watermark >= theirs).toBe(true);
    });

    test("a new Anki review on a card we pushed to is pulled, ours is not", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("a")]);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 1 });
        await run();
        fake.reviewInAnki(cardOf("a"), 1);

        const report = await run();
        expect(report.pulledReviews).toBe(1);
        expect(applied[0].reviews[0].grade).toBe(1);
    });

    test("pushes keep chronological order per card", async () => {
        const { fake, store, run, cardOf } = await setup([draft("a")]);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 4, at: 300 });
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 1, at: 100 });
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 200 });
        await run();
        expect(fake.revlog.get(cardOf("a")).map((r) => r.ease)).toEqual([1, 3, 4]);
    });

    test("dry run reports counts and changes nothing", async () => {
        const { fake, store, io, applied, run, cardOf } = await setup([draft("a")]);
        const rid = fake.reviewInAnki(cardOf("a"), 3);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: rid + 1 });
        const before = io.text;
        const answersBefore = fake.calls.filter((c) => c === "answerCards").length;

        const report = await run({ dryRun: true });
        expect(report.dryRun).toBe(true);
        expect(report.pulledReviews).toBe(1);
        expect(report.pushedReviews).toBe(1);
        expect(applied).toHaveLength(0);
        expect(fake.calls.filter((c) => c === "answerCards").length).toBe(answersBefore);
        expect(io.text).toBe(before);
        expect((await store.load()).pending).toHaveLength(1);
    });

    test("a failing apply is retried next time and never skipped", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("a"), draft("b")]);
        const failing = fake.reviewInAnki(cardOf("a"), 3);
        const fine = fake.reviewInAnki(cardOf("b"), 3);

        const first = await run({
            apply: async (i) => {
                if (i.obsidianId === "a") throw new Error("file locked");
                applied.push(i);
            },
        });
        expect(first.problems).toHaveLength(1);
        expect(first.problems[0].message).toContain("file locked");
        expect(first.pulledReviews).toBe(1);
        expect((await store.load()).watermark < failing).toBe(true);

        const second = await run();
        // "b" was already applied in the first run and must NOT be applied a second time
        expect(applied.map((p) => p.obsidianId)).toEqual(["b", "a"]);
        expect(second.pulledCards).toBe(1);
        expect((await store.load()).watermark >= fine).toBe(true);
        expect((await store.load()).ignoredRevlogIds).toEqual([]);
    });

    test("LOOP PREVENTION also holds while a failure keeps the watermark back", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("a"), draft("b")]);
        fake.reviewInAnki(cardOf("a"), 3); // will fail to apply -> holds the watermark back
        await store.addPending({ obsidianId: "b", cardIdx: 0, grade: 4, at: 1 }); // pushed in the same run

        const first = await run({
            apply: async () => {
                throw new Error("file locked");
            },
        });
        expect(first.pushedReviews).toBe(1);
        expect((await store.load()).ignoredRevlogIds).toHaveLength(1);

        const second = await run();
        // only Anki's own review of "a" comes through; the one we pushed to "b" does not come back
        expect(applied.map((p) => p.obsidianId)).toEqual(["a"]);
        expect(second.pulledReviews).toBe(1);
    });

    test("reviews Anki refuses stay queued and are reported", async () => {
        const { fake, store, run, cardOf } = await setup([draft("a")]);
        fake.unanswerableCards.add(cardOf("a"));
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 1 });
        const report = await run();
        expect(report.pushedReviews).toBe(0);
        expect(report.problems).toHaveLength(1);
        expect((await store.load()).pending).toHaveLength(1);
    });

    test("when answerCards itself fails everything stays queued", async () => {
        const { fake, store, run } = await setup([draft("a")]);
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 1 });
        fake.failActions.add("answerCards");
        const report = await run();
        expect(report.pushedReviews).toBe(0);
        expect(report.problems[0].message).toContain("Could not send");
        expect((await store.load()).pending).toHaveLength(1);
    });

    test("waiting and discarded reviews", async () => {
        const { store, run } = await setup([draft("a"), draft("c", "cloze", { cardOrds: null })]);
        await store.addPending({ obsidianId: "unknown", cardIdx: 0, grade: 3, at: 1 });
        await store.addPending({ obsidianId: "c", cardIdx: 0, grade: 3, at: 2 });
        const report = await run();
        expect(report.waiting).toBe(1);
        expect(report.discarded).toBe(1);
        const pending = (await store.load()).pending;
        expect(pending.map((p) => p.obsidianId)).toEqual(["unknown"]);
    });

    test("filtered/manual revlog rows are ignored but the watermark passes them", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("a")]);
        const manual = fake.reviewInAnki(cardOf("a"), 0, 4);
        const cram = fake.reviewInAnki(cardOf("a"), 3, 3);
        const report = await run();
        expect(report.pulledReviews).toBe(0);
        expect(applied).toHaveLength(0);
        expect((await store.load()).watermark).toBe(Math.max(manual, cram));
    });

    test("reversed notes map each side to its own Anki card", async () => {
        const { fake, store, applied, run, cardOf } = await setup([draft("r", "reversed")]);
        expect(cardOf("r", 0) === cardOf("r", 1)).toBe(false);
        const rid = fake.reviewInAnki(cardOf("r", 1), 3);
        await run();
        expect(applied[0].ord).toBe(1);

        await store.addPending({ obsidianId: "r", cardIdx: 1, grade: 2, at: rid + 1 });
        await run();
        expect(fake.revlog.get(cardOf("r", 1)).some((e) => e.ease === 2)).toBe(true);
        expect((fake.revlog.get(cardOf("r", 0)) ?? []).length).toBe(0);
    });

    test("cloze notes use the ordinal reported by Anki", async () => {
        const { fake, applied, run, cardOf } = await setup([draft("z", "cloze")]);
        fake.reviewInAnki(cardOf("z", 1), 4);
        await run();
        expect(applied[0].ord).toBe(1);
    });

    test("explicit cloze numbers map reviews to their matching Anki ordinal", async () => {
        const clozeDraft = draft("sparse", "cloze", {
            fields: { Text: "{{c1::first}} {{c3::third}}", "Back Extra": "", Source: "" },
            cardOrds: [0, null, 2],
        });
        const { store, run, fake, cardOf } = await setup([clozeDraft]);
        await store.addPending({ obsidianId: "sparse", cardIdx: 1, grade: 3, at: 1 });
        await store.addPending({ obsidianId: "sparse", cardIdx: 2, grade: 4, at: 2 });

        const report = await run();
        expect(report.discarded).toBe(1);
        expect(report.pushedReviews).toBe(1);
        expect(fake.revlog.get(cardOf("sparse", 2))?.[0].ease).toBe(4);
        expect((await store.load()).pending).toEqual([]);
    });

    test("failing to read back pushed reviews is reported loudly", async () => {
        const fake = new FakeAnki();
        const base = new AnkiConnectClient(fake.transport);
        await runSync(
            base,
            [draft("a")],
            { modelPrefix: "Obsidian", deleteOrphans: false, dryRun: false },
            async () => null,
        );
        let revlogCalls = 0;
        const client = new AnkiConnectClient(async (u, b) => {
            if (JSON.parse(b).action === "getReviewsOfCards" && ++revlogCalls === 2)
                throw new Error("anki closed");
            return fake.transport(u, b);
        });
        const store = new ReviewSyncStateStore(new MemoryIO());
        await store.addPending({ obsidianId: "a", cardIdx: 0, grade: 3, at: 1 });
        const remote = await fetchRemoteNotes(client, MODELS);
        const cards = await buildCardRefs(client, remote, MODELS);
        const report = await runReviewSync(
            client,
            cards,
            makeOrdLookup([draft("a")]),
            store,
            async () => undefined,
            { dryRun: false },
        );
        expect(report.pushedReviews).toBe(1);
        expect(report.problems.some((p) => p.message.includes("read back"))).toBe(true);
    });

    test("with nothing in Anki nothing happens", async () => {
        const { run, io } = await setup([]);
        const report = await run();
        expect(report).toEqual({
            dryRun: false,
            pulledReviews: 0,
            pulledCards: 0,
            pushedReviews: 0,
            waiting: 0,
            discarded: 0,
            problems: [],
        });
        expect(parseState(io.text).watermark).toBe(0);
    });
});

describe("helpers", () => {
    test("makeOrdLookup", () => {
        const lookup = makeOrdLookup([
            draft("a", "reversed"),
            draft("n", "basic", { cardOrds: null }),
            draft("x", "basic", { obsidianId: null }),
        ]);
        expect(lookup("a", 1)).toBe(1);
        expect(lookup("a", 5)).toBeNull();
        expect(lookup("n", 0)).toBeNull();
        expect(lookup("missing", 0)).toBeUndefined();
    });

    test("cardIdxForOrd", () => {
        expect(cardIdxForOrd(draft("a", "reversed"), 1)).toBe(1);
        expect(cardIdxForOrd(draft("a"), 3)).toBe(-1);
        expect(cardIdxForOrd(draft("a", "basic", { cardOrds: null }), 0)).toBe(-1);
    });

    test("buildCardRefs skips notes without an ObsidianID or cards", async () => {
        const fake = new FakeAnki();
        const client = new AnkiConnectClient(fake.transport);
        const refs = await buildCardRefs(
            client,
            [
                {
                    noteId: 1,
                    modelName: MODELS.basic,
                    fields: {},
                    tags: [],
                    cardIds: [10],
                    deckName: null,
                },
                {
                    noteId: 2,
                    modelName: MODELS.basic,
                    fields: { ObsidianID: "e" },
                    tags: [],
                    cardIds: [],
                    deckName: null,
                },
            ],
            MODELS,
        );
        expect(refs).toEqual([]);
    });
});
