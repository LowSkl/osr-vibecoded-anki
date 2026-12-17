import { planReviewSync } from "src/anki/review-sync-planner";
import { ReviewSyncState } from "src/anki/review-sync-state";

describe("LWW push", () => {
    test("Obsidian grade older than newest Anki review is discarded, newer is pushed", () => {
        const cards = [{ cardId: 1, obsidianId: "id", ord: 0 }];
        const raw = new Map([[1, [{ id: 100, type: 1, ease: 3 }]]]);
        const state: ReviewSyncState = {
            version: 1,
            watermark: 0,
            ignoredRevlogIds: [],
            pending: [
                { obsidianId: "id", cardIdx: 0, grade: 1, at: 50 },
                { obsidianId: "id", cardIdx: 0, grade: 4, at: 150 },
            ],
        };
        const plan = planReviewSync(cards, raw, state, () => 0);
        expect(plan.push.length).toBe(1);
        expect(plan.push[0].reviews.map((r) => r.at)).toEqual([150]);
        expect(plan.discard.map((r) => r.at)).toEqual([50]);
    });
});
