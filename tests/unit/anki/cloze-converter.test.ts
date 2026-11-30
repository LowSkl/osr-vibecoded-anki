import { compileClozePattern, convertToAnkiCloze } from "src/anki/cloze-converter";

const DEFAULT = ["==[123;;]answer[;;hint]=="];

describe("convertToAnkiCloze", () => {
    test("simplified clozes are numbered in order of appearance", () => {
        const r = convertToAnkiCloze("The first ==prime minister== was ==Julia Gillard==", DEFAULT);
        expect(r).toEqual({
            ok: true,
            text: "The first {{c1::prime minister}} was {{c2::Julia Gillard}}",
            clozeCount: 2,
            explicitNumbers: false,
        });
    });

    test("hints are carried over", () => {
        const r = convertToAnkiCloze("Brazilians speak ==Portuguese;;language==", DEFAULT);
        expect(r).toEqual({
            ok: true,
            text: "Brazilians speak {{c1::Portuguese::language}}",
            clozeCount: 1,
            explicitNumbers: false,
        });
    });

    test("explicit numbers group deletions on one card", () => {
        const r = convertToAnkiCloze("==1;;a== and ==2;;b== and ==1;;c==", DEFAULT);
        expect(r).toEqual({
            ok: true,
            text: "{{c1::a}} and {{c2::b}} and {{c1::c}}",
            clozeCount: 2,
            explicitNumbers: true,
        });
    });

    test("footnote style pattern from the docs", () => {
        const pattern = "==answer==[^\\[hint\\]][\\[^123\\]]";
        expect(convertToAnkiCloze("Speak ==Portuguese==^[language][^1]", [pattern])).toEqual({
            ok: true,
            text: "Speak {{c1::Portuguese::language}}",
            clozeCount: 1,
            explicitNumbers: true,
        });
        // hint and number are both optional
        expect(convertToAnkiCloze("Speak ==Portuguese==", [pattern])).toEqual({
            ok: true,
            text: "Speak {{c1::Portuguese}}",
            clozeCount: 1,
            explicitNumbers: false,
        });
    });

    test("anki-like pattern", () => {
        const r = convertToAnkiCloze("Brazilians speak {{2::Portuguese::language}}", [
            "{{[123::]answer[::hint]}}",
        ]);
        expect(r).toEqual({
            ok: true,
            text: "Brazilians speak {{c2::Portuguese::language}}",
            clozeCount: 1,
            explicitNumbers: true,
        });
    });

    test("several patterns can be mixed in one text when numbering is consistent", () => {
        const r = convertToAnkiCloze("==one== and **two**", ["==answer==", "**answer**"]);
        expect(r).toEqual({
            ok: true,
            text: "{{c1::one}} and {{c2::two}}",
            clozeCount: 2,
            explicitNumbers: false,
        });
    });

    test("no cloze found", () => {
        expect(convertToAnkiCloze("plain text", DEFAULT)).toEqual({
            ok: false,
            reason: "no-cloze",
        });
    });

    test("generalised overlapping clozes are rejected", () => {
        expect(convertToAnkiCloze("==a;;x== ==h;;y==", DEFAULT)).toEqual({
            ok: false,
            reason: "unsupported-overlap",
        });
    });

    test("mixed numbered and plain clozes are rejected", () => {
        expect(convertToAnkiCloze("==1;;a== ==b==", DEFAULT)).toEqual({
            ok: false,
            reason: "mixed-numbering",
        });
    });

    test("cloze number 0 is rejected", () => {
        expect(convertToAnkiCloze("==0;;a==", DEFAULT)).toEqual({
            ok: false,
            reason: "bad-number",
        });
    });

    test("an invalid pattern is ignored instead of throwing", () => {
        const r = convertToAnkiCloze("==x==", ["no-keyword-here", ...DEFAULT]);
        expect(r.ok).toBe(true);
    });
});

describe("compileClozePattern", () => {
    test("throws when the pattern has no answer placeholder", () => {
        expect(() => compileClozePattern("==text==")).toThrow('does not contain the word "answer"');
    });

    test("a bracket block without seq/hint is literal", () => {
        const c = compileClozePattern("[x]answer");
        expect(new RegExp(c.regex.source).test("xfoo")).toBe(true);
    });
});
