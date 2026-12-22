import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findBadRedactions, ocrPdfPages } from "../doctor";
import { ocrScannedPages } from "../extraction/ocr";
import type { ExtractInSlot } from "../extraction/isolated";
import { checkPdfRedactions, filingCheckTools } from "../../modules/chat/engine/tools/filingCheckTools";

const pdf = Uint8Array.from([1, 2, 3]);
const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("DOCTOR_URL", "http://doctor:5050/");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetAllMocks(); });

describe("check_pdf_redactions", () => {
  it("is offered only when the service is configured", () => {
    expect(filingCheckTools()).toHaveLength(1);
    vi.stubEnv("DOCTOR_URL", "");
    expect(filingCheckTools()).toEqual([]);
  });

  it("returns the text under each box by page", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: false, results: { "2": [{ bbox: [0, 0, 1, 1], text: "SSN" }] } }));
    await expect(findBadRedactions(pdf)).resolves.toEqual([{ page: 2, text: "SSN" }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://doctor:5050/utils/check-redactions/pdf/");
    expect((init.body.get("file") as File).name).toBe("document.pdf");
  });

  it.each([
    ["an error answer", () => Response.json({ error: true, msg: "x" })],
    ["a malformed answer", () => new Response("<html>")],
    ["a server error", () => new Response("", { status: 500 })],
  ])("never reports %s as a clean document", async (_name, answer) => {
    fetchMock.mockResolvedValue(answer());
    const result = JSON.parse(await checkPdfRedactions(pdf));
    expect(result.error).toContain("unchecked");
    expect(result).not.toHaveProperty("failed_redactions");
  });

  it("says the check did not run when the service is down", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(JSON.parse(await checkPdfRedactions(pdf)).error).toContain("unchecked");
  });
});

describe("ocrScannedPages", () => {
  const page = (n: number, text: string) => ({ text: `[Page ${n}]\n${text}`, empty: !text });
  const extractor = (...results: ReturnType<typeof page>[][]) =>
    vi.fn(async () => ({ text: "", pages: results.shift()! })) as unknown as ExtractInSlot;

  const recognised = (content: string, extracted_by_ocr = true) => Response.json({ content, extracted_by_ocr });

  it("copies out only the pages that had no text and counts what is still blank", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(pdf))
      .mockResolvedValueOnce(recognised("scanned\n\f"));
    const result = await ocrScannedPages(pdf.buffer, extractor([page(1, "typed"), page(2, ""), page(3, "")]));
    expect(result?.textlessPageCount).toBe(1);
    expect(result?.text).toContain("[Page 1]\ntyped");
    expect(result?.text).toMatch(/\[Page 2\]\n\[Text recognised by OCR[^\n]+\nscanned/);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://doctor:5050/convert/pdf/bitonal/");
    expect([init.body.get("first_page"), init.body.get("last_page")]).toEqual(["2", "3"]);
  });

  it("sends a fully scanned file as it is", async () => {
    fetchMock.mockResolvedValue(recognised("one\ftwo"));
    const result = await ocrScannedPages(pdf.buffer, extractor([page(1, ""), page(2, "")]));
    expect(result?.textlessPageCount).toBe(0);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it.each([
    ["text on an unknown page", () => recognised("one\ftwo\fthree")],
    ["an extraction error", () => recognised("Unable to extract document content.", false)],
  ])("refuses %s", async (_name, answer) => {
    fetchMock.mockResolvedValue(answer());
    await expect(ocrPdfPages(pdf.buffer, [1, 2], 2)).rejects.toMatchObject({ kind: "doctor.failed" });
  });

  it("leaves long scans and deployments without the service alone", async () => {
    vi.stubEnv("DOCTOR_OCR_MAX_PAGES", "1");
    await expect(ocrScannedPages(pdf.buffer, extractor([page(1, ""), page(2, "")]))).resolves.toBeNull();
    vi.stubEnv("DOCTOR_URL", "");
    await expect(ocrScannedPages(pdf.buffer, extractor())).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("names an unreachable service", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(ocrPdfPages(pdf.buffer, [1], 1)).rejects.toMatchObject({ kind: "doctor.unavailable" });
  });
});
