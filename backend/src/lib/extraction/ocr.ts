// Fills in the pages of a scanned PDF that have no text of their own.
import { doctorConfigured, ocrMaxPages, ocrPdfPages } from "../doctor";
import { indexTextOf } from "../pdfText";
import type { ExtractInSlot } from "./isolated";

/** Printed on every recognised page, so readers of the text can tell. */
export const OCR_NOTICE = "[Text recognised by OCR from a scan; check it against the page.]";

/**
 * The PDF's index text with recognised text on the pages that had none. Pages
 * with a text layer keep it: OCR is only ever a guess at what a page says. The
 * stored file is not changed. Null when there is nothing to do.
 */
export async function ocrScannedPages(raw: ArrayBuffer, extract: ExtractInSlot) {
  if (!doctorConfigured()) return null;
  const { pages } = await extract("pdfPages", raw);
  const scanned = pages.flatMap((page, i) => (page.empty ? [i + 1] : []));
  if (!scanned.length || scanned.length > ocrMaxPages()) return null;
  const recognised = await ocrPdfPages(raw, scanned, pages.length);
  return indexTextOf(pages.map((page, i) => {
    const text = recognised.get(i + 1);
    return text ? { empty: false, text: `[Page ${i + 1}]\n${OCR_NOTICE}\n${text}` } : page;
  }));
}
