import {
    analyzeBlurt,
    BlurtSegment,
    calibrate,
    formatGapsAsChecklist,
    levelFor,
    noteToUnits,
    stem,
} from "src/study/blurting";

const NOTE = `---
tags: [flashcards/bio]
---
# Mitochondria

Mitochondria produce ATP through oxidative phosphorylation. They have a double membrane.

- The inner membrane folds into cristae
- DNA is inherited maternally

#flashcards/bio
What makes ATP? :: Mitochondria ^sr-id-abc12345
<!--SR:!2024-01-01,3,250-->
`;

describe("noteToUnits", () => {
    test("strips frontmatter, tags, ids and schedule comments; splits sentences and list items", () => {
        const units = noteToUnits(NOTE);
        expect(units).toContain("Mitochondria produce ATP through oxidative phosphorylation.");
        expect(units).toContain("They have a double membrane.");
        expect(units).toContain("The inner membrane folds into cristae");
        expect(
            units.some((u) => u.includes("sr-id") || u.includes("SR:") || u.includes("flashcards")),
        ).toBe(false);
        expect(units.some((u) => u.includes("tags:"))).toBe(false);
    });

    test("units without content words are dropped, duplicates removed", () => {
        expect(
            noteToUnits("the and of\n\nthe and of\nReal content here\nReal content here"),
        ).toEqual(["Real content here"]);
    });

    test("lone card separators vanish", () => {
        expect(noteToUnits("Question text\n?\nAnswer text")).toEqual([
            "Question text",
            "Answer text",
        ]);
    });

    test("the number of units is capped", () => {
        const many = Array.from({ length: 500 }, (_, i) => `unique${i}word content`).join("\n");
        expect(noteToUnits(many)).toHaveLength(400);
    });
});

describe("stem", () => {
    test("short words are kept, long ones share a prefix", () => {
        expect(stem("atp")).toBe("atp");
        expect(stem("membrane")).toBe("membr");
        expect(stem("митохондрия")).toBe(stem("митохондрии"));
    });
});

describe("analyzeBlurt", () => {
    test("recalling everything gives full coverage and an easy suggestion", () => {
        const r = analyzeBlurt(NOTE, NOTE);
        expect(r.coverage).toBe(1);
        expect(r.missed).toEqual([]);
        expect(r.level).toBe("excellent");
    });

    test("recalling nothing gives zero coverage and again", () => {
        const r = analyzeBlurt(NOTE, "");
        expect(r.coverage).toBe(0);
        expect(r.recalledTerms).toBe(0);
        expect(r.level).toBe("weak");
        expect(r.missed.length).toBe(r.units.length);
    });

    test("partial recall points at what was forgotten", () => {
        const r = analyzeBlurt(NOTE, "Mitochondria produce ATP using oxidative phosphorylation");
        expect(r.coverage > 0.2 && r.coverage < 0.8).toBe(true);
        const missedText = r.missed.map((u) => u.text).join(" | ");
        expect(missedText).toContain("cristae");
        expect(missedText).toContain("maternally");
        const doubleMembrane = r.units.find((u) => u.text.startsWith("They have a double"));
        // "have" is a stop word, so only the content words are reported
        expect(doubleMembrane.missingTerms).toEqual(["double", "membrane"]);
    });

    test("inflected / paraphrased forms count thanks to stemming", () => {
        const r = analyzeBlurt(
            "Митохондрии вырабатывают энергию",
            "митохондрия вырабатывает энергия",
        );
        expect(r.coverage).toBe(1);
    });

    test("words that are not in the note are listed for double checking", () => {
        const r = analyzeBlurt(
            "Cells divide by mitosis",
            "cells divide by mitosis and also photosynthesis happens",
        );
        // "also" is a stop word and is not reported
        expect(r.unknownTerms).toEqual(["photosynthesis", "happens"]);
    });

    test("unknown terms are deduplicated, short words ignored and the list is capped", () => {
        // words need distinct 5-letter stems, otherwise they collapse into one
        const noise = Array.from({ length: 40 }, (_, i) => `w${String(i).padStart(3, "0")}zz`).join(
            " ",
        );
        const r = analyzeBlurt("Cells divide", `abc ${noise} ${noise}`);
        expect(r.unknownTerms).toHaveLength(25);
        expect(r.unknownTerms.includes("abc")).toBe(false);
    });

    test("a note without analysable content has no suggestion", () => {
        const r = analyzeBlurt("the and of", "anything");
        expect(r.totalTerms).toBe(0);
        expect(r.coverage).toBe(0);
        expect(r.level).toBeNull();
    });

    test("missing terms are capped per unit", () => {
        const long = Array.from({ length: 20 }, (_, i) => `term${i}abc`).join(" ");
        const r = analyzeBlurt(long, "");
        expect(r.units[0].missingTerms).toHaveLength(8);
    });
});

describe("levelFor", () => {
    test("thresholds", () => {
        expect(levelFor(0.95)).toBe("excellent");
        expect(levelFor(0.9)).toBe("excellent");
        expect(levelFor(0.75)).toBe("good");
        expect(levelFor(0.7)).toBe("good");
        expect(levelFor(0.5)).toBe("partial");
        expect(levelFor(0.4)).toBe("partial");
        expect(levelFor(0.1)).toBe("weak");
    });
});

describe("segments (the marked-up note)", () => {
    test("recalled and missing key words are marked, filler and punctuation are not", () => {
        const r = analyzeBlurt("The cell has a nucleus and mitochondria.", "nucleus");
        const segments = r.units[0].segments;
        const byStatus = (status: string) =>
            segments.filter((x) => x.status === status).map((x) => x.text.trim());
        expect(byStatus("recalled")).toEqual(["nucleus"]);
        expect(byStatus("missing")).toEqual(["cell", "mitochondria"]);
        // the original text is preserved exactly when the pieces are joined again
        expect(segments.map((x) => x.text).join("")).toBe(
            "The cell has a nucleus and mitochondria.",
        );
    });

    test("adjacent pieces with the same status are merged", () => {
        const r = analyzeBlurt("alpha beta gamma", "alpha beta gamma");
        const recalled = r.units[0].segments.filter((x) => x.status === "recalled");
        expect(recalled.map((x) => x.text)).toEqual(["alpha", "beta", "gamma"]);
        expect(r.units[0].segments.map((x) => x.text).join("")).toBe("alpha beta gamma");
    });

    test("inflected forms are recognised as recalled", () => {
        const r = analyzeBlurt(
            "Митохондрии вырабатывают энергию",
            "митохондрия вырабатывает энергия",
        );
        expect(r.units[0].segments.every((x) => x.status !== "missing")).toBe(true);
    });
});

describe("calibrate", () => {
    test("overconfident, underconfident and calibrated", () => {
        expect(calibrate(90, 0.5)).toEqual({
            gap: 40,
            predicted: 90,
            actual: 50,
            verdict: "overconfident",
        });
        expect(calibrate(20, 0.6)?.verdict).toBe("underconfident");
        expect(calibrate(55, 0.5)?.verdict).toBe("calibrated");
        expect(calibrate(65, 0.5)?.verdict).toBe("calibrated");
        expect(calibrate(66, 0.5)?.verdict).toBe("overconfident");
    });

    test("no prediction, or nonsense, gives nothing; predictions are clamped", () => {
        expect(calibrate(null, 0.5)).toBeNull();
        expect(calibrate(NaN, 0.5)).toBeNull();
        expect(calibrate(250, 0.5)?.predicted).toBe(100);
        expect(calibrate(-5, 0.5)?.predicted).toBe(0);
    });
});

describe("formatGapsAsChecklist", () => {
    test("lists missed units with their missing terms", () => {
        const r = analyzeBlurt(NOTE, "mitochondria");
        const md = formatGapsAsChecklist(r, "Gaps");
        expect(md.startsWith("## Gaps\n\n- [ ] ")).toBe(true);
        expect(md).toContain("_(missing:");
        expect(md.endsWith("\n")).toBe(true);
    });

    test("nothing missed gives an empty string; a unit without hints has no suffix", () => {
        expect(formatGapsAsChecklist(analyzeBlurt(NOTE, NOTE), "Gaps")).toBe("");
        const fake = {
            ...analyzeBlurt("x", ""),
            missed: [
                {
                    text: "Plain",
                    segments: [] as BlurtSegment[],
                    coverage: 0,
                    missingTerms: [] as string[],
                },
            ],
        };
        expect(formatGapsAsChecklist(fake, "T")).toBe("## T\n\n- [ ] Plain\n");
    });
});
