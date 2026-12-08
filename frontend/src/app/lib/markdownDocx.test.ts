import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { escapeMarkdown, markdownBlocks, markdownToDocx, parseInline } from "./markdownDocx";

async function documentXml(bytes: Uint8Array): Promise<Document> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")!.async("string");
  return new DOMParser().parseFromString(xml, "application/xml");
}

describe("parseInline", () => {
  it("splits bold, italic and highlighted spans", () => {
    expect(parseInline("a **b** *c* ==d==")).toEqual([
      { text: "a ", bold: false, italics: false, highlight: false },
      { text: "b", bold: true, italics: false, highlight: false },
      { text: " ", bold: false, italics: false, highlight: false },
      { text: "c", bold: false, italics: true, highlight: false },
      { text: " ", bold: false, italics: false, highlight: false },
      { text: "d", bold: false, italics: false, highlight: true },
    ]);
  });

  it("keeps unclosed markers, escapes and underscores literal", () => {
    expect(parseInline("5 * 3 = 15 \\*x\\* ____ \\")).toEqual([
      { text: "5 * 3 = 15 *x* ____ \\", bold: false, italics: false, highlight: false },
    ]);
  });

  it("does not let an escaped marker close a span", () => {
    // The escaped star is text, so only the last star can close a span.
    expect(parseInline("**a\\**")).toEqual([
      { text: "*", bold: false, italics: false, highlight: false },
      { text: "a*", bold: false, italics: true, highlight: false },
    ]);
  });
});

describe("escapeMarkdown", () => {
  it("makes user text read literally", () => {
    const value = "# A-1 **bold** == *x* \\";
    expect(parseInline(escapeMarkdown(value))).toEqual([
      { text: value, bold: false, italics: false, highlight: false },
    ]);
  });
});

describe("markdownBlocks", () => {
  it("splits paragraphs, keeps line breaks and gives each bullet its own block", () => {
    expect(markdownBlocks("# T\r\n\r\nline 1\nline 2\n\n- a\n- b\n\n\n")).toEqual([
      "# T",
      "line 1\nline 2",
      "- a",
      "- b",
    ]);
  });
});

describe("markdownToDocx", () => {
  it("builds a valid document with title, headings, bullets, breaks and highlights", async () => {
    const doc = await documentXml(
      await markdownToDocx(
        "# TITLE\n\n## 1. Section\n\nBody **bold**\nnext ==[Blank]==\n\n- item\n\n---\n\nAfter",
        "Title",
      ),
    );
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    const text = Array.from(doc.getElementsByTagName("w:t"), (n) => n.textContent).join("|");
    expect(text).toBe("TITLE|1. Section|Body |bold|next |[Blank]|item|After");
    expect(doc.getElementsByTagName("w:highlight")).toHaveLength(1);
    expect(doc.getElementsByTagName("w:numPr").length).toBeGreaterThan(0);
    expect(doc.getElementsByTagName("w:jc")[0].getAttribute("w:val")).toBe("center");
    const breaks = Array.from(doc.getElementsByTagName("w:br"));
    expect(breaks.some((br) => br.getAttribute("w:type") === "page")).toBe(true);
    expect(breaks.some((br) => !br.getAttribute("w:type"))).toBe(true);
  });
});
