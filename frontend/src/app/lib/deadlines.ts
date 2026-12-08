// Display helpers for court-rule deadlines. Dates arrive as calendar dates
// ("YYYY-MM-DD") with no time zone, so they are read and compared as dates,
// never as instants: `new Date("2026-03-02")` is midnight UTC, which is the
// previous evening west of Greenwich.

import type {
    DeadlineServiceMethod,
    DeadlineStatus,
    DeadlineTriggerFacts,
    MatterDeadline,
} from "@/app/lib/mikeApi";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function dateParts(value: string): [number, number, number] | null {
    const match = DATE_PATTERN.exec(value);
    if (!match) return null;
    return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function utcDay(value: string): number | null {
    const parts = dateParts(value);
    if (!parts) return null;
    return Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000;
}

/** Today's calendar date where the user is, as "YYYY-MM-DD". */
export function localToday(now: Date = new Date()): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

/** "Mon, Mar 2, 2026" for a "YYYY-MM-DD" date; the input if it isn't one. */
export function formatDeadlineDate(value: string): string {
    const parts = dateParts(value);
    if (!parts) return value;
    const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
}

/** Whole days from `today` to `due`; negative when it has passed. */
export function daysUntil(due: string, today: string): number | null {
    const a = utcDay(today);
    const b = utcDay(due);
    if (a === null || b === null) return null;
    return Math.round(b - a);
}

/** "Today", "Tomorrow", "In 5 days", "3 days ago". */
export function relativeDueLabel(due: string, today: string): string {
    const days = daysUntil(due, today);
    if (days === null) return "";
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    if (days === -1) return "Yesterday";
    return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

export const DEADLINE_STATUS_LABEL: Record<DeadlineStatus, string> = {
    proposed: "Needs review",
    verified: "Verified",
    dismissed: "Dismissed",
};

export const SERVICE_METHOD_LABEL: Record<DeadlineServiceMethod, string> = {
    personal: "Personal delivery",
    electronic: "Electronic (e-filing system or email)",
    mail: "Mail",
    clerk: "Left with the clerk",
    statutory_agent: "Statutory agent, such as the Secretary of State",
    consented_other: "Another method the party consented to",
};

export const TRIGGER_FACT_LABEL: Record<keyof DeadlineTriggerFacts, string> = {
    governmentParty:
        "A government party is involved (the United States, the state, or one of their agencies or officers)",
    tortOrInsurer: "The claim sounds in tort, or an insurer is a party",
};

/**
 * Order for the list: open deadlines by date, then dismissed ones. Ties keep
 * the rule order the server returned them in.
 */
export function sortDeadlines(deadlines: MatterDeadline[]): MatterDeadline[] {
    return deadlines
        .map((deadline, index) => ({ deadline, index }))
        .sort((a, b) => {
            const aDismissed = a.deadline.status === "dismissed" ? 1 : 0;
            const bDismissed = b.deadline.status === "dismissed" ? 1 : 0;
            if (aDismissed !== bDismissed) return aDismissed - bDismissed;
            if (a.deadline.dueDate !== b.deadline.dueDate)
                return a.deadline.dueDate < b.deadline.dueDate ? -1 : 1;
            return a.index - b.index;
        })
        .map(({ deadline }) => deadline);
}

/** Case-insensitive match on what a row shows: title, citation and note. */
export function deadlineMatchesSearch(
    deadline: MatterDeadline,
    search: string,
    eventLabel?: string,
): boolean {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [deadline.title, deadline.citation, deadline.note ?? "", eventLabel ?? ""]
        .join("\n")
        .toLowerCase()
        .includes(needle);
}

/** The one-line calendar state of a deadline, or null when there is none. */
export function calendarStateLabel(deadline: MatterDeadline): string | null {
    if (!deadline.calendar.synced) return null;
    return deadline.calendar.stale
        ? "Calendar shows an old date"
        : "On your calendar";
}

/** Summarise a sync for the success notice. */
export function summarizeSync(
    results: { outcome: string }[],
): { title: string; message: string; failed: number } {
    const count = (outcome: string) =>
        results.filter((result) => result.outcome === outcome).length;
    const added = count("created");
    const updated = count("updated");
    const unchanged = count("unchanged");
    const failed = count("failed");
    const parts: string[] = [];
    if (added) parts.push(`${added} added`);
    if (updated) parts.push(`${updated} updated`);
    if (unchanged) parts.push(`${unchanged} already up to date`);
    if (failed) parts.push(`${failed} could not be synced`);
    if (!parts.length)
        return {
            title: "Nothing to sync",
            message: "Verify a deadline first. Only verified deadlines go on your calendar.",
            failed,
        };
    return {
        title: failed ? "Some deadlines didn't sync" : "Google Calendar updated",
        message: `${parts.join(", ")}.`,
        failed,
    };
}
