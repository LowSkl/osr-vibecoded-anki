/**
 * Converts the plugin's configurable cloze patterns (e.g. `==[123;;]answer[;;hint]==`)
 * into Anki's `{{c1::answer::hint}}` syntax.
 *
 * Pattern language (same as the plugin's settings):
 *   - the word `answer`             -> the hidden text
 *   - `[...123...]`                 -> optional sequence number; the text around `123` is its delimiter
 *   - `[...hint...]`                -> optional hint; same idea
 *   - `\[` `\]` (or any `\x`)       -> a literal character
 *   - everything else               -> literal text
 */

export interface CompiledClozePattern {
    regex: RegExp;
    answerGroup: number;
    seqGroup: number | null;
    hintGroup: number | null;
}

export function compileClozePattern(pattern: string): CompiledClozePattern {
    let regex = "";
    let groupIndex = 0;
    let answerGroup = -1;
    let seqGroup: number | null = null;
    let hintGroup: number | null = null;

    let i = 0;
    while (i < pattern.length) {
        const ch = pattern[i];

        if (ch === "\\") {
            // skip every backslash of an escape run, then take the next char literally
            while (pattern[i] === "\\") i++;
            if (i < pattern.length) {
                regex += escapeRegex(pattern[i]);
                i++;
            }
            continue;
        }

        if (ch === "[") {
            const { inner, next } = readBracketBlock(pattern, i);
            i = next;
            const seqAt = inner.indexOf("123");
            const hintAt = inner.indexOf("hint");
            if (seqAt !== -1) {
                groupIndex++;
                seqGroup = groupIndex;
                regex +=
                    `(?:${escapeRegex(inner.slice(0, seqAt))}([0-9]+|[ahsAHS]+)` +
                    `${escapeRegex(inner.slice(seqAt + 3))})?`;
            } else if (hintAt !== -1) {
                groupIndex++;
                hintGroup = groupIndex;
                regex +=
                    `(?:${escapeRegex(inner.slice(0, hintAt))}([\\s\\S]+?)` +
                    `${escapeRegex(inner.slice(hintAt + 4))})?`;
            } else {
                regex += escapeRegex(inner);
            }
            continue;
        }

        if (pattern.startsWith("answer", i)) {
            groupIndex++;
            answerGroup = groupIndex;
            regex += "([\\s\\S]+?)";
            i += "answer".length;
            continue;
        }

        regex += escapeRegex(ch);
        i++;
    }

    if (answerGroup === -1) {
        throw new Error(`Cloze pattern "${pattern}" does not contain the word "answer"`);
    }

    return { regex: new RegExp(regex, "g"), answerGroup, seqGroup, hintGroup };
}

/** Reads `[ ... ]`, honouring `\]` escapes. Returns the unescaped inner text. */
function readBracketBlock(pattern: string, start: number): { inner: string; next: number } {
    let i = start + 1;
    let inner = "";
    while (i < pattern.length && pattern[i] !== "]") {
        if (pattern[i] === "\\") {
            while (pattern[i] === "\\") i++;
            if (i < pattern.length) inner += pattern[i++];
            continue;
        }
        inner += pattern[i++];
    }
    return { inner, next: i + 1 };
}

function escapeRegex(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\\/-]/g, "\\$&");
}

export type ClozeConversion =
    | { ok: true; text: string; clozeCount: number; explicitNumbers: boolean }
    | { ok: false; reason: "no-cloze" | "unsupported-overlap" | "mixed-numbering" | "bad-number" };

interface ClozeMatch {
    start: number;
    end: number;
    answer: string;
    hint: string | null;
    seq: string | null;
}

export function convertToAnkiCloze(text: string, patterns: string[]): ClozeConversion {
    const matches: ClozeMatch[] = [];

    for (const pattern of patterns) {
        let compiled: CompiledClozePattern;
        try {
            compiled = compileClozePattern(pattern);
        } catch {
            continue; // an invalid user pattern must not break the whole sync
        }
        for (const m of text.matchAll(compiled.regex)) {
            matches.push({
                start: m.index ?? 0,
                end: (m.index ?? 0) + m[0].length,
                answer: m[compiled.answerGroup],
                hint: compiled.hintGroup ? (m[compiled.hintGroup] ?? null) : null,
                seq: compiled.seqGroup ? (m[compiled.seqGroup] ?? null) : null,
            });
        }
    }

    // Keep non-overlapping matches, earliest first; on a tie prefer the longer one.
    matches.sort((a, b) => a.start - b.start || b.end - a.end);
    const kept: ClozeMatch[] = [];
    let cursor = 0;
    for (const m of matches) {
        if (m.start >= cursor) {
            kept.push(m);
            cursor = m.end;
        }
    }

    if (kept.length === 0) return { ok: false, reason: "no-cloze" };

    // Generalised overlapping clozes (a/h/s) have no Anki equivalent.
    if (kept.some((m) => m.seq !== null && !/^[0-9]+$/.test(m.seq))) {
        return { ok: false, reason: "unsupported-overlap" };
    }

    const numbered = kept.filter((m) => m.seq !== null).length;
    if (numbered !== 0 && numbered !== kept.length) return { ok: false, reason: "mixed-numbering" };
    if (numbered > 0 && kept.some((m) => parseInt(m.seq as string, 10) < 1)) {
        return { ok: false, reason: "bad-number" };
    }

    let out = "";
    let pos = 0;
    const ids = new Set<number>();
    kept.forEach((m, idx) => {
        const id = numbered > 0 ? parseInt(m.seq as string, 10) : idx + 1;
        ids.add(id);
        out += text.slice(pos, m.start);
        out += `{{c${id}::${m.answer}${m.hint ? `::${m.hint}` : ""}}}`;
        pos = m.end;
    });
    out += text.slice(pos);

    return { ok: true, text: out, clozeCount: ids.size, explicitNumbers: numbered > 0 };
}
