import { charSimilarity, normalizeText, stripMarkdown, tokenize } from "src/study/text-utils";

describe("stripMarkdown", () => {
    test("removes inline formatting and keeps the words", () => {
        expect(stripMarkdown("**bold** *it* ~~gone~~ ==mark== __under__ `code`")).toBe(
            "bold it gone mark under code",
        );
    });

    test("links, wikilinks, images and embeds", () => {
        expect(
            stripMarkdown(
                "see [[Note]] [[Note#Head]] [[Note|alias]] [site](http://x.y) ![[a.png]] ![alt](b.png)",
            ),
        ).toBe("see Note Note alias site");
    });

    test("headings, quotes, callouts, lists and tasks", () => {
        expect(
            stripMarkdown(
                "# Title\n> quote\n> [!note] callout\n- item\n1. first\n- [ ] todo\n- [x] done",
            ),
        ).toBe("Title\nquote\ncallout\nitem\nfirst\ntodo\ndone");
    });

    test("html, comments, math delimiters, block ids and escapes", () => {
        expect(
            stripMarkdown("a <b>x</b> <!--SR:!2024-01-01,1,250--> $E=mc^2$ text ^sr-id-abc123"),
        ).toBe("a x E=mc^2 text");
        expect(stripMarkdown("5 \\* 3 \\# tag")).toBe("5 * 3 # tag");
    });

    test("code fences are dropped but the code stays; whitespace is tidied", () => {
        expect(stripMarkdown("```ts\nconst a  =  1;\n```")).toBe("const a = 1;");
        expect(stripMarkdown("a\r\nb")).toBe("a\nb");
    });

    test("underscores inside words are untouched", () => {
        expect(stripMarkdown("snake_case_name and _it_")).toBe("snake_case_name and it");
    });
});

describe("tokenize / normalizeText", () => {
    test("lower-cases, folds ё, drops Latin accents and apostrophes, splits on punctuation", () => {
        expect(tokenize("Ёж, NAÏVE café don't well-known 3.14")).toEqual([
            "еж",
            "naive",
            "cafe",
            "dont",
            "well",
            "known",
            "3",
            "14",
        ]);
    });

    test("Cyrillic й keeps its identity", () => {
        expect(normalizeText("мой") === normalizeText("мои")).toBe(false);
        expect(normalizeText("Мой")).toBe("мой");
    });

    test("empty and punctuation-only input", () => {
        expect(tokenize("")).toEqual([]);
        expect(tokenize("...!?")).toEqual([]);
        expect(normalizeText("A  -  B")).toBe("a b");
    });
});

describe("charSimilarity", () => {
    test("identical, empty and in between", () => {
        expect(charSimilarity("abc", "abc")).toBe(1);
        expect(charSimilarity("", "abc")).toBe(0);
        expect(charSimilarity("abc", "")).toBe(0);
        expect(charSimilarity("abcd", "abce")).toBe(0.75);
        expect(charSimilarity("kitten", "sitting") > 0.5).toBe(true);
    });
});
