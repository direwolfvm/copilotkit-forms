import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { StepSideNav } from "./StepSideNav"

const groups = [
  {
    id: "setup",
    title: "PROJECT SETUP",
    steps: [
      { id: "overview", label: "Project Overview", done: true },
      { id: "details", label: "Project Details", done: false, missing: true }
    ]
  },
  { id: "submit", title: "SUBMIT", steps: [{ id: "review", label: "Review and Submit", done: false }] }
]

describe("StepSideNav", () => {
  it("marks the current step and states in words, and lets people jump to any step", async () => {
    const onSelect = vi.fn()
    render(<StepSideNav groups={groups} activeStepId="overview" onSelect={onSelect} />)

    expect(screen.getByRole("button", { name: /Project Overview/ })).toHaveAttribute("aria-current", "step")
    expect(screen.getByRole("button", { name: /Project Details/ })).toHaveTextContent("Required fields missing")
    expect(screen.getByText("Step 1 of 2")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: /Review and Submit/ }))
    expect(onSelect).toHaveBeenCalledWith("review")
  })

  it("collapses a group from its header", async () => {
    render(<StepSideNav groups={groups} activeStepId="overview" onSelect={() => {}} />)
    const header = screen.getByRole("button", { name: /SUBMIT/ })
    expect(header).toHaveAttribute("aria-expanded", "true")
    await userEvent.click(header)
    expect(header).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("button", { name: /Review and Submit/ })).toBeNull()
  })
})
