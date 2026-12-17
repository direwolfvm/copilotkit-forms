import { useCallback, type ChangeEvent, type FocusEvent } from 'react';
import {
  getInputProps,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils';
import { widgetDescribedBy } from '../utilities/describedBy.js';

/**
 * Renders `ui:widget: range` as the USWDS range slider.
 *
 * USWDS's range script wraps the input in `usa-range__wrapper`, adds a
 * visible `usa-range__value` and keeps an `aria-valuetext` callout
 * ("20 of 100") current. The theme renders that same enhanced structure
 * itself, because the script rewrites the DOM outside React.
 */
export default function RangeWidget<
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
    schema,
    onChange,
    onBlur,
    onFocus,
  } = props;
  const { min, max, step } = getInputProps<T, S, F>(schema, 'range', options);
  const hasValue = value !== undefined && value !== null && value !== '';

  const handleChange = useCallback(
    ({ target: { value: newValue } }: ChangeEvent<HTMLInputElement>) =>
      onChange(newValue === '' ? options.emptyValue : newValue),
    [onChange, options],
  );
  const handleBlur = useCallback(
    ({ target }: FocusEvent<HTMLInputElement>) => onBlur(id, target?.value),
    [onBlur, id],
  );
  const handleFocus = useCallback(
    ({ target }: FocusEvent<HTMLInputElement>) => onFocus(id, target?.value),
    [onFocus, id],
  );

  return (
    <div className="usa-range__wrapper">
      <input
        id={id}
        name={htmlName || id}
        className="usa-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={hasValue ? value : ''}
        required={required}
        // A range input has no read-only state, so read-only disables it.
        disabled={disabled || readonly}
        autoFocus={autofocus}
        onChange={handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
        aria-describedby={widgetDescribedBy(props)}
        // 100 is the native default maximum of a range input.
        aria-valuetext={hasValue ? `${value} of ${max ?? 100}` : undefined}
      />
      <span aria-hidden="true" className="usa-range__value">
        {hasValue ? value : null}
      </span>
    </div>
  );
}
