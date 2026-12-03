import { useState, type ReactNode } from "react"

export type ReviewSection = {
  id: string
  title: string
  content: ReactNode
  missing?: boolean
}

/**
 * PIC Design System Accordion for Review and Submit: one section per step, in navigation
 * order, the first one open, more than one can be open, state never shown by colour alone.
 */
export function ReviewAccordion({ sections }: { sections: ReviewSection[] }) {
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    sections.length ? { [sections[0].id]: true } : {}
  )

  return (
    <div className="review-accordion">
      {sections.map((section) => {
        const isOpen = open[section.id] ?? false
        const bodyId = `review-section-${section.id}`
        return (
          <div key={section.id} className="review-accordion__item">
            <h3 className="review-accordion__heading">
              <button
                type="button"
                className="review-accordion__button"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => setOpen((previous) => ({ ...previous, [section.id]: !isOpen }))}
              >
                <span>{section.title}</span>
                {section.missing ? <span className="review-accordion__flag">Required fields missing</span> : null}
                <span className="review-accordion__sign" aria-hidden="true">
                  {isOpen ? "−" : "+"}
                </span>
              </button>
            </h3>
            <div id={bodyId} className="review-accordion__body" hidden={!isOpen}>
              {section.content}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default ReviewAccordion
