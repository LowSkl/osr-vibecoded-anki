import { RawRevlogEntry } from "src/anki/anki-connect-client";
import { AnkiCardRef } from "src/anki/anki-types";
import { maxRevlogId, parseRevlog, planReviewSync } from "src/anki/review-sync-planner";
import { emptyState, PendingReview } from "src/anki/review-sync-state";

const row = (id: number, ease: number, type = 1): RawRevlogEntry => ({ id, ease, type });
const cards: AnkiCardRef[] = [
    { cardId: 1, obsidianId: "a", ord: 0 },
    { cardId: 2, obsidianId: "b", ord: 0 },
    { cardId: 3, obsidianId: "b", ord: 1 },
];
const pend = (over: Partial<PendingReview> = {}): PendingReview => ({
    obsidianId: "a",
    cardIdx: 0,
    grade: 3,
    at: 1,
    ...over,
});
const identity = () => 0;

describe("parseRevlog", () => {
    test("keeps real answers only, oldest first", () => {
        const parsed = parseRevlog(
            new Map([
                [
                    1,
                    [
                        row(30, 3),
                        row(10, 1, 0),
                        row(20, 0, 4),
                        row(25, 2, 3),
                        row(15, 4, 2),
                        row(40, 5),
                    ],
                ],
            ]),
        );
        expect(parsed.get(1).map((r) => [r.id, r.grade])).toEqual([
            [10, 1],
            [15, 4],
            [30, 3],
        ]);
    });
    test("maxRevlogId counts every row, even filtered ones", () => {
        expect(
            maxRevlogId(
                new Map([
                    [1, [row(10, 3), row(99, 0, 4)]],
                    [2, [row(50, 3)]],
                ]),
            ),
        ).toBe(99);
        expect(maxRevlogId(new Map())).toBe(0);
    });
});

describe("planReviewSync: Anki -> Obsidian", () => {
    test("everything after the watermark is pulled", () => {
        const raw = new Map([
            [1, [row(10, 3), row(20, 2)]],
            [2, [row(30, 4)]],
        ]);
        const plan = planReviewSync(cards, raw, { ...emptyState(), watermark: 10 }, identity);
        expect(plan.pull.map((p) => [p.cardId, p.reviews.map((r) => r.id)])).toEqual([
            [1, [20]],
            [2, [30]],
        ]);
        expect(plan.maxSeenId).toBe(30);
    });

    test("ids we created ourselves are never pulled", () => {
        const raw = new Map([[1, [row(20, 3), row(21, 3)]]]);
        const plan = planReviewSync(
            cards,
            raw,
            { ...emptyState(), ignoredRevlogIds: [20] },
            identity,
        );
        expect(plan.pull[0].reviews.map((r) => r.id)).toEqual([21]);
    });

    test("cards without new reviews produce no item", () => {
        expect(
            planReviewSync(
                cards,
                new Map([[1, [row(5, 3)]]]),
                { ...emptyState(), watermark: 5 },
                identity,
            ).pull,
        ).toEqual([]);
    });

    test("ord is carried over for multi-card notes", () => {
        const plan = planReviewSync(cards, new Map([[3, [row(9, 3)]]]), emptyState(), identity);
        expect(plan.pull[0]).toEqual({
            obsidianId: "b",
            ord: 1,
            cardId: 3,
            reviews: [{ id: 9, cardId: 3, grade: 3 }],
        });
    });
});

describe("planReviewSync: Obsidian -> Anki", () => {
    const state = (pending: PendingReview[]) => ({ ...emptyState(), pending });

    test("pending reviews are grouped per card, oldest first", () => {
        const plan = planReviewSync(
            cards,
            new Map(),
            state([
                pend({ at: 5, grade: 4 }),
                pend({ at: 2, grade: 1 }),
                pend({ obsidianId: "b", at: 3 }),
            ]),
            identity,
        );
        expect(plan.push).toHaveLength(2);
        expect(plan.push[0].cardId).toBe(1);
        expect(plan.push[0].reviews.map((r) => r.grade)).toEqual([1, 4]);
    });

    test("card index is translated through the ord lookup", () => {
        const plan = planReviewSync(
            cards,
            new Map(),
            state([pend({ obsidianId: "b", cardIdx: 1 })]),
            (_id, idx) => idx,
        );
        expect(plan.push[0].cardId).toBe(3);
    });

    test("not in Anki yet -> waiting; unknown locally -> waiting; unmappable -> discard", () => {
        const plan = planReviewSync(
            cards,
            new Map(),
            state([
                pend({ obsidianId: "new" }),
                pend({ obsidianId: "gone" }),
                pend({ obsidianId: "x-cloze" }),
            ]),
            (id) => (id === "gone" ? undefined : id === "x-cloze" ? null : 0),
        );
        expect(plan.waiting.map((p) => p.obsidianId)).toEqual(["new", "gone"]);
        expect(plan.discard.map((p) => p.obsidianId)).toEqual(["x-cloze"]);
        expect(plan.push).toEqual([]);
    });
});
