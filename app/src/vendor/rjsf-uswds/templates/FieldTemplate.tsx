import {
  getTemplate,
  getUiOptions,
  titleId,
  type FieldTemplateProps,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import { CharacterCountStatus } from '../uswds/CharacterCountStatus.js';
import { Fieldset, Label } from '../uswds/elements.js';
import {
  characterCountInfoId,
  characterLength,
  getCharacterCountLimit,
} from '../utilities/characterCount.js';
import { getWidgetKind, usesMemorableDate } from '../utilities/widgetKind.js';
import DatePickerWidget, { DatePickerHint } from '../widgets/DatePickerWidget.js';
import { MemorableDateHint } from '../widgets/MemorableDateWidget.js';
import TextareaWidget from '../widgets/TextareaWidget.js';
import { classNames } from '../utilities/uswdsOptions.js';

/**
 * The core field renderer, responsible for mapping RJSF's field concepts
 * (label, description, control, errors, help) onto USWDS form-group markup:
 *
 * - single controls get `usa-form-group` > `usa-label` + `usa-hint` +
 *   `usa-error-message` + control, wrapped in `usa-character-count` with a
 *   live status when the field counts characters
 * - grouped controls (radio groups, checkbox groups, memorable dates) get a
 *   `fieldset` with a `legend` instead of a `label`
 * - boolean checkboxes label themselves, so the template only provides the
 *   group wrapper and error/help placement
 * - objects and arrays provide their own section presentation via their
 *   templates, so no form-group chrome is added here
 */
export default function FieldTemplate<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: FieldTemplateProps<T, S, F>) {
  const {
    id,
    label,
    children,
    errors,
    help,
    description,
    hidden,
    required,
    displayLabel,
    rawErrors,
    hideError,
    classNames: uiClassNames,
    style,
    formData,
    schema,
    uiSchema,
    registry,
  } = props;
  const uiOptions = getUiOptions<T, S, F>(uiSchema, registry.globalUiOptions);
  const WrapIfAdditionalTemplate = getTemplate<'WrapIfAdditionalTemplate', T, S, F>(
    'WrapIfAdditionalTemplate',
    registry,
    uiOptions,
  );

  if (hidden) {
    return <div style={{ display: 'none' }}>{children}</div>;
  }

  const kind = getWidgetKind<T, S, F>(schema, uiSchema, registry);
  // An anyOf/oneOf field renders an option selector with its own id (enum-like
  // unions render as an ordinary select and keep the field id). Point the
  // label at that selector so it has an accessible name.
  let labelFor = id;
  if ((schema.oneOf || schema.anyOf) && !registry.schemaUtils.isSelect(schema)) {
    labelFor = `${id}${schema.oneOf ? '__oneof_select' : '__anyof_select'}`;
  }
  // The USWDS character count wraps the form group and adds its status after
  // it. A textarea a consumer has replaced with their own widget is left
  // alone, since the count is automatic there.
  let countLimit = getCharacterCountLimit<T, S, F>(schema, uiSchema, registry);
  if (uiOptions.widget === 'textarea' && registry.widgets.TextareaWidget !== TextareaWidget) {
    countLimit = undefined;
  }
  const countLength = characterLength(formData);
  const overLimit = countLimit !== undefined && countLength > countLimit;
  const hasError = overLimit || (!hideError && Array.isArray(rawErrors) && rawErrors.length > 0);
  const groupClassName = classNames(
    'usa-form-group',
    hasError && 'usa-form-group--error',
    uiClassNames,
  );

  let content;
  if (kind === 'group') {
    // Radio groups and checkbox groups: fieldset/legend labeling, with the
    // hint and error message inside the fieldset so they precede the options.
    content = (
      <div className={groupClassName} style={style}>
        <Fieldset legend={label} required={required}>
          {description}
          {usesMemorableDate<T, S, F>(schema, uiSchema, registry) ? (
            <MemorableDateHint id={id} />
          ) : null}
          {errors}
          {children}
          {help}
        </Fieldset>
      </div>
    );
  } else if (kind === 'checkbox') {
    // A single boolean checkbox renders its own label (and description) as
    // part of the USWDS checkbox pattern.
    content = (
      <div className={groupClassName} style={style}>
        {errors}
        {children}
        {help}
      </div>
    );
  } else if (displayLabel) {
    content = (
      <div className={groupClassName} style={style}>
        {label ? (
          <Label htmlFor={labelFor} id={titleId(id)} error={hasError} required={required}>
            {label}
          </Label>
        ) : null}
        {description}
        {uiOptions.widget === 'DatePickerWidget' &&
        registry.widgets.DatePickerWidget === DatePickerWidget ? (
          <DatePickerHint id={id} />
        ) : null}
        {errors}
        {children}
        {help}
      </div>
    );
    if (countLimit !== undefined) {
      content = (
        <div className="usa-character-count" data-maxlength={countLimit}>
          {content}
          <CharacterCountStatus
            id={characterCountInfoId(id)}
            length={countLength}
            maxLength={countLimit}
          />
        </div>
      );
    }
  } else {
    // Objects, arrays and custom fields handle their own presentation.
    content = (
      <div className={classNames(uiClassNames) || undefined} style={style}>
        {children}
        {errors}
        {help}
      </div>
    );
  }

  return <WrapIfAdditionalTemplate {...props}>{content}</WrapIfAdditionalTemplate>;
}
