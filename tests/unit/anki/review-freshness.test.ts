import { isNewerThanLocal } from "src/anki/review-freshness";

describe("isNewerThanLocal", () => {
    test("a never-reviewed card accepts everything", () => {
        expect(isNewerThanLocal(5, null)).toBe(true);
    });
    test("only strictly newer reviews are applied", () => {
        expect(isNewerThanLocal(11, 10)).toBe(true);
        expect(isNewerThanLocal(10, 10)).toBe(false);
        expect(isNewerThanLocal(9, 10)).toBe(false);
    });
});
