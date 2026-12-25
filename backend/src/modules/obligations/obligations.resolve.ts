// Turns a register's triggers into dates. Pure: no I/O, and every date comes
// with the steps that produced it. The AI only says which rule a clause sets
// ("90 days before expiry"); the arithmetic is always done here.
//
// The trigger model and the resolution order follow oblig-register by
// kevanwee (MIT, see CREDITS.md). Its Singapore calendar is replaced by the
// US federal holidays the court-deadline engine already uses.

import type { BusinessDayCalendar, ObligationTrigger } from "@mike/contracts";
import {
    addDays,
    addMonths,
    formatCalendarDate,
    isWeekend,
    makeDate,
    yearOf,
    type CalendarDate,
} from "../../lib/deadlines/calendarDate";
import { federalLegalHolidays } from "../../lib/deadlines/holidays";
import { eventLabel } from "./obligations.shared";

/** How far ahead a repeating obligation is listed when nothing ends it. */
const OPEN_ENDED_MONTHS = 24;
const MAX_OCCURRENCES = 2000;

export type ResolvableRegister = {
    effectiveDate: CalendarDate | null;
    expiryDate: CalendarDate | null;
    events: Record<string, CalendarDate>;
    calendar: BusinessDayCalendar;
};

export type ResolvableObligation = {
    key: string;
    description: string;
    trigger: ObligationTrigger;
    overrideDate: CalendarDate | null;
};

export type Resolution = {
    /** What the clause works out to, before any override. */
    computedDate: CalendarDate | null;
    /** Every date of a repeating obligation, soonest first. */
    occurrences: CalendarDate[];
    actBy: CalendarDate | null;
    explanation: string[];
    waitingFor: string | null;
};

export function isBusinessDay(date: CalendarDate, calendar: BusinessDayCalendar): boolean {
    if (isWeekend(date)) return false;
    return (
        calendar === "weekdays" ||
        !federalLegalHolidays(yearOf(date)).some((holiday) => holiday.date === date)
    );
}

/** `count` business days after `date`, or before it when negative. */
export function addBusinessDays(
    date: CalendarDate,
    count: number,
    calendar: BusinessDayCalendar,
): CalendarDate {
    const step = count < 0 ? -1 : 1;
    let left = Math.abs(count);
    let current = date;
    while (left > 0) {
        current = addDays(current, step);
        if (isBusinessDay(current, calendar)) left -= 1;
    }
    return current;
}

/** The last day of a term of `months` whose first day is `start`. */
export function termEnd(start: CalendarDate, months: number): CalendarDate {
    return addDays(addMonths(start, months), -1);
}

const CALENDAR_TEXT: Record<BusinessDayCalendar, string> = {
    federal: "Monday to Friday, leaving out US federal holidays",
    weekdays: "Monday to Friday",
};

const PERIOD_MONTHS = { monthly: 1, quarterly: 3, annual: 12 } as const;

function plural(count: number, unit: string): string {
    return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

function undated(waitingFor: string, explanation: string[] = []): Resolution {
    return { computedDate: null, occurrences: [], actBy: null, explanation, waitingFor };
}

function monthDay(monthStart: CalendarDate, day: number): CalendarDate {
    const [year, month] = monthStart.split("-").map(Number);
    const lastDay = Number(addDays(makeDate(year, month + 1, 1), -1).slice(8));
    return makeDate(year, month, Math.min(day, lastDay));
}

function resolveRecurring(
    trigger: Extract<ObligationTrigger, { kind: "recurring" }>,
    register: ResolvableRegister,
    today: CalendarDate,
): Resolution {
    const start = trigger.start ?? register.effectiveDate;
    if (!start) return undated("The contract's effective date");
    const end = trigger.until ?? register.expiryDate;
    const until = end ?? addMonths(today > start ? today : start, OPEN_ENDED_MONTHS);

    const dates: CalendarDate[] = [];
    if (trigger.frequency === "weekly") {
        for (let d = start; d <= until && dates.length < MAX_OCCURRENCES; d = addDays(d, 7))
            dates.push(d);
    } else {
        const step = PERIOD_MONTHS[trigger.frequency];
        const firstMonth = `${start.slice(0, 7)}-01`;
        // Each date is counted from the first month, never from the date
        // before it: the 31st shortened to 28 February must not stay the 28th.
        for (let i = 0; i < MAX_OCCURRENCES; i += 1) {
            const month = addMonths(firstMonth, i * step);
            if (month > until) break;
            const date =
                trigger.businessDayOfMonth !== null
                    ? addBusinessDays(
                          addDays(month, -1),
                          trigger.businessDayOfMonth,
                          register.calendar,
                      )
                    : monthDay(month, trigger.dayOfMonth ?? Number(start.slice(8)));
            if (date >= start && date <= until) dates.push(date);
        }
    }

    const rule =
        trigger.businessDayOfMonth !== null
            ? `, on business day ${trigger.businessDayOfMonth} of the month`
            : trigger.dayOfMonth !== null
              ? `, on day ${trigger.dayOfMonth} of the month`
              : "";
    const explanation = [
        `Repeats ${trigger.frequency === "annual" ? "every year" : trigger.frequency}${rule}, from ${formatCalendarDate(start)}.`,
        end
            ? `Ends by ${formatCalendarDate(end)}.`
            : `The contract gives no end date, so dates are listed up to ${formatCalendarDate(until)}.`,
    ];
    if (trigger.businessDayOfMonth !== null)
        explanation.push(`Business days are ${CALENDAR_TEXT[register.calendar]}.`);
    if (!dates.length) return undated("No date falls within the term", explanation);
    return {
        computedDate: dates[0],
        occurrences: dates,
        actBy: null,
        explanation,
        waitingFor: null,
    };
}

/** Resolve every obligation, following the ones that run from each other. */
export function resolveObligations(
    register: ResolvableRegister,
    obligations: ResolvableObligation[],
    today: CalendarDate,
): Map<string, Resolution> {
    const byKey = new Map(obligations.map((o) => [o.key, o]));
    const done = new Map<string, Resolution>();
    const inProgress = new Set<string>();

    function anchorDate(anchor: string): { date: CalendarDate | null; label: string } {
        if (anchor === "effective_date")
            return { date: register.effectiveDate, label: "The contract's effective date" };
        if (anchor === "expiry")
            return { date: register.expiryDate, label: "The contract's expiry date" };
        if (anchor.startsWith("event:")) {
            const name = anchor.slice("event:".length);
            return { date: register.events[name] ?? null, label: eventLabel(name) };
        }
        const other = byKey.get(anchor);
        if (!other) return { date: null, label: "A date this register does not have" };
        const label = `The date for "${other.description}"`;
        // A repeating obligation has many dates; none of them is "the" date.
        if (other.trigger.kind === "recurring" && !other.overrideDate)
            return { date: null, label };
        const resolved = visit(other);
        return { date: other.overrideDate ?? resolved.computedDate, label };
    }

    function compute(obligation: ResolvableObligation): Resolution {
        const { trigger } = obligation;
        if (trigger.kind === "ongoing")
            return undated("Ongoing", ["This duty has no due date. It applies while the contract says so."]);
        if (trigger.kind === "fixed")
            return {
                computedDate: trigger.date,
                occurrences: [],
                actBy: null,
                explanation: [`The contract gives the date: ${formatCalendarDate(trigger.date)}.`],
                waitingFor: null,
            };
        if (trigger.kind === "event") {
            const date = register.events[trigger.event];
            const label = eventLabel(trigger.event);
            if (!date) return undated(label);
            return {
                computedDate: date,
                occurrences: [],
                actBy: null,
                explanation: [`Falls due when this happens: ${label}, ${formatCalendarDate(date)}.`],
                waitingFor: null,
            };
        }
        if (trigger.kind === "recurring") return resolveRecurring(trigger, register, today);

        const anchor = anchorDate(trigger.anchor);
        if (!anchor.date) return undated(anchor.label);
        const signed = trigger.direction === "before" ? -trigger.amount : trigger.amount;
        const date =
            trigger.unit === "months"
                ? addMonths(anchor.date, signed)
                : trigger.unit === "days"
                  ? addDays(anchor.date, signed)
                  : addBusinessDays(anchor.date, signed, register.calendar);
        const unit = { days: "day", business_days: "business day", months: "month" }[trigger.unit];
        const explanation = [
            `Start from: ${anchor.label}, ${formatCalendarDate(anchor.date)}.`,
            `Count ${plural(trigger.amount, unit)} ${trigger.direction === "before" ? "back" : "forward"}: ${formatCalendarDate(date)}.`,
        ];
        if (trigger.unit === "business_days")
            explanation.push(`Business days are ${CALENDAR_TEXT[register.calendar]}.`);
        // Something due "before X" that lands on a weekend or holiday may
        // only count as received on the next business day, which is too late.
        let actBy: CalendarDate | null = null;
        if (trigger.direction === "before" && !isBusinessDay(date, register.calendar)) {
            actBy = addBusinessDays(date, -1, register.calendar);
            explanation.push(
                `That is not a business day, and a notice given then may count as received too late. Act by ${formatCalendarDate(actBy)}.`,
            );
        }
        return { computedDate: date, occurrences: [], actBy, explanation, waitingFor: null };
    }

    function visit(obligation: ResolvableObligation): Resolution {
        const known = done.get(obligation.key);
        if (known) return known;
        if (inProgress.has(obligation.key))
            return undated("Its date depends on itself. Check the clause.");
        inProgress.add(obligation.key);
        const result = compute(obligation);
        inProgress.delete(obligation.key);
        done.set(obligation.key, result);
        return result;
    }

    for (const obligation of obligations) visit(obligation);
    return done;
}

/**
 * Whether an obligation's own dates changed, so a person has to look again.
 * A repeating obligation that only gained or lost dates at the end (the term
 * was extended) has not moved.
 */
export function datesMoved(before: Resolution, after: Resolution): boolean {
    if (before.computedDate !== after.computedDate) return true;
    const shared = Math.min(before.occurrences.length, after.occurrences.length);
    for (let i = 0; i < shared; i += 1)
        if (before.occurrences[i] !== after.occurrences[i]) return true;
    return false;
}
