import type { ThemeProps } from '@rjsf/core';
import type { FormContextType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils';

import ArrayFieldItemButtonsTemplate from './templates/ArrayFieldItemButtonsTemplate.js';
import ArrayFieldItemTemplate from './templates/ArrayFieldItemTemplate.js';
import ArrayFieldTemplate from './templates/ArrayFieldTemplate.js';
import BaseInputTemplate from './templates/BaseInputTemplate.js';
import DescriptionFieldTemplate from './templates/DescriptionFieldTemplate.js';
import ErrorListTemplate from './templates/ErrorListTemplate.js';
import FieldErrorTemplate from './templates/FieldErrorTemplate.js';
import FieldHelpTemplate from './templates/FieldHelpTemplate.js';
import FieldTemplate from './templates/FieldTemplate.js';
import MultiSchemaFieldTemplate from './templates/MultiSchemaFieldTemplate.js';
import ObjectFieldTemplate from './templates/ObjectFieldTemplate.js';
import TitleFieldTemplate from './templates/TitleFieldTemplate.js';
import UnsupportedFieldTemplate from './templates/UnsupportedFieldTemplate.js';
import WrapIfAdditionalTemplate from './templates/WrapIfAdditionalTemplate.js';
import {
  AddButton,
  ClearButton,
  CopyButton,
  MoveDownButton,
  MoveUpButton,
  RemoveButton,
  SubmitButton,
} from './templates/ButtonTemplates.js';

import CheckboxWidget from './widgets/CheckboxWidget.js';
import CheckboxesWidget from './widgets/CheckboxesWidget.js';
import ComboBoxWidget from './widgets/ComboBoxWidget.js';
import DatePickerWidget from './widgets/DatePickerWidget.js';
import EmailWidget from './widgets/EmailWidget.js';
import FileWidget from './widgets/FileWidget.js';
import MemorableDateWidget from './widgets/MemorableDateWidget.js';
import NativeDateWidget from './widgets/NativeDateWidget.js';
import RadioWidget from './widgets/RadioWidget.js';
import RangeWidget from './widgets/RangeWidget.js';
import SelectWidget from './widgets/SelectWidget.js';
import TextWidget from './widgets/TextWidget.js';
import TextareaWidget from './widgets/TextareaWidget.js';
import TimePickerWidget from './widgets/TimePickerWidget.js';
import URLWidget from './widgets/URLWidget.js';

/** Generates the USWDS theme for the given generics. */
export function generateTheme<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(): ThemeProps<T, S, F> {
  return {
    templates: {
      ArrayFieldItemButtonsTemplate,
      ArrayFieldItemTemplate,
      ArrayFieldTemplate,
      BaseInputTemplate,
      DescriptionFieldTemplate,
      ErrorListTemplate,
      FieldErrorTemplate,
      FieldHelpTemplate,
      FieldTemplate,
      MultiSchemaFieldTemplate,
      ObjectFieldTemplate,
      TitleFieldTemplate,
      UnsupportedFieldTemplate,
      WrapIfAdditionalTemplate,
      ButtonTemplates: {
        AddButton,
        ClearButton,
        CopyButton,
        MoveDownButton,
        MoveUpButton,
        RemoveButton,
        SubmitButton,
      },
    },
    widgets: {
      CheckboxWidget,
      CheckboxesWidget,
      // Opt-in alternative to the select for long lists: ui:widget 'ComboBoxWidget'.
      ComboBoxWidget,
      // Opt-in USWDS date picker (calendar popup): ui:widget 'DatePickerWidget'.
      DatePickerWidget,
      // `format: date` and `ui:widget: 'date'` / `'alt-date'` render the USWDS
      // memorable date; the browser's date input is `NativeDateWidget`.
      DateWidget: MemorableDateWidget,
      AltDateWidget: MemorableDateWidget,
      NativeDateWidget,
      EmailWidget,
      FileWidget,
      RadioWidget,
      RangeWidget,
      SelectWidget,
      TextWidget,
      TextareaWidget,
      // Opt-in USWDS time picker: ui:widget 'TimePickerWidget'.
      TimePickerWidget,
      URLWidget,
    },
  };
}

/** The RJSF theme adapting RJSF rendering to USWDS markup and styling. */
const Theme: ThemeProps = generateTheme();

export default Theme;
