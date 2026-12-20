/**
 * Cloze markers written *inside* inline math break both Obsidian's rendering and Anki:
 *
 *     $PV===\nu RT== = ==\frac{m}{M}RT==$
 *
 * The `==` pairs sit inside `$…$`, so the hidden/answer span is drawn inside a formula (raw HTML
 * shows up as text) and a run like `===` is read as `==` plus a stray `=`. This moves the
 * markers out of the formula, splitting it at the cloze boundaries:
 *
 *     $PV=$ ==$\nu RT$== $=$ ==$\frac{m}{M}RT$==
 *
 * which is the form that already works. Only formulas with balanced `==` pairs are touched.
 */

const INLINE_MATH = /(?<![\\$\w])\$(?!\s)([^$\n]+?)(?<!\s)\$(?![\d$])/g;

interface Piece {
    cloze: boolean;
    text: string;
}

/** Splits a formula body at `==` markers; null when the markers do not pair up. */
function splitAtMarkers(body: string): Piece[] | null {
    const pieces: Piece[] = [];
    let buf = "";
    let open = false;
    let i = 0;
    while (i < body.length) {
        if (body[i] !== "=") {
            buf += body[i++];
            continue;
        }
        let j = i;
        while (j < body.length && body[j] === "=") j++;
        const run = j - i;
        if (run === 1) {
            buf += "=";
        } else if (!open) {
            // opening marker = the last two '=' of the run; the others belong to the formula
            buf += "=".repeat(run - 2);
            pieces.push({ cloze: false, text: buf });
            buf = "";
            open = true;
        } else {
            // closing marker = the first two '='; the others belong to the formula
            pieces.push({ cloze: true, text: buf });
            buf = "=".repeat(run - 2);
            open = false;
        }
        i = j;
    }
    if (open) return null;
    pieces.push({ cloze: false, text: buf });
    return pieces;
}

function asMath(s: string): string {
    const lead = /^\s*/.exec(s)?.[0] ?? "";
    const trail = /\s*$/.exec(s.slice(lead.length))?.[0] ?? "";
    const core = s.slice(lead.length, s.length - trail.length);
    return core === "" ? s : `${lead}$${core}$${trail}`;
}

export function hoistClozeOutOfMath(text: string): string {
    if (!text.includes("==")) return text;
    return text.replace(INLINE_MATH, (whole: string, body: string) => {
        if (!body.includes("==")) return whole;
        const pieces = splitAtMarkers(body);
        if (pieces === null || !pieces.some((p) => p.cloze)) return whole;
        return pieces
            .map((p) => {
                if (!p.cloze) return asMath(p.text);
                const lead = /^\s*/.exec(p.text)?.[0] ?? "";
                const trail = /\s*$/.exec(p.text.slice(lead.length))?.[0] ?? "";
                const core = p.text.slice(lead.length, p.text.length - trail.length);
                return core === "" ? p.text : `${lead}==$${core}$==${trail}`;
            })
            .join("");
    });
}

/** True when one of the configured cloze patterns uses the `==` highlight syntax. */
export function usesHighlightClozes(patterns: readonly string[]): boolean {
    return patterns.some((p) => p.includes("=="));
}
