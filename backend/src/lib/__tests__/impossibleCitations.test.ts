import { describe, expect, it } from "vitest";
import { extractCaseCitations } from "../caseCitations";
import { impossibleCitation, REPORTER_SERIES } from "../impossibleCitations";
import { REPORTER_ABBREVIATIONS } from "../reporterAbbreviations";

const NOW = Date.parse("2026-12-25");
const check = (volume: string, reporter: string, page = "1", year: string | null = null) =>
  impossibleCitation(volume, reporter, page, year, NOW);

describe("impossibleCitation", () => {
  it("flags volumes and pages that were never printed", () => {
    expect(check("1050", "F.3d")).toContain("ended at volume 999");
    expect(check("812", "F.4th")).toContain("has not reached volume 812");
    expect(check("0", "U.S.")).toContain("no volume 0");
    expect(check("531", "U.S.", "0")).toContain("no page 0");
  });

  it("flags years outside the reporter's run, with a year of margin", () => {
    expect(check("500", "F.3d", "1", "1985")).toContain("began in 1993");
    expect(check("500", "F.2d", "1", "2005")).toContain("ended in 1993");
    expect(check("500", "F.2d", "1", "1994")).toBeNull();
    expect(check("600", "U.S.", "1", "2031")).toContain("has not come yet");
  });

  it("passes real citations, new volumes, blank pages and reporters it does not know", () => {
    expect(check("531", "U.S.", "98", "2000")).toBeNull();
    expect(check("200", "F.4th", "1", "2026")).toBeNull();
    expect(check("606", "U.S.", "___", "2025")).toBeNull();
    expect(check("9999", "N.C. App.")).toBeNull();
    expect(check("9999", "constructor")).toBeNull();
  });

  it("names every reporter the way the citation finder does", () => {
    const editions = new Set(REPORTER_ABBREVIATIONS.map((line) => line.split("|")[0]));
    expect(Object.keys(REPORTER_SERIES).filter((name) => !editions.has(name))).toEqual([]);
  });
});

describe("extractCaseCitations with impossible citations", () => {
  const flagged = (text: string) =>
    extractCaseCitations(text).citations.filter((c) => c.impossible).map((c) => c.citation);

  it("flags only the citation that cannot exist", () => {
    expect(flagged("Roe v. Doe, 1050 F.3d 12 (4th Cir. 2019); Bush v. Gore, 531 U.S. 98 (2000).")).toEqual(["1050 F.3d 12"]);
    expect(flagged("Roe v. Doe, 500 F.2d 12, 14 n.3 (4th Cir. Mar. 3, 2015).")).toEqual(["500 F.2d 12"]);
  });

  it("does not borrow a year from another case or from a statute", () => {
    expect(flagged("See Roe, 500 F.2d 12; Smith v. Jones, 3 F.4th 2 (4th Cir. 2022).")).toEqual([]);
    expect(flagged("Smith v. Jones, 3 F.4th 2 (applying § 1983).")).toEqual([]);
  });

  it("reads the year after parallel citations", () => {
    const { citations } = extractCaseCitations("Bush v. Gore, 531 U.S. 98, 121 S. Ct. 525, 148 L. Ed. 2d 388 (2000).");
    expect(citations.map((c) => [c.year, c.impossible])).toEqual([["2000", undefined], ["2000", undefined], ["2000", undefined]]);
  });
});
