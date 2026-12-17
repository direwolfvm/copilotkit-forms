import {
  getTemplate,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils';

/**
 * A native `<input type="date">` styled as a USWDS text input, for forms that
 * prefer the browser's own date control. Opt in per field with
 * `ui:widget: 'NativeDateWidget'`; `format: date` uses the USWDS memorable
 * date by default.
 */
export default function NativeDateWidget<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: WidgetProps<T, S, F>) {
  const { options, registry } = props;
  const BaseInputTemplate = getTemplate<'BaseInputTemplate', T, S, F>(
    'BaseInputTemplate',
    registry,
    options,
  );
  return <BaseInputTemplate type="date" {...props} />;
}
