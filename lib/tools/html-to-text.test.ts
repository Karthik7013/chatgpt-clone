import { describe, expect, it } from "vitest";
import { extractTextFromHtml } from "@/lib/tools/html-to-text";

describe("extractTextFromHtml", () => {
  it("strips script and style tags", () => {
    const html = "<script>alert('x')</script><style>body{}</style><p>Hello</p>";
    expect(extractTextFromHtml(html)).toBe("Hello");
  });

  it("strips nav, footer, header tags", () => {
    const html = "<nav>Nav</nav><footer>Footer</footer><header>Header</header><main>Content</main>";
    expect(extractTextFromHtml(html)).toContain("Content");
    expect(extractTextFromHtml(html)).not.toContain("Nav");
    expect(extractTextFromHtml(html)).not.toContain("Footer");
    expect(extractTextFromHtml(html)).not.toContain("Header");
  });

  it("converts block elements to newlines", () => {
    const html = "<p>Para 1</p><div>Div 1</div><li>Item 1</li><h1>Heading</h1>";
    const result = extractTextFromHtml(html);
    expect(result).toContain("Para 1");
    expect(result).toContain("Div 1");
    expect(result).toContain("Item 1");
    expect(result).toContain("Heading");
  });

  it("converts <br> to newline", () => {
    expect(extractTextFromHtml("Line 1<br>Line 2")).toBe("Line 1\nLine 2");
  });

  it("converts links to markdown format", () => {
    expect(extractTextFromHtml('<a href="https://example.com">Example</a>')).toBe(
      "[Example](https://example.com)",
    );
  });

  it("decodes HTML entities", () => {
    expect(extractTextFromHtml("&amp; &lt; &gt; &quot; &#39; &nbsp;")).toBe(
      "& < > \" '",
    );
  });

  it("collapses whitespace", () => {
    expect(extractTextFromHtml("Hello   world")).toBe("Hello world");
  });

  it("collapses multiple newlines", () => {
    expect(extractTextFromHtml("<p>A</p><p>B</p><p>C</p>")).not.toMatch(/\n{3,}/);
  });

  it("returns empty string for empty input", () => {
    expect(extractTextFromHtml("")).toBe("");
  });
});
