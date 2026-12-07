import { errorId, type FieldErrorProps } from "@rjsf/utils"

/**
 * Field error message following the PIC Design System FormField component: an icon
 * and words, above the control. The rjsf-uswds theme supplies the rest of the field
 * (label, helper text, control) and points the control at this message's id.
 */
export function PicFieldErrorTemplate({ errors = [], fieldPathId }: FieldErrorProps) {
  const messages = errors.filter((message, index, all) => Boolean(message) && all.indexOf(message) === index)
  if (messages.length === 0) {
    return null
  }

  return (
    <p className="usa-error-message pic-field-error" id={errorId(fieldPathId)}>
      <svg className="pic-field-error__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
        />
      </svg>
      <span>{messages.join(" ")}</span>
    </p>
  )
}

export default PicFieldErrorTemplate
