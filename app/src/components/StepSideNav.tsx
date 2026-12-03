import { useState } from "react"

export type StepState = "current" | "done" | "missing" | "not-started"

export type StepNavItem = {
  id: string
  label: string
  done: boolean
  missing?: boolean
}

export type StepNavGroup = {
  id: string
  title: string
  steps: StepNavItem[]
}

type StepSideNavProps = {
  groups: StepNavGroup[]
  activeStepId: string
  onSelect: (stepId: string) => void
  ariaLabel?: string
}

function stateFor(step: StepNavItem, activeStepId: string): StepState {
  if (step.id === activeStepId) {
    return "current"
  }
  if (step.missing) {
    return "missing"
  }
  return step.done ? "done" : "not-started"
}

function DoneIcon() {
  return (
    <svg className="step-nav__icon step-nav__icon--done" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path d="M10 15.6 6.4 12 5 13.4l5 5 9-9L17.6 8z" fill="var(--pic-white, #fff)" />
    </svg>
  )
}

function MissingIcon() {
  return (
    <svg className="step-nav__icon step-nav__icon--missing" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
      />
    </svg>
  )
}

/**
 * PIC Design System SideNav: one card per process, a header that collapses the list,
 * and done / current / missing states shown with an icon and words, not colour alone.
 */
export function StepSideNav({ groups, activeStepId, onSelect, ariaLabel = "Project steps" }: StepSideNavProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  return (
    <nav className="step-nav" aria-label={ariaLabel} data-tour-id="portal-steps"
      data-tour-title="Move between steps"
      data-tour-intro="Each part of your project has its own step. Jump to any step at any time; a tick shows the steps that are complete.">
      {groups.map((group) => {
        const index = group.steps.findIndex((step) => step.id === activeStepId)
        const isCurrentGroup = index >= 0
        const isCollapsed = collapsed[group.id] ?? false
        const listId = `step-nav-list-${group.id}`
        return (
          <div key={group.id} className={`step-nav__group${isCurrentGroup ? " step-nav__group--current" : ""}`}>
            <button
              type="button"
              className="step-nav__header"
              aria-expanded={!isCollapsed}
              aria-controls={listId}
              onClick={() => setCollapsed((previous) => ({ ...previous, [group.id]: !isCollapsed }))}
            >
              <span className="step-nav__eyebrow">{group.title}</span>
              <span className="step-nav__position">
                {isCurrentGroup
                  ? `Step ${index + 1} of ${group.steps.length}`
                  : `${group.steps.filter((step) => step.done).length} of ${group.steps.length} complete`}
              </span>
            </button>
            {isCollapsed ? null : (
              <ol className="step-nav__list" id={listId}>
                {group.steps.map((step) => {
                  const state = stateFor(step, activeStepId)
                  return (
                    <li key={step.id} className={`step-nav__item step-nav__item--${state}`}>
                      <button
                        type="button"
                        className="step-nav__link"
                        aria-current={state === "current" ? "step" : undefined}
                        onClick={() => onSelect(step.id)}
                      >
                        <span className="step-nav__label">{step.label}</span>
                        {step.missing && state !== "current" ? (
                          <>
                            <MissingIcon />
                            <span className="visually-hidden">Required fields missing</span>
                          </>
                        ) : step.done ? (
                          <>
                            <DoneIcon />
                            <span className="visually-hidden">Complete</span>
                          </>
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        )
      })}
    </nav>
  )
}

export default StepSideNav
