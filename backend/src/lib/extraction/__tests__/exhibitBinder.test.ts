import { PDFDocument, StandardFonts, degrees } from "@cantoo/pdf-lib";
import { afterAll, describe, expect, it, vi } from "vitest";
import { packBinder, parsePageSelection, printableText, stampLabel, type BinderExhibit, type BinderSpec } from "../../exhibitBinder";
import { loadPdfjs } from "../../pdfjs";
import { extractPdfPages } from "../../pdfText";
import { buildBinder, inspectExhibit } from "../exhibitBinder";
import { runIsolatedExtraction, stopExtractionProcess } from "../isolated";

afterAll(async () => {
  await stopExtractionProcess();
  vi.unstubAllEnvs();
});

type SourceOptions = { rotate?: number; size?: [number, number]; blank?: boolean };

async function source(name: string, pages: number, { rotate = 0, size = [612, 792], blank }: SourceOptions = {}) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const page = pdf.addPage(size);
    page.setRotation(degrees(rotate));
    if (!blank) page.drawText(`${name} original page ${i}`, { x: 72, y: 400, size: 12, font });
  }
  return pdf;
}
const bytesOf = async (pdf: PDFDocument) => Uint8Array.from(await pdf.save());
const bufferOf = async (pdf: PDFDocument) => (await bytesOf(pdf)).buffer;

const exhibit = (file: number, label: string, more: Partial<BinderExhibit> = {}): BinderExhibit => ({
  file, label, title: `Document ${label}`, date: null, pages: null, ...more,
});
const spec = (exhibits: BinderExhibit[], more: Partial<BinderSpec> = {}): BinderSpec => ({
  title: "Plaintiff's Trial Exhibits", court: null, caseCaption: "Smith v. Jones", caseNumber: null,
  stampPrefix: null, stampPosition: "bottom-right", startPage: 1, exhibitSheets: false,
  producer: "Cochrane", exhibits, ...more,
});

async function build(binder: BinderSpec, files: Uint8Array[]) {
  const built = await buildBinder(packBinder(binder, files));
  if (!built.ok) throw new Error(`build failed: ${built.problem}`);
  return built.pdf.slice().buffer as ArrayBuffer;
}

/** pdf.js, not the library that wrote the file, reads it back. */
async function open(pdf: ArrayBuffer) {
  const pdfjs = await loadPdfjs();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await pdfjs.getDocument({ data: new Uint8Array(pdf).slice() }).promise) as any;
}

describe("inspectExhibit", () => {
  it("reports scans, sideways pages and markup page by page", async () => {
    const pdf = await source("A", 1);
    pdf.addPage([792, 612]);
    const note = pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Text", Rect: [0, 0, 20, 20] }));
    const link = pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 20, 20] }));
    pdf.getPage(0).node.addAnnot(note);
    pdf.getPage(0).node.addAnnot(link);
    expect(await inspectExhibit(await bufferOf(pdf))).toEqual({
      text: "", problem: null,
      pages: [
        { landscape: false, scanned: false, comments: 1 },
        { landscape: true, scanned: true, comments: 0 },
      ],
    });
  });

  it("calls a page turned by its rotation sideways only as it is read", async () => {
    const turned = await inspectExhibit(await bufferOf(await source("A", 1, { rotate: 90, size: [792, 612] })));
    expect(turned).toMatchObject({ pages: [{ landscape: false }] });
  });

  it("opens a PDF that is only restricted, and names one that needs a password", async () => {
    const restricted = await source("A", 1);
    restricted.encrypt({ ownerPassword: "owner", userPassword: "" });
    expect(await inspectExhibit(await bufferOf(restricted))).toMatchObject({ problem: null, pages: [{ scanned: false }] });
    const locked = await source("A", 1);
    locked.encrypt({ ownerPassword: "owner", userPassword: "secret" });
    expect(await inspectExhibit(await bufferOf(locked))).toEqual({ text: "", problem: "encrypted" });
  });

  it("reports bytes that are not a PDF as unreadable", async () => {
    expect(await inspectExhibit(new TextEncoder().encode("not a pdf").buffer)).toEqual({ text: "", problem: "unreadable" });
  });
});

describe("buildBinder", () => {
  it("numbers continuously and points the index, links and bookmarks at each exhibit", async () => {
    const pdf = await build(
      spec([exhibit(0, "A", { date: "March 2, 2026" }), exhibit(1, "B", { pages: "2-3" })], { stampPrefix: "SMITH" }),
      [await bytesOf(await source("Contract", 2)), await bytesOf(await source("Letter", 4))],
    );
    const pages = (await extractPdfPages(pdf)).map((page) => page.text);
    expect(pages).toHaveLength(5);
    expect(pages[0]).toMatch(/A\s+Document A\s+March 2, 2026\s+SMITH-0001/);
    expect(pages[0]).toMatch(/B\s+Document B\s+Undated\s+SMITH-0003/);
    expect(pages[1]).toMatch(/Contract original page 1[\s\S]*SMITH-0001/);
    expect(pages[3]).toMatch(/Letter original page 2[\s\S]*SMITH-0003/);
    expect(pages[4]).toMatch(/Letter original page 3[\s\S]*SMITH-0004/);

    const doc = await open(pdf);
    const links = (await (await doc.getPage(1)).getAnnotations()).filter((a: { subtype: string }) => a.subtype === "Link");
    const targets = await Promise.all(links.map((link: { dest: unknown[] }) => doc.getPageIndex(link.dest[0])));
    expect(targets).toEqual([1, 3]);
    const outline = (await doc.getOutline()) as { title: string; dest: unknown[] }[];
    expect(outline.map((item) => item.title)).toEqual(["Index of Exhibits", "Exhibit A: Document A", "Exhibit B: Document B"]);
    expect(await Promise.all(outline.map((item) => doc.getPageIndex(item.dest[0])))).toEqual([0, 1, 3]);
    expect((await doc.getMetadata()).info).toMatchObject({ Producer: "Cochrane", Title: "Plaintiff's Trial Exhibits" });
  });

  it("puts a numbered sheet in front of each exhibit and leaves out an empty date column", async () => {
    const file = await bytesOf(await source("Contract", 1));
    const pages = await extractPdfPages(await build(
      spec([exhibit(0, "1"), exhibit(0, "2")], { exhibitSheets: true, startPage: 341 }), [file],
    ));
    expect(pages).toHaveLength(5);
    expect(pages[0].text).not.toMatch(/Date|Undated/);
    expect(pages[1].text).toMatch(/Exhibit 1[\s\S]*Document 1[\s\S]*341/);
    expect(pages[4].text).toMatch(/Contract original page 1[\s\S]*344/);
  });

  it.each([0, 90, 180, 270])("stamps upright in the corner the reader sees on a page turned %i degrees", async (rotate) => {
    const turned = await source("Photo", 1, { rotate });
    // An offset crop box moves the visible corner away from the origin.
    turned.getPage(0).setCropBox(50, 40, 500, 700);
    const doc = await open(await build(spec([exhibit(0, "A")], { stampPrefix: "PX" }), [await bytesOf(turned)]));
    const page = await doc.getPage(2);
    const viewport = page.getViewport({ scale: 1 });
    const item = (await page.getTextContent()).items.find((entry: { str: string }) => entry.str === "PX-0001");
    const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    expect(x + item.width).toBeCloseTo(viewport.width - 24, 0);
    expect(y).toBeCloseTo(viewport.height - 24, 0);
    const [a, b] = item.transform;
    const [ex, ey] = viewport.convertToViewportPoint(item.transform[4] + a, item.transform[5] + b);
    expect(ex).toBeGreaterThan(x);
    expect(ey).toBeCloseTo(y, 3);
  });

  it("keeps the answers typed into a form", async () => {
    const form = await source("Form", 1);
    const field = form.getForm().createTextField("name");
    field.setText("Jane Smith");
    field.addToPage(form.getPage(0), { x: 72, y: 300, width: 200, height: 20 });
    const doc = await open(await build(spec([exhibit(0, "A")]), [await bytesOf(form)]));
    const items = (await (await doc.getPage(2)).getTextContent()).items as { str: string }[];
    expect(items.map((item) => item.str)).toContain("Jane Smith");
  });

  it("runs the index onto further pages, wrapping long descriptions", async () => {
    const long = "Email chain between counsel regarding the inspection of the warehouse and the missing invoices ".repeat(3).trim();
    const exhibits = Array.from({ length: 60 }, (_, i) => exhibit(0, String(i + 1), { title: long }));
    const doc = await open(await build(spec(exhibits), [await bytesOf(await source("X", 1))]));
    const outline = (await doc.getOutline()) as { dest: unknown[] }[];
    const indexPages = await doc.getPageIndex(outline[1].dest[0]);
    expect(indexPages).toBeGreaterThan(1);
    expect(doc.numPages).toBe(indexPages + 60);
    let links = 0;
    for (let i = 1; i <= indexPages; i++) links += (await (await doc.getPage(i)).getAnnotations()).length;
    expect(links).toBe(60);
  });

  it("names the exhibit it could not include", async () => {
    const good = await bytesOf(await source("X", 2));
    expect(await buildBinder(packBinder(spec([exhibit(0, "A"), exhibit(1, "B")]), [good, new Uint8Array([1, 2, 3])])))
      .toEqual({ text: "", ok: false, exhibit: 1, problem: "unreadable" });
    expect(await buildBinder(packBinder(spec([exhibit(0, "A", { pages: "2-3" })]), [good])))
      .toEqual({ text: "", ok: false, exhibit: 0, problem: "pages" });
  });

  it("works through the isolated parser process", async () => {
    vi.stubEnv("EXTRACTION_ISOLATION", "on");
    const packed = packBinder(spec([exhibit(0, "A")]), [await bytesOf(await source("X", 1))]);
    const built = await runIsolatedExtraction("buildBinder", async () => packed);
    expect(built).toMatchObject({ ok: true, pageCount: 2 });
    expect(built.ok && Buffer.from(built.pdf).subarray(0, 5).toString()).toBe("%PDF-");
  });
});

describe("binder text", () => {
  it("reads page selections in the order written", () => {
    expect(parsePageSelection("1-3, 7", 7)).toEqual([0, 1, 2, 6]);
    expect(parsePageSelection("5, 2", 7)).toEqual([4, 1]);
    expect(parsePageSelection(null, 2)).toEqual([0, 1]);
    for (const bad of ["", "0", "3-1", "1,,2", "a", "8", "1-99999"]) expect(parsePageSelection(bad, 7)).toBeNull();
  });

  it("prints what the fonts can, and the nearest letters otherwise", () => {
    expect(printableText("Peña’s § 4 – “draft”")).toBe("Peña’s § 4 – “draft”");
    expect(printableText("Kovačević  and Wałęsa")).toBe("Kovacevic and Walesa");
    expect(printableText("契約")).toBe("??");
  });

  it("pads the number only behind a prefix", () => {
    expect([stampLabel(null, 7), stampLabel("AB", 7), stampLabel("AB", 12345)]).toEqual(["7", "AB-0007", "AB-12345"]);
  });
});
