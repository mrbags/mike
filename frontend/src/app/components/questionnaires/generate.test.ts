import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";
import { buildQuestionnaireFile, saveQuestionnaireDocument } from "./generate";
import { questionnaireById } from "./definitions";
import { uploadLibraryDocument } from "@/app/lib/mikeApi";

vi.mock("@/app/lib/mikeApi", () => ({ uploadLibraryDocument: vi.fn() }));

describe("authored questionnaire files", () => {
  it("builds a Word document without fetching a preset and uploads it", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const bill = questionnaireById("bill-of-sale")!;
    const answers = { buyerName: "Jo Buyer", sellerName: "Sam Seller", itemType: "other" };
    const file = await buildQuestionnaireFile(bill, answers, new AbortController().signal);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(file.name).toBe("Bill of Sale - Jo Buyer.docx");
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain("Sam Seller");

    vi.mocked(uploadLibraryDocument).mockResolvedValue({ id: "doc" } as never);
    await saveQuestionnaireDocument(bill, answers, "files", new AbortController().signal, "org-1");
    expect(uploadLibraryDocument).toHaveBeenCalledWith(
      { kind: "files", workspace: "org-1" },
      expect.any(File),
      null,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});
