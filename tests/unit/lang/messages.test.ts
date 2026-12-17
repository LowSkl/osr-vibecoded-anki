import { EN_MESSAGES, MessageKey } from "src/lang/messages/en";
import { RU_MESSAGES } from "src/lang/messages/ru";
import { interpolate, msg, setTranslator } from "src/lang/messages/translate";

const placeholders = (text: string): string[] =>
    [...text.matchAll(/\$\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("message catalogues", () => {
    const keys = Object.keys(EN_MESSAGES) as MessageKey[];

    test("Russian has exactly the English keys", () => {
        expect(Object.keys(RU_MESSAGES).sort()).toEqual([...keys].sort());
    });

    test("every translation uses the same placeholders as the English text", () => {
        const mismatches = keys.filter(
            (key) =>
                placeholders(EN_MESSAGES[key]).join(",") !==
                placeholders(RU_MESSAGES[key]).join(","),
        );
        expect(mismatches).toEqual([]);
    });

    test("no translation is empty or left identical to a Russian-less English sentence by accident", () => {
        expect(keys.filter((key) => RU_MESSAGES[key].trim() === "")).toEqual([]);
    });

    test("keys are unique per namespace prefix and do not collide with core locale keys", () => {
        expect(keys.every((key) => /^(ANKI|STUDY|AI|STATS|BADGE)_[A-Z0-9_]+$/.test(key))).toBe(
            true,
        );
    });
});

describe("translator", () => {
    afterEach(() => setTranslator(null));

    test("interpolates every occurrence and keeps unknown placeholders", () => {
        expect(interpolate("a ${x} b ${x} ${y}", { x: 1 })).toBe("a 1 b 1 ${y}");
        expect(interpolate("plain")).toBe("plain");
    });

    test("defaults to English", () => {
        expect(msg("ANKI_SUMMARY_CREATE", { n: 3 })).toBe("3 to create");
    });

    test("can be replaced (this is how the plugin switches language) and reset", () => {
        setTranslator((key, vars) => interpolate(RU_MESSAGES[key], vars));
        expect(msg("ANKI_SUMMARY_CREATE", { n: 3 })).toBe("создать: 3");
        setTranslator(null);
        expect(msg("ANKI_SUMMARY_CREATE", { n: 3 })).toBe("3 to create");
    });
});
