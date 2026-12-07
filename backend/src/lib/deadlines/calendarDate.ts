// Calendar dates ("YYYY-MM-DD") with no time of day and no zone.
//
// Court deadlines are calendar days in the court's own calendar, so this file
// never turns a date into a moment: all arithmetic runs on UTC midnights,
// where every day is exactly 24 hours and no daylight-saving shift can move a
// date by one.

export type CalendarDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

const WEEKDAYS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
] as const;
const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
] as const;

/** The date if `value` is a real "YYYY-MM-DD" calendar date, else null. */
export function parseCalendarDate(value: unknown): CalendarDate | null {
    if (typeof value !== "string") return null;
    const match = ISO_DATE.exec(value);
    if (!match) return null;
    const [year, month, day] = match.slice(1).map(Number);
    if (year < 1900 || year > 2200) return null;
    const ms = Date.UTC(year, month - 1, day);
    return toCalendarDate(ms) === value ? value : null;
}

function toMs(date: CalendarDate): number {
    const [year, month, day] = date.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
}

function toCalendarDate(ms: number): CalendarDate {
    return new Date(ms).toISOString().slice(0, 10);
}

export function makeDate(year: number, month: number, day: number): CalendarDate {
    return toCalendarDate(Date.UTC(year, month - 1, day));
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
    return toCalendarDate(toMs(date) + days * DAY_MS);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
    return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: CalendarDate): number {
    return new Date(toMs(date)).getUTCDay();
}

export function isWeekend(date: CalendarDate): boolean {
    const day = weekday(date);
    return day === 0 || day === 6;
}

export function yearOf(date: CalendarDate): number {
    return Number(date.slice(0, 4));
}

/** "Wednesday, 24 February 2027": fixed tables, so ICU upgrades never change it. */
export function formatCalendarDate(date: CalendarDate): string {
    const [year, month, day] = date.split("-").map(Number);
    return `${WEEKDAYS[weekday(date)]}, ${day} ${MONTHS[month - 1]} ${year}`;
}

export function weekdayName(date: CalendarDate): string {
    return WEEKDAYS[weekday(date)];
}

/** Same day `months` later; a day the month lacks becomes its last day. */
export function addMonths(date: CalendarDate, months: number): CalendarDate {
    const [year, month, day] = date.split("-").map(Number);
    const target = new Date(Date.UTC(year, month - 1 + months, 1));
    const lastDay = new Date(
        Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
    ).getUTCDate();
    return makeDate(
        target.getUTCFullYear(),
        target.getUTCMonth() + 1,
        Math.min(day, lastDay),
    );
}
