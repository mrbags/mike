import { describe, expect, it } from "vitest";
import {
    computeDeadlines,
    DeadlineInputError,
    findRuleSet,
    parseTriggerInput,
    RULE_SETS,
    type TriggerInput,
} from "../deadlines";
import { addMonths, parseCalendarDate } from "../deadlines/calendarDate";
import { federalLegalHolidays, goodFriday } from "../deadlines/holidays";
import {
    floridaHolidays,
    northCarolinaHolidays,
    southCarolinaHolidays,
    wisconsinHolidays,
} from "../deadlines/stateHolidays";

function due(ruleSetId: string, input: TriggerInput, ruleId: string) {
    const ruleSet = findRuleSet(ruleSetId);
    if (!ruleSet) throw new Error(`no rule set ${ruleSetId}`);
    const found = computeDeadlines(ruleSet, input).find(
        (d) => d.ruleId === ruleId,
    );
    if (!found) throw new Error(`rule ${ruleId} did not apply`);
    return found;
}

const dates = (list: { date: string; uncertain?: boolean }[], certain = true) =>
    list.filter((h) => !certain || !h.uncertain).map((h) => h.date);

describe("calendar dates", () => {
    it("accepts only real ISO dates", () => {
        expect(parseCalendarDate("2028-02-29")).toBe("2028-02-29");
        expect(parseCalendarDate("2027-02-29")).toBeNull();
        expect(parseCalendarDate("2027-2-1")).toBeNull();
        expect(parseCalendarDate(20270201)).toBeNull();
    });

    it("clamps month arithmetic to the end of the month", () => {
        expect(addMonths("2027-08-31", 6)).toBe("2028-02-29");
        expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    });
});

describe("holidays", () => {
    it("lists federal holidays with weekend observances", () => {
        const days = dates(federalLegalHolidays(2027));
        expect(days).toEqual(
            expect.arrayContaining([
                "2027-01-18",
                "2027-06-18", // Juneteenth, Saturday, observed Friday
                "2027-07-05", // Independence Day, Sunday, observed Monday
                "2027-12-24", // Christmas, Saturday, observed Friday
                "2027-12-31", // New Year's Day 2028, Saturday, observed Friday
            ]),
        );
    });

    it("computes Good Friday", () => {
        expect(goodFriday(2027)).toBe("2027-03-26");
        expect(goodFriday(2028)).toBe("2028-04-14");
    });

    it("matches the North Carolina Judicial Branch 2027 closures", () => {
        const all = dates(northCarolinaHolidays(2027), false);
        for (const closed of [
            "2027-01-01",
            "2027-01-18",
            "2027-03-26",
            "2027-05-31",
            "2027-07-05",
            "2027-09-06",
            "2027-11-11",
            "2027-11-25",
            "2027-11-26",
            "2027-12-23",
            "2027-12-24",
            "2027-12-27",
        ])
            expect(all).toContain(closed);
        // Court closures that are not G.S. 103-4 holidays stay uncertain.
        expect(dates(northCarolinaHolidays(2027))).not.toContain("2027-11-26");
    });

    it("follows S.C. Code 53-5-10 and 53-5-30, plus federal holidays", () => {
        const certain = dates(southCarolinaHolidays(2027));
        expect(certain).toEqual(
            expect.arrayContaining([
                "2027-05-10",
                "2027-11-26",
                "2027-12-24",
                "2027-12-27",
                "2027-02-15",
            ]),
        );
        expect(certain).not.toContain("2027-10-11"); // Columbus: courts open
    });

    it("does not move Wisconsin's Saturday holidays", () => {
        const certain = dates(wisconsinHolidays(2027));
        expect(certain).toEqual(
            expect.arrayContaining(["2027-07-05", "2027-12-24", "2027-12-31"]),
        );
        expect(certain).not.toContain("2027-12-23");
    });

    it("uses Fla. Stat. 110.117 observances", () => {
        const certain = dates(floridaHolidays(2027));
        expect(certain).toEqual(
            expect.arrayContaining(["2027-11-26", "2027-12-24", "2027-12-31"]),
        );
        expect(certain).not.toContain("2027-02-15");
    });
});

describe("federal counting", () => {
    it("counts 21 days to answer", () => {
        const d = due(
            "us-federal-civil",
            {
                triggerId: "complaint_served",
                triggerDate: "2027-06-28",
                facts: { governmentParty: false },
            },
            "frcp-12a1Ai-answer",
        );
        expect(d.dueDate).toBe("2027-07-19");
        expect(d.needsVerification).toBe(false);
    });

    it("selects the 60-day rule when the United States is a party", () => {
        const ruleSet = findRuleSet("us-federal-civil")!;
        const ids = computeDeadlines(ruleSet, {
            triggerId: "complaint_served",
            triggerDate: "2027-06-28",
            facts: { governmentParty: true },
        }).map((d) => d.ruleId);
        expect(ids).toEqual(["frcp-12a2-us-answer"]);
    });

    it("adds 3 days after the period for mail service, then rolls again", () => {
        const d = due(
            "us-federal-civil",
            {
                triggerId: "interrogatories_served",
                triggerDate: "2027-06-14",
                serviceMethod: "mail",
            },
            "frcp-33b2-answers",
        );
        // 14 July + 3 = Saturday 17 July -> Monday 19 July.
        expect(d.dueDate).toBe("2027-07-19");
        expect(d.explanation.join(" ")).toContain("FRCP 6(d)");
    });

    it("adds nothing for electronic service", () => {
        const d = due(
            "us-federal-civil",
            {
                triggerId: "interrogatories_served",
                triggerDate: "2027-06-14",
                serviceMethod: "electronic",
            },
            "frcp-33b2-answers",
        );
        expect(d.dueDate).toBe("2027-07-14");
    });

    it("rolls a backward deadline to the previous business day", () => {
        const d = due(
            "us-federal-civil",
            { triggerId: "trial_date", triggerDate: "2027-09-07" },
            "frcp-26a3B-pretrial-disclosures",
        );
        expect(d.dueDate).toBe("2027-08-06");
    });

    it("rolls past a holiday", () => {
        // 30 days after 5 Aug 2027 is Saturday 4 Sept; Monday 6 Sept is Labor Day.
        const d = due(
            "us-federal-civil",
            { triggerId: "judgment_entered", triggerDate: "2027-08-05" },
            "frap-4a1A-notice-of-appeal",
        );
        expect(d.dueDate).toBe("2027-09-07");
    });

    it("flags a service-triggered deadline when the method is unknown", () => {
        const d = due(
            "us-federal-civil",
            { triggerId: "interrogatories_served", triggerDate: "2027-06-14" },
            "frcp-33b2-answers",
        );
        expect(d.needsVerification).toBe(true);
    });
});

describe("state counting", () => {
    it("North Carolina skips weekends and holidays in short periods, taking the earlier date", () => {
        const d = due(
            "us-nc-civil",
            { triggerId: "motion_hearing", triggerDate: "2027-11-29" },
            "nc-6d-motion",
        );
        // Thanksgiving (25 Nov) is certain; 26 Nov is a court closure only.
        expect(d.dueDate).toBe("2027-11-18");
        expect(d.needsVerification).toBe(true);
    });

    it("North Carolina adds mail days to the period itself", () => {
        const d = due(
            "us-nc-civil",
            {
                triggerId: "interrogatories_served",
                triggerDate: "2027-03-01",
                serviceMethod: "mail",
            },
            "nc-33a-answers",
        );
        // 30 + 3 = 33 days after 1 March is Saturday 3 April -> Monday 5 April.
        expect(d.dueDate).toBe("2027-04-05");
    });

    it("South Carolina adds 5 days for mail service", () => {
        const d = due(
            "us-sc-civil",
            {
                triggerId: "interrogatories_served",
                triggerDate: "2027-11-23",
                serviceMethod: "mail",
            },
            "sc-33a-answers",
        );
        expect(d.dueDate).toBe("2027-12-28");
        expect(d.needsVerification).toBe(true);
    });

    it("Wisconsin skips weekends and holidays in periods under 11 days", () => {
        const d = due(
            "us-wi-civil",
            { triggerId: "rule12_motion_decided", triggerDate: "2027-12-20" },
            "wi-802-06-answer-after-motion",
        );
        expect(d.dueDate).toBe("2028-01-05");
    });

    it("Wisconsin counts the 45-day answer for tort claims", () => {
        const ruleSet = findRuleSet("us-wi-civil")!;
        const ids = computeDeadlines(ruleSet, {
            triggerId: "complaint_served",
            triggerDate: "2027-03-01",
            facts: { tortOrInsurer: true },
        }).map((d) => d.ruleId);
        expect(ids).toEqual(["wi-802-06-answer-45"]);
    });

    it("Wisconsin counts months for amendment as of course", () => {
        const d = due(
            "us-wi-civil",
            { triggerId: "complaint_filed", triggerDate: "2027-08-31" },
            "wi-802-09-amend",
        );
        expect(d.dueDate).toBe("2028-02-29");
    });

    it("Florida starts counting on the next business day", () => {
        const d = due(
            "us-fl-civil",
            { triggerId: "complaint_served", triggerDate: "2027-11-24" },
            "fl-1-140a1-answer",
        );
        // Day 1 is Monday 29 Nov; day 20 is Saturday 18 Dec -> Monday 20 Dec.
        expect(d.dueDate).toBe("2027-12-20");
    });

    it("Florida adds 5 days after the period for mail service", () => {
        const d = due(
            "us-fl-civil",
            {
                triggerId: "summary_judgment_motion_served",
                triggerDate: "2027-03-01",
                serviceMethod: "mail",
            },
            "fl-1-510c5-response",
        );
        expect(d.dueDate).toBe("2027-04-19");
    });

    it("Florida adds nothing for e-mail service", () => {
        const d = due(
            "us-fl-civil",
            {
                triggerId: "summary_judgment_motion_served",
                triggerDate: "2027-03-01",
                serviceMethod: "electronic",
            },
            "fl-1-510c5-response",
        );
        expect(d.dueDate).toBe("2027-04-12");
    });
});

describe("rule set data", () => {
    it("has unique, well-formed rules", () => {
        const seen = new Set<string>();
        for (const ruleSet of RULE_SETS) {
            expect(ruleSet.triggers.length).toBeGreaterThan(0);
            const triggerIds = new Set<string>();
            for (const trigger of ruleSet.triggers) {
                expect(triggerIds.has(trigger.id)).toBe(false);
                triggerIds.add(trigger.id);
                expect(trigger.rules.length).toBeGreaterThan(0);
                for (const rule of trigger.rules) {
                    expect(seen.has(rule.id)).toBe(false);
                    seen.add(rule.id);
                    expect(rule.citation.trim()).not.toBe("");
                    expect(rule.days).toBeGreaterThan(0);
                    if (rule.runsFromService)
                        expect(trigger.asksServiceMethod).toBe(true);
                }
            }
        }
    });

    it("computes every rule for a run of trigger dates without throwing", () => {
        for (const ruleSet of RULE_SETS)
            for (const trigger of ruleSet.triggers)
                for (const date of ["2026-12-31", "2027-07-02", "2028-11-07"])
                    for (const facts of [{}, { governmentParty: true, tortOrInsurer: true }])
                        expect(() =>
                            computeDeadlines(ruleSet, {
                                triggerId: trigger.id,
                                triggerDate: date,
                                serviceMethod: "mail",
                                facts,
                            }),
                        ).not.toThrow();
    });
});

describe("parseTriggerInput", () => {
    const ruleSet = findRuleSet("us-federal-civil")!;

    it("rejects an unknown trigger, a bad date and a bad service method", () => {
        expect(() =>
            parseTriggerInput(ruleSet, { triggerId: "nope", triggerDate: "2027-01-01" }),
        ).toThrow(DeadlineInputError);
        expect(() =>
            parseTriggerInput(ruleSet, {
                triggerId: "complaint_served",
                triggerDate: "2027-13-01",
            }),
        ).toThrow(DeadlineInputError);
        expect(() =>
            parseTriggerInput(ruleSet, {
                triggerId: "complaint_served",
                triggerDate: "2027-01-01",
                serviceMethod: "pigeon",
            }),
        ).toThrow(DeadlineInputError);
    });

    it("keeps only known boolean facts", () => {
        const parsed = parseTriggerInput(ruleSet, {
            triggerId: "complaint_served",
            triggerDate: "2027-01-01",
            facts: { governmentParty: true, injected: "x", tortOrInsurer: "yes" },
        });
        expect(parsed.facts).toEqual({ governmentParty: true });
    });
});
