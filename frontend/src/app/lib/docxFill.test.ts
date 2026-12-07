import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { fillDocx, listDocxHighlights } from "./docxFill";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const HL = '<w:rPr><w:b/><w:highlight w:val="yellow"/></w:rPr>';

async function docx(body: string): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`);
  return zip.generateAsync({ type: "uint8array" });
}

async function bodyXml(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  return zip.file("word/document.xml")!.async("string");
}

/** The document's visible text, read from its w:t nodes. */
function visibleText(xml: string): string {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName("w:t"), (node) => node.textContent).join("");
}

const run = (text: string, highlighted = false) =>
  `<w:r>${highlighted ? HL : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;

describe("fillDocx", () => {
  it("replaces a placeholder split across runs and clears its highlight", async () => {
    const input = await docx(`<w:p>${run("Hello [")}${run("First", true)}${run(" Name", true)}${run("]:")}</w:p>`);
    const { bytes, unmatched } = await fillDocx(input, [{ find: "[First Name]", value: "Ada" }]);
    expect(unmatched).toEqual([]);
    const xml = await bodyXml(bytes);
    expect(visibleText(xml)).toBe("Hello Ada:");
    expect(xml).not.toContain("w:highlight");
    // Other run formatting is kept.
    expect(xml).toContain("<w:b/>");
  });

  it("uses before/after context and occurrence on the original text", async () => {
    const input = await docx(
      `<w:p>${run("a [X] one, a [X] two")}</w:p><w:p>${run("[A]")}</w:p><w:p>${run("[A]")}</w:p>`,
    );
    const { bytes } = await fillDocx(input, [
      { find: "[X]", after: " two", value: "second" },
      { find: "[X]", after: " one", value: "first" },
      { find: "[A]", occurrence: 1, value: "line 1" },
      { find: "[A]", occurrence: 2, value: "line 2" },
    ]);
    expect(visibleText(await bodyXml(bytes))).toBe(
      "a first one, a second twoline 1line 2",
    );
  });

  it("reports placeholders it could not find", async () => {
    const { unmatched } = await fillDocx(await docx(`<w:p>${run("text")}</w:p>`), [
      { find: "[Missing]", value: "x" },
    ]);
    expect(unmatched).toEqual(["[Missing]"]);
  });

  it("refuses overlapping placeholders", async () => {
    const input = await docx(`<w:p>${run("[A [B]]")}</w:p>`);
    await expect(
      fillDocx(input, [
        { find: "[A [B]]", value: "1" },
        { find: "[B]", value: "2" },
      ]),
    ).rejects.toThrow(/overlap/);
  });

  it("rejects files that are not Word documents", async () => {
    const zip = new JSZip();
    zip.file("hello.txt", "hi");
    await expect(fillDocx(await zip.generateAsync({ type: "uint8array" }), [])).rejects.toThrow(
      /not a Word document/,
    );
  });
});

describe("fillDocx edge cases", () => {
  it("handles empty text nodes, unformatted runs, text outside runs and text boxes", async () => {
    const textBox =
      `<w:r><w:pict><w:txbxContent><w:p>${run("[Box]")}</w:p></w:txbxContent></w:pict></w:r>`;
    const input = await docx(
      `<w:p><w:r><w:t/></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>[Name]</w:t></w:r><w:fldSimple><w:t>[Name]</w:t></w:fldSimple></w:p>` +
        `<w:p>${textBox}</w:p>`,
    );
    const { bytes, unmatched } = await fillDocx(input, [
      { find: "[Name]", value: "Ada" },
      { find: "[Box]", value: "boxed" },
    ]);
    const text = visibleText(await bodyXml(bytes));
    // Text outside a run is left alone; a text box is read once, through the
    // paragraph it is anchored in.
    expect(text).toBe("Ada[Name]boxed");
    expect(unmatched).toEqual([]);
  });

  it("skips occurrences other than the requested one and reports a missing one", async () => {
    const input = await docx(`<w:p>${run("[A] [A] [A]")}</w:p>`);
    const { bytes, unmatched } = await fillDocx(input, [
      { find: "[A]", occurrence: 2, value: "two" },
      { find: "[A]", occurrence: 9, value: "nine" },
    ]);
    expect(visibleText(await bodyXml(bytes))).toBe("[A] two [A]");
    expect(unmatched).toEqual(["[A]"]);
  });

  it("preserves spaces at the edges of a filled value", async () => {
    const { bytes } = await fillDocx(await docx(`<w:p><w:r><w:t>[X]</w:t></w:r></w:p>`), [
      { find: "[X]", value: " padded " },
    ]);
    expect(await bodyXml(bytes)).toContain('xml:space="preserve"> padded </w:t>');
  });

  it("refuses an empty placeholder", async () => {
    await expect(fillDocx(await docx(`<w:p>${run("x")}</w:p>`), [{ find: "", value: "y" }])).rejects.toThrow(
      /cannot be empty/,
    );
  });

  it("rejects a document without a body or with malformed XML", async () => {
    const noBody = new JSZip();
    noBody.file("word/document.xml", `<w:document ${W}></w:document>`);
    await expect(fillDocx(await noBody.generateAsync({ type: "uint8array" }), [])).rejects.toThrow(
      /no body/,
    );
    const broken = new JSZip();
    broken.file("word/document.xml", "<w:document><w:body>");
    await expect(fillDocx(await broken.generateAsync({ type: "uint8array" }), [])).rejects.toThrow(
      /could not be read/,
    );
  });
});

describe("listDocxHighlights", () => {
  it("merges adjacent highlighted runs and skips blank highlights", async () => {
    const input = await docx(
      `<w:p><w:r><w:t>a</w:t><w:t xml:space="preserve"> </w:t></w:r>${run("[One", true)}<w:r>${HL}<w:t>]</w:t><w:t/></w:r><w:r><w:t/></w:r>${run(" b ")}${run(" ", true)}${run("[Two]", true)}</w:p>`,
    );
    expect(await listDocxHighlights(input)).toEqual([
      { paragraph: 0, text: "[One]" },
      { paragraph: 0, text: " [Two]" },
    ]);
  });
});
