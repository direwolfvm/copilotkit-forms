import type { ReactNode } from 'react';
import {
  TranslatableString,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UnsupportedFieldProps,
} from '@rjsf/utils';

/**
 * RJSF's unsupported-field messages use light Markdown: `code` for the field
 * id and _emphasis_ for the reason. Render just those two.
 */
function renderInlineMarkdown(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|_[^_]+_)/).map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

/**
 * Shown where a schema uses a type RJSF cannot render, as a slim USWDS
 * warning alert followed by the offending schema.
 */
export default function UnsupportedFieldTemplate<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>({ schema, fieldPathId, reason, registry }: UnsupportedFieldProps<T, S, F>) {
  const { translateString } = registry;
  let message = TranslatableString.UnsupportedField;
  const params: string[] = [];
  if (fieldPathId?.$id) {
    message = TranslatableString.UnsupportedFieldWithId;
    params.push(fieldPathId.$id);
  }
  if (reason) {
    message =
      message === TranslatableString.UnsupportedField
        ? TranslatableString.UnsupportedFieldWithReason
        : TranslatableString.UnsupportedFieldWithIdAndReason;
    params.push(reason);
  }
  return (
    <div className="rjsf-uswds-unsupported-field">
      <div className="usa-alert usa-alert--warning usa-alert--slim">
        <div className="usa-alert__body">
          <p className="usa-alert__text">
            {renderInlineMarkdown(translateString(message, params))}
          </p>
        </div>
      </div>
      {schema ? <pre>{JSON.stringify(schema, null, 2)}</pre> : null}
    </div>
  );
}
