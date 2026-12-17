import {
  enumOptionsIsSelected,
  titleId,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils';
import { ComboBox } from '../uswds/ComboBox.js';
import { widgetDescribedBy } from '../utilities/describedBy.js';

/**
 * Renders an enum as the USWDS combo box: a text input that filters a list
 * of options as the user types. USWDS recommends it over a select when the
 * list is long (more than about 15 options).
 *
 * Opt in per field with `ui:widget: 'ComboBoxWidget'`. The stored value is
 * the enum value, exactly as with a select.
 */
export default function ComboBoxWidget<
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
  const enumOptions = Array.isArray(options.enumOptions) ? options.enumOptions : [];
  const hasError = !hideError && Array.isArray(rawErrors) && rawErrors.length > 0;

  // Enum values can be any JSON value, so the combo box works with each
  // option's position and the widget maps that back to the enum value.
  const selectedIndex = enumOptions.findIndex((option) =>
    enumOptionsIsSelected<S>(option.value, value),
  );

  return (
    <ComboBox
      id={id}
      name={htmlName || id}
      options={enumOptions.map((option, index) => ({
        value: String(index),
        label: option.label,
      }))}
      value={selectedIndex >= 0 ? String(selectedIndex) : ''}
      onChange={(next) =>
        onChange(next === '' ? options.emptyValue : enumOptions[Number(next)].value)
      }
      onBlur={() => onBlur(id, value)}
      onFocus={() => onFocus(id, value)}
      // The FieldTemplate gives the field's label this id; without a visible
      // label the option list is named directly.
      labelledBy={hideLabel ? undefined : titleId(id)}
      label={label}
      describedBy={widgetDescribedBy(props)}
      placeholder={placeholder || undefined}
      required={required}
      // A combo box has no read-only state, so read-only disables it.
      disabled={disabled || readonly}
      autoFocus={autofocus}
      error={hasError}
    />
  );
}
