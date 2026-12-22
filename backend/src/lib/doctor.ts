// Client for Doctor, Free Law Project's document service
// (https://github.com/freelawproject/doctor, BSD-2-Clause), which the
// deployment can run next to the backend. Two of its endpoints are used: OCR
// for scanned PDFs, and X-Ray (https://github.com/freelawproject/x-ray), which
// finds redactions that only cover text instead of removing it.
//
// Off unless DOCTOR_URL is set. See docs/doctor.md.
import { AppError } from "./appError";

const OCR_TIMEOUT_MS = 240_000;
const REDACTION_TIMEOUT_MS = 60_000;
const DEFAULT_OCR_MAX_PAGES = 60;

export type BadRedaction = { page: number; text: string };

/** The configured service, or null when this deployment does not run one. */
export function doctorUrl(): string | null {
  const value = process.env.DOCTOR_URL?.trim();
  return value && /^https?:\/\//i.test(value) ? value.replace(/\/+$/, "") : null;
}

export const doctorConfigured = () => doctorUrl() !== null;

/** Longer scans are left alone: OCR has to finish inside one background job. */
export function ocrMaxPages(): number {
  const value = Number(process.env.DOCTOR_OCR_MAX_PAGES);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_OCR_MAX_PAGES;
}

async function postPdf(
  path: string,
  pdf: ArrayBuffer | Uint8Array<ArrayBuffer>,
  signal: AbortSignal,
  fields: Record<string, string> = {},
) {
  const base = doctorUrl();
  if (!base) throw new AppError("doctor.not_configured", "DOCTOR_URL is not set");
  const form = new FormData();
  // A fixed name: the user's filename is not the service's business.
  form.set("file", new Blob([pdf], { type: "application/pdf" }), "document.pdf");
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: "POST", body: form, signal,
    });
  } catch (cause) {
    throw new AppError("doctor.unavailable", "Doctor could not be reached", { cause });
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new AppError("doctor.failed", `Doctor answered ${response.status}`);
  }
  return response;
}

/** Consecutive 1-based page numbers as [first, last] pairs. */
function pageRuns(pages: number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const page of pages) {
    const run = runs.at(-1);
    if (run && page === run[1] + 1) run[1] = page;
    else runs.push([page, page]);
  }
  return runs;
}

/** Text of every page of a PDF that is only images. */
async function ocrImagePdf(pdf: ArrayBuffer, pageCount: number, signal: AbortSignal): Promise<string[]> {
  const response = await postPdf("/extract/doc/text/?ocr_available=True", pdf, signal);
  const body = (await readBody(response.json())) as { content?: unknown; extracted_by_ocr?: unknown };
  if (typeof body.content !== "string" || (!body.extracted_by_ocr && body.content.trim()))
    throw new AppError("doctor.failed", "Doctor could not recognise the scan");
  // One form feed between pages, and sometimes one after the last.
  const pages = body.content.split("\f");
  if (pages.length === pageCount + 1 && !pages[pageCount].trim()) pages.pop();
  // Text on the wrong page would be cited to the wrong page.
  if (pages.length !== pageCount)
    throw new AppError("doctor.failed", "Doctor returned a different number of pages");
  return pages.map((page) => page.trim());
}

async function readBody<T>(body: Promise<T>): Promise<T> {
  try {
    return await body;
  } catch (cause) {
    throw new AppError("doctor.unavailable", "Doctor's response could not be read", { cause });
  }
}

/** Recognised text for the given 1-based pages, keyed by page number. */
export async function ocrPdfPages(
  pdf: ArrayBuffer,
  scannedPages: number[],
  pageCount: number,
): Promise<Map<number, string>> {
  const signal = AbortSignal.timeout(OCR_TIMEOUT_MS);
  const texts = new Map<number, string>();
  for (const [first, last] of pageRuns(scannedPages)) {
    // Doctor recognises whole files, and may prefer the typed text of a mixed
    // one, so the scanned pages are first copied out as images.
    const images = last - first + 1 === pageCount
      ? pdf
      : await readBody((await postPdf("/convert/pdf/bitonal/", pdf, signal, {
          first_page: String(first), last_page: String(last),
        })).arrayBuffer());
    (await ocrImagePdf(images, last - first + 1, signal))
      .forEach((text, i) => texts.set(first + i, text));
  }
  return texts;
}

/** Text that is still in the file underneath a redaction box, by page. */
export async function findBadRedactions(
  pdf: ArrayBuffer | Uint8Array<ArrayBuffer>,
  signal?: AbortSignal,
): Promise<BadRedaction[]> {
  const deadline = AbortSignal.timeout(REDACTION_TIMEOUT_MS);
  const response = await postPdf(
    "/utils/check-redactions/pdf/", pdf, signal ? AbortSignal.any([signal, deadline]) : deadline,
  );
  const body = (await response.json().catch(() => null)) as {
    error?: boolean;
    results?: Record<string, { text?: unknown }[]>;
  } | null;
  // Never read a malformed or failed answer as "no bad redactions".
  if (!body || body.error !== false || !body.results || typeof body.results !== "object") {
    throw new AppError("doctor.failed", "Doctor could not check the PDF");
  }
  return Object.entries(body.results).flatMap(([page, found]) =>
    found.map((item) => ({
      page: Number(page),
      text: typeof item.text === "string" ? item.text : "",
    })),
  );
}
