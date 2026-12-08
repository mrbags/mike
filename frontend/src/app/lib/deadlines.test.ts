import { describe, expect, it } from "vitest";
import type { MatterDeadline } from "@/app/lib/mikeApi";
import {
    calendarStateLabel,
    daysUntil,
    deadlineMatchesSearch,
    formatDeadlineDate,
    localToday,
    relativeDueLabel,
    sortDeadlines,
    summarizeSync,
} from "./deadlines";

function deadline(overrides: Partial<MatterDeadline>): MatterDeadline {
    return {
        id: "d1",
        triggerRowId: "t1",
        ruleId: "answer",
        title: "Answer due",
        citation: "Fed. R. Civ. P. 12(a)(1)(A)(i)",
        computedDate: "2026-03-02",
        overrideDate: null,
        overrideReason: null,
        dueDate: "2026-03-02",
        confidence: "high",
        needsVerification: false,
        explanation: [],
        note: null,
        status: "proposed",
        verifiedBy: null,
        verifiedAt: null,
        calendar: { synced: false, syncedDate: null, stale: false },
        ...overrides,
    };
}

describe("deadline dates", () => {
    it("formats a calendar date without shifting it by time zone", () => {
        expect(formatDeadlineDate("2026-03-02")).toBe("Mon, Mar 2, 2026");
        expect(formatDeadlineDate("not a date")).toBe("not a date");
    });

    it("counts days between calendar dates across a month end", () => {
        expect(daysUntil("2026-03-02", "2026-02-27")).toBe(3);
        expect(daysUntil("2026-02-27", "2026-03-02")).toBe(-3);
        expect(daysUntil("bad", "2026-03-02")).toBeNull();
    });

    it("labels relative due dates", () => {
        expect(relativeDueLabel("2026-03-02", "2026-03-02")).toBe("Today");
        expect(relativeDueLabel("2026-03-03", "2026-03-02")).toBe("Tomorrow");
        expect(relativeDueLabel("2026-03-01", "2026-03-02")).toBe("Yesterday");
        expect(relativeDueLabel("2026-03-12", "2026-03-02")).toBe("In 10 days");
        expect(relativeDueLabel("2026-02-20", "2026-03-02")).toBe("10 days ago");
        expect(relativeDueLabel("soon", "2026-03-02")).toBe("");
    });

    it("reads today from the local clock", () => {
        expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
    });
});

describe("deadline list", () => {
    it("sorts open deadlines by date and puts dismissed ones last", () => {
        const sorted = sortDeadlines([
            deadline({ id: "late", dueDate: "2026-05-01" }),
            deadline({ id: "gone", dueDate: "2026-01-01", status: "dismissed" }),
            deadline({ id: "gone-2", dueDate: "2025-01-01", status: "dismissed" }),
            deadline({ id: "early", dueDate: "2026-02-01" }),
            deadline({ id: "early-2", dueDate: "2026-02-01" }),
        ]);
        expect(sorted.map((d) => d.id)).toEqual([
            "early",
            "early-2",
            "late",
            "gone-2",
            "gone",
        ]);
    });

    it("orders two dates either way round", () => {
        const early = deadline({ id: "early", dueDate: "2026-02-01" });
        const late = deadline({ id: "late", dueDate: "2026-05-01" });
        expect(sortDeadlines([early, late]).map((d) => d.id)).toEqual(["early", "late"]);
        expect(sortDeadlines([late, early]).map((d) => d.id)).toEqual(["early", "late"]);
    });

    it("searches a deadline with no note", () => {
        expect(deadlineMatchesSearch(deadline({}), "answer")).toBe(true);
    });

    it("searches the title, citation, note and event", () => {
        const d = deadline({ note: "Check local rule 7.1" });
        expect(deadlineMatchesSearch(d, "")).toBe(true);
        expect(deadlineMatchesSearch(d, "12(a)")).toBe(true);
        expect(deadlineMatchesSearch(d, "local RULE")).toBe(true);
        expect(deadlineMatchesSearch(d, "complaint", "Complaint served")).toBe(true);
        expect(deadlineMatchesSearch(d, "jury")).toBe(false);
    });

    it("describes the calendar state", () => {
        expect(calendarStateLabel(deadline({}))).toBeNull();
        expect(
            calendarStateLabel(
                deadline({
                    calendar: { synced: true, syncedDate: "2026-03-02", stale: false },
                }),
            ),
        ).toBe("On your calendar");
        expect(
            calendarStateLabel(
                deadline({
                    calendar: { synced: true, syncedDate: "2026-03-01", stale: true },
                }),
            ),
        ).toBe("Calendar shows an old date");
    });
});

describe("summarizeSync", () => {
    it("explains an empty sync", () => {
        expect(summarizeSync([]).title).toBe("Nothing to sync");
    });

    it("titles a clean sync as an update", () => {
        expect(summarizeSync([{ outcome: "created" }])).toEqual({
            title: "Google Calendar updated",
            message: "1 added.",
            failed: 0,
        });
    });

    it("counts each outcome", () => {
        const summary = summarizeSync([
            { outcome: "created" },
            { outcome: "created" },
            { outcome: "updated" },
            { outcome: "unchanged" },
            { outcome: "failed" },
        ]);
        expect(summary).toEqual({
            title: "Some deadlines didn't sync",
            message:
                "2 added, 1 updated, 1 already up to date, 1 could not be synced.",
            failed: 1,
        });
    });
});
