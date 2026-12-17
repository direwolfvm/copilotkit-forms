import type { UIOptionsType } from '@rjsf/utils';

/** USWDS input width tokens, mirroring the `usa-input--*` width modifier classes. */
export const USWDS_INPUT_WIDTHS = [
  '2xs',
  'xs',
  'sm',
  'small',
  'md',
  'medium',
  'lg',
  'xl',
  '2xl',
] as const;

export type UswdsInputWidth = (typeof USWDS_INPUT_WIDTHS)[number];

/**
 * The USWDS-specific presentation options supported under
 * `ui:options.uswds` in a uiSchema. This is deliberately a small semantic
 * API rather than a generic CSS injection mechanism.
 */
export interface UswdsOptions {
  /** Input width, using USWDS input-width conventions (`2xs` through `2xl`). */
  width?: UswdsInputWidth;
  /** Text rendered in a USWDS input prefix (e.g. `$`). */
  prefix?: string;
  /** Text rendered in a USWDS input suffix (e.g. `lbs.`). */
  suffix?: string;
  /** Render radio/checkbox options in the USWDS "tile" style. */
  tile?: boolean;
  /**
   * USWDS input mask (e.g. `___-___-____`, `___ __ ____`, `A#A #A#`):
   * `_`/`#`/`9` and friends are digit slots, `A` is a letter slot, anything
   * else is a literal inserted while typing. Applies to text-like inputs only.
   */
  mask?: string;
  /**
   * USWDS character count for a string field with `maxLength`. Textareas show
   * it automatically (`false` opts out); single-line text inputs show it only
   * when this is `true`.
   */
  characterCount?: boolean;
  /** Time picker: earliest time offered, as `HH:MM` (default `00:00`). */
  minTime?: string;
  /** Time picker: latest time offered, as `HH:MM` (default `23:59`). */
  maxTime?: string;
  /** Time picker: minutes between the times offered (default 30). */
  timeStep?: number;
  /** Date picker: earliest selectable date, `YYYY-MM-DD`. */
  minDate?: string;
  /** Date picker: latest selectable date, `YYYY-MM-DD`. */
  maxDate?: string;
  /**
   * Form-level (root uiSchema): set to `false` to hide the "Required fields
   * are marked with an asterisk (*)" line shown when a form has required
   * fields.
   */
  requiredNote?: boolean;
  /**
   * Form-level (root uiSchema): heading element for the error summary
   * (`h1`-`h6`, default `h2`), so it fits the host page's heading outline.
   */
  errorHeadingLevel?: UswdsHeadingLevel;
}

export const USWDS_HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

export type UswdsHeadingLevel = (typeof USWDS_HEADING_LEVELS)[number];

function isHeadingLevel(value: unknown): value is UswdsHeadingLevel {
  return typeof value === 'string' && (USWDS_HEADING_LEVELS as readonly string[]).includes(value);
}

function isUswdsWidth(value: unknown): value is UswdsInputWidth {
  return typeof value === 'string' && (USWDS_INPUT_WIDTHS as readonly string[]).includes(value);
}

/**
 * Extracts the validated `uswds` options object from a field's resolved UI
 * options (the result of `getUiOptions(uiSchema)`). Unknown or invalid
 * values are dropped rather than passed through to the DOM.
 */
export function getUswdsOptions(uiOptions: UIOptionsType<any, any, any>): UswdsOptions {
  const raw = (uiOptions as { uswds?: unknown }).uswds;
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const candidate = raw as Record<string, unknown>;
  const result: UswdsOptions = {};
  if (isUswdsWidth(candidate.width)) {
    result.width = candidate.width;
  }
  if (typeof candidate.prefix === 'string') {
    result.prefix = candidate.prefix;
  }
  if (typeof candidate.suffix === 'string') {
    result.suffix = candidate.suffix;
  }
  if (typeof candidate.tile === 'boolean') {
    result.tile = candidate.tile;
  }
  if (typeof candidate.mask === 'string' && candidate.mask.length > 0) {
    result.mask = candidate.mask;
  }
  if (typeof candidate.characterCount === 'boolean') {
    result.characterCount = candidate.characterCount;
  }
  if (typeof candidate.minTime === 'string') {
    result.minTime = candidate.minTime;
  }
  if (typeof candidate.maxTime === 'string') {
    result.maxTime = candidate.maxTime;
  }
  if (typeof candidate.timeStep === 'number' && candidate.timeStep >= 1) {
    result.timeStep = Math.floor(candidate.timeStep);
  }
  if (typeof candidate.minDate === 'string') {
    result.minDate = candidate.minDate;
  }
  if (typeof candidate.maxDate === 'string') {
    result.maxDate = candidate.maxDate;
  }
  if (typeof candidate.requiredNote === 'boolean') {
    result.requiredNote = candidate.requiredNote;
  }
  if (isHeadingLevel(candidate.errorHeadingLevel)) {
    result.errorHeadingLevel = candidate.errorHeadingLevel;
  }
  return result;
}

/** Returns the `usa-input--*` width modifier class for a width token, if any. */
export function inputWidthClass(width: UswdsInputWidth | undefined): string | undefined {
  return width ? `usa-input--${width}` : undefined;
}

/** Returns the `usa-input-group--*` width modifier class for a width token, if any. */
export function inputGroupWidthClass(width: UswdsInputWidth | undefined): string | undefined {
  return width ? `usa-input-group--${width}` : undefined;
}

/** Composes CSS class names, dropping falsy entries. */
export function classNames(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(' ');
}
