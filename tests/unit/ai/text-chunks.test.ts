import { splitIntoChunks, stripFrontmatterAndComments } from "src/ai/text-chunks";

describe("stripFrontmatterAndComments", () => {
    test("removes frontmatter and html comments", () => {
        expect(
            stripFrontmatterAndComments(
                "---\ntags: a\n---\nBody <!--SR:!2024-01-01,1,250-->\r\nmore",
            ),
        ).toBe("Body \nmore");
        expect(stripFrontmatterAndComments("no frontmatter")).toBe("no frontmatter");
    });
});

describe("splitIntoChunks", () => {
    test("empty or comment-only notes give no chunks", () => {
        expect(splitIntoChunks("", 100)).toEqual([]);
        expect(splitIntoChunks("---\na: b\n---\n<!-- x -->", 100)).toEqual([]);
    });

    test("a short note is a single chunk", () => {
        expect(splitIntoChunks("# T\n\nHello world", 100)).toEqual(["# T\n\nHello world"]);
    });

    test("sections are merged while they fit and split at headings otherwise", () => {
        const note = "# A\nalpha alpha\n# B\nbeta beta\n# C\ngamma gamma";
        expect(splitIntoChunks(note, 1000)).toHaveLength(1);
        const chunks = splitIntoChunks(note, 22);
        expect(chunks).toEqual(["# A\nalpha alpha", "# B\nbeta beta", "# C\ngamma gamma"]);
    });

    test("an over-long section is cut at paragraph boundaries", () => {
        const para = (c: string) => `${c} `.repeat(10).trim();
        const note = `# T\n\n${para("a")}\n\n${para("b")}\n\n${para("c")}`;
        const chunks = splitIntoChunks(note, 40);
        expect(chunks.length).toBeGreaterThan(1);
        expect(chunks.every((c) => c.length <= 40)).toBe(true);
        expect(chunks.join(" ")).toContain("b b b");
    });

    test("an over-long paragraph is cut at sentence boundaries, then hard-cut", () => {
        const sentences = "One fact here. Another fact there. A third fact follows. And a fourth.";
        const chunks = splitIntoChunks(sentences, 35);
        expect(chunks.every((c) => c.length <= 35)).toBe(true);
        expect(chunks.join(" ").replace(/\s+/g, " ")).toBe(sentences);

        const noBreaks = "x".repeat(250);
        const hard = splitIntoChunks(noBreaks, 100);
        expect(hard.map((c) => c.length)).toEqual([100, 100, 50]);
    });

    test("every chunk fits the limit and no content is lost", () => {
        const note = Array.from(
            { length: 30 },
            (_, i) => `## Section ${i}\nFact number ${i} is stated here. And another one ${i}.`,
        ).join("\n");
        const chunks = splitIntoChunks(note, 120);
        expect(chunks.every((c) => c.length <= 120)).toBe(true);
        for (let i = 0; i < 30; i++)
            expect(chunks.some((c) => c.includes(`Section ${i}\n`))).toBe(true);
    });
});
