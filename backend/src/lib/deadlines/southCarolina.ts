// South Carolina circuit court civil rule set: SCRCP and SCACR. Checked
// against https://www.sccourts.org/resources/judicial-community/court-rules/
// on 7 December 2026 (Rule 59 as last amended by order of 30 April 2026).

import { southCarolinaHolidays } from "./stateHolidays";
import type { RuleSet } from "./types";

const DISCOVERY_NOTE =
    "A defendant may instead respond within 45 days after service of the summons and complaint, if that is later.";

export const SOUTH_CAROLINA_CIVIL: RuleSet = {
    id: "us-sc-civil",
    name: "South Carolina civil (SCRCP)",
    jurisdiction: "South Carolina courts of common pleas",
    verifiedAsOf: "2026-12-07",
    sourceUrls: [
        "https://www.sccourts.org/resources/judicial-community/court-rules/civil/rule-6",
        "https://www.scstatehouse.gov/code/t53c005.php",
        "https://admin.sc.gov/services/state-human-resources/benefits-and-leave/holiday-leave",
    ],
    counting: {
        countCitation: "SCRCP 6(a)",
        rollCitation: "SCRCP 6(a)",
        shortPeriodBelow: 7,
        shortPeriodCitation: "SCRCP 6(a)",
        holidays: southCarolinaHolidays,
    },
    caveat:
        "Counsel may extend most times once by written agreement under Rule 6(b). The Supreme Court's e-mail and SCE-File service orders may add 5 days to a response period after electronic service; this rule set adds days only for mail and statutory-agent service, which gives the earlier date.",
    serviceExtension(method) {
        return method === "mail" || method === "statutory_agent"
            ? { days: 5, mode: "added_to_period", citation: "SCRCP 6(e)" }
            : null;
    },
    triggers: [
        {
            id: "complaint_filed",
            label: "Summons and complaint filed",
            help: "The date the summons and complaint were filed.",
            rules: [
                {
                    id: "sc-15-3-20-service",
                    title: "Serve the summons and complaint for filing to commence the action",
                    citation: "S.C. Code 15-3-20(B)",
                    days: 120,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "medium",
                    note: "Matters for the statute of limitations: the action is commenced on filing only if service follows within 120 days.",
                },
            ],
        },
        {
            id: "complaint_served",
            label: "Summons and complaint served",
            help: "The date the defendant was served with the complaint.",
            rules: [
                {
                    id: "sc-12a-answer",
                    title: "Answer due",
                    citation: "SCRCP 12(a)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Counsel may extend once by written agreement for up to the original time (Rule 6(b)).",
                },
            ],
        },
        {
            id: "rule12_motion_decided",
            label: "Rule 12 motion denied or postponed",
            help: "The date of notice of the court's action on the motion.",
            rules: [
                {
                    id: "sc-12a1-answer-after-motion",
                    title: "Responsive pleading due",
                    citation: "SCRCP 12(a)(1)",
                    days: 15,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Unless the court fixes a different time.",
                },
            ],
        },
        {
            id: "responsive_pleading_served",
            label: "Responsive pleading served on us",
            help: "The date the answer to our pleading was served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "sc-15a-amend",
                    title: "Last day to amend once as a matter of course",
                    citation: "SCRCP 15(a)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "medium",
                    note: "Check the current text of Rule 15(a) before relying on this date.",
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
                    id: "sc-38b-jury-demand",
                    title: "Jury demand due",
                    citation: "SCRCP 38(b)",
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
                    id: "sc-33a-answers",
                    title: "Interrogatory answers and objections due",
                    citation: "SCRCP 33(a)",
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
                    id: "sc-34b-response",
                    title: "Written response to requests for production due",
                    citation: "SCRCP 34(b)",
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
                    id: "sc-36a-response",
                    title: "Responses to requests for admission due",
                    citation: "SCRCP 36(a)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: `A matter not answered in time is admitted. A defendant need not respond before 45 days after service of the summons and complaint unless the court shortens the time.`,
                },
            ],
        },
        {
            id: "motion_hearing",
            label: "Motion hearing date",
            help: "The date set for hearing a written motion (other than summary judgment).",
            rules: [
                {
                    id: "sc-6d-motion",
                    title: "Serve written motion and notice of hearing",
                    citation: "SCRCP 6(d)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                    note: "Unless a different period is fixed by rule or order.",
                },
                {
                    id: "sc-6d-opposing-affidavits",
                    title: "Serve additional or opposing affidavits",
                    citation: "SCRCP 6(d)",
                    days: 2,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                },
            ],
        },
        {
            id: "summary_judgment_hearing",
            label: "Summary judgment hearing date",
            help: "The date set for hearing the summary judgment motion.",
            rules: [
                {
                    id: "sc-56c-motion",
                    title: "Serve summary judgment motion",
                    citation: "SCRCP 56(c)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "high",
                },
                {
                    id: "sc-56c-opposing-affidavits",
                    title: "Serve opposing affidavits",
                    citation: "SCRCP 56(c)",
                    days: 2,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "high",
                },
            ],
        },
        {
            id: "judgment_notice_received",
            label: "Written notice of entry of judgment received",
            help: "The date we received written notice of entry of the judgment or order.",
            rules: [
                {
                    id: "sc-59b-new-trial-nonjury",
                    title: "Motion for new trial (non-jury) or to alter or amend",
                    citation: "SCRCP 59(b), 59(e)",
                    days: 20,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "medium",
                    note: "Times as amended by order of 30 April 2026. After a jury trial the new-trial motion is due promptly after the jury is discharged, or within 20 days only if the court allows. These times cannot be extended.",
                },
                {
                    id: "sc-scacr-203b1-notice-of-appeal",
                    title: "Serve notice of appeal",
                    citation: "SCACR 203(b)(1)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "A timely Rule 50, 52 or 59 motion stays the time; it then runs from receipt of written notice of entry of the order deciding the motion.",
                },
            ],
        },
    ],
};
