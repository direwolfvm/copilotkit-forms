import {
  titleId,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils';
import { DatePicker } from '../uswds/DatePicker.js';
import { widgetDescribedBy } from '../utilities/describedBy.js';
import { getUswdsOptions } from '../utilities/uswdsOptions.js';

/** Id of the format hint the `FieldTemplate` renders for a date picker. */
export function datePickerHintId(id: string): string {
  return `${id}__format`;
}

/**
 * The format hint USWDS shows with a date picker. Rendered by the
 * `FieldTemplate` so it sits with the field's other hint text, ahead of any
 * error message, and referenced from the input's `aria-describedby`.
 */
export function DatePickerHint({ id }: { id: string }) {
  return (
    <div className="usa-hint" id={datePickerHintId(id)}>
      mm/dd/yyyy
    </div>
  );
}

/**
 * Renders a date as the USWDS date picker: a text input with a calendar
 * popup. USWDS suggests it for scheduling; the memorable date remains the
 * theme's default for `format: date`.
 *
 * Opt in per field with `ui:widget: 'DatePickerWidget'`; the `uswds` options
 * `minDate` and `maxDate` (`YYYY-MM-DD`) limit the selectable range. The
 * stored value is an ISO `YYYY-MM-DD` string.
 */
export default function DatePickerWidget<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: WidgetProps<T, S, F>) {
  const {
    id,
    htmlName,
    value,
    hideLabel,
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
  const { minDate, maxDate } = getUswdsOptions(options);
  const hasError = !hideError && Array.isArray(rawErrors) && rawErrors.length > 0;

  return (
    <DatePicker
      id={id}
      name={htmlName || id}
      value={typeof value === 'string' ? value : ''}
      onChange={(next) => onChange(next === '' ? options.emptyValue : next)}
      onBlur={() => onBlur(id, value)}
      onFocus={() => onFocus(id, value)}
      minDate={minDate}
      maxDate={maxDate}
      labelledBy={hideLabel ? undefined : titleId(id)}
      describedBy={widgetDescribedBy(props, { extraIds: [datePickerHintId(id)] })}
      required={required}
      // The picker has no read-only state, so read-only disables it.
      disabled={disabled || readonly}
      autoFocus={autofocus}
      error={hasError}
    />
  );
}
