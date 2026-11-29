import { escapeHtml, markdownToAnkiHtml } from "src/anki/markdown-to-anki-html";

const html = (md: string) => markdownToAnkiHtml(md).html;

describe("markdownToAnkiHtml", () => {
    test("plain text is escaped", () => {
        expect(html("a < b && c > d")).toBe("a &lt; b &amp;&amp; c &gt; d");
        expect(escapeHtml("<x>")).toBe("&lt;x&gt;");
    });

    test("inline styles", () => {
        expect(html("**bold** and *it* and ~~gone~~ and ==mark==")).toBe(
            "<b>bold</b> and <i>it</i> and <s>gone</s> and <mark>mark</mark>",
        );
    });

    test("underscores inside words are left alone", () => {
        expect(html("snake_case_name")).toBe("snake_case_name");
        expect(html("_it_")).toBe("<i>it</i>");
        expect(html("__b__")).toBe("<b>b</b>");
    });

    test("inline code is protected from styling and escaped", () => {
        expect(html("use `a*b*c <x>`")).toBe("use <code>a*b*c &lt;x&gt;</code>");
    });

    test("fenced code blocks", () => {
        expect(html("```ts\nconst a = 1 < 2;\n```")).toBe(
            "<pre><code>const a = 1 &lt; 2;</code></pre>",
        );
    });

    test("math becomes anki mathjax", () => {
        expect(html("energy $E=mc^2$ here")).toBe("energy \\(E=mc^2\\) here");
        expect(html("$$a<b$$")).toBe("\\[a&lt;b\\]");
    });

    test("dollar amounts are not math", () => {
        expect(html("costs $5 and $10")).toBe("costs $5 and $10");
    });

    test("wikilinks keep their visible text", () => {
        expect(html("see [[Note]] and [[Note#Head]] and [[Note|alias]]")).toBe(
            "see Note and Note and alias",
        );
    });

    test("markdown links", () => {
        expect(html("[site](https://x.org/?a=1&b=2)")).toBe(
            '<a href="https://x.org/?a=1&amp;b=2">site</a>',
        );
    });

    test("image embeds register media", () => {
        const r = markdownToAnkiHtml("![[folder/pic.png|300]] and ![alt](img/my%20pic.jpg)");
        expect(r.html).toBe('<img src="pic.png"> and <img src="my pic.jpg" alt="alt">');
        expect(r.media).toEqual([
            { filename: "pic.png", linkTarget: "folder/pic.png" },
            { filename: "my pic.jpg", linkTarget: "img/my pic.jpg" },
        ]);
    });

    test("remote images are not treated as vault media", () => {
        const r = markdownToAnkiHtml("![x](https://a.b/c.png)");
        expect(r.media).toHaveLength(0);
        expect(r.html).toBe('<img src="https://a.b/c.png" alt="x">');
    });

    test("non-image embeds degrade to text", () => {
        expect(html("![[Some note]]")).toBe("Some note");
    });

    test("lists, including nesting and ordered lists", () => {
        expect(html("- a\n- b\n    - c\n- d")).toBe(
            "<ul><li>a</li><li>b<ul><li>c</li></ul></li><li>d</li></ul>",
        );
        expect(html("1. x\n2. y")).toBe("<ol><li>x</li><li>y</li></ol>");
    });

    test("paragraphs, line breaks, headings and quotes", () => {
        expect(html("line1\nline2")).toBe("line1<br>line2");
        expect(html("a\n\nb")).toBe("a<br><br>b");
        expect(html("a\n\n\n\nb")).toBe("a<br><br>b");
        expect(html("- x\n\ny")).toBe("<ul><li>x</li></ul>y");
        expect(html("# Title\ntext")).toBe("<div><b>Title</b></div>text");
        expect(html("> quoted")).toBe("<blockquote>quoted</blockquote>");
    });

    test("cloze markers survive conversion", () => {
        expect(html("The {{c1::answer::hint}} is *here*")).toBe(
            "The {{c1::answer::hint}} is <i>here</i>",
        );
    });

    test("windows line endings are normalised", () => {
        expect(html("a\r\nb")).toBe("a<br>b");
    });

    test("list continuation lines", () => {
        expect(html("- a\n  more\n- b")).toBe("<ul><li>a<br>more</li><li>b</li></ul>");
    });

    test("list followed by a paragraph closes the list", () => {
        expect(html("- a\ntext")).toBe("<ul><li>a</li></ul>text");
    });
});
