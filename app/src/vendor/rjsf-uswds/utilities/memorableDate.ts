/** The three fields of a USWDS memorable date, as the user typed them. */
export interface MemorableDateParts {
  /** Month number as a string, `'1'` to `'12'`, or `''` when not selected. */
  month: string;
  /** Day as typed: one or two digits, or `''`. */
  day: string;
  /** Year as typed: up to four digits, or `''`. */
  year: string;
}

export const EMPTY_MEMORABLE_DATE: MemorableDateParts = { month: '', day: '', year: '' };

export const MONTH_NAMES = [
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

function stripLeadingZeros(value: string): string {
  return value.replace(/^0+(?=\d)/, '');
}

/**
 * Splits a stored date string (`YYYY-MM-DD`, or a partial value this widget
 * emitted earlier) into the three fields. Anything else reads as empty.
 */
export function parseMemorableDate(value: unknown): MemorableDateParts {
  if (typeof value !== 'string') {
    return EMPTY_MEMORABLE_DATE;
  }
  const segments = value.split('-');
  if (segments.length !== 3 || segments.some((segment) => !/^\d*$/.test(segment))) {
    return EMPTY_MEMORABLE_DATE;
  }
  const [year, month, day] = segments;
  return {
    year,
    // Month values are the select's option values, which have no leading zero.
    month: stripLeadingZeros(month),
    // USWDS asks not to require leading zeros, so the day shows without one.
    day: stripLeadingZeros(day),
  };
}

/**
 * Joins the three fields into the stored string. A complete entry becomes an
 * ISO `YYYY-MM-DD` date (single-digit months and days are zero-padded, so
 * users never have to type a leading zero). An incomplete entry becomes a
 * string that is deliberately not a valid date, so `format: date` validation
 * reports it instead of the half-entered date being dropped silently. An
 * untouched entry is `undefined`.
 */
export function composeMemorableDate({ month, day, year }: MemorableDateParts): string | undefined {
  if (!month && !day && !year) {
    return undefined;
  }
  const pad = (part: string) => (part ? part.padStart(2, '0') : '');
  return `${year}-${pad(month)}-${pad(day)}`;
}
