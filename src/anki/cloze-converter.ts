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
    return s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
}

export type ClozeConversion =
    | {
          ok: true;
          text: string;
          /** Number of sibling positions used by ClozeCraft (the highest explicit number). */
          clozeCount: number;
          explicitNumbers: boolean;
          /** Obsidian card index -> Anki cloze ordinal; null marks a missing explicit number. */
          cardOrds: Array<number | null>;
      }
    | { ok: false; reason: "no-cloze" | "unsupported-overlap" | "mixed-numbering" | "bad-number" };

interface ClozeMatch {
    start: number;
    end: number;
    answer: string;
    hint: string | null;
    seq: string | null;
    /** ClozeCraft visits patterns in settings order, not source-text order. */
    patternOrder: number;
    matchOrder: number;
}

export function convertToAnkiCloze(text: string, patterns: string[]): ClozeConversion {
    const matches: ClozeMatch[] = [];

    for (const [patternOrder, pattern] of patterns.entries()) {
        let compiled: CompiledClozePattern;
        try {
            compiled = compileClozePattern(pattern);
        } catch {
            continue; // an invalid user pattern must not break the whole sync
        }
        let matchOrder = 0;
        for (const m of text.matchAll(compiled.regex)) {
            matches.push({
                start: m.index ?? 0,
                end: (m.index ?? 0) + m[0].length,
                answer: m[compiled.answerGroup],
                hint: compiled.hintGroup ? (m[compiled.hintGroup] ?? null) : null,
                seq: compiled.seqGroup ? (m[compiled.seqGroup] ?? null) : null,
                patternOrder,
                matchOrder: matchOrder++,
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
    if (numbered > 0 && kept.some((m) => parseInt(m.seq, 10) < 1)) {
        return { ok: false, reason: "bad-number" };
    }

    let out = "";
    let pos = 0;
    const ids = new Set<number>();
    // ClozeCraft assigns implicit sequence numbers by configured-pattern order. Text is still
    // rewritten in source order below, but the cN numbers must preserve that original ordering.
    const implicitIds = new Map<ClozeMatch, number>();
    if (numbered === 0) {
        [...kept]
            .sort((a, b) => a.patternOrder - b.patternOrder || a.matchOrder - b.matchOrder)
            .forEach((m, index) => implicitIds.set(m, index + 1));
    }
    kept.forEach((m) => {
        const id = numbered > 0 ? parseInt(m.seq, 10) : implicitIds.get(m);
        ids.add(id);
        out += text.slice(pos, m.start);
        out += `{{c${id}::${m.answer}${m.hint ? `::${m.hint}` : ""}}}`;
        pos = m.end;
    });
    out += text.slice(pos);

    // ClozeCraft numbers classic clozes by their explicit sequence and creates one local
    // sibling for every position up to the highest number. Anki uses the same numbers, with
    // zero-based ordinals. Missing numbers have no Anki card and are marked null so reviews for
    // those placeholder siblings are not left waiting forever.
    const clozeCount = numbered > 0 ? Math.max(...ids) : ids.size;
    const cardOrds = Array.from({ length: clozeCount }, (_, index) => {
        const ord = index;
        return numbered > 0 && !ids.has(ord + 1) ? null : ord;
    });

    return {
        ok: true,
        text: out,
        clozeCount,
        explicitNumbers: numbered > 0,
        cardOrds,
    };
}
