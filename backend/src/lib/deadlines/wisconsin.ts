// Wisconsin circuit court civil rule set: Wis. Stat. chs. 801-809. Checked
// against https://docs.legis.wisconsin.gov/statutes/statutes/801 (2023-24
// statutes as published through November 2026) on 7 December 2026.

import { wisconsinHolidays } from "./stateHolidays";
import type { RuleSet } from "./types";

const DISCOVERY_NOTE =
    "A defendant may instead respond within 45 days after service of the summons and complaint, if that is later.";

export const WISCONSIN_CIVIL: RuleSet = {
    id: "us-wi-civil",
    name: "Wisconsin civil (Wis. Stat. chs. 801-809)",
    jurisdiction: "Wisconsin circuit courts",
    verifiedAsOf: "2026-12-07",
    sourceUrls: [
        "https://docs.legis.wisconsin.gov/statutes/statutes/801/15",
        "https://docs.legis.wisconsin.gov/statutes/statutes/995/20",
        "https://docs.legis.wisconsin.gov/statutes/statutes/230/II/35",
    ],
    counting: {
        countCitation: "Wis. Stat. 801.15(1)(b)",
        rollCitation: "Wis. Stat. 801.15(1)(b)",
        shortPeriodBelow: 11,
        shortPeriodCitation: "Wis. Stat. 801.15(1)(b)",
        holidays: wisconsinHolidays,
    },
    caveat:
        "A scheduling order under s. 802.10 often sets its own dates. Papers served by fax, e-mail or e-filing between 5 p.m. and midnight add one day (s. 801.15(5)(b)); enter the next day as the service date in that case.",
    serviceExtension(method) {
        return method === "mail"
            ? { days: 3, mode: "added_to_period", citation: "Wis. Stat. 801.15(5)(a)" }
            : null;
    },
    triggers: [
        {
            id: "complaint_filed",
            label: "Summons and complaint filed",
            help: "The date the summons and complaint were filed.",
            rules: [
                {
                    id: "wi-801-02-service",
                    title: "Serve the summons and complaint",
                    citation: "Wis. Stat. 801.02(1)",
                    days: 90,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "This 90-day period cannot be enlarged (s. 801.15(2)(a)).",
                },
                {
                    id: "wi-802-09-amend",
                    title: "Last day to amend once as a matter of course",
                    citation: "Wis. Stat. 802.09(1)",
                    days: 6,
                    unit: "calendar_months",
                    direction: "after",
                    confidence: "medium",
                    note: "Or within the time set in a scheduling order. Serving the amended pleading within the period is enough (Schuett v. Hanson).",
                },
                {
                    id: "wi-802-08-summary-judgment",
                    title: "Last day to move for summary judgment",
                    citation: "Wis. Stat. 802.08(1)",
                    days: 8,
                    unit: "calendar_months",
                    direction: "after",
                    confidence: "medium",
                    note: "Unless the scheduling order sets a different time, which it usually does.",
                },
            ],
        },
        {
            id: "complaint_served",
            label: "Complaint served",
            help: "The date the complaint was served on the defendant.",
            rules: [
                {
                    id: "wi-802-06-answer",
                    title: "Answer due",
                    citation: "Wis. Stat. 802.06(1)(a)",
                    days: 20,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    when: { governmentParty: false, tortOrInsurer: false },
                },
                {
                    id: "wi-802-06-answer-45",
                    title: "Answer due (tort claim, insurer defendant, or the state)",
                    citation: "Wis. Stat. 802.06(1)(a)",
                    days: 45,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    when: { tortOrInsurer: true },
                },
                {
                    id: "wi-802-06-answer-state",
                    title: "Answer due (the state, its agency, officer or employee)",
                    citation: "Wis. Stat. 802.06(1)(a)",
                    days: 45,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    when: { governmentParty: true, tortOrInsurer: false },
                },
            ],
        },
        {
            id: "rule12_motion_decided",
            label: "Motion under s. 802.06(2) denied or postponed",
            help: "The date of notice of the court's action on the motion.",
            rules: [
                {
                    id: "wi-802-06-answer-after-motion",
                    title: "Responsive pleading due",
                    citation: "Wis. Stat. 802.06(1)(a)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Unless the court fixes a different time. Because the period is under 11 days, weekends and holidays are skipped.",
                },
            ],
        },
        {
            id: "interrogatories_served",
            label: "Interrogatories served on us",
            help: "The date the interrogatories were served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "wi-804-08-answers",
                    title: "Interrogatory answers and objections due",
                    citation: "Wis. Stat. 804.08(1)(b)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: DISCOVERY_NOTE,
                },
            ],
        },
        {
            id: "document_requests_served",
            label: "Requests for production served on us",
            help: "The date the requests were served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "wi-804-09-response",
                    title: "Written response to requests for production due",
                    citation: "Wis. Stat. 804.09(2)(b)1.",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: DISCOVERY_NOTE,
                },
            ],
        },
        {
            id: "admission_requests_served",
            label: "Requests for admission served on us",
            help: "The date the requests were served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "wi-804-11-response",
                    title: "Responses to requests for admission due",
                    citation: "Wis. Stat. 804.11(1)(b)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: "A matter not answered in time is admitted. A defendant need not respond before 45 days after service of the summons and complaint unless the court shortens the time.",
                },
            ],
        },
        {
            id: "motion_hearing",
            label: "Motion hearing date",
            help: "The date set for hearing a written motion (other than summary judgment).",
            rules: [
                {
                    id: "wi-801-15-4-motion",
                    title: "Serve written motion and notice of hearing",
                    citation: "Wis. Stat. 801.15(4)",
                    days: 5,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                    note: "Unless a statute or court order fixes a different period.",
                },
                {
                    id: "wi-801-15-4-opposing-affidavits",
                    title: "Serve opposing affidavits",
                    citation: "Wis. Stat. 801.15(4)",
                    days: 1,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                    note: "Unless the court permits another time.",
                },
            ],
        },
        {
            id: "summary_judgment_hearing",
            label: "Summary judgment hearing date",
            help: "The date set for hearing the summary judgment motion.",
            rules: [
                {
                    id: "wi-802-08-2-motion",
                    title: "Serve summary judgment motion",
                    citation: "Wis. Stat. 802.08(2)",
                    days: 20,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "high",
                    note: "Unless the scheduling order sets earlier times.",
                },
                {
                    id: "wi-802-08-2-opposing-affidavits",
                    title: "Serve opposing affidavits",
                    citation: "Wis. Stat. 802.08(2)",
                    days: 5,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "high",
                    note: "Unless the scheduling order sets earlier times.",
                },
            ],
        },
        {
            id: "verdict_rendered",
            label: "Verdict rendered",
            help: "The date the jury's verdict was rendered.",
            rules: [
                {
                    id: "wi-805-16-motions-after-verdict",
                    title: "File and serve motions after verdict",
                    citation: "Wis. Stat. 805.16(1)",
                    days: 20,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Unless the court, within those 20 days, sets a longer time by order.",
                },
            ],
        },
        {
            id: "judgment_entered",
            label: "Final judgment or order entered",
            help: "The date the final judgment or order was entered.",
            rules: [
                {
                    id: "wi-808-04-appeal-45",
                    title: "Notice of appeal due (notice of entry given within 21 days)",
                    citation: "Wis. Stat. 808.04(1)",
                    days: 45,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "medium",
                    note: "Applies only if written notice of entry was given within 21 days after entry; otherwise the time is 90 days.",
                },
                {
                    id: "wi-808-04-appeal-90",
                    title: "Notice of appeal due (no timely notice of entry)",
                    citation: "Wis. Stat. 808.04(1)",
                    days: 90,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "medium",
                    note: "Applies if no notice of entry was given within 21 days after entry.",
                },
            ],
        },
    ],
};
