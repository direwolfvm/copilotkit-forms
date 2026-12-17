import { useMemo } from 'react';
import {
  titleId,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils';
import { ComboBox, type ComboBoxOption } from '../uswds/ComboBox.js';
import { widgetDescribedBy } from '../utilities/describedBy.js';
import { buildTimeOptions, timeMatchesQuery } from '../utilities/timeOptions.js';
import { getUswdsOptions } from '../utilities/uswdsOptions.js';

const matchesTime = (option: ComboBoxOption, query: string) =>
  timeMatchesQuery(option.label, query);

/**
 * Renders a time as the USWDS time picker: a combo box of times at a fixed
 * interval. Opt in per field with `ui:widget: 'TimePickerWidget'`; the
 * `uswds` options `minTime`, `maxTime` and `timeStep` set the range.
 *
 * The stored value is `HH:MM:00`, the same shape RJSF's own time widget
 * stores, so `format: time` validation accepts it.
 */
export default function TimePickerWidget<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: WidgetProps<T, S, F>) {
  const {
    id,
    htmlName,
    value,
    label,
    hideLabel,
    required,
    disabled,
    readonly,
    autofocus,
    placeholder,
    options,
    rawErrors,
    hideError,
    onChange,
    onBlur,
    onFocus,
  } = props;
  const { minTime, maxTime, timeStep } = getUswdsOptions(options);
  const timeOptions = useMemo(
    () => buildTimeOptions(minTime, maxTime, timeStep),
    [minTime, maxTime, timeStep],
  );
  const hasError = !hideError && Array.isArray(rawErrors) && rawErrors.length > 0;
  // Stored times carry seconds; the picker's options are HH:MM.
  const selected = typeof value === 'string' ? value.slice(0, 5) : '';

  return (
    <ComboBox
      id={id}
      name={htmlName || id}
      className="usa-time-picker"
      options={timeOptions}
      value={timeOptions.some((option) => option.value === selected) ? selected : ''}
      onChange={(next) => onChange(next === '' ? options.emptyValue : `${next}:00`)}
      onBlur={() => onBlur(id, value)}
      onFocus={() => onFocus(id, value)}
      labelledBy={hideLabel ? undefined : titleId(id)}
      label={label}
      describedBy={widgetDescribedBy(props)}
      placeholder={placeholder || undefined}
      required={required}
      // A combo box has no read-only state, so read-only disables it.
      disabled={disabled || readonly}
      autoFocus={autofocus}
      error={hasError}
      matches={matchesTime}
      disableFiltering
    />
  );
}
