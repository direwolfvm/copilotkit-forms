import {
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  addDays,
  addMonths,
  addYears,
  DAY_OF_WEEK_ABBREVIATIONS,
  DAY_OF_WEEK_LABELS,
  endOfWeek,
  formatDisplayDate,
  formatIsoDate,
  guessDisplayDate,
  isDateWithinMinAndMax,
  isMonthOutsideMinOrMax,
  isSameDay,
  isSameMonth,
  isYearOutsideMinOrMax,
  keepDateBetweenMinAndMax,
  MONTH_LABELS,
  parseDisplayDate,
  parseIsoDate,
  setDate,
  setMonth,
  setYear,
  startOfMonth,
  startOfWeek,
  today,
  YEAR_CHUNK,
} from '../utilities/dateMath.js';
import { classNames } from '../utilities/uswdsOptions.js';

export interface DatePickerProps {
  /** Id of the text input, which is what the field's label points at. */
  id: string;
  name: string;
  /**
   * The stored value: an ISO `YYYY-MM-DD` date, or whatever text the user
   * typed when it is not (yet) a valid date.
   */
  value: string;
  /** Called with an ISO date for a valid entry, the raw text otherwise, or `''`. */
  onChange: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  /** Earliest selectable date, `YYYY-MM-DD`. */
  minDate?: string;
  /** Latest selectable date, `YYYY-MM-DD`. */
  maxDate?: string;
  labelledBy?: string;
  describedBy?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  error?: boolean;
}

type View = 'date' | 'month' | 'year';

const CAL = 'usa-date-picker__calendar';
const DEFAULT_MIN_DATE = setDate(0, 0, 1);
const KEYBOARD_INSTRUCTIONS = [
  'You can navigate by day using left and right arrows',
  'Weeks by using up and down arrows',
  'Months by using page up and page down keys',
  'Years by using shift plus page up and shift plus page down',
  'Home and end keys navigate to the beginning and end of a week',
];

/** What the input shows for a stored value: `MM/DD/YYYY` for a date, else the text itself. */
function displayText(value: string): string {
  const date = parseIsoDate(value);
  return date ? formatDisplayDate(date) : value;
}

function chunk<Item>(items: Item[], size: number): Item[][] {
  const rows: Item[][] = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  return rows;
}

/**
 * The USWDS date picker, rendered in React.
 *
 * USWDS ships it as a script that wraps a text input with a calendar button
 * and popup, replacing the calendar's DOM on every change. That fights
 * React, so this component renders the same structure, classes, labels and
 * status messages, and follows the same keyboard and focus behavior: a day
 * grid with month and year views, arrow/page/home/end navigation, focus kept
 * inside the open calendar, and Escape to close.
 *
 * One deliberate difference: USWDS marks the selected day, month and year
 * with `aria-selected`, which is not a valid attribute on a button (axe
 * reports it). This component uses `aria-pressed` on the selected one.
 */
export function DatePicker({
  id,
  name,
  value,
  onChange,
  onBlur,
  onFocus,
  minDate: minDateIso,
  maxDate: maxDateIso,
  labelledBy,
  describedBy,
  required,
  disabled,
  autoFocus,
  error,
}: DatePickerProps) {
  const minDate = parseIsoDate(minDateIso) ?? DEFAULT_MIN_DATE;
  const maxDate = parseIsoDate(maxDateIso);
  const selectedDate = parseIsoDate(value);

  const [state, setState] = useState({ value, text: displayText(value) });
  if (state.value !== value) {
    // The value changed from outside (new form data, a reset).
    setState({ value, text: displayText(value) });
  }

  const [view, setView] = useState<View | null>(null);
  /** The date the day grid is built around and that holds keyboard focus. */
  const [calendarDate, setCalendarDate] = useState<Date>(() => today());
  const [focusedMonth, setFocusedMonth] = useState(0);
  const [focusedYear, setFocusedYear] = useState(0);
  const [status, setStatus] = useState('');
  const [calendarTop, setCalendarTop] = useState<number | undefined>(undefined);
  /** A selector inside the calendar to focus once the next render commits. */
  const [focusRequest, setFocusRequest] = useState<{ selector: string } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusRequest) {
      return;
    }
    const calendar = calendarRef.current;
    const target = calendar?.querySelector<HTMLButtonElement>(focusRequest.selector);
    if (target && !target.disabled) {
      target.focus();
    } else {
      // The control went away or became disabled: USWDS focuses the view.
      calendar?.querySelector<HTMLElement>('[tabindex="-1"]')?.focus();
    }
  }, [focusRequest]);

  const focusIn = (selector: string) => setFocusRequest({ selector });
  const focusDate = () => focusIn(`.${CAL}__date--focused`);

  const hide = () => {
    setView(null);
    setStatus('');
  };

  const showDates = (date: Date, announce: 'instructions' | 'month') => {
    const capped = keepDateBetweenMinAndMax(date, minDate, maxDate);
    const statuses = isSameDay(selectedDate, capped) ? ['Selected date'] : [];
    if (announce === 'instructions') {
      statuses.push(...KEYBOARD_INSTRUCTIONS);
    } else {
      statuses.push(`${MONTH_LABELS[capped.getMonth()]} ${capped.getFullYear()}`);
    }
    setCalendarDate(capped);
    setView('date');
    setStatus(statuses.join('. '));
  };

  const toggle = () => {
    if (view) {
      hide();
      return;
    }
    setCalendarTop(rootRef.current?.offsetHeight);
    showDates(guessDisplayDate(state.text) ?? today(), 'instructions');
    focusDate();
  };

  const showMonths = (month: number) => {
    setFocusedMonth(month);
    setView('month');
    setStatus('Select a month.');
    focusIn(`.${CAL}__month--focused`);
  };

  const showYears = (year: number, focus: string = `.${CAL}__year--focused`) => {
    const start = Math.max(0, year - (year % YEAR_CHUNK));
    setFocusedYear(year);
    setView('year');
    setStatus(`Showing years ${start} to ${start + YEAR_CHUNK - 1}. Select a year.`);
    focusIn(focus);
  };

  const selectDate = (date: Date) => {
    const iso = formatIsoDate(date);
    setState({ value: iso, text: formatDisplayDate(date) });
    hide();
    if (iso !== value) {
      onChange(iso);
    }
    inputRef.current?.focus();
  };

  const handleTextChange = (text: string) => {
    const typed = parseDisplayDate(text);
    const valid = typed && isDateWithinMinAndMax(typed, minDate, maxDate);
    // A valid entry is stored as an ISO date. Anything else is stored as
    // typed, so `format: date` validation reports it instead of dropping it.
    const next = valid ? formatIsoDate(typed) : text;
    setState({ value: next, text });
    if (next !== value) {
      onChange(next);
    }
    const guess = guessDisplayDate(text);
    if (view && guess) {
      showDates(guess, 'month');
    }
  };

  /** Moves the focused day; the grid follows when it lands in another month. */
  const moveDate = (event: ReactKeyboardEvent, next: Date) => {
    const capped = keepDateBetweenMinAndMax(next, minDate, maxDate);
    if (!isSameDay(calendarDate, capped)) {
      showDates(capped, 'month');
      focusDate();
    }
    event.preventDefault();
  };

  const handleDateKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    switch (event.key) {
      case 'ArrowUp':
        return moveDate(event, addDays(calendarDate, -7));
      case 'ArrowDown':
        return moveDate(event, addDays(calendarDate, 7));
      case 'ArrowLeft':
        return moveDate(event, addDays(calendarDate, -1));
      case 'ArrowRight':
        return moveDate(event, addDays(calendarDate, 1));
      case 'Home':
        return moveDate(event, startOfWeek(calendarDate));
      case 'End':
        return moveDate(event, endOfWeek(calendarDate));
      case 'PageDown':
        return moveDate(
          event,
          event.shiftKey ? addYears(calendarDate, 1) : addMonths(calendarDate, 1),
        );
      case 'PageUp':
        return moveDate(
          event,
          event.shiftKey ? addYears(calendarDate, -1) : addMonths(calendarDate, -1),
        );
      default:
        return undefined;
    }
  };

  const moveMonth = (event: ReactKeyboardEvent, month: number) => {
    const clamped = Math.max(0, Math.min(11, month));
    const capped = keepDateBetweenMinAndMax(setMonth(calendarDate, clamped), minDate, maxDate);
    if (!isSameMonth(setMonth(calendarDate, focusedMonth), capped)) {
      showMonths(capped.getMonth());
    }
    event.preventDefault();
  };

  const handleMonthKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const month = focusedMonth;
    switch (event.key) {
      case 'ArrowUp':
        return moveMonth(event, month - 3);
      case 'ArrowDown':
        return moveMonth(event, month + 3);
      case 'ArrowLeft':
        return moveMonth(event, month - 1);
      case 'ArrowRight':
        return moveMonth(event, month + 1);
      case 'Home':
        return moveMonth(event, month - (month % 3));
      case 'End':
        return moveMonth(event, month + 2 - (month % 3));
      case 'PageDown':
        return moveMonth(event, 11);
      case 'PageUp':
        return moveMonth(event, 0);
      default:
        return undefined;
    }
  };

  const moveYear = (event: ReactKeyboardEvent, year: number) => {
    const capped = keepDateBetweenMinAndMax(
      setYear(calendarDate, Math.max(0, year)),
      minDate,
      maxDate,
    );
    if (capped.getFullYear() !== focusedYear) {
      showYears(capped.getFullYear());
    }
    event.preventDefault();
  };

  const handleYearKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const year = focusedYear;
    switch (event.key) {
      case 'ArrowUp':
        return moveYear(event, year - 3);
      case 'ArrowDown':
        return moveYear(event, year + 3);
      case 'ArrowLeft':
        return moveYear(event, year - 1);
      case 'ArrowRight':
        return moveYear(event, year + 1);
      case 'Home':
        return moveYear(event, year - (year % 3));
      case 'End':
        return moveYear(event, year + 2 - (year % 3));
      case 'PageDown':
        return moveYear(event, year + YEAR_CHUNK);
      case 'PageUp':
        return moveYear(event, year - YEAR_CHUNK);
      default:
        return undefined;
    }
  };

  /** Keeps Tab inside the open calendar, cycling through its controls. */
  const handleCalendarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !calendarRef.current) {
      return;
    }
    const stops = Array.from(
      calendarRef.current.querySelectorAll<HTMLButtonElement>(
        'button:not([disabled]):not([tabindex="-1"])',
      ),
    );
    if (stops.length === 0) {
      return;
    }
    const index = stops.indexOf(document.activeElement as HTMLButtonElement);
    if (event.shiftKey && index <= 0) {
      stops[stops.length - 1].focus();
      event.preventDefault();
    } else if (!event.shiftKey && (index === -1 || index === stops.length - 1)) {
      stops[0].focus();
      event.preventDefault();
    }
  };

  const handleRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && view) {
      hide();
      inputRef.current?.focus();
    }
  };

  const handleBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    const next = event.relatedTarget;
    if (next instanceof Node && root?.contains(next)) {
      return;
    }
    // Focus can pass through nothing while the calendar swaps views; wait a
    // frame and close only if it really ended up outside.
    window.requestAnimationFrame(() => {
      if (root && !root.contains(document.activeElement)) {
        hide();
        onBlur?.();
      }
    });
  };

  const handleFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    const previous = event.relatedTarget;
    if (!(previous instanceof Node) || !rootRef.current?.contains(previous)) {
      onFocus?.();
    }
  };

  const renderDates = () => {
    const todaysDate = today();
    const focusedMonthIndex = calendarDate.getMonth();
    const previousMonth = addMonths(calendarDate, -1);
    const nextMonth = addMonths(calendarDate, 1);
    const previousDisabled = isSameMonth(calendarDate, minDate);
    const nextDisabled = isSameMonth(calendarDate, maxDate);
    const monthLabel = MONTH_LABELS[focusedMonthIndex];
    const year = calendarDate.getFullYear();

    const days: Date[] = [];
    let day = startOfWeek(startOfMonth(calendarDate));
    while (days.length < 28 || day.getMonth() === focusedMonthIndex || days.length % 7 !== 0) {
      days.push(day);
      day = addDays(day, 1);
    }

    const navigate = (date: Date, selector: string) => {
      showDates(date, 'month');
      focusIn(selector);
    };

    return (
      <div tabIndex={-1} className={`${CAL}__date-picker`}>
        <div className={`${CAL}__row`}>
          <div className={`${CAL}__cell ${CAL}__cell--center-items`}>
            <button
              type="button"
              className={`${CAL}__previous-year`}
              aria-label="Navigate back one year"
              disabled={previousDisabled}
              onClick={() => navigate(addYears(calendarDate, -1), `.${CAL}__previous-year`)}
            />
          </div>
          <div className={`${CAL}__cell ${CAL}__cell--center-items`}>
            <button
              type="button"
              className={`${CAL}__previous-month`}
              aria-label="Navigate back one month"
              disabled={previousDisabled}
              onClick={() => navigate(addMonths(calendarDate, -1), `.${CAL}__previous-month`)}
            />
          </div>
          <div className={`${CAL}__cell ${CAL}__month-label`}>
            <button
              type="button"
              className={`${CAL}__month-selection`}
              aria-label={`${monthLabel}. Select month`}
              onClick={() => showMonths(focusedMonthIndex)}
            >
              {monthLabel}
            </button>
            <button
              type="button"
              className={`${CAL}__year-selection`}
              aria-label={`${year}. Select year`}
              onClick={() => showYears(year)}
            >
              {year}
            </button>
          </div>
          <div className={`${CAL}__cell ${CAL}__cell--center-items`}>
            <button
              type="button"
              className={`${CAL}__next-month`}
              aria-label="Navigate forward one month"
              disabled={nextDisabled}
              onClick={() => navigate(addMonths(calendarDate, 1), `.${CAL}__next-month`)}
            />
          </div>
          <div className={`${CAL}__cell ${CAL}__cell--center-items`}>
            <button
              type="button"
              className={`${CAL}__next-year`}
              aria-label="Navigate forward one year"
              disabled={nextDisabled}
              onClick={() => navigate(addYears(calendarDate, 1), `.${CAL}__next-year`)}
            />
          </div>
        </div>
        <table className={`${CAL}__table`}>
          <thead>
            <tr>
              {DAY_OF_WEEK_LABELS.map((label, index) => (
                <th key={label} className={`${CAL}__day-of-week`} scope="col" aria-label={label}>
                  {DAY_OF_WEEK_ABBREVIATIONS[index]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chunk(days, 7).map((week) => (
              <tr key={formatIsoDate(week[0])}>
                {week.map((date) => {
                  const isSelected = isSameDay(date, selectedDate);
                  const isToday = isSameDay(date, todaysDate);
                  const isFocused = isSameDay(date, calendarDate);
                  return (
                    <td key={formatIsoDate(date)}>
                      <button
                        type="button"
                        tabIndex={isFocused ? 0 : -1}
                        className={classNames(
                          `${CAL}__date`,
                          isSameMonth(date, previousMonth) && `${CAL}__date--previous-month`,
                          isSameMonth(date, calendarDate) && `${CAL}__date--current-month`,
                          isSameMonth(date, nextMonth) && `${CAL}__date--next-month`,
                          isSelected && `${CAL}__date--selected`,
                          isToday && `${CAL}__date--today`,
                          isFocused && `${CAL}__date--focused`,
                        )}
                        data-day={date.getDate()}
                        data-month={date.getMonth() + 1}
                        data-year={date.getFullYear()}
                        data-value={formatIsoDate(date)}
                        aria-label={`${date.getDate()} ${MONTH_LABELS[date.getMonth()]} ${date.getFullYear()} ${DAY_OF_WEEK_LABELS[date.getDay()]}`}
                        aria-pressed={isSelected || undefined}
                        aria-current={isToday ? 'date' : undefined}
                        disabled={!isDateWithinMinAndMax(date, minDate, maxDate)}
                        onClick={() => selectDate(date)}
                        onKeyDown={handleDateKeyDown}
                      >
                        {date.getDate()}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderMonths = () => {
    const selectedMonth = calendarDate.getMonth();
    return (
      <div tabIndex={-1} className={`${CAL}__month-picker`}>
        <table className={`${CAL}__table`} role="presentation">
          <tbody>
            {chunk(Array.from(MONTH_LABELS), 3).map((row, rowIndex) => (
              <tr key={row[0]}>
                {row.map((label, columnIndex) => {
                  const month = rowIndex * 3 + columnIndex;
                  return (
                    <td key={label}>
                      <button
                        type="button"
                        tabIndex={month === focusedMonth ? 0 : -1}
                        className={classNames(
                          `${CAL}__month`,
                          month === focusedMonth && `${CAL}__month--focused`,
                          month === selectedMonth && `${CAL}__month--selected`,
                        )}
                        data-value={month}
                        data-label={label}
                        aria-pressed={month === selectedMonth || undefined}
                        disabled={isMonthOutsideMinOrMax(
                          setMonth(calendarDate, month),
                          minDate,
                          maxDate,
                        )}
                        onClick={() => {
                          showDates(setMonth(calendarDate, month), 'month');
                          focusDate();
                        }}
                        onKeyDown={handleMonthKeyDown}
                      >
                        {label}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderYears = () => {
    const selectedYear = calendarDate.getFullYear();
    const start = Math.max(0, focusedYear - (focusedYear % YEAR_CHUNK));
    const years = Array.from({ length: YEAR_CHUNK }, (_, index) => start + index);
    const outside = (year: number) =>
      isYearOutsideMinOrMax(setYear(calendarDate, year), minDate, maxDate);
    const moveChunk = (delta: number, selector: string) => {
      const capped = keepDateBetweenMinAndMax(
        setYear(calendarDate, Math.max(0, focusedYear + delta)),
        minDate,
        maxDate,
      );
      showYears(capped.getFullYear(), selector);
    };
    return (
      <div tabIndex={-1} className={`${CAL}__year-picker`}>
        <table className={`${CAL}__table`}>
          <tbody>
            <tr>
              <td>
                <button
                  type="button"
                  className={`${CAL}__previous-year-chunk`}
                  aria-label={`Navigate back ${YEAR_CHUNK} years`}
                  disabled={outside(start - 1)}
                  onClick={() => moveChunk(-YEAR_CHUNK, `.${CAL}__previous-year-chunk`)}
                >
                  &nbsp;
                </button>
              </td>
              <td colSpan={3}>
                <table className={`${CAL}__table`} role="presentation">
                  <tbody>
                    {chunk(years, 3).map((row) => (
                      <tr key={row[0]}>
                        {row.map((year) => (
                          <td key={year}>
                            <button
                              type="button"
                              tabIndex={year === focusedYear ? 0 : -1}
                              className={classNames(
                                `${CAL}__year`,
                                year === focusedYear && `${CAL}__year--focused`,
                                year === selectedYear && `${CAL}__year--selected`,
                              )}
                              data-value={year}
                              aria-pressed={year === selectedYear || undefined}
                              disabled={outside(year)}
                              onClick={() => {
                                showDates(setYear(calendarDate, year), 'month');
                                focusDate();
                              }}
                              onKeyDown={handleYearKeyDown}
                            >
                              {year}
                            </button>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </td>
              <td>
                <button
                  type="button"
                  className={`${CAL}__next-year-chunk`}
                  aria-label={`Navigate forward ${YEAR_CHUNK} years`}
                  disabled={outside(start + YEAR_CHUNK)}
                  onClick={() => moveChunk(YEAR_CHUNK, `.${CAL}__next-year-chunk`)}
                >
                  &nbsp;
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  };

  let calendar = null;
  if (view === 'date') {
    calendar = renderDates();
  } else if (view === 'month') {
    calendar = renderMonths();
  } else if (view === 'year') {
    calendar = renderYears();
  }

  return (
    <div
      ref={rootRef}
      className={classNames(
        'usa-date-picker',
        'usa-date-picker--initialized',
        view && 'usa-date-picker--active',
      )}
      data-enhanced="true"
      onKeyDown={handleRootKeyDown}
      onBlur={handleBlur}
      onFocus={handleFocus}
    >
      <div className="usa-date-picker__wrapper">
        <input
          ref={inputRef}
          id={id}
          name={name}
          className={classNames(
            'usa-input',
            'usa-date-picker__external-input',
            error && 'usa-input--error',
          )}
          type="text"
          value={state.text}
          required={required}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={error || undefined}
          onChange={(event) => handleTextChange(event.target.value)}
        />
        <button
          type="button"
          className="usa-date-picker__button"
          aria-haspopup="true"
          aria-label="Toggle calendar"
          disabled={disabled}
          onClick={toggle}
        />
        <div
          ref={calendarRef}
          className={CAL}
          role="application"
          data-value={view ? formatIsoDate(calendarDate) : undefined}
          style={calendarTop === undefined ? undefined : { top: `${calendarTop}px` }}
          hidden={!view}
          onKeyDown={handleCalendarKeyDown}
        >
          {calendar}
        </div>
        <div className="usa-sr-only usa-date-picker__status" role="status" aria-live="polite">
          {status}
        </div>
      </div>
    </div>
  );
}
