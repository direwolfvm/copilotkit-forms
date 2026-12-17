/** One selectable time: `value` is 24-hour `HH:MM`, `label` is as USWDS shows it. */
export interface TimeOption {
  value: string;
  label: string;
}

const MAX_TIME = 60 * 24 - 1;
const DEFAULT_STEP = 30;

/** Minutes since midnight for an `HH:MM` string, or `undefined` if it is not one. */
export function parseTimeString(time: unknown): number | undefined {
  if (typeof time !== 'string') {
    return undefined;
  }
  const [hours, minutes] = time.split(':').map((part) => parseInt(part, 10));
  if (Number.isNaN(hours) || minutes === undefined || Number.isNaN(minutes)) {
    return undefined;
  }
  return hours * 60 + minutes;
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * The times the USWDS time picker offers: from `minTime` to `maxTime` every
 * `step` minutes, labeled in 12-hour form ("9:30am").
 */
export function buildTimeOptions(
  minTime?: string,
  maxTime?: string,
  step: number = DEFAULT_STEP,
): TimeOption[] {
  const min = Math.max(0, parseTimeString(minTime) ?? 0);
  const max = Math.min(MAX_TIME, parseTimeString(maxTime) ?? MAX_TIME);
  const options: TimeOption[] = [];
  for (let time = min; time <= max; time += Math.max(1, Math.floor(step))) {
    const minute = time % 60;
    const hour24 = Math.floor(time / 60);
    const hour12 = hour24 % 12 || 12;
    options.push({
      value: `${pad(hour24)}:${pad(minute)}`,
      label: `${hour12}:${pad(minute)}${hour24 < 12 ? 'am' : 'pm'}`,
    });
  }
  return options;
}

const escapeRegExp = (text: string) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

/**
 * USWDS's time-picker filter: reads an hour, optional minutes and an optional
 * a/p out of what was typed ("2", "2:3", "230p") and matches the time labels
 * that fit, so the picker can highlight the first one.
 */
export function timeMatchesQuery(label: string, query: string): boolean {
  const pick = (pattern: RegExp) => {
    const found = query.match(pattern);
    return found ? escapeRegExp(found[1]) : '';
  };
  const hour = pick(/([1-9][0-2]?)/i);
  const minute = pick(/[\d]+:([0-9]{0,2})/i);
  const amPm = pick(/([ap])/i);
  return new RegExp(`^(?:0?${hour}:${minute}.*${amPm}m?)$`, 'i').test(label);
}
