import { AnkiMediaRef } from "src/anki/anki-types";

/**
 * A deliberately small Markdown -> HTML converter for flashcard content.
 *
 * Handles: fenced/inline code, math ($..$ and $$..$$ -> Anki MathJax), images and embeds,
 * wikilinks, markdown links, bold/italic/strike/highlight, (nested) lists, blockquotes,
 * headings and line breaks. Raw HTML in the source is escaped, not passed through.
 *
 * Not handled (passes through as text): tables, footnotes, callouts, transclusions of notes.
 */

export interface MarkdownConversion {
    html: string;
    media: AnkiMediaRef[];
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);

const TOKEN_START = "\u0001";
const TOKEN_END = "\u0002";

export function escapeHtml(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(s: string): string {
    return escapeHtml(s).replace(/"/g, "&quot;");
}

export function markdownToAnkiHtml(markdown: string): MarkdownConversion {
    const media: AnkiMediaRef[] = [];
    const stash: string[] = [];
    const keep = (html: string): string => {
        stash.push(html);
        return `${TOKEN_START}${stash.length - 1}${TOKEN_END}`;
    };

    let text = markdown.replace(/\r\n/g, "\n");

    // 1. fenced code blocks
    text = text.replace(/^(```|~~~)[^\n]*\n([\s\S]*?)\n?\1[ \t]*$/gm, (_m, _fence, code) =>
        keep(`<pre><code>${escapeHtml(code)}</code></pre>`),
    );

    // 2. math (before inline code so `$` inside code is not an issue: code is already stashed)
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, body) => keep(`\\[${escapeHtml(body)}\\]`));
    text = text.replace(/(?<![\\$\w])\$(?!\s)([^$\n]+?)(?<!\s)\$(?![\d$])/g, (_m, body) =>
        keep(`\\(${escapeHtml(body)}\\)`),
    );

    // 3. inline code
    text = text.replace(/(`+)([^`\n]+?)\1/g, (_m, _ticks, code) =>
        keep(`<code>${escapeHtml(code)}</code>`),
    );

    // 4. images / embeds
    text = text.replace(/!\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g, (_m, target: string) => {
        const t = target.trim();
        if (!isImagePath(t)) return keep(escapeHtml(t));
        const filename = basename(t);
        media.push({ filename, linkTarget: t });
        return keep(`<img src="${escapeAttr(filename)}">`);
    });
    text = text.replace(
        /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
        (_m, alt: string, src: string) => {
            if (/^https?:\/\//i.test(src)) {
                return keep(`<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}">`);
            }
            const target = safeDecode(src);
            const filename = basename(target);
            media.push({ filename, linkTarget: target });
            return keep(`<img src="${escapeAttr(filename)}" alt="${escapeAttr(alt)}">`);
        },
    );

    // 5. links
    text = text.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, alias?: string) =>
        keep(escapeHtml((alias ?? target.replace(/#.*$/, "")).trim())),
    );
    text = text.replace(
        /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
        (_m, label: string, href: string) =>
            keep(`<a href="${escapeAttr(href)}">${escapeHtml(label)}</a>`),
    );

    // 6. escape everything that is left
    text = escapeHtml(text);

    // 7. inline styles
    text = text
        .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<b>$1</b>")
        .replace(/(?<![\w_])__(?=\S)([\s\S]*?\S)__(?![\w_])/g, "<b>$1</b>")
        .replace(/(?<![\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/g, "<i>$1</i>")
        .replace(/(?<![\w_])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\w_])/g, "<i>$1</i>")
        .replace(/~~(?=\S)([\s\S]*?\S)~~/g, "<s>$1</s>")
        .replace(/==(?=\S)([\s\S]*?\S)==/g, "<mark>$1</mark>");

    // 8. block structure
    let html = renderBlocks(text);

    // 9. restore stashed fragments (they may nest, e.g. code inside a link label)
    for (let pass = 0; pass < 3 && html.includes(TOKEN_START); pass++) {
        html = html.replace(
            new RegExp(`${TOKEN_START}(\\d+)${TOKEN_END}`, "g"),
            (_m, n: string) => stash[parseInt(n, 10)] ?? "",
        );
    }

    return { html, media };
}

interface ListFrame {
    type: "ul" | "ol";
    indent: number;
}

function renderBlocks(text: string): string {
    const lines = text.split("\n");
    const out: string[] = [];
    const stack: ListFrame[] = [];
    let paragraph: string[] = [];
    // true right after a paragraph block, so that a following paragraph gets a visible gap
    let afterParagraph = false;
    let blankSinceParagraph = false;

    const flushParagraph = () => {
        if (paragraph.length > 0) {
            const gap = afterParagraph && blankSinceParagraph ? "<br><br>" : "";
            out.push(gap + paragraph.join("<br>"));
            paragraph = [];
            afterParagraph = true;
            blankSinceParagraph = false;
        }
    };
    const closeLists = (toIndent: number) => {
        while (stack.length > 0 && stack[stack.length - 1].indent >= toIndent) {
            out.push(`</li></${stack.pop().type}>`);
        }
    };

    for (const line of lines) {
        const list = /^([ \t]*)([-*+]|\d+[.)])[ \t]+(.*)$/.exec(line);
        if (list) {
            flushParagraph();
            afterParagraph = false;
            const indent = list[1].replace(/\t/g, "    ").length;
            const type: "ul" | "ol" = /\d/.test(list[2]) ? "ol" : "ul";
            const top = stack[stack.length - 1];
            if (!top || indent > top.indent) {
                stack.push({ type, indent });
                out.push(`<${type}><li>${list[3]}`);
            } else {
                // same or shallower level: close deeper lists, then start a sibling item
                closeLists(indent + 1);
                const current = stack[stack.length - 1];
                if (current && current.indent === indent) {
                    out.push(`</li><li>${list[3]}`);
                } else {
                    stack.push({ type, indent });
                    out.push(`<${type}><li>${list[3]}`);
                }
            }
            continue;
        }

        if (stack.length > 0 && line.trim() !== "" && /^[ \t]+\S/.test(line)) {
            // continuation line of a list item
            out.push(`<br>${line.trim()}`);
            continue;
        }

        closeLists(0);

        if (line.trim() === "") {
            flushParagraph();
            if (afterParagraph) blankSinceParagraph = true;
            continue;
        }

        const heading = /^#{1,6}[ \t]+(.*)$/.exec(line);
        if (heading) {
            flushParagraph();
            afterParagraph = false;
            out.push(`<div><b>${heading[1]}</b></div>`);
            continue;
        }

        const quote = /^&gt;[ \t]?(.*)$/.exec(line);
        if (quote) {
            flushParagraph();
            afterParagraph = false;
            out.push(`<blockquote>${quote[1]}</blockquote>`);
            continue;
        }

        paragraph.push(line);
    }
    flushParagraph();
    closeLists(0);

    return out.join("");
}

function isImagePath(path: string): boolean {
    const dot = path.lastIndexOf(".");
    return dot !== -1 && IMAGE_EXTENSIONS.has(path.slice(dot + 1).toLowerCase());
}

function basename(path: string): string {
    const parts = path.split("/");
    return parts[parts.length - 1];
}

function safeDecode(s: string): string {
    try {
        return decodeURIComponent(s);
    } catch {
        return s;
    }
}
