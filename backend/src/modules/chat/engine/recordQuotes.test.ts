import { describe, expect, it } from "vitest";
import { OCR_NOTICE } from "../../../lib/extraction/ocr";
import { createRecordQuoteChecker, listDraftQuotations } from "./recordQuotes";

const DEPOSITION = [
  "[Page 1]\nDEPOSITION OF JANE ROE\n44",
  "[Page 2]\nQ. Did you inspect the furnace?\nA. I never looked at the furnace before the\nfire, and nobody asked me to.\n45",
  "[Page 3]\nQ. Who had the keys?\nA. The landlord kept the only set of keys to the basement and\nPage 3 of 4",
  "[Page 4]\nROE DEPOSITION\nwould not give a copy to any tenant.\nA. That is right.",
].join("\n\n");

describe("createRecordQuoteChecker", () => {
  const check = createRecordQuoteChecker(DEPOSITION);

  it("confirms a quote on the cited page, across line breaks", () => {
    expect(check("“I never looked at the furnace before the fire”", "2")).toMatchObject({
      status: "exact", page_check: "on_cited_page", found_on_pages: ["2"], warnings: [],
    });
  });

  it("says where a real quote is when the cited page is wrong", () => {
    expect(check("I never looked at the furnace before the fire", 4)).toMatchObject({
      status: "exact", page_check: "wrong_page", cited_page: "4", found_on_pages: ["2"],
    });
  });

  it("recognises a cite to the number printed on the page", () => {
    expect(check("nobody asked me to", "45").page_check).toBe("on_printed_page");
  });

  it("shows the document's words when the draft's differ, and never passes a paraphrase", () => {
    expect(check("I never looked at the furnace, before the fire", "2")).toMatchObject({
      status: "wording_differs", source_excerpt: "I never looked at the furnace before the fire",
    });
    const paraphrase = check("I never inspected the furnace before the fire", "2");
    expect(paraphrase.status).toBe("not_found");
    expect(paraphrase.page_check).toBeUndefined();
  });

  it("finds a passage split by a page break with a footer and a header between", () => {
    const quote = "The landlord kept the only set of keys to the basement and would not give a copy to any tenant.";
    expect(check(quote, "3-4")).toMatchObject({
      status: "exact_with_omissions_or_alterations", page_check: "on_cited_page", found_on_pages: ["3-4"],
      source_excerpt: "The landlord kept the only set of keys to the basement and [page break] would not give a copy to any tenant.",
    });
    expect(check(quote, "3-4").warnings.join()).toContain('"Page 3 of 4 ROE DEPOSITION"');
    // Words dropped inside a line at the break are not a header or footer.
    expect(check(quote.replace("basement and would not", "would not"), "3-4").status).toBe("not_found");
    expect(check(quote, "3").warnings.join()).toContain("continues on a page");
    expect(check(quote.replace("would not", "refused to"), "3-4").status).toBe("not_found");
  });

  it("accepts omissions and brackets in order, and says so", () => {
    expect(check("[Roe] never looked at the furnace ... and nobody asked me to", "2")).toMatchObject({
      status: "exact_with_omissions_or_alterations", page_check: "on_cited_page",
    });
    expect(check("nobody asked me to ... I never looked at the furnace", "2").status).toBe("not_found");
  });

  it("does not judge pages in a file without them", () => {
    expect(createRecordQuoteChecker("The rent is due on the first.")("rent is due on the first", "3"))
      .toMatchObject({ status: "exact", page_check: "file_has_no_pages" });
  });

  it("reports unreadable text as unchecked, not as missing", () => {
    const scan = createRecordQuoteChecker(
      "[Page 2 of this PDF has no text layer, so its content cannot be read. It is most likely scanned and needs OCR.]\n\n[Page 1]\nCover\n\n[Page 2]\n",
    );
    expect(scan("the tenant paid in full", "2").status).toBe("unchecked");
    expect(scan("the tenant paid in full", "1")).toMatchObject({ status: "not_found" });
    expect(scan("the tenant paid in full", "1").warnings.join()).toContain("no readable text");
    for (const text of ["Document could not be read.", "[This PDF has no text layer, so its content cannot be read. It is most likely a scanned document that needs OCR.]"]) {
      expect(createRecordQuoteChecker(text)("could not be read").status).toBe("unchecked");
    }
  });

  it("allows for text-recognition misreads only on scanned documents", () => {
    const words = "Paid on Decernber 1O by the tenant";
    const quote = "Paid on December 10 by the tenant";
    const scanned = createRecordQuoteChecker(`[Page 1]\n${OCR_NOTICE}\n${words}`)(quote, "1");
    expect(scanned).toMatchObject({ status: "wording_differs", source_excerpt: words, page_check: "on_cited_page" });
    expect(scanned.warnings.join()).toContain("text recognition");
    expect(createRecordQuoteChecker(`[Page 1]\n${words}`)(quote, "1").status).toBe("not_found");
  });

  it("stays fast on a long record", () => {
    const pages = Array.from({ length: 600 }, (_, i) => `[Page ${i + 1}]\n${"the tenant paid the rent and ".repeat(80)}`);
    const slow = createRecordQuoteChecker(pages.join("\n\n"));
    const started = performance.now();
    for (let i = 0; i < 20; i += 1) slow(`the tenant paid the rent and then left number ${i}`, "5");
    expect(performance.now() - started).toBeLessThan(10_000);
  });
});

describe("listDraftQuotations", () => {
  it("lists quotations with what follows them and skips short ones", () => {
    const { quotations, short } = listDraftQuotations(
      'Roe (“Tenant”) said “I never looked at the furnace.” (Doc. 12 at 3.) The 6" pipe leaked. She said "nobody ever asked\nme to look" there.',
    );
    expect(quotations).toEqual([
      { quote: "I never looked at the furnace.", followed_by: expect.stringMatching(/^\(Doc\. 12 at 3\.\)/) },
      { quote: "nobody ever asked me to look", followed_by: "there." },
    ]);
    expect(short).toBe(1);
  });
});
