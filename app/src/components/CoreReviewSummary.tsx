import type { ProjectFormData, SimpleProjectField } from "../schema/projectSchema"
import { projectFieldDetails } from "../schema/projectSchema"

const CORE_FIELDS: SimpleProjectField[] = [
  "title",
  "id",
  "sector",
  "lead_agency",
  "participating_agencies",
  "sponsor",
  "description",
  "funding",
  "other"
]

const REQUIRED: ReadonlySet<SimpleProjectField> = new Set<SimpleProjectField>(["title", "lead_agency", "description"])

function labelFor(key: SimpleProjectField) {
  if (key === "id") {
    return "Project Identifier"
  }
  return projectFieldDetails.find((field) => field.key === key)?.title ?? key
}

function isBlank(value: unknown) {
  return value === undefined || value === null || (typeof value === "string" && value.trim().length === 0)
}

/** Review and Submit body for Project Details: bold label, then value; missing required answers in error-dark. */
export function CoreReviewSummary({ data }: { data: ProjectFormData }) {
  const contact = data.sponsor_contact
  const contactParts = [contact?.name, contact?.organization, contact?.email, contact?.phone].filter(
    (part): part is string => typeof part === "string" && part.trim().length > 0
  )

  return (
    <dl className="review-list">
      {CORE_FIELDS.map((key) => {
        const value = data[key]
        const blank = isBlank(value)
        return (
          <div key={key} className="review-list__row">
            <dt className="review-list__label">{labelFor(key)}</dt>
            <dd className={`review-list__value${blank && REQUIRED.has(key) ? " review-list__value--missing" : ""}`}>
              {blank ? (REQUIRED.has(key) ? "Not provided (required)" : "Not provided") : String(value)}
            </dd>
          </div>
        )
      })}
      <div className="review-list__row">
        <dt className="review-list__label">Sponsor Point of Contact</dt>
        <dd className="review-list__value">{contactParts.length ? contactParts.join(" · ") : "Not provided"}</dd>
      </div>
    </dl>
  )
}

export default CoreReviewSummary
