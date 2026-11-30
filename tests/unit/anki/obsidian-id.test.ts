import {
    generateObsidianId,
    hash53,
    hashToString,
    isOsrId,
    resolveQuestionId,
    stripCaret,
} from "src/anki/obsidian-id";

describe("obsidian ids", () => {
    test("generated ids have the sr-id prefix and are recognised", () => {
        const id = generateObsidianId();
        expect(id).toMatch(/^sr-id-[a-z0-9]{10}$/);
        expect(isOsrId(id)).toBe(true);
    });

    test("generation is deterministic for a fixed random source", () => {
        let n = 0;
        const rnd = () => (n++ % 10) / 10;
        expect(generateObsidianId(rnd)).toBe(
            generateObsidianId(
                (() => {
                    let m = 0;
                    return () => (m++ % 10) / 10;
                })(),
            ),
        );
    });

    test("ids are practically unique", () => {
        const seen = new Set<string>();
        for (let i = 0; i < 5000; i++) seen.add(generateObsidianId());
        expect(seen.size).toBe(5000);
    });

    test("stripCaret", () => {
        expect(stripCaret("^abc")).toBe("abc");
        expect(stripCaret("abc")).toBe("abc");
        expect(stripCaret("^")).toBeNull();
        expect(stripCaret(null)).toBeNull();
        expect(stripCaret(undefined)).toBeNull();
        expect(stripCaret("")).toBeNull();
    });

    test("resolveQuestionId: own ids are used as is", () => {
        expect(resolveQuestionId("a.md", "^sr-id-abcd1234")).toBe("sr-id-abcd1234");
    });

    test("resolveQuestionId: foreign block ids are namespaced by note path", () => {
        const a = resolveQuestionId("a.md", "^intro");
        const b = resolveQuestionId("b.md", "^intro");
        expect(a).toMatch(/^ext-[a-z0-9]+-intro$/);
        expect(a === b).toBe(false);
        expect(resolveQuestionId("a.md", "^intro")).toBe(a);
    });

    test("resolveQuestionId: no block id -> null", () => {
        expect(resolveQuestionId("a.md", null)).toBeNull();
    });

    test("hash53 is stable and sensitive", () => {
        expect(hash53("abc")).toBe(hash53("abc"));
        expect(hash53("abc") === hash53("abd")).toBe(false);
        expect(hash53("abc", 1) === hash53("abc", 2)).toBe(false);
        expect(hashToString("abc")).toBe(hash53("abc").toString(36));
    });
});
