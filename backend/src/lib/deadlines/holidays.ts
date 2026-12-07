// Legal holidays for counting court deadlines.
//
// Fed. R. Civ. P. 6(a)(6) (and Fed. R. App. P. 26(a)(6), which matches it)
// defines a legal holiday as the federal holidays it names, any other day
// declared a holiday by the President or Congress, and, for periods not
// computed by electronic filing, a state holiday where the district court
// sits. The rule counts "the day set aside by statute for observing" each
// named holiday, so a holiday that falls on a weekend also makes its observed
// weekday (5 U.S.C. 6103(b): Saturday to the Friday before, Sunday to the
// Monday after) a legal holiday.
//
// Days declared by proclamation (for example a day of mourning) and state
// holidays cannot be known in advance; a rule set or a single computation
// passes them in as extra holidays.

import {
    type CalendarDate,
    addDays,
    makeDate,
    weekday,
} from "./calendarDate";

export type Holiday = {
    date: CalendarDate;
    name: string;
    /**
     * Not certain to count as a legal holiday for deadlines: a court closure
     * that is not a statutory holiday, or a statutory holiday on which
     * courts stay open. See compute.ts.
     */
    uncertain?: boolean;
};

/** The `nth` (1-based) `day` (0 = Sunday) of a month. */
export function nthWeekday(year: number, month: number, day: number, nth: number) {
    const first = makeDate(year, month, 1);
    const offset = (day - weekday(first) + 7) % 7;
    return addDays(first, offset + (nth - 1) * 7);
}

/** The last `day` (0 = Sunday) of a month. */
export function lastWeekday(year: number, month: number, day: number) {
    const last = addDays(makeDate(year, month + 1, 1), -1);
    const offset = (weekday(last) - day + 7) % 7;
    return addDays(last, -offset);
}

/** The federal holidays Rule 6(a)(6)(A) names, on their statutory dates. */
function namedFederalHolidays(year: number): Holiday[] {
    const holidays: Holiday[] = [
        { date: makeDate(year, 1, 1), name: "New Year's Day" },
        { date: nthWeekday(year, 1, 1, 3), name: "Martin Luther King Jr.'s Birthday" },
        { date: nthWeekday(year, 2, 1, 3), name: "Washington's Birthday" },
        { date: lastWeekday(year, 5, 1), name: "Memorial Day" },
        { date: makeDate(year, 7, 4), name: "Independence Day" },
        { date: nthWeekday(year, 9, 1, 1), name: "Labor Day" },
        { date: nthWeekday(year, 10, 1, 2), name: "Columbus Day" },
        { date: makeDate(year, 11, 11), name: "Veterans Day" },
        { date: nthWeekday(year, 11, 4, 4), name: "Thanksgiving Day" },
        { date: makeDate(year, 12, 25), name: "Christmas Day" },
    ];
    // Juneteenth National Independence Day, declared by Congress in 2021 and
    // so a legal holiday under Rule 6(a)(6)(B).
    if (year >= 2021)
        holidays.push({
            date: makeDate(year, 6, 19),
            name: "Juneteenth National Independence Day",
        });
    return holidays;
}

/** A weekend holiday's observed weekday under 5 U.S.C. 6103(b), else null. */
export function observedDate(date: CalendarDate): CalendarDate | null {
    const day = weekday(date);
    if (day === 6) return addDays(date, -1);
    if (day === 0) return addDays(date, 1);
    return null;
}

const cache = new Map<number, Holiday[]>();

/**
 * Every federal legal holiday whose date or observed date falls in `year`,
 * sorted by date. New Year's Day of the next year can be observed on 31
 * December, so that year is consulted too.
 */
export function federalLegalHolidays(year: number): Holiday[] {
    const cached = cache.get(year);
    if (cached) return cached;
    const result: Holiday[] = [];
    for (const holiday of [
        ...namedFederalHolidays(year),
        ...namedFederalHolidays(year + 1),
    ]) {
        if (holiday.date.startsWith(`${year}-`)) result.push(holiday);
        const observed = observedDate(holiday.date);
        if (observed?.startsWith(`${year}-`))
            result.push({ date: observed, name: `${holiday.name} (observed)` });
    }
    result.sort((a, b) => a.date.localeCompare(b.date));
    cache.set(year, result);
    return result;
}

/** Easter Sunday (Gregorian), by the anonymous Gregorian algorithm. */
export function easterSunday(year: number): CalendarDate {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return makeDate(year, month, day);
}

export function goodFriday(year: number): CalendarDate {
    return addDays(easterSunday(year), -2);
}

/** The Tuesday after the first Monday in November. */
export function electionDay(year: number): CalendarDate {
    return addDays(nthWeekday(year, 11, 1, 1), 1);
}

/** Thanksgiving: the fourth Thursday in November. */
export function thanksgiving(year: number): CalendarDate {
    return nthWeekday(year, 11, 4, 4);
}
