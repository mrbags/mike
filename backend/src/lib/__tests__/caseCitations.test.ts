import { describe, expect, it } from "vitest";
import { extractCaseCitations } from "../caseCitations";

const list = (text: string) => extractCaseCitations(text).citations.map((c) => c.citation);

describe("extractCaseCitations", () => {
  it("reads the name, year, pages and repeat uses of a citation", () => {
    const { citations, unmatchedShortForms } = extractCaseCitations(
      "[Page 1]\nSee Bush v. Gore, 531 U.S. 98, 99-100 (2000).\n\n[Page 2]\nBush, 531 U.S., at 99. But see 410 U.S. at 120.",
    );
    expect(citations).toEqual([{
      citation: "531 U.S. 98", caseName: "Bush v. Gore", year: "2000",
      pages: [1, 2], occurrences: 2, commercialDatabase: false,
    }]);
    expect(unmatchedShortForms).toEqual(["410 U.S. at 120"]);
  });

  it("keeps North Carolina parallel and public-domain citations together", () => {
    const { citations } = extractCaseCitations(
      "In re A.B., 377 N.C. 1, 2021-NCSC-12, 855 S.E.2d 221 (2021); State v. Smith, 270 N.C. App. 1, 5, 839 S.E.2d 100, 103 (2020).",
    );
    expect(citations.map((c) => [c.citation, c.caseName])).toEqual([
      ["377 N.C. 1", "In re A.B."],
      ["2021-NCSC-12", "In re A.B."],
      ["855 S.E.2d 221", "In re A.B."],
      ["270 N.C. App. 1", "State v. Smith"],
      ["839 S.E.2d 100", "State v. Smith"],
    ]);
  });

  it("normalises spacing, line breaks and spelling variants", () => {
    expect(list("Roe, 123\nF. 3d\n456; Doe, 12 S.E. 2d 34")).toEqual(["123 F.3d 456", "12 S.E.2d 34"]);
  });

  it("marks Westlaw and Lexis numbers", () => {
    const { citations } = extractCaseCitations("Roe v. Doe, 2020 WL 1234567 (W.D.N.C. Mar. 3, 2020)");
    expect(citations).toMatchObject([{ citation: "2020 WL 1234567", commercialDatabase: true, year: "2020" }]);
  });

  it("ignores statutes, rules, dates and ordinary numbers", () => {
    expect(list(
      "42 U.S.C. § 1983; N.C. Gen. Stat. § 42-25.9; Fed. R. Civ. P. 12(b)(6); on 5 May 2020 and 12 Mar. 2021 she paid 3 Invoices 400.",
    )).toEqual([]);
  });

  it("stays fast on hostile input", () => {
    const started = performance.now();
    extractCaseCitations("1 A".repeat(100_000));
    extractCaseCitations(`${"Aa, ".repeat(50_000)}`);
    extractCaseCitations("Aa Bb, 1 U.S. 1, ".repeat(20_000));
    expect(performance.now() - started).toBeLessThan(5_000);
  });
});
