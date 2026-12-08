// North Carolina superior and district court civil rule set: N.C. R. Civ. P.
// (G.S. 1A-1) and N.C. R. App. P. Checked against
// https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/ByChapter/Chapter_1A.html
// and the appellate rules on 7 December 2026.

import { northCarolinaHolidays } from "./stateHolidays";
import type { RuleSet } from "./types";

const DISCOVERY_NOTE =
    "A defendant may instead respond within 45 days after service of the summons and complaint, if that is later.";

export const NORTH_CAROLINA_CIVIL: RuleSet = {
    id: "us-nc-civil",
    name: "North Carolina civil (N.C. R. Civ. P.)",
    jurisdiction: "North Carolina superior and district courts",
    verifiedAsOf: "2026-12-07",
    sourceUrls: [
        "https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/ByChapter/Chapter_1A.html",
        "https://www.nccourts.gov/holiday-schedule",
    ],
    counting: {
        countCitation: "N.C. R. Civ. P. 6(a)",
        rollCitation: "N.C. R. Civ. P. 6(a)",
        shortPeriodBelow: 7,
        shortPeriodCitation: "N.C. R. Civ. P. 6(a)",
        holidays: northCarolinaHolidays,
    },
    caveat:
        "Local rules, case management orders and the parties' Rule 6(b) stipulations (up to 30 days without court approval) can change these dates. Yom Kippur is a G.S. 103-4 holiday on which courts stay open and is not modelled.",
    serviceExtension(method) {
        return method === "mail"
            ? { days: 3, mode: "added_to_period", citation: "N.C. R. Civ. P. 6(e)" }
            : null;
    },
    triggers: [
        {
            id: "summons_issued",
            label: "Summons issued",
            help: "The date the clerk issued the summons.",
            rules: [
                {
                    id: "nc-4c-service",
                    title: "Serve the summons (or obtain an endorsement or alias and pluries summons)",
                    citation: "N.C. R. Civ. P. 4(c)",
                    days: 60,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "A summons not served within 60 days becomes dormant; extend it under Rule 4(d) before the period ends.",
                },
            ],
        },
        {
            id: "complaint_served",
            label: "Summons and complaint served",
            help: "The date the defendant was served with the summons and complaint.",
            rules: [
                {
                    id: "nc-12a1-answer",
                    title: "Answer due",
                    citation: "N.C. R. Civ. P. 12(a)(1)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "The clerk may extend the time to answer under Rule 6(b), and the parties may stipulate to up to 30 more days.",
                },
            ],
        },
        {
            id: "rule12_motion_decided",
            label: "Rule 12 motion ruled on or postponed",
            help: "The date of notice of the court's action on the Rule 12 motion.",
            rules: [
                {
                    id: "nc-12a1a-answer-after-motion",
                    title: "Responsive pleading due",
                    citation: "N.C. R. Civ. P. 12(a)(1)a",
                    days: 20,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Unless the court fixes a different time.",
                },
            ],
        },
        {
            id: "last_pleading_served",
            label: "Last pleading on a jury issue served",
            help: "The date the last pleading directed to the issue was served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "nc-38b-jury-demand",
                    title: "Jury demand due",
                    citation: "N.C. R. Civ. P. 38(b)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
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
                    id: "nc-33a-answers",
                    title: "Interrogatory answers and objections due",
                    citation: "N.C. R. Civ. P. 33(a)",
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
            help: "The date the Rule 34 requests were served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "nc-34b-response",
                    title: "Written response to requests for production due",
                    citation: "N.C. R. Civ. P. 34(b)",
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
            help: "The date the Rule 36 requests were served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "nc-36a-response",
                    title: "Responses to requests for admission due",
                    citation: "N.C. R. Civ. P. 36(a)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: `A matter not answered in time is admitted. ${DISCOVERY_NOTE}`,
                },
            ],
        },
        {
            id: "motion_hearing",
            label: "Motion hearing date",
            help: "The date set for hearing a written motion (other than summary judgment).",
            rules: [
                {
                    id: "nc-6d-motion",
                    title: "Serve written motion and notice of hearing",
                    citation: "N.C. R. Civ. P. 6(d)",
                    days: 5,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                    note: "Unless a different period is fixed by rule or order; local rules often set briefing schedules.",
                },
                {
                    id: "nc-6d-opposing-affidavits",
                    title: "Serve opposing affidavits",
                    citation: "N.C. R. Civ. P. 6(d)",
                    days: 2,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                    note: "For this two-day rule, service means the other side actually receives the affidavit in time.",
                },
            ],
        },
        {
            id: "summary_judgment_hearing",
            label: "Summary judgment hearing date",
            help: "The date set for hearing the summary judgment motion.",
            rules: [
                {
                    id: "nc-56c-motion",
                    title: "Serve summary judgment motion",
                    citation: "N.C. R. Civ. P. 56(c)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "high",
                },
                {
                    id: "nc-56c-opposing-affidavits",
                    title: "Serve opposing affidavits",
                    citation: "N.C. R. Civ. P. 56(c)",
                    days: 2,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "high",
                    note: "Service means actual receipt: personal delivery, fax or other means that reach the party in time.",
                },
            ],
        },
        {
            id: "judgment_entered",
            label: "Judgment entered",
            help: "The date the judgment was reduced to writing, signed and filed with the clerk.",
            rules: [
                {
                    id: "nc-59b-new-trial",
                    title: "Motion for new trial or to alter or amend (Rules 50(b), 52(b), 59)",
                    citation: "N.C. R. Civ. P. 59(b), 59(e), 50(b), 52(b)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Must be served, not just filed. If the judgment was served by mail, Rule 58 adds 3 days. Neither the court nor the parties can extend this time (Rule 6(b)).",
                },
                {
                    id: "nc-app-3c-notice-of-appeal",
                    title: "Notice of appeal due",
                    citation: "N.C. R. App. P. 3(c)(1)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "medium",
                    note: "Runs from entry only if the judgment was served within 3 days under Rule 58; otherwise 30 days from service (3(c)(2)). No days are added for mail service. A timely Rule 50(b), 52(b) or 59 motion tolls it.",
                },
            ],
        },
        {
            id: "notice_of_appeal_served",
            label: "Other party's notice of appeal served",
            help: "The date the first notice of appeal was served on us.",
            rules: [
                {
                    id: "nc-app-3c-cross-appeal",
                    title: "Our notice of appeal due",
                    citation: "N.C. R. App. P. 3(c)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Or the ordinary 30-day period, if that ends later. No days are added for mail service.",
                },
            ],
        },
    ],
};
