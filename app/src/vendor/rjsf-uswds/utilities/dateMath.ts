/**
 * Date helpers for the USWDS date picker, mirroring the ones in USWDS's
 * `usa-date-picker` script. Dates are local-time `Date` objects at midnight.
 */

export const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const DAY_OF_WEEK_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** The narrow weekday names USWDS shows as column headings. */
export const DAY_OF_WEEK_ABBREVIATIONS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export const YEAR_CHUNK = 12;

/** Builds a date without the two-digit-year behavior of `new Date(y, m, d)`. */
export function setDate(year: number, month: number, date: number): Date {
  const result = new Date(0);
  result.setFullYear(year, month, date);
  return result;
}

export function today(): Date {
  const now = new Date();
  return setDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function startOfMonth(date: Date): Date {
  return setDate(date.getFullYear(), date.getMonth(), 1);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + days);
  return result;
}

export function startOfWeek(date: Date): Date {
  return addDays(date, -date.getDay());
}

export function endOfWeek(date: Date): Date {
  return addDays(date, 6 - date.getDay());
}

/** Clamps to the last day of `month` when the day overflowed into the next one. */
function keepDateWithinMonth(date: Date, month: number): Date {
  if (month !== date.getMonth()) {
    date.setDate(0);
  }
  return date;
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const target = (result.getMonth() + 12 + (months % 12)) % 12;
  result.setMonth(result.getMonth() + months);
  return keepDateWithinMonth(result, target);
}

export function addYears(date: Date, years: number): Date {
  return addMonths(date, years * 12);
}

export function setMonth(date: Date, month: number): Date {
  const result = new Date(date.getTime());
  result.setMonth(month);
  return keepDateWithinMonth(result, month);
}

export function setYear(date: Date, year: number): Date {
  const result = new Date(date.getTime());
  const month = result.getMonth();
  result.setFullYear(year);
  return keepDateWithinMonth(result, month);
}

export function isSameMonth(a: Date | undefined, b: Date | undefined): boolean {
  return Boolean(a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth());
}

export function isSameDay(a: Date | undefined, b: Date | undefined): boolean {
  return isSameMonth(a, b) && a!.getDate() === b!.getDate();
}

export function keepDateBetweenMinAndMax(date: Date, minDate: Date, maxDate?: Date): Date {
  if (date < minDate) {
    return minDate;
  }
  if (maxDate && date > maxDate) {
    return maxDate;
  }
  return new Date(date.getTime());
}

export function isDateWithinMinAndMax(date: Date, minDate: Date, maxDate?: Date): boolean {
  return date >= minDate && (!maxDate || date <= maxDate);
}

/** True when no day of the date's month falls inside the allowed range. */
export function isMonthOutsideMinOrMax(date: Date, minDate: Date, maxDate?: Date): boolean {
  const lastDay = setDate(date.getFullYear(), date.getMonth() + 1, 0);
  return lastDay < minDate || Boolean(maxDate && startOfMonth(date) > maxDate);
}

/** True when no day of the date's year falls inside the allowed range. */
export function isYearOutsideMinOrMax(date: Date, minDate: Date, maxDate?: Date): boolean {
  const year = date.getFullYear();
  return setDate(year, 11, 31) < minDate || Boolean(maxDate && setDate(year, 0, 1) > maxDate);
}

const pad = (value: number, length: number) => String(value).padStart(length, '0');

/** `YYYY-MM-DD`, the value the form stores. */
export function formatIsoDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** `MM/DD/YYYY`, the text the date picker's input shows. */
export function formatDisplayDate(date: Date): string {
  return `${pad(date.getMonth() + 1, 2)}/${pad(date.getDate(), 2)}/${pad(date.getFullYear(), 4)}`;
}

/** Parses a strict `YYYY-MM-DD` string that names a real calendar date. */
export function parseIsoDate(value: unknown): Date | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return undefined;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = setDate(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

/**
 * Parses typed `MM/DD/YYYY` text as a complete, real date with a four-digit
 * year, which is what USWDS accepts as a valid entry.
 */
export function parseDisplayDate(text: string): Date | undefined {
  const parts = text.split('/');
  if (parts.length !== 3 || parts[2].length !== 4 || parts.some((part) => !/^\d+$/.test(part))) {
    return undefined;
  }
  const [month, day, year] = parts.map((part) => parseInt(part, 10));
  if (!month || !day) {
    return undefined;
  }
  const date = setDate(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day && date.getFullYear() === year
    ? date
    : undefined;
}

/**
 * A lenient reading of partly typed `MM/DD/YYYY` text, used only to decide
 * which month the calendar should show: out-of-range parts are clamped and a
 * short year is completed from the current one, as USWDS does.
 */
export function guessDisplayDate(text: string): Date | undefined {
  const [monthText, dayText, yearText] = text.split('/');
  if (!monthText || !dayText || !yearText) {
    return undefined;
  }
  const parsed = [monthText, dayText, yearText].map((part) => parseInt(part, 10));
  if (parsed.some((part) => Number.isNaN(part))) {
    return undefined;
  }
  let [month, day, year] = parsed;
  year = Math.max(0, year);
  if (yearText.length < 3) {
    const currentYear = today().getFullYear();
    year += currentYear - (currentYear % 10 ** yearText.length);
  }
  month = Math.min(12, Math.max(1, month));
  const lastDayOfMonth = setDate(year, month, 0).getDate();
  day = Math.min(lastDayOfMonth, Math.max(1, day));
  return setDate(year, month - 1, day);
}
