import { describe, expect, it } from "vitest";
import type { ContractObligation, ContractRegister } from "./mikeApi";
import {
    mayHaveRenewed,
    obligationMatchesSearch,
    obligationTiming,
    sortObligations,
    termSummary,
} from "./obligations";

const TODAY = "2027-01-15";

function obligation(overrides: Partial<ContractObligation> = {}): ContractObligation {
    return {
        id: "o1",
        registerId: "r1",
        obligor: "Beta",
        obligee: "Acme",
        category: "renewal",
        description: "Give notice of non-renewal",
        clauseRef: "8.3",
        quote: "not less than ninety (90) days before expiry",
        quoteFound: true,
        kind: "relative",
        condition: null,
        consequence: null,
        leadDays: 45,
        note: null,
        computedDate: "2027-02-01",
        overrideDate: null,
        overrideReason: null,
        dueDate: "2027-02-01",
        actBy: null,
        frequency: null,
        upcoming: [],
        explanation: [],
        waitingFor: null,
        status: "proposed",
        verifiedAt: null,
        ...overrides,
    };
}

function register(overrides: Partial<ContractRegister> = {}): ContractRegister {
    return {
        id: "r1",
        documentId: "d1",
        title: "Supply Agreement",
        state: "ready",
        error: null,
        parties: ["Acme", "Beta"],
        effectiveDate: "2026-01-01",
        expiryDate: "2026-12-31",
        renewalMonths: 12,
        nextExpiryDate: "2027-12-31",
        termQuote: null,
        governingLaw: null,
        events: [],
        businessDayCalendar: "federal",
        usesBusinessDays: false,
        businessDayQuote: null,
        noticeQuote: null,
        warnings: [],
        obligations: [],
        ...overrides,
    };
}

describe("obligationTiming", () => {
    it("turns amber inside the obligation's own lead time", () => {
        expect(obligationTiming(obligation(), TODAY).tone).toBe("soon");
        expect(obligationTiming(obligation({ leadDays: 7 }), TODAY).tone).toBe("normal");
    });
    it("is overdue once the act-by date passes, before the due date does", () => {
        const late = obligation({ dueDate: "2027-01-16", actBy: "2027-01-14" });
        expect(obligationTiming(late, TODAY).tone).toBe("overdue");
    });
    it("does not nag about finished obligations or a repeat that ended", () => {
        expect(obligationTiming(obligation({ status: "done", dueDate: "2027-01-01" }), TODAY)).toMatchObject({ tone: "normal", secondary: null });
        expect(
            obligationTiming(obligation({ frequency: "monthly", dueDate: "2026-12-07" }), TODAY),
        ).toMatchObject({ tone: "normal", secondary: "Last date" });
    });
    it("says what an undated obligation waits for", () => {
        expect(
            obligationTiming(obligation({ dueDate: null, waitingFor: "Termination" }), TODAY),
        ).toMatchObject({ primary: "No date yet", secondary: "Waiting for: Termination" });
        expect(obligationTiming(obligation({ dueDate: null, kind: "ongoing" }), TODAY).primary).toBe("Ongoing");
    });
});

it("sorts dated first, then waiting, standing and finished", () => {
    const sorted = sortObligations([
        obligation({ id: "done", status: "done", dueDate: "2026-01-01" }),
        obligation({ id: "ongoing", dueDate: null, kind: "ongoing" }),
        obligation({ id: "waiting", dueDate: null }),
        obligation({ id: "later", dueDate: "2027-05-01" }),
        obligation({ id: "sooner", dueDate: "2027-02-01" }),
    ]);
    expect(sorted.map((o) => o.id)).toEqual(["sooner", "later", "waiting", "ongoing", "done"]);
});

it("searches the quote, the parties and the contract", () => {
    for (const term of ["ninety", "ACME", "supply", "renewal", ""])
        expect(obligationMatchesSearch(obligation(), "Supply Agreement", term)).toBe(true);
    expect(obligationMatchesSearch(obligation(), "Supply Agreement", "indemnity")).toBe(false);
});

it("searches an obligation that names no other party or clause", () => {
    const bare = obligation({ obligee: null, clauseRef: null });
    expect(obligationMatchesSearch(bare, "Supply Agreement", "ninety")).toBe(true);
    expect(obligationMatchesSearch(bare, "Supply Agreement", "null")).toBe(false);
});

it("keeps contract order among obligations with nothing to sort by", () => {
    const sorted = sortObligations([
        obligation({ id: "ended", frequency: "monthly", dueDate: "2026-12-07" }),
        obligation({ id: "first", dueDate: null }),
        obligation({ id: "second", dueDate: null }),
    ]);
    expect(sorted.map((o) => o.id)).toEqual(["first", "second", "ended"]);
});

it("describes a term with only one of its dates", () => {
    expect(termSummary(register({ expiryDate: null, renewalMonths: 1 }))).toMatch(
        /^From .*, no expiry date\. Renews for 1 month unless/,
    );
    expect(termSummary(register({ effectiveDate: null, renewalMonths: null }))).toMatch(
        /^Until .*, no effective date\.$/,
    );
});

it("describes the term and notices when it may have renewed", () => {
    expect(termSummary(register())).toContain("Renews for 12 months");
    expect(termSummary(register({ effectiveDate: null, expiryDate: null, renewalMonths: null }))).toBe(
        "No effective or expiry date.",
    );
    expect(mayHaveRenewed(register(), TODAY)).toBe(true);
    expect(mayHaveRenewed(register({ expiryDate: "2027-12-31" }), TODAY)).toBe(false);
    expect(mayHaveRenewed(register({ nextExpiryDate: null }), TODAY)).toBe(false);
});
