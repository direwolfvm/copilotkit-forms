import { useState } from "react"
import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

import { Modal } from "./Modal"

function Harness({ forced = false }: { forced?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open ? (
        <Modal
          headingId="test-modal-heading"
          heading="Confirm"
          onDismiss={forced ? undefined : () => setOpen(false)}
          closeLabel="Close confirm dialog"
        >
          <button type="button">Inside</button>
        </Modal>
      ) : null}
    </>
  )
}

describe("Modal", () => {
  it("renders the USWDS modal structure, labelled by its heading", () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "Open" }))

    const dialog = screen.getByRole("dialog", { name: "Confirm" })
    expect(dialog.className).toContain("usa-modal-wrapper")
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(dialog.querySelector(".usa-modal-overlay .usa-modal .usa-modal__content .usa-modal__main")).not.toBeNull()
    expect(screen.getByRole("heading", { name: "Confirm" }).className).toContain("usa-modal__heading")
    expect(screen.getByRole("button", { name: "Close confirm dialog" }).className).toContain("usa-modal__close")
  })

  it("moves focus to the dialog, stops the page scrolling, and undoes both on close", () => {
    render(<Harness />)
    const opener = screen.getByRole("button", { name: "Open" })
    opener.focus()
    fireEvent.click(opener)

    expect(document.activeElement?.className).toContain("usa-modal")
    expect(document.body.classList.contains("usa-js-modal--active")).toBe(true)

    fireEvent.keyDown(document, { key: "Escape" })

    expect(screen.queryByRole("dialog")).toBeNull()
    expect(document.activeElement).toBe(opener)
    expect(document.body.classList.contains("usa-js-modal--active")).toBe(false)
  })

  it("closes from the close button and from a click on the overlay, not from a click inside", () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "Open" }))
    fireEvent.click(screen.getByRole("button", { name: "Inside" }))
    expect(screen.queryByRole("dialog")).not.toBeNull()

    fireEvent.click(screen.getByRole("dialog").querySelector(".usa-modal-overlay")!)
    expect(screen.queryByRole("dialog")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Open" }))
    fireEvent.click(screen.getByRole("button", { name: "Close confirm dialog" }))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("has no way out while an action is forced", () => {
    render(<Harness forced />)
    fireEvent.click(screen.getByRole("button", { name: "Open" }))

    const dialog = screen.getByRole("dialog")
    expect(screen.queryByRole("button", { name: /close/i })).toBeNull()
    expect(dialog.querySelector(".usa-modal-overlay")?.getAttribute("data-force-action")).toBe("true")

    fireEvent.keyDown(document, { key: "Escape" })
    fireEvent.click(dialog.querySelector(".usa-modal-overlay")!)
    expect(screen.queryByRole("dialog")).not.toBeNull()
  })
})
