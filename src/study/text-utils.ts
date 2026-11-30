/**
 * Text helpers shared by the study modes (answer comparison, blurting).
 * Pure functions, no Obsidian dependencies.
 */

/**
 * Reduces Obsidian-flavoured markdown to the plain text a person would read.
 * Newlines are kept so callers can still split into lines.
 */
export function stripMarkdown(markdown: string): string {
    let s = markdown.replace(/\r\n/g, "\n");

    s = s.replace(/<!--[\s\S]*?-->/g, ""); // html comments (incl. scheduling data)
    s = s.replace(/^(```|~~~).*$/gm, ""); // code fences: keep the code, drop the fence lines
    s = s.replace(/!\[\[[^\]]*\]\]/g, ""); // image / note embeds
    s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ""); // markdown images
    s = s.replace(
        /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g,
        (_m, target: string, alias?: string) => (alias ?? target).trim(),
    );
    s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"); // markdown links
    s = s.replace(/`+/g, ""); // inline code ticks
    s = s.replace(/\$+/g, ""); // math delimiters
    s = s.replace(/<[^>\n]+>/g, ""); // html tags
    // markers escaped with a backslash are literal text, so they must survive until unescaping
    s = s.replace(/(?<!\\)(?:\*\*|__|~~|==)/g, ""); // bold / underline / strike / highlight
    s = s.replace(/(?<!\\)\*/g, ""); // remaining asterisks (italics; list bullets are handled below)
    s = s.replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, ""); // italic underscores
    s = s.replace(/^[ \t]*#{1,6}[ \t]+/gm, ""); // headings
    s = s.replace(/^[ \t]*>+[ \t]?(\[![\w-]+\][+-]?)?[ \t]*/gm, ""); // quotes and callout markers
    s = s.replace(/^[ \t]*(?:[-+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm, ""); // list / task markers
    s = s.replace(/\\([\\`*_{}[\]()#+\-.!|~=$])/g, "$1"); // backslash escapes
    s = s.replace(/[ \t]+\^[A-Za-z0-9-]+[ \t]*$/gm, ""); // trailing block ids (^sr-id-…)
    s = s.replace(/[ \t]+/g, " ");
    s = s
        .split("\n")
        .map((line) => line.trim())
        .join("\n");
    return s.trim();
}

/**
 * Lower-cases, folds `ё` to `е`, drops Latin diacritics and apostrophes, and splits into words.
 *
 * Diacritics are removed ONLY on Latin letters: stripping them everywhere would turn the Russian
 * `й` into `и` and make "мой" and "мои" the same word.
 */
export function tokenize(text: string): string[] {
    const folded = text
        .normalize("NFD")
        .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
        .normalize("NFC")
        .toLowerCase()
        .replace(/ё/g, "е")
        .replace(/['’`´]/g, "");
    return folded.split(/[^\p{L}\p{N}]+/u).filter((token) => token.length > 0);
}

/** Canonical form used to decide whether two answers are "the same". */
export function normalizeText(text: string): string {
    return tokenize(text).join(" ");
}

/** Levenshtein-based similarity in [0, 1]; 1 means identical. */
export function charSimilarity(a: string, b: string): number {
    if (a === b) return 1;
    if (a.length === 0 || b.length === 0) return 0;
    const m = a.length;
    const n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
        const cur = [i];
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        }
        prev = cur;
    }
    return 1 - prev[n] / Math.max(m, n);
}
