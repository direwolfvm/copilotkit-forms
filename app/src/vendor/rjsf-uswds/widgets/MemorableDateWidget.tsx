import { useState, type ChangeEvent } from 'react';
import type { FormContextType, RJSFSchema, StrictRJSFSchema, WidgetProps } from '@rjsf/utils';
import { widgetDescribedBy } from '../utilities/describedBy.js';
import {
  composeMemorableDate,
  MONTH_NAMES,
  parseMemorableDate,
  type MemorableDateParts,
} from '../utilities/memorableDate.js';
import { classNames } from '../utilities/uswdsOptions.js';

/** Id of the visible format hint the `FieldTemplate` renders for a memorable date. */
export function memorableDateHintId(id: string): string {
  return `${id}__format`;
}

/**
 * The visible hint USWDS shows above a memorable date. It is `aria-hidden`
 * because each of the three fields carries its own screen-reader hint.
 * Rendered by the `FieldTemplate` so it sits with the field's other hint
 * text, ahead of any error message.
 */
export function MemorableDateHint({ id }: { id: string }) {
  return (
    <span className="usa-hint" aria-hidden="true" id={memorableDateHintId(id)}>
      Select a month. Enter 1 or 2 digits for the day and 4 digits for the year.
    </span>
  );
}

/**
 * Renders `format: date` strings as the USWDS memorable date: a month select
 * followed by day and year text inputs. USWDS recommends it for most dates;
 * it needs no JavaScript and does not require leading zeros.
 *
 * The stored value stays an ISO `YYYY-MM-DD` string. The surrounding
 * `fieldset`/`legend`, hint and error message come from the `FieldTemplate`.
 */
export default function MemorableDateWidget<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: WidgetProps<T, S, F>) {
  const {
    id,
    htmlName,
    value,
    required,
    disabled,
    readonly,
    autofocus,
    options,
    rawErrors,
    hideError,
    onChange,
    onBlur,
    onFocus,
  } = props;
  const hasError = !hideError && Array.isArray(rawErrors) && rawErrors.length > 0;

  // The three fields hold what the user typed ("5", not "05"), so they are
  // kept in state and re-read from `value` only when it changes from outside
  // the widget (a reset, or new form data).
  const [state, setState] = useState(() => ({ parts: parseMemorableDate(value), value }));
  if (state.value !== value) {
    setState({ parts: parseMemorableDate(value), value });
  }
  const { parts } = state;

  const update = (change: Partial<MemorableDateParts>) => {
    const nextParts = { ...parts, ...change };
    const nextValue = composeMemorableDate(nextParts) ?? options.emptyValue;
    setState({ parts: nextParts, value: nextValue });
    onChange(nextValue);
  };
  const digitsOnly = (event: ChangeEvent<HTMLInputElement>) =>
    event.target.value.replace(/\D/g, '');
  const handleBlur = () => onBlur(id, value);
  const handleFocus = () => onFocus(id, value);

  const name = htmlName || id;
  const dayId = `${id}__day`;
  const yearId = `${id}__year`;
  const monthHintId = `${id}__month-hint`;
  const dayHintId = `${dayId}-hint`;
  const yearHintId = `${yearId}-hint`;
  const inputClassName = classNames('usa-input', hasError && 'usa-input--error');
  const shared = {
    required,
    onBlur: handleBlur,
    onFocus: handleFocus,
    'aria-invalid': hasError || undefined,
  };

  return (
    <div className="usa-memorable-date">
      <div className="usa-form-group usa-form-group--month usa-form-group--select">
        <label className="usa-label" htmlFor={id}>
          Month
        </label>
        <span className="usa-hint usa-sr-only" id={monthHintId}>
          Select a month from the dropdown.
        </span>
        {/* The month select carries the field's own id, so the error summary
            and RJSF's focus-on-error land on the first of the three fields. */}
        <select
          {...shared}
          className={classNames('usa-select', hasError && 'usa-input--error')}
          id={id}
          name={`${name}__month`}
          value={parts.month}
          // A select has no read-only state, so read-only disables it.
          disabled={disabled || readonly}
          autoFocus={autofocus}
          onChange={(event) => update({ month: event.target.value })}
          aria-describedby={widgetDescribedBy(props, { extraIds: [monthHintId] })}
        >
          <option value="">- Select -</option>
          {MONTH_NAMES.map((monthName, index) => (
            <option key={monthName} value={String(index + 1)}>
              {monthName}
            </option>
          ))}
        </select>
      </div>
      <div className="usa-form-group usa-form-group--day">
        <label className="usa-label" htmlFor={dayId}>
          Day
        </label>
        <span className="usa-hint usa-sr-only" id={dayHintId}>
          Enter 1 or 2 digits for the day.
        </span>
        <input
          {...shared}
          className={inputClassName}
          id={dayId}
          name={`${name}__day`}
          type="text"
          maxLength={2}
          pattern="[0-9]*"
          inputMode="numeric"
          value={parts.day}
          disabled={disabled}
          readOnly={readonly}
          onChange={(event) => update({ day: digitsOnly(event) })}
          aria-describedby={widgetDescribedBy(props, { extraIds: [dayHintId] })}
        />
      </div>
      <div className="usa-form-group usa-form-group--year">
        <label className="usa-label" htmlFor={yearId}>
          Year
        </label>
        <span className="usa-hint usa-sr-only" id={yearHintId}>
          Enter 4 digits for the year.
        </span>
        <input
          {...shared}
          className={inputClassName}
          id={yearId}
          name={`${name}__year`}
          type="text"
          minLength={4}
          maxLength={4}
          pattern="[0-9]*"
          inputMode="numeric"
          value={parts.year}
          disabled={disabled}
          readOnly={readonly}
          onChange={(event) => update({ year: digitsOnly(event) })}
          aria-describedby={widgetDescribedBy(props, { extraIds: [yearHintId] })}
        />
      </div>
    </div>
  );
}
