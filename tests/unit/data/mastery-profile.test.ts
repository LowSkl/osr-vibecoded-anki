import { Card } from "src/data/data-structures/card/card";
import { Deck } from "src/data/data-structures/deck/deck";
import { buildMasteryProfile } from "src/data/data-structures/deck/mastery-profile";
import { TopicPath } from "src/data/data-structures/deck/topic-path";
import { RepItemScheduleInfo } from "src/scheduling/algorithms/base/rep-item-schedule-info";

function card(interval: number | null, ease = 250): Card {
    const scheduleInfo =
        interval === null ? null : ({ interval, latestEase: ease } as RepItemScheduleInfo);
    return new Card({ front: `q${interval}-${ease}-${Math.random()}`, back: "a", scheduleInfo });
}

describe("buildMasteryProfile", () => {
    test("counts new/young/mature and computes coverage", () => {
        const root = new Deck("Root", null);
        const math = root.getOrCreateDeck(new TopicPath(["math"]));
        math.appendRepItemSingleTopic(TopicPath.emptyPath, card(null));
        math.appendRepItemSingleTopic(TopicPath.emptyPath, card(5));
        math.appendRepItemSingleTopic(TopicPath.emptyPath, card(40));
        math.appendRepItemSingleTopic(TopicPath.emptyPath, card(60));
        const p = buildMasteryProfile(root, "Other");
        expect(p.axes).toHaveLength(1);
        const a = p.axes[0];
        expect(a.total).toBe(4);
        expect(a.newCount).toBe(1);
        expect(a.youngCount).toBe(1);
        expect(a.matureCount).toBe(2);
        expect(a.coverage).toBe(75);
        expect(a.matureShare).toBe(50);
        expect(p.total.total).toBe(4);
    });

    test("a card in two decks is counted once in the total", () => {
        const root = new Deck("Root", null);
        const shared = card(40);
        root.getOrCreateDeck(new TopicPath(["a"])).appendRepItemSingleTopic(
            TopicPath.emptyPath,
            shared,
        );
        root.getOrCreateDeck(new TopicPath(["b"])).appendRepItemSingleTopic(
            TopicPath.emptyPath,
            shared,
        );
        const p = buildMasteryProfile(root, "Other");
        expect(p.total.total).toBe(1);
    });

    test("empty deck gives zeros, not NaN", () => {
        const p = buildMasteryProfile(new Deck("Root", null), "Other");
        expect(p.total.coverage).toBe(0);
        expect(p.total.averageEase).toBe(0);
    });

    test("the tail is merged into the other axis", () => {
        const root = new Deck("Root", null);
        for (let i = 0; i < 6; i++) {
            root.getOrCreateDeck(new TopicPath([`d${i}`])).appendRepItemSingleTopic(
                TopicPath.emptyPath,
                card(40),
            );
        }
        const p = buildMasteryProfile(root, "Other", 3);
        expect(p.axes).toHaveLength(3);
        expect(p.axes[2].name).toBe("Other");
        expect(p.axes[2].total).toBe(4);
    });
});
