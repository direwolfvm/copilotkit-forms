import {
  getSchemaType,
  getUiOptions,
  type FormContextType,
  type Registry,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UiSchema,
} from '@rjsf/utils';
import MemorableDateWidget from '../widgets/MemorableDateWidget.js';

/**
 * A coarse classification of how a field's effective widget presents itself,
 * used by `FieldTemplate` to choose between USWDS labeling patterns:
 *
 * - `control`: a single labeled control (`<label for>` + input/select/textarea)
 * - `group`: a group of related controls (radio group, checkbox group,
 *   memorable date) that needs `<fieldset>`/`<legend>` labeling
 * - `checkbox`: a single boolean checkbox, which renders its own label
 */
export type WidgetKind = 'control' | 'group' | 'checkbox';

const GROUP_WIDGETS = new Set(['radio', 'checkboxes']);

/** `ui:widget` names that resolve to the theme's date widgets, by registry key. */
const DATE_WIDGET_KEYS: Record<string, string> = {
  date: 'DateWidget',
  'alt-date': 'AltDateWidget',
  DateWidget: 'DateWidget',
  AltDateWidget: 'AltDateWidget',
};

/**
 * True when the field renders as the USWDS memorable date (three labeled
 * fields that need `fieldset`/`legend` grouping). A consumer that registers
 * its own `DateWidget` is left alone and treated as a single control.
 */
export function usesMemorableDate<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(schema: S, uiSchema: UiSchema<T, S, F> | undefined, registry: Registry<T, S, F>): boolean {
  const { widget } = getUiOptions<T, S, F>(uiSchema, registry.globalUiOptions);
  let registryKey: string | undefined;
  if (typeof widget === 'string') {
    registryKey = DATE_WIDGET_KEYS[widget];
  } else if (
    !widget &&
    getSchemaType<S>(schema) === 'string' &&
    schema.format === 'date' &&
    !registry.schemaUtils.isSelect(schema)
  ) {
    registryKey = 'DateWidget';
  }
  return registryKey !== undefined && registry.widgets[registryKey] === MemorableDateWidget;
}

export function getWidgetKind<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(schema: S, uiSchema: UiSchema<T, S, F> | undefined, registry: Registry<T, S, F>): WidgetKind {
  if (usesMemorableDate<T, S, F>(schema, uiSchema, registry)) {
    return 'group';
  }
  const uiOptions = getUiOptions<T, S, F>(uiSchema, registry.globalUiOptions);
  const widget = uiOptions.widget;
  if (typeof widget === 'string') {
    if (GROUP_WIDGETS.has(widget)) {
      return 'group';
    }
    if (widget === 'checkbox') {
      return 'checkbox';
    }
    return 'control';
  }
  // getSchemaType reads nullable types such as ['boolean', 'null'] as 'boolean'.
  const type = getSchemaType<S>(schema);
  if (type === 'boolean') {
    return 'checkbox';
  }
  // Multi-select enum arrays render as a USWDS checkbox group by default in
  // this theme, so they need fieldset/legend labeling.
  if (type === 'array' && registry.schemaUtils.isMultiSelect(schema)) {
    return 'group';
  }
  return 'control';
}
