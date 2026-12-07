// State court holiday calendars.
//
// Each list follows the state's own definition of a legal holiday for
// computing time, cited beside it. Where a day's status is unclear — a court
// closure that is not a statutory holiday, or a statutory holiday on which
// clerks stay open — it is marked `uncertain`, so compute.ts gives the
// earlier date and says what the later one would be.
//
// Published schedules (court-specific closures chosen each year) are listed
// by year from the state's official schedule page. Update them each year;
// the year the list runs out, those days fall back to `uncertain` estimates.

import { type CalendarDate, addDays, makeDate, weekday } from "./calendarDate";
import {
    type Holiday,
    electionDay,
    federalLegalHolidays,
    goodFriday,
    lastWeekday,
    nthWeekday,
    thanksgiving,
} from "./holidays";

type Shift = "sat_fri_sun_mon" | "sun_mon" | "none";

/** The day a holiday is observed when it falls on a weekend, or null. */
function shifted(date: CalendarDate, shift: Shift): CalendarDate | null {
    const day = weekday(date);
    if (day === 0 && shift !== "none") return addDays(date, 1);
    if (day === 6 && shift === "sat_fri_sun_mon") return addDays(date, -1);
    return null;
}

function push(
    list: Holiday[],
    date: CalendarDate,
    name: string,
    shift: Shift,
    uncertain = false,
    shiftUncertain = uncertain,
) {
    list.push({ date, name, uncertain: uncertain || undefined });
    const observed = shifted(date, shift);
    if (observed)
        list.push({
            date: observed,
            name: `${name} (observed)`,
            uncertain: shiftUncertain || undefined,
        });
}

/** Holidays for `year`, plus any of the next year's observed on 31 December. */
function forYear(year: number, build: (y: number) => Holiday[]): Holiday[] {
    return [...build(year), ...build(year + 1)].filter((h) =>
        h.date.startsWith(`${year}-`),
    );
}

// ---------------------------------------------------------------------------
// North Carolina: N.C. R. Civ. P. 6(a) rolls past "a legal holiday when the
// courthouse is closed for transactions". Legal holidays are G.S. 103-4
// (Sunday holidays move to Monday under 103-4(b)); the courts' closures are
// the Judicial Branch holiday schedule (https://www.nccourts.gov/holiday-schedule).
// Days on both lists are certain. Court closures that are not G.S. 103-4
// holidays (the day after Thanksgiving, the extra Christmas days, a Friday
// observance of a Saturday holiday) and G.S. 103-4 holidays on which courts
// stay open are uncertain.

const NC_PUBLISHED_EXTRA_CLOSURES: Record<number, [string, string][]> = {
    2026: [
        ["2026-07-03", "Independence Day (court closure)"],
        ["2026-11-27", "Day after Thanksgiving (court closure)"],
        ["2026-12-24", "Christmas (court closure)"],
        ["2026-12-28", "Christmas (court closure)"],
    ],
    2027: [
        ["2027-11-26", "Day after Thanksgiving (court closure)"],
        ["2027-12-23", "Christmas (court closure)"],
        ["2027-12-24", "Christmas (court closure)"],
        ["2027-12-27", "Christmas (court closure)"],
    ],
    // State Human Resources Commission schedule; the courts follow it.
    2028: [
        ["2028-01-03", "New Year's Day (court closure)"],
        ["2028-11-10", "Veterans Day (court closure)"],
        ["2028-11-24", "Day after Thanksgiving (court closure)"],
        ["2028-12-22", "Christmas (court closure)"],
        ["2028-12-26", "Christmas (court closure)"],
    ],
};

export const NC_HOLIDAY_SCHEDULE_YEARS = Object.keys(
    NC_PUBLISHED_EXTRA_CLOSURES,
).map(Number);

function northCarolinaBuild(year: number): Holiday[] {
    const list: Holiday[] = [];
    // G.S. 103-4 holidays on which the courts close.
    push(list, makeDate(year, 1, 1), "New Year's Day", "sun_mon");
    push(list, nthWeekday(year, 1, 1, 3), "Martin Luther King Jr.'s Birthday", "none");
    push(list, goodFriday(year), "Good Friday", "none");
    push(list, lastWeekday(year, 5, 1), "Memorial Day", "none");
    push(list, makeDate(year, 7, 4), "Independence Day", "sun_mon");
    push(list, nthWeekday(year, 9, 1, 1), "Labor Day", "none");
    push(list, makeDate(year, 11, 11), "Veterans Day", "sun_mon");
    push(list, thanksgiving(year), "Thanksgiving Day", "none");
    push(list, makeDate(year, 12, 25), "Christmas Day", "sun_mon");
    // G.S. 103-4 holidays on which the courts stay open.
    const open: [CalendarDate, string][] = [
        [makeDate(year, 1, 19), "Robert E. Lee's Birthday"],
        [nthWeekday(year, 2, 1, 3), "Washington's Birthday"],
        [makeDate(year, 3, 25), "Greek Independence Day"],
        [makeDate(year, 4, 12), "Halifax Resolves Day"],
        [makeDate(year, 5, 10), "Confederate Memorial Day"],
        [makeDate(year, 5, 20), "Mecklenburg Declaration Day"],
        [makeDate(year, 9, 11), "First Responders Day"],
        [nthWeekday(year, 10, 1, 2), "Columbus Day"],
    ];
    if (year % 2 === 0) open.push([electionDay(year), "General Election Day"]);
    for (const [date, name] of open)
        push(list, date, `${name} (courts open)`, "sun_mon", true);
    // Court closures that are not G.S. 103-4 holidays.
    const published = NC_PUBLISHED_EXTRA_CLOSURES[year];
    if (published) {
        for (const [date, name] of published)
            list.push({ date, name, uncertain: true });
    } else {
        list.push(
            {
                date: addDays(thanksgiving(year), 1),
                name: "Day after Thanksgiving (estimated court closure)",
                uncertain: true,
            },
            {
                date: makeDate(year, 12, 24),
                name: "Christmas Eve (estimated court closure)",
                uncertain: true,
            },
            {
                date: makeDate(year, 12, 26),
                name: "Christmas (estimated court closure)",
                uncertain: true,
            },
        );
    }
    return list;
}

export function northCarolinaHolidays(year: number): Holiday[] {
    return northCarolinaBuild(year).filter((h) => h.date.startsWith(`${year}-`));
}

// ---------------------------------------------------------------------------
// South Carolina: SCRCP 6(a) rolls past "a State or Federal holiday". State
// holidays are S.C. Code 53-5-10, observed under 53-5-30 (Saturday to the
// Friday before, Sunday to the Monday after). Federal holidays are those in
// FRCP 6(a)(6). Federal holidays on which South Carolina courts stay open
// (Columbus Day, Juneteenth) are uncertain, as is a day the state's published
// schedule adds when two observances collide (for example 28 December 2027).

const SC_PUBLISHED_EXTRA: Record<number, [string, string][]> = {
    2027: [["2027-12-28", "Day after Christmas (observed, published schedule)"]],
};

function southCarolinaBuild(year: number): Holiday[] {
    const list: Holiday[] = [];
    const s = "sat_fri_sun_mon" as const;
    push(list, makeDate(year, 1, 1), "New Year's Day", s);
    push(list, nthWeekday(year, 1, 1, 3), "Martin Luther King, Jr. Day", s);
    push(list, nthWeekday(year, 2, 1, 3), "George Washington's Birthday/President's Day", s);
    push(list, makeDate(year, 5, 10), "Confederate Memorial Day", s);
    push(list, lastWeekday(year, 5, 1), "National Memorial Day", s);
    push(list, makeDate(year, 7, 4), "Independence Day", s);
    push(list, nthWeekday(year, 9, 1, 1), "Labor Day", s);
    push(list, makeDate(year, 11, 11), "Veterans Day", s);
    push(list, thanksgiving(year), "Thanksgiving Day", s);
    push(list, addDays(thanksgiving(year), 1), "Day after Thanksgiving", s);
    push(list, makeDate(year, 12, 24), "Christmas Eve", s);
    push(list, makeDate(year, 12, 25), "Christmas Day", s);
    push(list, makeDate(year, 12, 26), "Day after Christmas", s);
    for (const h of federalLegalHolidays(year)) {
        const openInSc =
            h.name.startsWith("Columbus Day") || h.name.startsWith("Juneteenth");
        list.push({
            date: h.date,
            name: `${h.name} (federal)`,
            uncertain: openInSc || undefined,
        });
    }
    for (const [date, name] of SC_PUBLISHED_EXTRA[year] ?? [])
        list.push({ date, name, uncertain: true });
    return list;
}

export function southCarolinaHolidays(year: number): Holiday[] {
    return forYear(year, southCarolinaBuild);
}

// ---------------------------------------------------------------------------
// Wisconsin: Wis. Stat. 801.15(1)(a) defines "holiday" as a day in
// 230.35(4)(a) (state offices closed), a 995.20 legal holiday, or a full day
// on Good Friday. 801.15(1)(b) skips holidays inside periods under 11 days
// but rolls the last day only past "a day the clerk of courts office is
// closed". The 230.35(4)(a) closures are certain for both; 995.20-only days
// and Good Friday, on which many clerks stay open, are uncertain. Neither
// statute moves a Saturday holiday; Sunday holidays move to Monday.

function wisconsinBuild(year: number): Holiday[] {
    const list: Holiday[] = [];
    // s. 230.35(4)(a): state offices closed.
    push(list, makeDate(year, 1, 1), "New Year's Day", "sun_mon");
    push(list, nthWeekday(year, 1, 1, 3), "Martin Luther King, Jr. Day", "none");
    push(list, lastWeekday(year, 5, 1), "Memorial Day", "none");
    push(list, makeDate(year, 7, 4), "Independence Day", "sun_mon");
    push(list, nthWeekday(year, 9, 1, 1), "Labor Day", "none");
    push(list, thanksgiving(year), "Thanksgiving Day", "none");
    push(list, makeDate(year, 12, 24), "Christmas Eve", "none");
    push(list, makeDate(year, 12, 25), "Christmas Day", "sun_mon");
    push(list, makeDate(year, 12, 31), "New Year's Eve", "none");
    // s. 995.20 only, and Good Friday.
    const statutory: [CalendarDate, string][] = [
        [nthWeekday(year, 2, 1, 3), "Presidents' Day"],
        [makeDate(year, 6, 19), "Juneteenth Day"],
        [nthWeekday(year, 10, 1, 2), "Columbus Day"],
        [makeDate(year, 11, 11), "Veterans Day"],
    ];
    if (year % 2 === 0) {
        // Partisan primary: the second Tuesday in August (s. 5.02(12s)).
        statutory.push([addDays(nthWeekday(year, 8, 1, 2), 1), "Partisan primary"]);
        statutory.push([electionDay(year), "General election"]);
    }
    for (const [date, name] of statutory)
        push(list, date, `${name} (s. 995.20)`, "sun_mon", true);
    list.push({ date: goodFriday(year), name: "Good Friday", uncertain: true });
    return list;
}

export function wisconsinHolidays(year: number): Holiday[] {
    return wisconsinBuild(year);
}

// ---------------------------------------------------------------------------
// Florida: Fla. R. Gen. Prac. & Jud. Admin. 2.514(a)(6) names the days that
// Fla. Stat. 110.117 sets aside for nine holidays, plus any day the clerk's
// office observes as a holiday or the chief justice or chief judge
// designates. 110.117 observes a Saturday holiday on the Friday before and a
// Sunday holiday on the Monday after. Clerk and circuit closures differ by
// county and are entered per matter as extra closures.

function floridaBuild(year: number): Holiday[] {
    const list: Holiday[] = [];
    const s = "sat_fri_sun_mon" as const;
    push(list, makeDate(year, 1, 1), "New Year's Day", s);
    push(list, nthWeekday(year, 1, 1, 3), "Martin Luther King, Jr.'s Birthday", s);
    push(list, lastWeekday(year, 5, 1), "Memorial Day", s);
    push(list, makeDate(year, 7, 4), "Independence Day", s);
    push(list, nthWeekday(year, 9, 1, 1), "Labor Day", s);
    push(list, makeDate(year, 11, 11), "Veterans' Day", s);
    push(list, thanksgiving(year), "Thanksgiving Day", s);
    push(list, addDays(thanksgiving(year), 1), "Friday after Thanksgiving", s);
    push(list, makeDate(year, 12, 25), "Christmas Day", s);
    return list;
}

export function floridaHolidays(year: number): Holiday[] {
    return forYear(year, floridaBuild);
}
