import type { ReactNode } from "react"

type HandoffNoteProps = {
  /** What HelpPermitMe sends to the other system. */
  sends: ReactNode
  /** Who has the application or case once it is sent. */
  nextOwner: ReactNode
  /** What the applicant does next. */
  youDo: ReactNode
}

/**
 * Hand-off summary for applicants (Project Paulie, Corresponding Cathy): what is sent,
 * who has it next, and what the applicant does next. New pattern; proposed for the
 * PIC Design System, which has no applicant hand-off component yet.
 */
export function HandoffNote({ sends, nextOwner, youDo }: HandoffNoteProps) {
  return (
    <section className="handoff-note" aria-label="What happens when you start">
      <dl className="handoff-note__list">
        <div className="handoff-note__row">
          <dt>What we send</dt>
          <dd>{sends}</dd>
        </div>
        <div className="handoff-note__row">
          <dt>Who has it next</dt>
          <dd>{nextOwner}</dd>
        </div>
        <div className="handoff-note__row">
          <dt>What you do next</dt>
          <dd>{youDo}</dd>
        </div>
      </dl>
    </section>
  )
}

export default HandoffNote
