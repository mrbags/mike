// Deadline arithmetic for court rules that count time the FRCP 6(a) way.
//
// Federal Rule 6(a)(1), for a period stated in days: exclude the day of the
// event that triggers the period, count every day (weekends and legal
// holidays included), and include the last day — unless it is a Saturday,
// Sunday or legal holiday, in which case the period runs until the end of the
// next day that is none of those. Rule 6(a)(5) makes "next" mean earlier when
// the period is counted backwards from an event ("at least 90 days before
// trial"). The state rules this module supports start from the same method
// and differ in four places, each a field of `CountingMethod`:
//
// - Short periods: North Carolina, South Carolina and Florida skip weekends
//   and holidays inside a period of less than 7 days; Wisconsin does so for a
//   period of less than 11 days.
// - First counted day: Florida (Fla. R. Gen. Prac. & Jud. Admin. 2.514(a)(1)(A))
//   starts counting on the next day that is not a weekend or legal holiday.
// - Service extensions: the federal 3 days (FRCP 6(d)) and Florida's 5 days
//   (2.514(b)) are added after the period would otherwise expire; North
//   Carolina, South Carolina and Wisconsin add their days to the prescribed
//   period itself.
// - Which days are legal holidays: each rule set supplies its own list.
//
// Some holidays are not certain to count (a court closure that is not a
// statutory holiday, or a statutory holiday on which courts stay open). The
// date is computed both with and without them; if they move it, the earlier
// (safer) date is reported, the explanation names the other, and the
// deadline is flagged for verification.
//
// Every step is recorded as a plain-language sentence, so a lawyer can see
// how a date was reached rather than taking it on trust.

import {
    type CalendarDate,
    addDays,
    addMonths,
    formatCalendarDate,
    isWeekend,
    weekdayName,
    yearOf,
} from "./calendarDate";
import type { Holiday } from "./holidays";

export type CountingUnit = "calendar_days" | "court_days" | "calendar_months";
export type CountingDirection = "after" | "before";

/** How the triggering paper was served, for a service-time extension. */
export type ServiceMethod =
    | "personal"
    | "electronic"
    | "mail"
    | "clerk"
    | "statutory_agent"
    | "consented_other";

export const SERVICE_METHODS: readonly ServiceMethod[] = [
    "personal",
    "electronic",
    "mail",
    "clerk",
    "statutory_agent",
    "consented_other",
];

/** Extra time a rule set grants for a method of service. */
export type ServiceExtension = {
    days: number;
    citation: string;
    /** "after_period": added after the period expires (FRCP 6(d), Fla. 2.514(b)). */
    mode: "after_period" | "added_to_period";
};

/** How a rule set counts a period, and where its rules come from. */
export type CountingMethod = {
    /** Exclude the trigger day, count every day, include the last day. */
    countCitation: string;
    /** Roll a last day that is a weekend or holiday. */
    rollCitation: string;
    /** Periods shorter than this many days skip weekends and holidays. */
    shortPeriodBelow?: number;
    shortPeriodCitation?: string;
    /** Day 1 is the first business day after the trigger (Florida). */
    startOnBusinessDay?: boolean;
    /** Legal holidays for a calendar year. */
    holidays(year: number): readonly Holiday[];
};

export type PeriodInput = {
    triggerDate: CalendarDate;
    days: number;
    unit: CountingUnit;
    direction: CountingDirection;
    method: CountingMethod;
    serviceExtension?: ServiceExtension | null;
    serviceMethod?: ServiceMethod | null;
    /** One-off closures for this court (weather, proclamations, clerk days). */
    extraClosures?: readonly Holiday[];
};

export type PeriodResult = {
    dueDate: CalendarDate;
    /** One sentence per counting step, in order. */
    steps: string[];
    serviceDaysAdded: number;
    /** An uncertain holiday would move the date if it counted. */
    uncertainHolidayAffectsDate: boolean;
};

export class HolidayCalendar {
    private readonly byYear = new Map<number, Map<CalendarDate, Holiday>>();
    private readonly extra: Map<CalendarDate, Holiday>;

    constructor(
        private readonly source: (year: number) => readonly Holiday[],
        extra: readonly Holiday[] = [],
        private readonly includeUncertain = false,
    ) {
        this.extra = new Map(extra.map((h) => [h.date, h]));
    }

    private holiday(date: CalendarDate): Holiday | null {
        const year = yearOf(date);
        let days = this.byYear.get(year);
        if (!days) {
            days = new Map();
            for (const h of this.source(year)) {
                // A certain entry wins over an uncertain one for the same day.
                const existing = days.get(h.date);
                if (!existing || (existing.uncertain && !h.uncertain))
                    days.set(h.date, h);
            }
            this.byYear.set(year, days);
        }
        const found = this.extra.get(date) ?? days.get(date) ?? null;
        if (!found) return null;
        return found.uncertain && !this.includeUncertain ? null : found;
    }

    /** Why `date` is not a business day, or null when it is one. */
    closedReason(date: CalendarDate): string | null {
        if (isWeekend(date)) return weekdayName(date);
        return this.holiday(date)?.name ?? null;
    }
}

function plural(n: number, word: string) {
    return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Move off a weekend or holiday in `step` direction (+1 or -1). */
function rollToBusinessDay(
    date: CalendarDate,
    step: 1 | -1,
    calendar: HolidayCalendar,
): { date: CalendarDate; skipped: string[] } {
    const skipped: string[] = [];
    let current = date;
    // A run of closed days is never longer than a couple of weeks; the bound
    // guards against a misconfigured holiday list.
    for (let i = 0; i < 60; i += 1) {
        const reason = calendar.closedReason(current);
        if (!reason) return { date: current, skipped };
        skipped.push(`${formatCalendarDate(current)} (${reason})`);
        current = addDays(current, step);
    }
    throw new Error("No business day found within 60 days.");
}

/** Count `days` business days from `from` in `step` direction. */
function countBusinessDays(
    from: CalendarDate,
    days: number,
    step: 1 | -1,
    calendar: HolidayCalendar,
): CalendarDate {
    let date = from;
    let counted = 0;
    while (counted < days) {
        date = addDays(date, step);
        if (!calendar.closedReason(date)) counted += 1;
    }
    return date;
}

function runPeriod(
    input: PeriodInput,
    calendar: HolidayCalendar,
): { dueDate: CalendarDate; steps: string[]; serviceDaysAdded: number } {
    const { method } = input;
    const step: 1 | -1 = input.direction === "after" ? 1 : -1;
    const steps: string[] = [];
    const trigger = formatCalendarDate(input.triggerDate);
    const extension =
        input.direction === "after" && input.serviceExtension?.days
            ? input.serviceExtension
            : null;
    const how = input.serviceMethod
        ? `service was by ${serviceMethodLabel(input.serviceMethod)}`
        : "of the method of service";

    let days = input.days;
    if (extension?.mode === "added_to_period") {
        days += extension.days;
        steps.push(
            `Because ${how}, ${plural(extension.days, "day")} are added to the ${plural(input.days, "day")} period (${extension.citation}), making ${plural(days, "day")}.`,
        );
    }

    const short =
        input.unit === "court_days" ||
        (input.unit === "calendar_days" &&
        (method.shortPeriodBelow !== undefined &&
            input.days < method.shortPeriodBelow));
    let date: CalendarDate;
    if (input.unit === "calendar_months") {
        date = addMonths(input.triggerDate, step * input.days);
        steps.push(
            `${plural(input.days, "month")} ${input.direction} ${trigger}: ${formatCalendarDate(date)}.`,
        );
    } else if (short) {
        date = countBusinessDays(input.triggerDate, days, step, calendar);
        const why =
            input.unit === "court_days"
                ? "the rule counts court days"
                : `the period is shorter than ${method.shortPeriodBelow} days (${method.shortPeriodCitation ?? method.countCitation})`;
        steps.push(
            `Counted ${plural(days, "business day")} ${input.direction} ${trigger}, skipping weekends and legal holidays because ${why}: ${formatCalendarDate(date)}.`,
        );
    } else {
        let start = input.triggerDate;
        if (method.startOnBusinessDay && step === 1) {
            const firstDay = rollToBusinessDay(addDays(start, 1), 1, calendar);
            if (firstDay.skipped.length) {
                start = addDays(firstDay.date, -1);
                steps.push(
                    `Counting starts on the next business day, ${formatCalendarDate(firstDay.date)}, skipping ${firstDay.skipped.join(", ")} (${method.countCitation}).`,
                );
            }
        }
        date = addDays(start, step * days);
        steps.push(
            `${plural(days, "day")} ${input.direction} ${start === input.triggerDate ? trigger : "that start"}, excluding the trigger day and counting every day (${method.countCitation}): ${formatCalendarDate(date)}.`,
        );
    }

    const rolled = rollToBusinessDay(date, step, calendar);
    if (rolled.skipped.length) {
        date = rolled.date;
        steps.push(
            `The last day fell on ${rolled.skipped.join(", ")}, so the period runs to the ${step === 1 ? "next" : "previous"} business day (${method.rollCitation}): ${formatCalendarDate(date)}.`,
        );
    }

    if (extension?.mode === "after_period") {
        date = addDays(date, extension.days);
        steps.push(
            `Because ${how}, ${plural(extension.days, "day")} are added after the period would otherwise expire (${extension.citation}): ${formatCalendarDate(date)}.`,
        );
        const again = rollToBusinessDay(date, 1, calendar);
        if (again.skipped.length) {
            date = again.date;
            steps.push(
                `That day fell on ${again.skipped.join(", ")}, so it moves to the next business day (${method.rollCitation}): ${formatCalendarDate(date)}.`,
            );
        }
    }

    return { dueDate: date, steps, serviceDaysAdded: extension?.days ?? 0 };
}

export function computePeriod(input: PeriodInput): PeriodResult {
    if (!Number.isInteger(input.days) || input.days < 0 || input.days > 3650)
        throw new RangeError("A deadline period must be 0 to 3650 units.");
    const source = (year: number) => input.method.holidays(year);
    const certain = runPeriod(
        input,
        new HolidayCalendar(source, input.extraClosures, false),
    );
    const broad = runPeriod(
        input,
        new HolidayCalendar(source, input.extraClosures, true),
    );
    if (broad.dueDate === certain.dueDate)
        return {
            dueDate: certain.dueDate,
            steps: certain.steps,
            serviceDaysAdded: certain.serviceDaysAdded,
            uncertainHolidayAffectsDate: false,
        };
    // Counting forward, uncertain holidays can only push the date later;
    // counting backward, only earlier. Report the earlier date, which is
    // safe either way, and name the other.
    const earlier = broad.dueDate < certain.dueDate ? broad : certain;
    const later = earlier === broad ? certain : broad;
    return {
        dueDate: earlier.dueDate,
        steps: [
            ...earlier.steps,
            earlier === certain
                ? `If every day the courts may close counts as a legal holiday, the date would be ${formatCalendarDate(later.dueDate)} instead. This uses the earlier date; check the court's holiday schedule before relying on the later one.`
                : `This counts every day the courts may close as a legal holiday, which gives the earlier date. Counting only days that certainly count, it would be ${formatCalendarDate(later.dueDate)}.`,
        ],
        serviceDaysAdded: earlier.serviceDaysAdded,
        uncertainHolidayAffectsDate: true,
    };
}

export function serviceMethodLabel(method: ServiceMethod): string {
    switch (method) {
        case "personal":
            return "hand delivery";
        case "electronic":
            return "electronic service";
        case "mail":
            return "mail";
        case "clerk":
            return "leaving it with the court clerk";
        case "statutory_agent":
            return "service on a statutory agent";
        case "consented_other":
            return "another means the party consented to";
    }
}
