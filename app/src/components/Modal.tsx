import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react"

import { useDialogFocus } from "../hooks/useDialogFocus"

type ModalWidth = "narrow" | "medium" | "wide"

type ModalProps = {
  /** Id for the heading; the dialog is labelled by it. */
  headingId: string
  heading: ReactNode
  /** Short context line shown above the heading. */
  eyebrow?: ReactNode
  /**
   * Called for the close button, the Escape key and a click on the overlay.
   * Leave it out while the person must not leave the dialog (USWDS forced action).
   */
  onDismiss?: () => void
  closeLabel?: string
  width?: ModalWidth
  className?: string
  children: ReactNode
}

/**
 * USWDS modal markup, in the wrapper and overlay structure the USWDS script builds
 * at run time. This app does not load the USWDS script, so the behavior lives here:
 * focus moves to the dialog and stays inside it, Escape and the overlay close it,
 * focus returns to the control that opened it, and the page behind does not scroll.
 * Render it only while the dialog is open.
 */
export function Modal({
  headingId,
  heading,
  eyebrow,
  onDismiss,
  closeLabel = "Close this window",
  width = "medium",
  className,
  children
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  // Focus starts on the dialog itself, as USWDS does, so a long dialog opens at its
  // top instead of scrolling to its first control. A dialog that focuses one of its
  // own fields on open still can.
  useLayoutEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus({ preventScroll: true })
    return () => {
      if (opener && document.contains(opener)) {
        opener.focus()
      }
    }
  }, [])
  useDialogFocus(dialogRef, true, onDismiss)

  // Shift+Tab from the dialog itself would leave it; send focus to its last control.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab" && event.shiftKey && event.target === dialogRef.current) {
      event.preventDefault()
      const controls = dialogRef.current.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])"
      )
      controls[controls.length - 1]?.focus()
    }
  }

  useEffect(() => {
    const { body } = document
    body.classList.add("usa-js-modal--active")
    return () => {
      body.classList.remove("usa-js-modal--active")
    }
  }, [])

  const forced = !onDismiss
  const classes = ["usa-modal", "usa-modal--lg", "app-modal", `app-modal--${width}`, className]
    .filter(Boolean)
    .join(" ")

  return (
    <div
      className="usa-modal-wrapper is-visible"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
    >
      <div
        className="usa-modal-overlay"
        data-force-action={forced ? "true" : undefined}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onDismiss?.()
          }
        }}
      >
        <div className={classes} ref={dialogRef} tabIndex={-1} onKeyDown={handleKeyDown}>
          <div className="usa-modal__content">
            <div className="usa-modal__main">
              {eyebrow ? <p className="app-modal__eyebrow">{eyebrow}</p> : null}
              <h2 className="usa-modal__heading" id={headingId}>
                {heading}
              </h2>
              {children}
            </div>
            {onDismiss ? (
              <button
                type="button"
                className="usa-button usa-modal__close"
                aria-label={closeLabel}
                onClick={onDismiss}
              >
                <svg
                  className="usa-icon"
                  aria-hidden="true"
                  focusable="false"
                  role="img"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="currentColor"
                    d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
                  />
                </svg>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Modal
