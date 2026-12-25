// An iCalendar (RFC 5545) file of verified obligations: one all-day event
// per date, with a reminder the obligation's lead time ahead. Repeating
// obligations are written out date by date, because "the fifth business day
// of the month" has no recurrence rule calendars agree on.

import { brandName } from "../../lib/brand";
import { addDays, formatCalendarDate, type CalendarDate } from "../../lib/deadlines/calendarDate";
import type { ObligationRow, ProjectContext } from "./obligations.shared";

export type CalendarEntry = {
    row: ObligationRow;
    contract: string;
    date: CalendarDate;
    actBy: CalendarDate | null;
};

function escapeText(value: string): string {
    return value
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r\n|\r|\n/g, "\\n");
}

/** Lines longer than 75 octets continue on the next, after a space. */
function fold(line: string): string {
    const out: string[] = [];
    let current = "";
    let size = 0;
    for (const char of line) {
        const width = Buffer.byteLength(char);
        if (size + width > 74) {
            out.push(current);
            current = " ";
            size = 1;
        }
        current += char;
        size += width;
    }
    out.push(current);
    return out.join("\r\n");
}

const compact = (date: CalendarDate) => date.replace(/-/g, "");

export function buildCalendar(
    project: Pick<ProjectContext, "projectId" | "projectName">,
    entries: CalendarEntry[],
    now: Date,
): string {
    const stamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
    const base = process.env.FRONTEND_URL?.trim().replace(/\/+$/, "");
    const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        `PRODID:-//${brandName()}//Contract obligations//EN`,
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
    ];
    for (const { row, contract, date, actBy } of entries) {
        const title = `${project.projectName}: ${row.description}`;
        const details = [
            actBy ? `Act by ${formatCalendarDate(actBy)}: the due date is not a business day.` : "",
            `Contract: ${contract}${row.clause_ref ? `, clause ${row.clause_ref}` : ""}`,
            `Who: ${row.obligor}${row.obligee ? `, to ${row.obligee}` : ""}`,
            `"${row.quote}"`,
            row.condition ? `Condition: ${row.condition}` : "",
            row.consequence ? `If missed: ${row.consequence}` : "",
            row.override_date ? `Date changed by hand: ${row.override_reason ?? ""}` : "",
            base ? `${base}/projects/${project.projectId}/obligations` : "",
        ].filter(Boolean);
        lines.push(
            "BEGIN:VEVENT",
            // Stable, so importing a newer file updates the event where the
            // calendar supports it. A repeating obligation needs one per date.
            `UID:${row.id}${row.trigger.kind === "recurring" ? `-${compact(date)}` : ""}@contract-obligations`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${compact(date)}`,
            `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`,
            `SUMMARY:${escapeText(title)}`,
            `DESCRIPTION:${escapeText(details.join("\n"))}`,
            "TRANSP:TRANSPARENT",
            "BEGIN:VALARM",
            "ACTION:DISPLAY",
            `DESCRIPTION:${escapeText(title)}`,
            `TRIGGER:-P${row.lead_days}D`,
            "END:VALARM",
            "END:VEVENT",
        );
    }
    lines.push("END:VCALENDAR");
    return `${lines.map(fold).join("\r\n")}\r\n`;
}
