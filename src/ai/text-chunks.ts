/**
 * Splits a note into pieces small enough for a local model's context window, cutting at headings
 * first, then paragraphs, then sentences, so a piece is a coherent section rather than an
 * arbitrary slice.
 */

export function stripFrontmatterAndComments(note: string): string {
    return note
        .replace(/\r\n/g, "\n")
        .replace(/^---\n[\s\S]*?\n---[ \t]*(\n|$)/, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .trim();
}

export function splitIntoChunks(note: string, maxChars: number): string[] {
    const text = stripFrontmatterAndComments(note);
    if (text.length === 0) return [];

    // 1. sections: a heading starts a new one
    const sections = text.split(/\n(?=#{1,6}[ \t])/);

    // 2. make every section fit
    const pieces: string[] = [];
    for (const section of sections) {
        if (section.length <= maxChars) pieces.push(section.trim());
        else pieces.push(...splitLong(section, maxChars));
    }

    // 3. merge neighbours while they still fit
    const chunks: string[] = [];
    let current = "";
    for (const piece of pieces) {
        if (piece.length === 0) continue;
        if (current.length > 0 && current.length + 2 + piece.length <= maxChars) {
            current += `\n\n${piece}`;
        } else {
            if (current.length > 0) chunks.push(current);
            current = piece;
        }
    }
    if (current.length > 0) chunks.push(current);
    return chunks;
}

function splitLong(section: string, maxChars: number): string[] {
    const out: string[] = [];
    for (const paragraph of section.split(/\n{2,}/)) {
        if (paragraph.length <= maxChars) {
            out.push(paragraph.trim());
            continue;
        }
        let current = "";
        for (const sentence of paragraph.split(/(?<=[.!?…])\s+/)) {
            if (sentence.length > maxChars) {
                // no natural break: hard cut
                if (current) out.push(current.trim());
                current = "";
                for (let i = 0; i < sentence.length; i += maxChars) {
                    out.push(sentence.slice(i, i + maxChars).trim());
                }
            } else if (current.length + 1 + sentence.length > maxChars) {
                out.push(current.trim());
                current = sentence;
            } else {
                current = current ? `${current} ${sentence}` : sentence;
            }
        }
        if (current) out.push(current.trim());
    }
    return out.filter((p) => p.length > 0);
}
