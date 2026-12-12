import { describe, expect, it } from "vitest";
import { auditCaseQuote, opinionRole, quoteFragments } from "./quoteAudit";
import type { CachedCaseOpinionText } from "./tools/courtlistenerTurnState";

const opinion = (
  opinion_id: number,
  type: string | null,
  text: string,
): CachedCaseOpinionText => ({
  opinion_id,
  type,
  author: null,
  url: null,
  text,
});

const MAJORITY = opinion(
  1,
  "020lead",
  "We hold that a landlord's breach of the implied warranty of habitability\n" +
    "may be raised as a defense to an action for summary ejectment. The tenant's\n" +
    "obligation to pay rent is dependent on the landlord's obligation to maintain\n" +
    "the premises. Nothing in the statute suggests otherwise.",
);
const DISSENT = opinion(
  2,
  "040dissent",
  "In my view the tenant's remedy lies in a separate action, and the obligation to pay rent is independent of any repair covenant.",
);

describe("auditCaseQuote", () => {
  it("reports an exact quote despite line breaks and curly apostrophes", () => {
    const result = auditCaseQuote(
      [MAJORITY, DISSENT],
      "“The tenant’s obligation to pay rent is dependent on the landlord’s obligation to maintain the premises.”",
    );
    expect(result.status).toBe("exact");
    expect(result.matched_opinions).toHaveLength(1);
    expect(result.matched_opinions[0]).toMatchObject({ opinion_id: 1, role: "lead" });
    expect(result.warnings).toEqual([]);
  });

  it("flags words found only in a dissent", () => {
    const result = auditCaseQuote(
      [MAJORITY, DISSENT],
      "the obligation to pay rent is independent of any repair covenant",
    );
    expect(result.status).toBe("exact");
    expect(result.matched_opinions.map((match) => match.role)).toEqual(["dissent"]);
    expect(result.warnings.join(" ")).toContain("only in a separate opinion");
  });

  it("shows the court's words when the draft changed them", () => {
    const result = auditCaseQuote(
      [MAJORITY],
      "The Tenant's obligation to pay rent is dependent upon the landlord's obligation",
    );
    // "upon" is not "on": a changed word is not a near match.
    expect(result.status).toBe("not_found");

    const capitalised = auditCaseQuote(
      [MAJORITY],
      "The Tenant's Obligation to pay rent is dependent on the landlord's obligation",
    );
    expect(capitalised.status).toBe("wording_differs");
    expect(capitalised.matched_opinions[0].source_excerpt).toBe(
      "The tenant's obligation to pay rent is dependent on the landlord's obligation",
    );
  });

  it("checks every fragment of an abbreviated quote, in order", () => {
    const result = auditCaseQuote(
      [MAJORITY],
      "a landlord's breach . . . may be raised as a defense . . . . Nothing in the statute suggests otherwise",
    );
    expect(result.status).toBe("exact_with_omissions_or_alterations");
    expect(result.warnings.join(" ")).toContain("omits text");

    const outOfOrder = auditCaseQuote(
      [MAJORITY],
      "Nothing in the statute suggests otherwise ... a landlord's breach",
    );
    expect(outOfOrder.status).toBe("not_found");
  });

  it("does not pass a quote because a shorter piece of it matches", () => {
    const result = auditCaseQuote(
      [MAJORITY],
      "We hold that a landlord's breach of the implied warranty of habitability is always a complete defense to summary ejectment",
    );
    expect(result.status).toBe("not_found");
  });

  it("allows a bracketed alteration but keeps it next to the words it replaces", () => {
    const result = auditCaseQuote(
      [MAJORITY],
      "[a] tenant's obligation to pay rent is dependent on the landlord's obligation",
    );
    expect(result.status).toBe("exact_with_omissions_or_alterations");
    expect(result.warnings.join(" ")).toContain("bracketed alterations");

    const farApart = auditCaseQuote(
      [MAJORITY],
      "We hold [that] the premises",
    );
    expect(farApart.status).toBe("not_found");
  });

  it("calls a quote unchecked when there is no opinion text", () => {
    const result = auditCaseQuote([opinion(3, "010combined", "  ")], "anything at all");
    expect(result.status).toBe("no_opinion_text");
    expect(result.warnings[0]).toContain("unchecked, not verified");
  });

  it("warns that a combined opinion text may include separate opinions", () => {
    const combined = opinion(4, "010combined", MAJORITY.text);
    const result = auditCaseQuote([combined], "Nothing in the statute suggests otherwise.");
    expect(result.status).toBe("exact");
    expect(result.warnings.join(" ")).toContain("combined text");
  });
});

describe("quoteFragments", () => {
  it("splits on ellipses and brackets and records the boundary kinds", () => {
    const { fragments, hasOmissions, hasAlterations } = quoteFragments(
      "[T]he court held … that the [defendant] was liable",
    );
    expect(hasOmissions).toBe(true);
    expect(hasAlterations).toBe(true);
    expect(fragments).toEqual([
      { text: "he court held", boundary: "start" },
      { text: "that the", boundary: "omission" },
      { text: "was liable", boundary: "alteration" },
    ]);
  });
});

describe("opinionRole", () => {
  it("maps CourtListener opinion types", () => {
    expect(opinionRole("015unamimous")).toBe("majority");
    expect(opinionRole("020lead")).toBe("lead");
    expect(opinionRole("025plurality")).toBe("plurality");
    expect(opinionRole("030concurrence")).toBe("concurrence");
    expect(opinionRole("035concurrenceinpart")).toBe(
      "concurrence_in_part_dissent_in_part",
    );
    expect(opinionRole("040dissent")).toBe("dissent");
    expect(opinionRole("010combined")).toBe("combined");
    expect(opinionRole("050addendum")).toBe("other");
    expect(opinionRole(null)).toBe("unknown");
  });
});
