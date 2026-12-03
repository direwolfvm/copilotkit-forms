import type { FieldTemplateProps } from "@rjsf/utils"

/**
 * RJSF field layout following the PIC Design System FormField component:
 * label, helper text, then the required-field message (with an icon) above the control.
 */
export function PicFieldTemplate(props: FieldTemplateProps) {
  const { id, classNames, style, label, help, required, description, children, displayLabel, hidden, rawErrors } =
    props

  if (hidden) {
    return <div className="hidden">{children}</div>
  }

  const messages = (rawErrors ?? []).filter((message, index, all) => all.indexOf(message) === index)
  const hasErrors = messages.length > 0

  return (
    <div className={`${classNames ?? ""}${hasErrors ? " has-error" : ""}`} style={style}>
      {displayLabel && label ? (
        <label htmlFor={id} className="control-label">
          {label}
          {required ? (
            <span className="required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {displayLabel && description ? description : null}
      {hasErrors ? (
        <p className="pic-field-error" id={`${id}__error`}>
          <svg className="pic-field-error__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <path
              fill="currentColor"
              d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
            />
          </svg>
          <span>{messages.join(" ")}</span>
        </p>
      ) : null}
      {children}
      {help}
    </div>
  )
}

export default PicFieldTemplate
