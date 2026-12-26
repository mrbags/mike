// Reads and assembles exhibit PDFs. Runs in the isolated parser process: the
// files are uploads, and both steps parse all of them.
import {
  EncryptedPDFError, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber,
  StandardFonts, degrees, rgb,
  type PDFFont, type PDFPage, type PDFRef,
} from "@cantoo/pdf-lib";
import {
  BINDER_MAX_PAGES, parsePageSelection, printableText, stampLabel, unpackBinder,
  type BinderSpec,
} from "../exhibitBinder";
import { extractPdfPages } from "../pdfText";
import { isAllocationFailure } from "./limits";

export type ExhibitProblem = "encrypted" | "unreadable";

export type InspectedPage = {
  landscape: boolean;
  /** No text layer: a scan, which cannot be searched. */
  scanned: boolean;
  /** Sticky notes, highlights and other markup a reader would see. */
  comments: number;
};

export type ExhibitInspection =
  | { text: ""; problem: ExhibitProblem }
  | { text: ""; problem: null; pages: InspectedPage[] };

export type BuiltBinder =
  | { text: ""; ok: true; pdf: Uint8Array; pageCount: number }
  | { text: ""; ok: false; exhibit: number; problem: ExhibitProblem | "pages" }
  | { text: ""; ok: false; exhibit: null; problem: "too_many_pages" };

async function openPdf(bytes: Uint8Array): Promise<PDFDocument | ExhibitProblem> {
  const options = { updateMetadata: false };
  try {
    return await PDFDocument.load(bytes, options);
  } catch (error) {
    if (isAllocationFailure(error)) throw error;
    if (!(error instanceof EncryptedPDFError)) return "unreadable";
  }
  try {
    // Restricted from editing but not from opening, as many e-filed PDFs are.
    return await PDFDocument.load(bytes, { ...options, password: "" });
  } catch (error) {
    if (isAllocationFailure(error)) throw error;
    return "encrypted";
  }
}

/** The page as a reader sees it: its crop box, turned by its rotation. */
function visibleArea(page: PDFPage) {
  const box = page.getCropBox();
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = rotation === 90 || rotation === 270;
  return {
    box, rotation,
    width: sideways ? box.height : box.width,
    height: sideways ? box.width : box.height,
  };
}

const NOT_MARKUP = new Set(["/Link", "/Widget", "/Popup"]);

function countComments(page: PDFPage): number {
  const annotations = page.node.Annots();
  if (!annotations) return 0;
  let count = 0;
  for (let i = 0; i < annotations.size(); i++) {
    const subtype = annotations.lookupMaybe(i, PDFDict)?.lookupMaybe(PDFName.of("Subtype"), PDFName);
    if (subtype && !NOT_MARKUP.has(subtype.toString())) count++;
  }
  return count;
}

export async function inspectExhibit(bytes: ArrayBuffer): Promise<ExhibitInspection> {
  const pdf = await openPdf(new Uint8Array(bytes));
  if (typeof pdf === "string") return { text: "", problem: pdf };
  try {
    const text = await extractPdfPages(bytes);
    const pages = pdf.getPages().map((page, i) => {
      const { width, height } = visibleArea(page);
      return { landscape: width > height, scanned: text[i]?.empty ?? true, comments: countComments(page) };
    });
    return pages.length ? { text: "", problem: null, pages } : { text: "", problem: "unreadable" };
  } catch (error) {
    if (isAllocationFailure(error)) throw error;
    return { text: "", problem: "unreadable" };
  }
}

/** Form answers become page content: a copied page leaves its form behind. */
async function openForCopying(bytes: Uint8Array): Promise<PDFDocument | ExhibitProblem> {
  const pdf = await openPdf(bytes);
  if (typeof pdf === "string") return pdf;
  try {
    if (!pdf.catalog.getAcroForm()) return pdf;
    pdf.getForm().flatten({ updateFieldAppearances: false });
    return pdf;
  } catch (error) {
    if (isAllocationFailure(error)) throw error;
    // Flattening may have stopped halfway. The fields' own appearances still
    // travel with the page as annotations.
    return openPdf(bytes);
  }
}

const LETTER: [number, number] = [612, 792];
const MARGIN = 54;
const BLACK = rgb(0, 0, 0);
type Fonts = { regular: PDFFont; bold: PDFFont };

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const fits = (value: string) => font.widthOfTextAtSize(value, size) <= width;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && fits(`${line} ${word}`)) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    // A word wider than the column is broken where it has to be.
    for (const char of word) {
      if (line && !fits(line + char)) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function drawCentered(page: PDFPage, text: string, font: PDFFont, size: number, y: number): number {
  for (const line of wrap(printableText(text), font, size, LETTER[0] - 2 * MARGIN)) {
    page.drawText(line, { x: (LETTER[0] - font.widthOfTextAtSize(line, size)) / 2, y, size, font, color: BLACK });
    y -= size * 1.35;
  }
  return y;
}

const STAMP_SIZE = 10;
const STAMP_INSET = 24;

function stamp(page: PDFPage, label: string, font: PDFFont, position: BinderSpec["stampPosition"]) {
  const { box, rotation, width, height } = visibleArea(page);
  const textWidth = font.widthOfTextAtSize(label, STAMP_SIZE);
  // Where the label goes on the page as read, then in the page's own axes.
  const vx = position === "bottom-center" ? (width - textWidth) / 2 : width - STAMP_INSET - textWidth;
  const vy = position === "top-right" ? height - STAMP_INSET - STAMP_SIZE * 0.7 : STAMP_INSET;
  const [x, y] = rotation === 90 ? [box.width - vy, vx]
    : rotation === 180 ? [box.width - vx, box.height - vy]
    : rotation === 270 ? [vy, box.height - vx]
    : [vx, vy];
  page.drawText(label, {
    x: box.x + x, y: box.y + y, size: STAMP_SIZE, font, color: BLACK, rotate: degrees(rotation),
  });
}

type Entry = { label: string; title: string; date: string | null; page: string; target: PDFRef };

function addIndex(pdf: PDFDocument, spec: BinderSpec, entries: Entry[], { regular, bold }: Fonts) {
  const size = 10;
  const leading = 13;
  const right = LETTER[0] - MARGIN;
  const widest = (font: PDFFont, values: string[]) =>
    Math.max(...values.map((value) => font.widthOfTextAtSize(value, size)));
  const dated = entries.some((entry) => entry.date);
  const titleX = MARGIN + widest(bold, ["Exhibit", ...entries.map((entry) => entry.label)]) + 14;
  const pageX = right - widest(bold, ["Page", ...entries.map((entry) => entry.page)]);
  const dateWidth = 92;
  const dateX = pageX - dateWidth - 12;
  const titleWidth = (dated ? dateX : pageX) - titleX - 12;

  let count = 0;
  let page!: PDFPage;
  let y = 0;
  const startPage = () => {
    page = pdf.insertPage(count, LETTER);
    y = LETTER[1] - MARGIN - 12;
    if (count++ === 0) {
      if (spec.court) y = drawCentered(page, spec.court.toUpperCase(), bold, 12, y) - 6;
      if (spec.caseCaption) y = drawCentered(page, spec.caseCaption, bold, 12, y);
      if (spec.caseNumber) y = drawCentered(page, spec.caseNumber, regular, 11, y);
      y = drawCentered(page, spec.title, bold, 15, y - 14) - 4;
      y = drawCentered(page, "Index of Exhibits", regular, 12, y) - 14;
    } else {
      y = drawCentered(page, "Index of Exhibits (continued)", regular, 10, y) - 10;
    }
    const heading = (text: string, x: number) => page.drawText(text, { x, y, size, font: bold, color: BLACK });
    heading("Exhibit", MARGIN);
    heading("Description", titleX);
    if (dated) heading("Date", dateX);
    heading("Page", pageX);
    page.drawLine({ start: { x: MARGIN, y: y - 5 }, end: { x: right, y: y - 5 }, thickness: 0.75, color: BLACK });
    y -= 22;
  };

  startPage();
  for (const entry of entries) {
    const title = wrap(entry.title, regular, size, titleWidth);
    const date = dated ? wrap(entry.date ?? "Undated", regular, size, dateWidth) : [];
    const rowHeight = Math.max(title.length, date.length) * leading;
    if (y - rowHeight < MARGIN) startPage();
    page.drawText(entry.label, { x: MARGIN, y, size, font: bold, color: BLACK });
    title.forEach((line, i) => page.drawText(line, { x: titleX, y: y - i * leading, size, font: regular, color: BLACK }));
    date.forEach((line, i) => page.drawText(line, { x: dateX, y: y - i * leading, size, font: regular, color: BLACK }));
    page.drawText(entry.page, { x: pageX, y, size, font: regular, color: rgb(0.05, 0.25, 0.6) });
    page.node.addAnnot(pdf.context.register(pdf.context.obj({
      Type: "Annot", Subtype: "Link", Border: [0, 0, 0],
      Rect: [MARGIN, y - rowHeight + leading - 4, right, y + size],
      Dest: [entry.target, PDFName.of("Fit")],
    })));
    y -= rowHeight + 6;
  }
}

function addBookmarks(pdf: PDFDocument, bookmarks: { title: string; target: PDFRef }[]) {
  const { context } = pdf;
  const root = context.nextRef();
  const refs = bookmarks.map(() => context.nextRef());
  bookmarks.forEach(({ title, target }, i) => {
    const item = PDFDict.withContext(context);
    item.set(PDFName.of("Title"), PDFHexString.fromText(title));
    item.set(PDFName.of("Parent"), root);
    const dest = PDFArray.withContext(context);
    dest.push(target);
    dest.push(PDFName.of("Fit"));
    item.set(PDFName.of("Dest"), dest);
    if (i > 0) item.set(PDFName.of("Prev"), refs[i - 1]);
    if (i < refs.length - 1) item.set(PDFName.of("Next"), refs[i + 1]);
    context.assign(refs[i], item);
  });
  const outlines = PDFDict.withContext(context);
  outlines.set(PDFName.of("Type"), PDFName.of("Outlines"));
  outlines.set(PDFName.of("First"), refs[0]);
  outlines.set(PDFName.of("Last"), refs[refs.length - 1]);
  outlines.set(PDFName.of("Count"), PDFNumber.of(refs.length));
  context.assign(root, outlines);
  pdf.catalog.set(PDFName.of("Outlines"), root);
  pdf.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
}

/**
 * One PDF: a linked index, then every exhibit in order with continuous page
 * numbers. The index is not numbered, so page 1 is the first exhibit page.
 */
export async function buildBinder(packed: ArrayBuffer): Promise<BuiltBinder> {
  const { spec, files } = unpackBinder(packed);
  const pdf = await PDFDocument.create();
  const fonts: Fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
  const prefix = spec.stampPrefix && printableText(spec.stampPrefix);
  const entries: Entry[] = [];
  let next = spec.startPage;
  const number = (page: PDFPage) => stamp(page, stampLabel(prefix, next++), fonts.bold, spec.stampPosition);

  for (const [i, exhibit] of spec.exhibits.entries()) {
    const source = await openForCopying(files[exhibit.file]);
    if (typeof source === "string") return { text: "", ok: false, exhibit: i, problem: source };
    const selection = parsePageSelection(exhibit.pages, source.getPageCount());
    if (!selection?.length) return { text: "", ok: false, exhibit: i, problem: "pages" };
    if (pdf.getPageCount() + selection.length > BINDER_MAX_PAGES)
      return { text: "", ok: false, exhibit: null, problem: "too_many_pages" };

    const label = printableText(exhibit.label);
    const title = printableText(exhibit.title);
    const first = stampLabel(prefix, next);
    let target: PDFRef | null = null;
    if (spec.exhibitSheets) {
      const sheet = pdf.addPage(LETTER);
      const y = drawCentered(sheet, `Exhibit ${label}`, fonts.bold, 36, LETTER[1] / 2 + 30);
      drawCentered(sheet, title, fonts.regular, 14, y - 6);
      number(sheet);
      target = sheet.ref;
    }
    let copied: PDFPage[];
    try {
      copied = await pdf.copyPages(source, selection);
    } catch (error) {
      if (isAllocationFailure(error)) throw error;
      return { text: "", ok: false, exhibit: i, problem: "unreadable" };
    }
    for (const page of copied) {
      pdf.addPage(page);
      number(page);
      target ??= page.ref;
    }
    entries.push({
      label, title, page: first, target: target!, date: exhibit.date && printableText(exhibit.date),
    });
  }

  addIndex(pdf, spec, entries, fonts);
  addBookmarks(pdf, [
    { title: "Index of Exhibits", target: pdf.getPage(0).ref },
    ...entries.map(({ target }, i) => ({
      title: `Exhibit ${spec.exhibits[i].label}: ${spec.exhibits[i].title}`, target,
    })),
  ]);
  pdf.setTitle(spec.title);
  pdf.setProducer(spec.producer);
  pdf.setCreator(spec.producer);
  const pageCount = pdf.getPageCount();
  return { text: "", ok: true, pdf: await pdf.save(), pageCount };
}
