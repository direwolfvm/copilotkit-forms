import { useEffect, useRef, type RefObject } from "react"

const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Keeps keyboard focus inside an open dialog, closes it on Escape (when onEscape is given),
 * and returns focus to the element that opened it. PIC Design System Modal rule.
 */
export function useDialogFocus(
  dialogRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  onEscape?: () => void
) {
  // Kept in a ref so a new callback on each render does not reset focus.
  const onEscapeRef = useRef(onEscape)
  useEffect(() => {
    onEscapeRef.current = onEscape
  }, [onEscape])

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") {
      return
    }

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusables = () =>
      dialogRef.current
        ? Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true"
          )
        : []

    const frame = requestAnimationFrame(() => {
      const dialog = dialogRef.current
      if (dialog && !dialog.contains(document.activeElement)) {
        const first = focusables()[0]
        if (first) {
          first.focus()
        } else {
          dialog.setAttribute("tabindex", "-1")
          dialog.focus()
        }
      }
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      const escape = onEscapeRef.current
      if (event.key === "Escape" && escape) {
        event.preventDefault()
        escape()
        return
      }
      if (event.key !== "Tab") {
        return
      }
      const items = focusables()
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener("keydown", handleKeyDown)
      if (opener && document.contains(opener)) {
        opener.focus()
      }
    }
  }, [dialogRef, isOpen])
}

export default useDialogFocus
