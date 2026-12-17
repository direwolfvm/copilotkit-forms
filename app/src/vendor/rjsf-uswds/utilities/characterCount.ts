import {
  getSchemaType,
  getUiOptions,
  type FormContextType,
  type Registry,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UiSchema,
} from '@rjsf/utils';
import { getUswdsOptions } from './uswdsOptions.js';

/** Explicit `ui:widget` names that render a single-line text input. */
const TEXT_WIDGETS = new Set(['text', 'email', 'uri', 'password', 'hostname', 'ipv4', 'ipv6']);

/** Formats whose default widget is not a text input. */
const NON_TEXT_FORMATS = new Set([
  'date',
  'date-time',
  'datetime',
  'time',
  'data-url',
  'color',
  'alt-date',
  'alt-datetime',
]);

/**
 * The limit to count against when a field shows the USWDS character count,
 * or `undefined` when it does not. A string field with `maxLength` gets one:
 *
 * - automatically when it is a textarea (`uswds.characterCount: false` opts out)
 * - only with `uswds.characterCount: true` when it is a single-line text input,
 *   so a five-character ZIP code does not grow a counter
 *
 * Masked inputs are skipped: the mask already fixes their length.
 */
export function getCharacterCountLimit<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(
  schema: S,
  uiSchema: UiSchema<T, S, F> | undefined,
  registry: Registry<T, S, F>,
): number | undefined {
  const { maxLength } = schema;
  if (typeof maxLength !== 'number' || maxLength <= 0) {
    return undefined;
  }
  if (getSchemaType<S>(schema) !== 'string' || registry.schemaUtils.isSelect(schema)) {
    return undefined;
  }
  const uiOptions = getUiOptions<T, S, F>(uiSchema, registry.globalUiOptions);
  const { characterCount, mask } = getUswdsOptions(uiOptions);
  const { widget } = uiOptions;
  if (widget === 'textarea') {
    return characterCount === false ? undefined : maxLength;
  }
  if (characterCount !== true || mask) {
    return undefined;
  }
  if (widget === undefined) {
    return schema.format && NON_TEXT_FORMATS.has(schema.format) ? undefined : maxLength;
  }
  return typeof widget === 'string' && TEXT_WIDGETS.has(widget) ? maxLength : undefined;
}

/** Id of the limit message a counted field references from `aria-describedby`. */
export function characterCountInfoId(id: string): string {
  return `${id}__character-count`;
}

/**
 * Length as JSON Schema's `maxLength` counts it: in Unicode code points, so
 * an emoji is one character. (USWDS's script counts UTF-16 units; matching
 * the validator keeps the counter and the validation error in agreement.)
 */
export function characterLength(value: unknown): number {
  return typeof value === 'string' ? Array.from(value).length : 0;
}

/** The status wording of USWDS's character count. */
export function getCountMessage(currentLength: number, maxLength: number): string {
  if (currentLength === 0) {
    return `${maxLength} characters allowed`;
  }
  const difference = Math.abs(maxLength - currentLength);
  const characters = `character${difference === 1 ? '' : 's'}`;
  const guidance = currentLength > maxLength ? 'over limit' : 'left';
  return `${difference} ${characters} ${guidance}`;
}
