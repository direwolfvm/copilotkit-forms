import { isValidElement } from 'react';
import {
  getUiOptions,
  type FormContextType,
  type MultiSchemaFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import { Label } from '../uswds/elements.js';

/** The props RJSF's MultiSchemaField passes to the option-selector widget. */
interface SelectorProps {
  id?: string;
  name?: string;
  label?: string;
  hideLabel?: boolean;
}

/**
 * Lays out an `anyOf`/`oneOf` field: the option selector in a USWDS form
 * group, followed by the fields of the selected option.
 *
 * RJSF renders the selector widget without a label when the surrounding
 * field shows none (object-typed unions, or `label: false`), which would
 * leave the select without an accessible name. In that case this template
 * labels it: visibly with the field's title, or for screen readers only when
 * the label was switched off or is just the raw property name.
 */
export default function MultiSchemaFieldTemplate<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>({ selector, optionSchemaField, uiSchema, registry }: MultiSchemaFieldTemplateProps<T, S, F>) {
  let selectorLabel = null;
  if (isValidElement<SelectorProps>(selector)) {
    const { id, name, label, hideLabel } = selector.props;
    if (id && label && hideLabel) {
      const uiOptions = getUiOptions<T, S, F>(uiSchema, registry.globalUiOptions);
      const propertyName = name?.replace(/__(?:one|any)of_select$/, '');
      const screenReaderOnly = uiOptions.label === false || label === propertyName;
      selectorLabel = (
        <Label htmlFor={id} className={screenReaderOnly ? 'usa-sr-only' : undefined}>
          {label}
        </Label>
      );
    }
  }
  return (
    <div className="rjsf-uswds-multischema">
      {selector ? (
        <div className="usa-form-group">
          {selectorLabel}
          {selector}
        </div>
      ) : null}
      {optionSchemaField}
    </div>
  );
}
