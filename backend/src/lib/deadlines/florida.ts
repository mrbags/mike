// Florida circuit court civil rule set: Fla. R. Civ. P. (as of 12 November
// 2026), Fla. R. Gen. Prac. & Jud. Admin. 2.514 (as of 1 July 2026) and
// Fla. R. App. P. 9.110. Checked against the Florida Bar's published rules
// on 7 December 2026.

import { floridaHolidays } from "./stateHolidays";
import type { RuleSet } from "./types";

const DISCOVERY_NOTE =
    "A defendant may instead respond within 45 days after service of process and the initial pleading, if that is later.";

export const FLORIDA_CIVIL: RuleSet = {
    id: "us-fl-civil",
    name: "Florida civil (Fla. R. Civ. P.)",
    jurisdiction: "Florida circuit and county courts",
    verifiedAsOf: "2026-12-07",
    sourceUrls: [
        "https://www-media.floridabar.org/uploads/2026/11/Civil-Procedure-Rules-11-12-26.pdf",
        "https://www-media.floridabar.org/uploads/2026/08/2027_01-JULY-Florida-Rules-of-General-Practice-and-Judicial-Administration-7-1-2026.pdf",
    ],
    counting: {
        countCitation: "Fla. R. Gen. Prac. & Jud. Admin. 2.514(a)(1)",
        rollCitation: "Fla. R. Gen. Prac. & Jud. Admin. 2.514(a)(1)(C), (a)(5)",
        shortPeriodBelow: 7,
        shortPeriodCitation: "Fla. R. Gen. Prac. & Jud. Admin. 2.514(a)(2)",
        startOnBusinessDay: true,
        holidays: floridaHolidays,
    },
    caveat:
        "Days the clerk's office observes as holidays and days the chief judge designates also count (2.514(a)(6)(B)); add them as court closures for the matter. The case management order under rule 1.200 sets most pretrial deadlines.",
    serviceExtension(method) {
        // 2.514(b): only service by mail adds days; e-mail service does not.
        return method === "mail"
            ? {
                  days: 5,
                  mode: "after_period",
                  citation: "Fla. R. Gen. Prac. & Jud. Admin. 2.514(b)",
              }
            : null;
    },
    triggers: [
        {
            id: "complaint_filed",
            label: "Initial pleading filed",
            help: "The date the complaint was filed.",
            rules: [
                {
                    id: "fl-1-070j-service",
                    title: "Serve initial process and pleading",
                    citation: "Fla. R. Civ. P. 1.070(j)",
                    days: 120,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "The court must extend the time on good cause or excusable neglect.",
                },
            ],
        },
        {
            id: "complaint_served",
            label: "Process and complaint served",
            help: "The date the defendant was served with process and the initial pleading.",
            rules: [
                {
                    id: "fl-1-140a1-answer",
                    title: "Answer due",
                    citation: "Fla. R. Civ. P. 1.140(a)(1)",
                    days: 20,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Unless a Florida statute prescribes a different time.",
                    when: { governmentParty: false },
                },
                {
                    id: "fl-1-140a2-state-answer",
                    title: "State answer due",
                    citation: "Fla. R. Civ. P. 1.140(a)(2)(A)",
                    days: 40,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "medium",
                    note: "30 days instead when sued under s. 768.28 (1.140(a)(2)(B)).",
                    when: { governmentParty: true },
                },
                {
                    id: "fl-1-280a3-initial-disclosures",
                    title: "Initial discovery disclosures due",
                    citation: "Fla. R. Civ. P. 1.280(a)(3)",
                    days: 60,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Unless a court order sets a different time.",
                },
            ],
        },
        {
            id: "waiver_request_received",
            label: "Waiver of service request received",
            help: "The date the defendant received the request for waiver of service.",
            rules: [
                {
                    id: "fl-1-070i4-response-after-waiver",
                    title: "Response to complaint due after timely waiver",
                    citation: "Fla. R. Civ. P. 1.070(i)(4)",
                    days: 60,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                },
            ],
        },
        {
            id: "motion_order_filed",
            label: "Order denying or postponing a rule 1.140 motion filed",
            help: "The date the court's order on the motion was filed.",
            rules: [
                {
                    id: "fl-1-140a3-answer-after-motion",
                    title: "Responsive pleading due",
                    citation: "Fla. R. Civ. P. 1.140(a)(3)",
                    days: 10,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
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
                    id: "fl-1-430b-jury-demand",
                    title: "Jury demand due",
                    citation: "Fla. R. Civ. P. 1.430(b)",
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
                    id: "fl-1-340-answers",
                    title: "Interrogatory answers and objections due",
                    citation: "Fla. R. Civ. P. 1.340(a)",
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
                    id: "fl-1-350-response",
                    title: "Written response to requests for production due",
                    citation: "Fla. R. Civ. P. 1.350",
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
                    id: "fl-1-370-response",
                    title: "Responses to requests for admission due",
                    citation: "Fla. R. Civ. P. 1.370(a)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: "A matter not answered in time is admitted. A defendant need not respond before 45 days after service of process and the initial pleading unless the court shortens the time.",
                },
            ],
        },
        {
            id: "summary_judgment_motion_served",
            label: "Summary judgment motion served on us",
            help: "The date the motion for summary judgment was served.",
            asksServiceMethod: true,
            rules: [
                {
                    id: "fl-1-510c5-response",
                    title: "Summary judgment response and supporting factual position due",
                    citation: "Fla. R. Civ. P. 1.510(c)(5)",
                    days: 40,
                    unit: "calendar_days",
                    direction: "after",
                    runsFromService: true,
                    confidence: "high",
                    note: "The hearing must be at least 10 days after this deadline unless the parties stipulate or the court orders otherwise (1.510(c)(6)).",
                },
            ],
        },
        {
            id: "trial_date",
            label: "Trial date",
            help: "The trial date, or the first day of the trial docket if earlier.",
            rules: [
                {
                    id: "fl-1-442b-proposal",
                    title: "Last day to serve a proposal for settlement",
                    citation: "Fla. R. Civ. P. 1.442(b)",
                    days: 45,
                    unit: "calendar_days",
                    direction: "before",
                    confidence: "medium",
                    note: "Measured from the trial date or the first day of the docket on which the case is set, whichever is earlier.",
                },
            ],
        },
        {
            id: "verdict_returned",
            label: "Jury verdict returned",
            help: "The date the jury returned its verdict.",
            rules: [
                {
                    id: "fl-1-530b-new-trial-jury",
                    title: "Motion for new trial or rehearing",
                    citation: "Fla. R. Civ. P. 1.530(b)",
                    days: 15,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Must be served within the time.",
                },
                {
                    id: "fl-1-480b-directed-verdict",
                    title: "Motion to set aside verdict under a directed-verdict motion",
                    citation: "Fla. R. Civ. P. 1.480(b)",
                    days: 15,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Only for a party who timely moved for a directed verdict.",
                },
            ],
        },
        {
            id: "judgment_filed",
            label: "Judgment filed (rendered)",
            help: "The date the signed written judgment was filed with the clerk.",
            rules: [
                {
                    id: "fl-1-530b-rehearing-nonjury",
                    title: "Motion for rehearing or new trial (non-jury)",
                    citation: "Fla. R. Civ. P. 1.530(b)",
                    days: 15,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "In a non-jury action the time runs from filing of the judgment.",
                },
                {
                    id: "fl-1-525-costs-fees",
                    title: "Motion for costs and attorneys' fees",
                    citation: "Fla. R. Civ. P. 1.525",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                },
                {
                    id: "fl-app-9-110b-notice-of-appeal",
                    title: "Notice of appeal due",
                    citation: "Fla. R. App. P. 9.110(b)",
                    days: 30,
                    unit: "calendar_days",
                    direction: "after",
                    confidence: "high",
                    note: "Runs from rendition. A timely authorized motion for rehearing or new trial postpones rendition until it is decided (Fla. R. App. P. 9.020(h)).",
                },
            ],
        },
    ],
};
