import { describe, expect, it } from "vitest";
import type { ObligationTrigger } from "@mike/contracts";
import {
    addBusinessDays,
    datesMoved,
    resolveObligations,
    termEnd,
    type ResolvableObligation,
    type ResolvableRegister,
} from "../obligations.resolve";

const TODAY = "2027-01-15";
const register: ResolvableRegister = {
    effectiveDate: "2027-01-01",
    expiryDate: "2029-12-31",
    events: {},
    calendar: "federal",
};

function obligation(
    key: string,
    trigger: ObligationTrigger,
    overrideDate: string | null = null,
): ResolvableObligation {
    return { key, description: key, trigger, overrideDate };
}

function relative(
    anchor: string,
    amount: number,
    unit: "days" | "business_days" | "months",
    direction: "after" | "before" = "after",
): ObligationTrigger {
    return { kind: "relative", anchor, amount, unit, direction };
}

function recurring(
    fields: Partial<Extract<ObligationTrigger, { kind: "recurring" }>>,
): ObligationTrigger {
    return {
        kind: "recurring",
        frequency: "monthly",
        start: null,
        until: null,
        dayOfMonth: null,
        businessDayOfMonth: null,
        ...fields,
    };
}

function one(trigger: ObligationTrigger, over: Partial<ResolvableRegister> = {}) {
    return resolveObligations({ ...register, ...over }, [obligation("a", trigger)], TODAY).get("a")!;
}

describe("resolveObligations", () => {
    it("counts a non-renewal notice back from expiry", () => {
        // oblig-register's own worked example: 90 days before 28 Feb 2029.
        const result = one(relative("expiry", 90, "days", "before"), { expiryDate: "2029-02-28" });
        expect(result.computedDate).toBe("2028-11-30");
        expect(result.actBy).toBeNull();
        expect(result.explanation.join(" ")).toContain("Count 90 days back");
    });

    it("gives an earlier act-by date when a before-date is a weekend or holiday", () => {
        // 60 days before 31 Dec 2027 is Monday 1 Nov; before 24 Jan 2028 it is
        // Thanksgiving, 25 Nov 2027.
        expect(one(relative("expiry", 60, "days", "before"), { expiryDate: "2027-12-31" }).actBy).toBeNull();
        const holiday = one(relative("expiry", 60, "days", "before"), { expiryDate: "2028-01-24" });
        expect(holiday).toMatchObject({ computedDate: "2027-11-25", actBy: "2027-11-24" });
        const weekend = one(relative("expiry", 30, "days", "before"), { expiryDate: "2027-12-28" });
        expect(weekend).toMatchObject({ computedDate: "2027-11-28", actBy: "2027-11-26" });
    });

    it("counts business days around weekends and federal holidays", () => {
        // From Friday 2 July 2027; Monday 5 July is Independence Day observed.
        expect(addBusinessDays("2027-07-02", 1, "federal")).toBe("2027-07-06");
        expect(addBusinessDays("2027-07-02", 1, "weekdays")).toBe("2027-07-05");
        expect(addBusinessDays("2027-07-06", -1, "federal")).toBe("2027-07-02");
    });

    it("keeps months as months, ending on the last day of a short one", () => {
        expect(one(relative("effective_date", 1, "months"), { effectiveDate: "2027-01-31" }).computedDate)
            .toBe("2027-02-28");
    });

    it("chains obligations in any order and follows an override", () => {
        const items = [
            obligation("delete-data", relative("return-data", 30, "days")),
            obligation("return-data", relative("event:termination", 10, "days")),
        ];
        const undated = resolveObligations(register, items, TODAY);
        expect(undated.get("return-data")).toMatchObject({ computedDate: null, waitingFor: "Termination" });
        expect(undated.get("delete-data")!.computedDate).toBeNull();

        const dated = { ...register, events: { termination: "2027-03-01" } };
        expect(resolveObligations(dated, items, TODAY).get("delete-data")!.computedDate).toBe("2027-04-10");

        const overridden = [items[0], { ...items[1], overrideDate: "2027-03-20" }];
        expect(resolveObligations(dated, overridden, TODAY).get("delete-data")!.computedDate).toBe("2027-04-19");
    });

    it("leaves a circular or unknown anchor undated", () => {
        const loop = resolveObligations(
            register,
            [obligation("a", relative("b", 1, "days")), obligation("b", relative("a", 1, "days"))],
            TODAY,
        );
        expect(loop.get("a")!.computedDate).toBeNull();
        expect(loop.get("b")!.computedDate).toBeNull();
        expect(one(relative("nowhere", 1, "days")).waitingFor).toContain("does not have");
    });

    it("does not let the 31st drift after a short month", () => {
        const result = one(recurring({ dayOfMonth: 31, until: "2027-05-31" }));
        expect(result.occurrences).toEqual([
            "2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31",
        ]);
    });

    it("lists the Nth business day of each month", () => {
        const result = one(recurring({ businessDayOfMonth: 5, until: "2027-03-31" }));
        // January skips New Year's Day; February starts on a Monday.
        expect(result.occurrences).toEqual(["2027-01-08", "2027-02-05", "2027-03-05"]);
    });

    it("lists an open-ended repeat two years ahead and says so", () => {
        const result = one(recurring({ frequency: "annual" }), { expiryDate: null });
        expect(result.occurrences).toEqual(["2027-01-01", "2028-01-01", "2029-01-01"]);
        expect(result.explanation.join(" ")).toContain("no end date");
    });

    it("does not treat one date of a repeating obligation as an anchor", () => {
        const result = resolveObligations(
            register,
            [obligation("report", recurring({})), obligation("cure", relative("report", 10, "days"))],
            TODAY,
        );
        expect(result.get("cure")!.computedDate).toBeNull();
    });
});

describe("termEnd", () => {
    it("ends the day before the anniversary", () => {
        expect(termEnd("2026-10-01", 24)).toBe("2028-09-30");
    });
});

describe("datesMoved", () => {
    it("ignores a repeat that only gained later dates", () => {
        const short = one(recurring({ until: "2027-06-30" }));
        const long = one(recurring({ until: "2027-12-31" }));
        expect(datesMoved(short, long)).toBe(false);
        expect(datesMoved(short, one(recurring({ dayOfMonth: 5, until: "2027-06-30" })))).toBe(true);
    });
});
