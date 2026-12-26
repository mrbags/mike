import { afterEach, describe, expect, it, vi } from "vitest";
import { runToolCalls } from "../tools/toolDispatcher";
import type { DocStore } from "../types";

const doctor = vi.hoisted(() => ({ find: vi.fn() }));
vi.mock("../../../../lib/doctor", () => ({
  doctorConfigured: () => true, findBadRedactions: doctor.find,
}));
const storage = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock("../../../../lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/storage")>()),
  downloadFileIfAvailable: storage.download,
}));

afterEach(() => vi.clearAllMocks());

async function run(name: string, doc: Record<string, unknown>, docId = "doc-0", extra = {}) {
  const docStore = new Map([["doc-0", { storage_path: "path", ...doc }]]) as unknown as DocStore;
  const batch = await runToolCalls(
    [{ id: "t1", function: { name, arguments: JSON.stringify({ doc_id: docId, ...extra }) } }],
    docStore, "user-1", {} as never, vi.fn(),
  );
  return JSON.parse(String((batch.toolResults[0] as { content?: unknown }).content));
}

describe("list_case_citations", () => {
  it("lists the citations in a document", async () => {
    const result = await run("list_case_citations", {
      filename: "brief.docx", file_type: "docx", inline_text: "Bush v. Gore, 531 U.S. 98 (2000).",
    });
    expect(result).toMatchObject({ total: 1, citations: [{ citation: "531 U.S. 98", caseName: "Bush v. Gore" }] });
  });

  it("does not read a document the turn was not given", async () => {
    expect(await run("list_case_citations", { filename: "a.pdf", file_type: "pdf" }, "doc-9"))
      .toEqual({ error: "Document not found." });
  });
});

describe("check_pdf_redactions", () => {
  it("checks the stored PDF", async () => {
    storage.download.mockResolvedValue(Uint8Array.from([1, 2]).buffer);
    doctor.find.mockResolvedValue([{ page: 3, text: "Jane Roe" }]);
    const result = await run("check_pdf_redactions", { filename: "a.pdf", file_type: "pdf" });
    expect(result).toMatchObject({ failed_redactions: 1, items: [{ page: 3, recoverable_text: "Jane Roe" }] });
    expect([...doctor.find.mock.calls[0][0]]).toEqual([1, 2]);
  });

  it("asks for a PDF instead of checking a Word file", async () => {
    const result = await run("check_pdf_redactions", { filename: "a.docx", file_type: "docx" });
    expect(result.error).toContain("Only stored PDFs");
    expect(doctor.find).not.toHaveBeenCalled();
  });
});

describe("quote checks against the record", () => {
  it("lists a draft's quotations", async () => {
    const result = await run("list_quotations", {
      filename: "motion.docx", file_type: "docx",
      inline_text: "Roe said “I never looked at the furnace.” (Ex. A at 2.)",
    });
    expect(result).toMatchObject({ total: 1, quotations: [{ followed_by: "(Ex. A at 2.)" }] });
  });

  it("checks quotes and pages against the source document", async () => {
    const result = await run("check_record_quotes", {
      filename: "exhibit-a.pdf", file_type: "pdf",
      inline_text: "[Page 1]\nCover\n\n[Page 2]\nI never looked at the furnace.",
    }, "doc-0", { quotes: [
      { quote: "I never looked at the furnace.", page: "1" },
      { quote: "I always looked at the furnace.", page: "2" },
    ] });
    expect(result.results).toMatchObject([
      { status: "exact", page_check: "wrong_page", found_on_pages: ["2"] },
      { status: "not_found" },
    ]);
  });

  it("says so when no quotes or an unknown document is passed", async () => {
    const doc = { filename: "a.pdf", file_type: "pdf", inline_text: "text" };
    expect((await run("check_record_quotes", doc)).error).toContain("Pass quotes");
    expect(await run("check_record_quotes", doc, "doc-9", { quotes: [{ quote: "a" }] }))
      .toEqual({ error: "Document not found." });
  });
});
