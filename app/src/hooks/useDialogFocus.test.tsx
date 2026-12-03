import { useRef, useState } from "react"
import { describe, expect, it } from "vitest"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useDialogFocus } from "./useDialogFocus"

function Dialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useDialogFocus(ref, true, onClose)
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Example">
      <button type="button">First</button>
      <button type="button" onClick={onClose}>
        Last
      </button>
    </div>
  )
}

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open ? <Dialog onClose={() => setOpen(false)} /> : null}
    </div>
  )
}

const nextFrame = () => act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))))

describe("useDialogFocus", () => {
  it("moves focus in, keeps Tab inside, closes on Escape and returns focus", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole("button", { name: "Open" })
    await user.click(opener)
    await nextFrame()
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus()

    await user.tab()
    expect(screen.getByRole("button", { name: "Last" })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole("button", { name: "Last" })).toHaveFocus()

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(opener).toHaveFocus()
  })
})
