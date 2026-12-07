import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import type { ChangeEvent, FormEvent, ReactNode } from "react"
import { Form } from "./vendor/rjsf-uswds"
import "./vendor/rjsf-uswds/styles.css"
import type { IChangeEvent } from "@rjsf/core"
import { customizeValidator } from "@rjsf/validator-ajv8"
import { transformProjectFormErrors } from "./utils/formErrors"
import { PicFieldErrorTemplate } from "./components/PicFieldErrorTemplate"
import { StepSideNav, type StepNavGroup } from "./components/StepSideNav"
import { ReviewAccordion } from "./components/ReviewAccordion"
import { CoreReviewSummary } from "./components/CoreReviewSummary"
import introJs from "intro.js"
import "intro.js/introjs.css"
import {
  CopilotKit,
  useCopilotAction,
  useCopilotReadable
} from "@copilotkit/react-core"
import {
  CopilotSidebar,
  RenderSuggestion,
  type RenderSuggestionsListProps,
  useChatContext
} from "@copilotkit/react-ui"
import "@copilotkit/react-ui/styles.css"
import "./copilot-overrides.css"

import type { ProjectFormData, ProjectContact, SimpleProjectField } from "./schema/projectSchema"
import {
  createEmptyProjectData,
  formatProjectSummary,
  isNumericProjectField,
  projectFieldDetails,
  projectSchema,
  projectUiSchema
} from "./schema/projectSchema"
import { ProjectSummary } from "./components/ProjectSummary"
import {
  PermittingChecklistSection,
  type ManualChecklistItemInput,
  type PermittingChecklistItem
} from "./components/PermittingChecklistSection"
import { ProcessInformationDetails } from "./components/ProcessInformationDetails"
import { CollapsibleCard, type CollapsibleCardStatus } from "./components/CollapsibleCard"
import "./App.css"
import { getRuntimeUrl } from "./runtimeConfig"
import { useCopilotRuntimeSelection } from "./copilotRuntimeContext"
import {
  FWS_ESA_CONSULTATION_PERMIT_ID,
  SECTION106_REVIEW_PERMIT_ID,
  findPermitByLabel,
  getPermitInfoUrl,
  getPermitById,
  getPermitOptions
} from "./utils/permitInventory"
import {
  ProjectPersistenceError,
  saveProjectSnapshot,
  submitDecisionPayload,
  evaluatePreScreeningData,
  loadProjectPortalState,
  loadSupportingDocumentsForProcess,
  loadProcessInformation,
  resolvePreScreeningProcessModelId,
  type ProcessInformation,
  type LoadedPermittingChecklistItem,
  type PortalProgressState,
  type ProjectReportSummary,
  type SupportingDocumentSummary,
  uploadSupportingDocument,
  saveProjectReportDocument
} from "./utils/projectPersistence"
import { GeospatialResultsPanel, LocationSection } from "./components/LocationSection"
import { NepaReviewSection } from "./components/NepaReviewSection"
import type { GeospatialResultsState } from "./types/geospatial"
import {
  DEFAULT_BUFFER_MILES,
  formatGeospatialResultsSummary,
  prepareGeospatialPayload,
  summarizeIpac,
  summarizeNepassist
} from "./utils/geospatial"
import { majorPermits } from "./utils/majorPermits"
import type { GeometrySource, ProjectGisUpload, UploadedGisFile } from "./types/gis"
import { createProjectReportPdf } from "./utils/projectReportPdf"
import { isAutoPopulatedChecklistItem } from "./utils/projectStatus"
import { useDialogFocus } from "./hooks/useDialogFocus"

// Typed to the project form so RJSF 6 accepts it on Form<ProjectFormData>.
const projectValidator = customizeValidator<ProjectFormData>()

const CUSTOM_ADK_PROXY_URL = "/api/custom-adk/agent"
const MAJOR_PERMIT_SUMMARIES = majorPermits.map(
  (permit) => `${permit.title}: ${permit.description}`
)

const COPILOT_READABLE_MAX_CHARS = 2000
const COPILOT_PERMIT_INVENTORY_MAX_ITEMS = 40

function limitCopilotReadableText(text: string, label: string): string {
  if (text.length <= COPILOT_READABLE_MAX_CHARS) {
    return text
  }
  return `${text.slice(0, COPILOT_READABLE_MAX_CHARS)}\n\n[${label} truncated for Copilot context]`
}

const ROW_AUTHORIZATION_LABEL = "Right of Way Authorization"
// Checklists saved before the SF-299 transition still carry the old label; keep matching it.
const LEGACY_BASIC_PERMIT_LABEL = "Basic Permit"
// The route is unchanged so links persisted with saved checklists keep working.
const ROW_AUTHORIZATION_LINK = { href: "/permits/basic", label: "Start this permit." }
const ROW_AUTHORIZATION_PROJECT_PARAM = "projectId"
const ROW_AUTHORIZATION_CHECKLIST_KEY = toChecklistKey(ROW_AUTHORIZATION_LABEL)
const ROW_AUTHORIZATION_CHECKLIST_KEYS = new Set([
  ROW_AUTHORIZATION_CHECKLIST_KEY,
  toChecklistKey(`${ROW_AUTHORIZATION_LABEL} (SF-299)`),
  toChecklistKey(LEGACY_BASIC_PERMIT_LABEL)
])

function isRowAuthorizationChecklistKey(key: string): boolean {
  return ROW_AUTHORIZATION_CHECKLIST_KEYS.has(key)
}

const IPAC_CONSULTATION_LINK = { href: "/permits/ipac-consultation", label: "Start this permit." }
const IPAC_CONSULTATION_PROJECT_PARAM = "projectId"

const COMPLEX_REVIEW_LABEL = "Complex Review"
const COMPLEX_REVIEW_LINK = { href: "/reviews/complex", label: "Start this review." }
const COMPLEX_REVIEW_PROJECT_PARAM = "projectId"
const COMPLEX_REVIEW_CHECKLIST_KEY = toChecklistKey(COMPLEX_REVIEW_LABEL)

// NHPA Section 106 review via the Section 106 Case Manager — a demonstration system, so
// the link carries an explicit DEMO marker everywhere it appears.
const SECTION106_LABEL = "NHPA Section 106 Review (Demo)"
const SECTION106_LINK = { href: "/reviews/section-106", label: "Start this permit — DEMO" }
const SECTION106_PROJECT_PARAM = "projectId"
const SECTION106_CHECKLIST_KEY = toChecklistKey(SECTION106_LABEL)

// Matches our workflow label plus permit-inventory phrasings ("Section 106 Review",
// "National Historic Preservation Act Section 106 Consultation", …).
function isSection106ChecklistKey(key: string, permitId?: string): boolean {
  if (permitId === SECTION106_REVIEW_PERMIT_ID) {
    return true
  }
  return key.includes("section 106")
}

function isIpacConsultationChecklistKey(key: string, permitId?: string) {
  if (permitId === FWS_ESA_CONSULTATION_PERMIT_ID) {
    return true
  }
  if (key.includes("noaa") || key.includes("nmfs")) {
    return false
  }

  return (
    key.includes("endangered species act consultation") ||
    key.includes("endangered species act section 7 consultation") ||
    key.includes("endangered species consultation") ||
    key.includes("esa section 7 consultation") ||
    key.includes("fws esa consultation")
  )
}

function getChecklistIntegrationLink(
  label: string,
  permitId?: string
): PermittingChecklistItem["link"] | undefined {
  const key = toChecklistKey(label)
  if (isRowAuthorizationChecklistKey(key)) {
    return ROW_AUTHORIZATION_LINK
  }
  if (key === COMPLEX_REVIEW_CHECKLIST_KEY) {
    return COMPLEX_REVIEW_LINK
  }
  if (isSection106ChecklistKey(key, permitId)) {
    return SECTION106_LINK
  }
  if (isIpacConsultationChecklistKey(key, permitId)) {
    return IPAC_CONSULTATION_LINK
  }
  return undefined
}

const SUPPORTED_DOCUMENT_EXTENSIONS = ["pdf", "docx", "jpg", "jpeg", "png"] as const
const SUPPORTED_DOCUMENT_ACCEPT = [
  "application/pdf",
  ".pdf",
  ".docx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  ".jpg",
  ".jpeg",
  "image/png",
  ".png"
].join(",")

const SUPPORTED_DOCUMENT_EXTENSION_SET = new Set<SupportedDocumentExtension>(
  SUPPORTED_DOCUMENT_EXTENSIONS
)

const PORTAL_TOUR_STORAGE_KEY = "portalSiteTourComplete"
type SponsorContactFieldKey = keyof ProjectContact
type CopilotProjectFieldTarget = SimpleProjectField | `sponsor_contact.${SponsorContactFieldKey}`

const COPILOT_PROJECT_FIELD_ALIASES: Record<string, CopilotProjectFieldTarget> = {
  project_identifier: "id",
  project_id: "id",
  project_title: "title",
  project_name: "title",
  summary: "description",
  project_summary: "description",
  project_narrative: "description",
  narrative: "description",
  leadagency: "lead_agency",
  lead_agency_name: "lead_agency",
  leadAgency: "lead_agency",
  participating_agency: "participating_agencies",
  participating_agency_names: "participating_agencies",
  cooperating_agencies: "participating_agencies",
  sponsor_name: "sponsor",
  sponsor_org: "sponsor",
  applicant_name: "sponsor",
  funding_summary: "funding",
  location: "location_text",
  project_location: "location_text",
  location_description: "location_text",
  latitude: "location_lat",
  lat: "location_lat",
  longitude: "location_lon",
  lon: "location_lon",
  lng: "location_lon",
  geojson: "location_object",
  geometry: "location_object",
  categorical_exclusion: "nepa_categorical_exclusion_code",
  categorical_exclusion_code: "nepa_categorical_exclusion_code",
  conformance_conditions: "nepa_conformance_conditions",
  extraordinary_circumstances: "nepa_extraordinary_circumstances",
  environmental_narrative: "nepa_extraordinary_circumstances",
  notes: "other",
  sponsor_contact_name: "sponsor_contact.name",
  contact_name: "sponsor_contact.name",
  sponsor_contact_organization: "sponsor_contact.organization",
  contact_organization: "sponsor_contact.organization",
  sponsor_contact_email: "sponsor_contact.email",
  contact_email: "sponsor_contact.email",
  sponsor_contact_phone: "sponsor_contact.phone",
  contact_phone: "sponsor_contact.phone"
}

function normalizeCopilotProjectFieldTarget(rawKey: string): CopilotProjectFieldTarget | undefined {
  const trimmed = rawKey.trim()
  if (!trimmed) {
    return undefined
  }
  const normalized = trimmed
    .replace(/\s+/g, "_")
    .replace(/-/g, "_")
    .replace(/\./g, "_")
  const aliasTarget = COPILOT_PROJECT_FIELD_ALIASES[normalized]
  if (aliasTarget) {
    return aliasTarget
  }
  if (normalized.startsWith("sponsor_contact_")) {
    const suffix = normalized.slice("sponsor_contact_".length) as SponsorContactFieldKey
    if (suffix === "name" || suffix === "organization" || suffix === "email" || suffix === "phone") {
      return `sponsor_contact.${suffix}`
    }
  }
  return trimmed as CopilotProjectFieldTarget
}

type SupportedDocumentExtension = (typeof SUPPORTED_DOCUMENT_EXTENSIONS)[number]
type DocumentUploadStatus = { type: "success" | "error"; message: string }
type DocumentUploadInput = { title: string; file: File }

const CORE_PROJECT_DATA_FIELDS: SimpleProjectField[] = [
  "id",
  "title",
  "description",
  "sector",
  "lead_agency",
  "participating_agencies",
  "sponsor",
  "funding",
  "other"
]

function extractFileExtension(fileName: string): SupportedDocumentExtension | undefined {
  if (typeof fileName !== "string") {
    return undefined
  }
  const trimmed = fileName.trim()
  const match = /\.([a-z0-9]+)$/i.exec(trimmed)
  if (!match) {
    return undefined
  }
  const extension = match[1].toLowerCase()
  return SUPPORTED_DOCUMENT_EXTENSION_SET.has(extension as SupportedDocumentExtension)
    ? (extension as SupportedDocumentExtension)
    : undefined
}

type LocationFieldKey = "location_text" | "location_lat" | "location_lon" | "location_object"
type LocationFieldUpdates =
  Partial<Pick<ProjectFormData, LocationFieldKey>> & {
    arcgisJson?: string
    geometrySource?: GeometrySource
    uploadedFile?: UploadedGisFile | null
  }
type NepaFieldKey =
  | "nepa_categorical_exclusion_code"
  | "nepa_conformance_conditions"
  | "nepa_extraordinary_circumstances"

function generateChecklistItemId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `item-${Math.random().toString(36).slice(2, 11)}`
}

function normalizeChecklistLabel(label: string) {
  return label.trim().replace(/\s+/g, " ")
}

function createRowAuthorizationChecklistItem(): PermittingChecklistItem {
  return {
    id: generateChecklistItemId(),
    label: ROW_AUTHORIZATION_LABEL,
    completed: false,
    source: "seed",
    link: ROW_AUTHORIZATION_LINK
  }
}

function createComplexReviewChecklistItem(): PermittingChecklistItem {
  return {
    id: generateChecklistItemId(),
    label: COMPLEX_REVIEW_LABEL,
    completed: false,
    source: "seed",
    link: COMPLEX_REVIEW_LINK
  }
}

function createSection106ChecklistItem(): PermittingChecklistItem {
  return {
    id: generateChecklistItemId(),
    label: SECTION106_LABEL,
    completed: false,
    source: "seed",
    link: SECTION106_LINK
  }
}

function appendProjectIdToPermitLink(link: PermittingChecklistItem["link"], projectId?: string) {
  if (!link || !projectId) {
    return link
  }
  const routeParams: Array<{ href: string; param: string }> = [
    { href: ROW_AUTHORIZATION_LINK.href, param: ROW_AUTHORIZATION_PROJECT_PARAM },
    { href: COMPLEX_REVIEW_LINK.href, param: COMPLEX_REVIEW_PROJECT_PARAM },
    { href: SECTION106_LINK.href, param: SECTION106_PROJECT_PARAM },
    { href: IPAC_CONSULTATION_LINK.href, param: IPAC_CONSULTATION_PROJECT_PARAM }
  ]

  for (const routeParam of routeParams) {
    if (!link.href.startsWith(routeParam.href)) {
      continue
    }
    if (link.href.includes(`${routeParam.param}=`)) {
      return link
    }
    const separator = link.href.includes("?") ? "&" : "?"
    return {
      ...link,
      href: `${link.href}${separator}${routeParam.param}=${encodeURIComponent(projectId)}`
    }
  }
  return link
}

function createDefaultPermittingChecklist(): PermittingChecklistItem[] {
  return [
    createRowAuthorizationChecklistItem(),
    createComplexReviewChecklistItem(),
    createSection106ChecklistItem()
  ]
}

function toChecklistKey(label: string) {
  return normalizeChecklistLabel(label).toLowerCase()
}

function ensureDefaultChecklistItems(items: PermittingChecklistItem[]): PermittingChecklistItem[] {
  let hasRowAuthorization = false
  let hasComplexReview = false
  let hasSection106 = false
  let updated = false

  const next = items.map((item) => {
    const key = toChecklistKey(item.label)
    if (isRowAuthorizationChecklistKey(key)) {
      hasRowAuthorization = true
      const needsRelabel = key !== ROW_AUTHORIZATION_CHECKLIST_KEY
      if (needsRelabel || !item.link) {
        updated = true
        return {
          ...item,
          label: needsRelabel ? ROW_AUTHORIZATION_LABEL : item.label,
          link: item.link ?? ROW_AUTHORIZATION_LINK
        }
      }
    }
    if (key === COMPLEX_REVIEW_CHECKLIST_KEY) {
      hasComplexReview = true
      if (!item.link) {
        updated = true
        return { ...item, link: COMPLEX_REVIEW_LINK }
      }
    }
    if (isSection106ChecklistKey(key)) {
      hasSection106 = true
      const needsRelabel = key !== SECTION106_CHECKLIST_KEY
      if (needsRelabel || !item.link) {
        updated = true
        return {
          ...item,
          label: needsRelabel ? SECTION106_LABEL : item.label,
          link: item.link ?? SECTION106_LINK
        }
      }
    }
    if (isIpacConsultationChecklistKey(key) && !item.link) {
      updated = true
      return { ...item, link: IPAC_CONSULTATION_LINK }
    }
    return item
  })

  const toAdd: PermittingChecklistItem[] = []
  if (!hasRowAuthorization) {
    toAdd.push(createRowAuthorizationChecklistItem())
  }
  if (!hasComplexReview) {
    toAdd.push(createComplexReviewChecklistItem())
  }
  if (!hasSection106) {
    toAdd.push(createSection106ChecklistItem())
  }

  if (toAdd.length > 0) {
    return [...next, ...toAdd]
  }

  return updated ? next : items
}

type ChecklistUpsertInput = {
  label: string
  completed?: boolean
  notes?: string
  source?: PermittingChecklistItem["source"]
  permitId?: string
}

type DecisionSubmitState = {
  status: "idle" | "saving" | "success" | "error"
  message?: string
  action?: "save" | "submit"
}

const MIN_PROJECT_IDENTIFIER = 10_000_000
const MAX_PROJECT_IDENTIFIER = 99_999_999

function generateRandomProjectIdentifier() {
  const cryptoObject = typeof globalThis !== "undefined" ? globalThis.crypto : undefined
  const range = MAX_PROJECT_IDENTIFIER - MIN_PROJECT_IDENTIFIER + 1
  if (cryptoObject && typeof cryptoObject.getRandomValues === "function") {
    const values = cryptoObject.getRandomValues(new Uint32Array(1))
    const randomNumber = values[0] % range
    return (MIN_PROJECT_IDENTIFIER + randomNumber).toString()
  }
  const randomNumber = Math.floor(Math.random() * range)
  return (MIN_PROJECT_IDENTIFIER + randomNumber).toString()
}

function normalizeProjectIdentifier(id?: string) {
  if (id && /^\d{8}$/.test(id)) {
    return id
  }
  return generateRandomProjectIdentifier()
}

function applyGeneratedProjectId(base: ProjectFormData, previousId?: string): ProjectFormData {
  const next: ProjectFormData = { ...base }
  next.id = normalizeProjectIdentifier(next.id ?? previousId)
  return next
}

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === "function") {
    return structuredClone(value)
  }
  return JSON.parse(JSON.stringify(value)) as T
}

function createInitialGeospatialResults(): GeospatialResultsState {
  return {
    environmentalMap: { status: "idle" },
    nepassist: { status: "idle" },
    ipac: { status: "idle" },
    messages: []
  }
}

function createInitialPortalProgress(): PortalProgressState {
  return {
    projectSnapshot: {},
    preScreening: {
      hasDecisionPayloads: false
    }
  }
}

type PersistedProjectFormState = {
  formData: ProjectFormData
  lastSaved?: string
  geospatialResults: GeospatialResultsState
  permittingChecklist: PermittingChecklistItem[]
  hasSavedSnapshot: boolean
  gisUpload: ProjectGisUpload
  portalProgress: PortalProgressState
  preScreeningProcessId?: number
  projectReport?: ProjectReportSummary
  supportingDocuments: SupportingDocumentSummary[]
}

let persistedProjectFormState: PersistedProjectFormState | undefined

type ProcessInformationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; info: ProcessInformation }
  | { status: "error"; message: string }
type ProgressStatus = "not-started" | "in-progress" | "complete"

type IntroStep = { element: HTMLElement; title?: string; intro: string }

const PROGRESS_STATUS_LABELS: Record<ProgressStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  complete: "Complete"
}

function formatProgressDate(iso?: string): string | undefined {
  if (!iso) {
    return undefined
  }
  const timestamp = Date.parse(iso)
  if (Number.isNaN(timestamp)) {
    return undefined
  }
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  })
}

type PortalProgressIndicatorProps = {
  progress: PortalProgressState
  coreProjectDataStarted: boolean
  coreProjectDataComplete: boolean
  locationEstablished: boolean
  permittingChecklistCreated: boolean
  environmentalReviewComplete: boolean
}

function PortalProgressIndicator({
  progress,
  coreProjectDataStarted,
  coreProjectDataComplete,
  locationEstablished,
  permittingChecklistCreated,
  environmentalReviewComplete
}: PortalProgressIndicatorProps) {
  const projectSnapshotStatus: ProgressStatus = coreProjectDataComplete
    ? "complete"
    : coreProjectDataStarted
      ? "in-progress"
      : "not-started"
  const projectSnapshotDate = formatProgressDate(progress.projectSnapshot.initiatedAt)
  const projectSnapshotDetail = coreProjectDataComplete
    ? "Core project data is complete."
    : "Complete the required core project data fields."
  const projectSnapshotTimestamp = projectSnapshotDate
    ? `Initiated ${projectSnapshotDate}`
    : undefined

  const preScreening = progress.preScreening
  const preScreeningCriteria = [
    { label: "Location established", complete: locationEstablished },
    { label: "Permitting Checklist Created", complete: permittingChecklistCreated },
    { label: "Environmental Review Information", complete: environmentalReviewComplete }
  ]
  const completedPreScreeningCriteria = preScreeningCriteria.filter((criterion) => criterion.complete).length
  const preScreeningStatus: ProgressStatus =
    completedPreScreeningCriteria === 0
      ? "not-started"
      : completedPreScreeningCriteria === preScreeningCriteria.length
        ? "complete"
        : "in-progress"

  const hasPreScreeningActivity =
    preScreening.hasDecisionPayloads ||
    typeof preScreening.initiatedAt === "string" ||
    typeof preScreening.completedAt === "string"

  const lastActivityTimestamp =
    preScreening.lastActivityAt ?? preScreening.completedAt ?? preScreening.initiatedAt
  const lastActivityDate = formatProgressDate(lastActivityTimestamp)

  const preScreeningDetail = (() => {
    if (preScreening.completedAt) {
      return lastActivityDate
        ? `Pre-screening submitted ${lastActivityDate}.`
        : "Pre-screening submitted."
    }
    if (preScreeningStatus === "in-progress") {
      return `${completedPreScreeningCriteria} of ${preScreeningCriteria.length} criteria complete.`
    }
    if (preScreeningStatus === "complete") {
      return "All pre-screening criteria are complete."
    }
    return "Pre-screening has not started."
  })()

  let showCaution = false
  let cautionMessage: string | undefined
  if (preScreeningStatus !== "complete" && hasPreScreeningActivity && lastActivityTimestamp) {
    const parsedTimestamp = Date.parse(lastActivityTimestamp)
    if (!Number.isNaN(parsedTimestamp)) {
      const oneWeekInMs = 7 * 24 * 60 * 60 * 1000
      if (Date.now() - parsedTimestamp > oneWeekInMs) {
        showCaution = true
        cautionMessage = lastActivityDate
          ? `No activity since ${lastActivityDate}.`
          : "No pre-screening activity recorded in the last week."
      }
    }
  }

  return (
    <section
      className="portal-progress"
      aria-label="Project progress"
      data-tour-id="portal-progress"
      data-tour-title="Follow the workflow"
      data-tour-intro="These status cards reflect whether you've saved a project snapshot and advanced pre-screening steps."
    >
      <ProgressPanel
        name="Core Project Data"
        status={projectSnapshotStatus}
        detail={projectSnapshotDetail}
        timestampLabel={projectSnapshotTimestamp}
        criteria={[{ label: "Core Project Data complete", complete: coreProjectDataComplete }]}
      />
      <ProgressPanel
        name="Pre-Screening Process"
        status={preScreeningStatus}
        detail={preScreeningDetail}
        criteria={preScreeningCriteria}
        caution={showCaution}
        cautionMessage={cautionMessage}
      />
    </section>
  )
}

function formatDocumentTimestamp(iso?: string): string | undefined {
  if (!iso) {
    return undefined
  }
  const timestamp = Date.parse(iso)
  if (Number.isNaN(timestamp)) {
    return undefined
  }
  return new Date(timestamp).toLocaleString()
}

function formatFileSize(bytes?: number): string | undefined {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) {
    return undefined
  }
  const units = ["B", "KB", "MB", "GB", "TB"]
  let value = bytes
  let unitIndex = 0

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }

  const formatted = value >= 10 || unitIndex === 0 ? Math.round(value).toString() : value.toFixed(1)
  return `${formatted} ${units[unitIndex]}`
}

interface DocumentUploadModalProps {
  isOpen: boolean
  onDismiss: () => void
  onSubmit: (input: DocumentUploadInput) => Promise<void>
}

function DocumentUploadModal({ isOpen, onDismiss, onSubmit }: DocumentUploadModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, isOpen)
  const titleInputRef = useRef<HTMLInputElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [title, setTitle] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [error, setError] = useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onDismiss()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onDismiss])

  useEffect(() => {
    if (!isOpen) {
      setTitle("")
      setSelectedFile(null)
      setError(undefined)
      setIsSubmitting(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      return
    }

    const { body } = document
    if (body) {
      const previousOverflow = body.style.overflow
      body.style.overflow = "hidden"
      return () => {
        body.style.overflow = previousOverflow
      }
    }
    return undefined
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    requestAnimationFrame(() => {
      titleInputRef.current?.focus()
    })
  }, [isOpen])

  const handleFileChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files && event.target.files.length > 0 ? event.target.files[0] : null
    if (!file) {
      setSelectedFile(null)
      return
    }

    const extension = extractFileExtension(file.name)
    if (!extension) {
      setError("Unsupported file type. Upload a PDF, DOCX, JPG, or PNG file.")
      setSelectedFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      return
    }

    setSelectedFile(file)
    setError(undefined)
  }, [])

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const trimmedTitle = title.trim()

      if (!trimmedTitle) {
        setError("Enter a document title.")
        return
      }

      if (!selectedFile) {
        setError("Choose a file to upload.")
        return
      }

      const extension = extractFileExtension(selectedFile.name)
      if (!extension) {
        setError("Unsupported file type. Upload a PDF, DOCX, JPG, or PNG file.")
        return
      }

      setIsSubmitting(true)
      setError(undefined)

      try {
        await onSubmit({ title: trimmedTitle, file: selectedFile })
        setTitle("")
        setSelectedFile(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
        onDismiss()
      } catch (submissionError) {
        if (submissionError instanceof ProjectPersistenceError) {
          setError(submissionError.message)
        } else if (submissionError instanceof Error) {
          setError(submissionError.message)
        } else {
          setError("Unable to upload document.")
        }
      } finally {
        setIsSubmitting(false)
      }
    },
    [onSubmit, selectedFile, title, onDismiss]
  )

  if (!isOpen) {
    return null
  }

  const selectedFileName = selectedFile?.name ?? ""

  return (
    <div className="document-upload-modal__backdrop" role="presentation" onClick={onDismiss}>
      <div
        className="document-upload-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="document-upload-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="document-upload-modal__header">
          <h2 id="document-upload-modal-title">Upload supporting document</h2>
          <button
            type="button"
            className="document-upload-modal__close"
            onClick={onDismiss}
            aria-label="Close upload dialog"
          >
            ×
          </button>
        </header>
        <form className="document-upload-modal__form" onSubmit={handleSubmit} noValidate>
          <div className="document-upload-modal__field">
            <label htmlFor="document-upload-title">Document title</label>
            <input
              className="usa-input"
              id="document-upload-title"
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={200}
            />
          </div>
          <div className="document-upload-modal__field">
            <label htmlFor="document-upload-file">File</label>
            <input
              className="usa-file-input"
              id="document-upload-file"
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_DOCUMENT_ACCEPT}
              onChange={handleFileChange}
              required
            />
            {selectedFileName ? (
              <p className="document-upload-modal__filename" aria-live="polite">
                Selected file: {selectedFileName}
              </p>
            ) : null}
          </div>
          {error ? (
            <p className="document-upload-modal__error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="document-upload-modal__actions">
            <button
              type="button"
              className="usa-button usa-button--outline secondary"
              onClick={onDismiss}
            >
              Cancel
            </button>
            <button type="submit" className="usa-button primary" disabled={isSubmitting}>
              {isSubmitting ? "Uploading…" : "Upload document"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

type ProgressPanelProps = {
  name: string
  status: ProgressStatus
  detail: string
  timestampLabel?: string
  criteria?: Array<{ label: string; complete: boolean }>
  caution?: boolean
  cautionMessage?: string
}

function ProgressPanel({
  name,
  status,
  detail,
  timestampLabel,
  criteria,
  caution,
  cautionMessage
}: ProgressPanelProps) {
  return (
    <div className={`portal-progress__panel portal-progress__panel--${status}`}>
      <div className="portal-progress__panel-header">
        <h2 className="portal-progress__name">{name}</h2>
      </div>
      <div className={`portal-progress__status portal-progress__status--${status}`}>
        <span className="portal-progress__indicator" aria-hidden="true" />
        <span>{PROGRESS_STATUS_LABELS[status]}</span>
      </div>
      {timestampLabel ? <div className="portal-progress__timestamp">{timestampLabel}</div> : null}
      <p className="portal-progress__detail">{detail}</p>
      {criteria && criteria.length > 0 ? (
        <ul className="portal-progress__criteria" aria-label={`${name} criteria`}>
          {criteria.map((criterion) => (
            <li
              key={criterion.label}
              className={
                criterion.complete
                  ? "portal-progress__criteria-item portal-progress__criteria-item--complete"
                  : "portal-progress__criteria-item"
              }
            >
              <span className="portal-progress__criteria-indicator" aria-hidden="true">
                {criterion.complete ? "✓" : "○"}
              </span>
              <span>{criterion.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {caution && cautionMessage ? (
        <div className="portal-progress__notice" role="note">
          <span className="portal-progress__notice-icon" aria-hidden="true">
            !
          </span>
          <span>{cautionMessage}</span>
        </div>
      ) : null}
    </div>
  )
}

type EditablePane = "core" | "location" | "checklist" | "environment"

type CopilotOpenSyncProps = {
  requestKey: number
}

function CopilotOpenSync({ requestKey }: CopilotOpenSyncProps) {
  const { setOpen } = useChatContext()

  useEffect(() => {
    if (requestKey > 0) {
      setOpen(true)
    }
  }, [requestKey, setOpen])

  return null
}

type ProjectFormWithCopilotProps = {
  showRuntimeWarning: boolean
}


interface ProcessInformationModalProps {
  isOpen: boolean
  state: ProcessInformationState
  onDismiss: () => void
  onRetry: () => void
}

function ProcessInformationModal({
  isOpen,
  state,
  onDismiss,
  onRetry
}: ProcessInformationModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, isOpen)
  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onDismiss()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onDismiss])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const { body } = document
    if (!body) {
      return
    }

    const previousOverflow = body.style.overflow
    body.style.overflow = "hidden"

    return () => {
      body.style.overflow = previousOverflow
    }
  }, [isOpen])

  if (!isOpen) {
    return null
  }

  let content: ReactNode
  if (state.status === "loading" || state.status === "idle") {
    content = (
      <p className="process-info-modal__status" role="status" aria-live="polite">
        Loading process information…
      </p>
    )
  } else if (state.status === "error") {
    content = (
      <div className="process-info-modal__error" role="alert">
        <p>{state.message}</p>
        <div className="process-info-modal__actions">
          <button
            type="button"
            className="usa-button usa-button--outline secondary"
            onClick={onRetry}
          >
            Try again
          </button>
        </div>
      </div>
    )
  } else if (state.status === "success") {
    content = <ProcessInformationDetails info={state.info} />
  } else {
    content = null
  }

  return (
    <div className="process-info-modal__backdrop" role="presentation" onClick={onDismiss}>
      <div
        className="process-info-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="process-info-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="process-info-modal__header">
          <div>
            <p className="process-info-modal__eyebrow">Pre-screening process</p>
            <h2 id="process-info-modal-title">Process information</h2>
          </div>
          <button
            type="button"
            className="process-info-modal__close"
            onClick={onDismiss}
            aria-label="Close process information dialog"
          >
            ×
          </button>
        </header>
        <div className="process-info-modal__body">{content}</div>
      </div>
    </div>
  )
}

function ProjectFormWithCopilot({ showRuntimeWarning }: ProjectFormWithCopilotProps) {
  // Required-field messages appear only after the person tries to save (PIC Design System rule).
  const [hasAttemptedSave, setHasAttemptedSave] = useState(false)
  // Submission blocks only on required project details; the navigation marks them after a submit attempt.
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const { projectId } = useParams<{ projectId?: string }>()
  const isMountedRef = useRef(true)
  const [formData, setFormData] = useState<ProjectFormData>(() => {
    if (!projectId) {
      return createEmptyProjectData()
    }
    return persistedProjectFormState
      ? cloneValue(persistedProjectFormState.formData)
      : createEmptyProjectData()
  })
  const [lastSaved, setLastSaved] = useState<string | undefined>(() =>
    projectId && persistedProjectFormState ? persistedProjectFormState.lastSaved : undefined
  )
  const [geospatialResults, setGeospatialResults] = useState<GeospatialResultsState>(() =>
    projectId && persistedProjectFormState
      ? cloneValue(persistedProjectFormState.geospatialResults)
      : createInitialGeospatialResults()
  )
  const [projectGisUpload, setProjectGisUpload] = useState<ProjectGisUpload>(() =>
    projectId && persistedProjectFormState ? cloneValue(persistedProjectFormState.gisUpload) : {}
  )
  const [permittingChecklist, setPermittingChecklist] = useState<PermittingChecklistItem[]>(() =>
    projectId && persistedProjectFormState
      ? ensureDefaultChecklistItems(cloneValue(persistedProjectFormState.permittingChecklist))
      : createDefaultPermittingChecklist()
  )
  const [preScreeningProcessId, setPreScreeningProcessId] = useState<number | undefined>(() =>
    projectId && persistedProjectFormState ? persistedProjectFormState.preScreeningProcessId : undefined
  )
  const [projectReport, setProjectReport] = useState<ProjectReportSummary | undefined>(() =>
    projectId && persistedProjectFormState ? cloneValue(persistedProjectFormState.projectReport) : undefined
  )
  const [supportingDocuments, setSupportingDocuments] = useState<SupportingDocumentSummary[]>(() =>
    projectId && persistedProjectFormState
      ? cloneValue(persistedProjectFormState.supportingDocuments ?? [])
      : []
  )
  const [processInformationState, setProcessInformationState] = useState<ProcessInformationState>({
    status: "idle"
  })
  const [isProcessModalOpen, setProcessModalOpen] = useState(false)
  const [isDocumentModalOpen, setDocumentModalOpen] = useState(false)
  const [documentUploadStatus, setDocumentUploadStatus] = useState<DocumentUploadStatus | undefined>(
    undefined
  )
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | undefined>(undefined)
  // Auto-save baseline: the serialized form data (per project) that is already persisted.
  const autoSaveBaselineRef = useRef<{ projectId?: string; serialized: string } | null>(null)
  // The last content auto-save attempted — prevents retry loops when a save fails.
  const autoSaveLastAttemptRef = useRef<string | undefined>(undefined)
  const [, setLastEditedPane] = useState<EditablePane | null>(null)
  const [decisionSubmitState, setDecisionSubmitState] = useState<DecisionSubmitState>({ status: "idle" })
  const [hasSavedSnapshot, setHasSavedSnapshot] = useState<boolean>(() =>
    projectId && persistedProjectFormState ? persistedProjectFormState.hasSavedSnapshot : false
  )
  const [portalProgress, setPortalProgress] = useState<PortalProgressState>(() =>
    projectId && persistedProjectFormState
      ? cloneValue(persistedProjectFormState.portalProgress)
      : createInitialPortalProgress()
  )
  const [isGeneratingReport, setIsGeneratingReport] = useState(false)
  const [reportError, setReportError] = useState<string | undefined>(undefined)
  const [activeEditPane, setActiveEditPane] = useState<EditablePane | null>(null)
  const [copilotOpenRequest, setCopilotOpenRequest] = useState(0)
  const permitChecklistItems = useMemo(() => {
    const projectIdValue = typeof formData.id === "string" ? formData.id.trim() : ""
    if (!projectIdValue) {
      return permittingChecklist
    }
    return permittingChecklist.map((item) => ({
      ...item,
      link: appendProjectIdToPermitLink(item.link, projectIdValue)
    }))
  }, [formData.id, permittingChecklist])
  const canUploadDocument =
    typeof preScreeningProcessId === "number" && Number.isFinite(preScreeningProcessId)
  const canGenerateReport = canUploadDocument && hasSavedSnapshot
  const previousProjectIdRef = useRef<string | undefined>(projectId)
  const [projectLoadState, setProjectLoadState] = useState<{
    status: "idle" | "loading" | "error"
    message?: string
  }>({ status: "idle" })
  const hasRowAuthorizationChecklistItem = useMemo(
    () => permittingChecklist.some((item) => isRowAuthorizationChecklistKey(toChecklistKey(item.label))),
    [permittingChecklist]
  )
  const isNewProject = !projectId

  useEffect(() => {
    setActiveEditPane(null)
  }, [projectId])

  const startPortalTour = useCallback(() => {
    if (typeof window === "undefined") {
      return null
    }

    const copilotWrapper =
      document.querySelector<HTMLElement>(".copilotKitWindow") ??
      document.querySelector<HTMLElement>(".copilotKitSidebar")

    if (copilotWrapper) {
      copilotWrapper.dataset.tourId = copilotWrapper.dataset.tourId ?? "portal-copilot"
      copilotWrapper.dataset.tourTitle =
        copilotWrapper.dataset.tourTitle ?? "Work with the Copilot"
      copilotWrapper.dataset.tourIntro =
        copilotWrapper.dataset.tourIntro ??
        "Open the Copilot pane to describe your project conversationally. It can map your notes into the form and checklist."
    }

    const stepSelectors = [
      "[data-tour-id='portal-copilot']",
      "[data-tour-id='portal-progress']",
      "[data-tour-id='portal-summary']",
      "[data-tour-id='portal-location']",
      "[data-tour-id='portal-checklist']",
      "[data-tour-id='portal-nepa']"
    ]

    const steps = stepSelectors.reduce<IntroStep[]>((collectedSteps, selector) => {
      const element = document.querySelector<HTMLElement>(selector)
      if (!element) {
        return collectedSteps
      }
      const intro = element.dataset.tourIntro ?? ""
      if (!intro.trim()) {
        return collectedSteps
      }
      collectedSteps.push({ element, title: element.dataset.tourTitle, intro })
      return collectedSteps
    }, [])

    if (!steps.length) {
      return null
    }

    const intro = introJs()

    intro.setOptions({
      steps,
      showProgress: true,
      showBullets: false,
      disableInteraction: true,
      exitOnOverlayClick: true,
      nextLabel: "Next",
      prevLabel: "Back",
      doneLabel: "Finish",
      tooltipClass: "site-tour__tooltip",
      highlightClass: "site-tour__highlight"
    })

    const markTourComplete = () => {
      localStorage.setItem(PORTAL_TOUR_STORAGE_KEY, "true")
    }

    intro.oncomplete(markTourComplete)
    intro.onexit(markTourComplete)

    intro.start()

    return intro
  }, [])

  // The tour starts only from the "Take a tour" button; it no longer opens on first visit
  // (PIC Design System: guidance is available on request and never interrupts the task).

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const resetPortalState = useCallback(() => {
    persistedProjectFormState = undefined
    setFormData(createEmptyProjectData())
    setLastSaved(undefined)
    setGeospatialResults(createInitialGeospatialResults())
    setPermittingChecklist(createDefaultPermittingChecklist())
    setSaveError(undefined)
    setIsSaving(false)
    setDecisionSubmitState({ status: "idle" })
    setHasSavedSnapshot(false)
    setProjectGisUpload({})
    setPortalProgress(createInitialPortalProgress())
    setPreScreeningProcessId(undefined)
    setDocumentModalOpen(false)
    setDocumentUploadStatus(undefined)
    setProjectReport(undefined)
    setSupportingDocuments([])
    setIsGeneratingReport(false)
    setReportError(undefined)
  }, [
    setFormData,
    setLastSaved,
    setGeospatialResults,
    setPermittingChecklist,
    setSaveError,
    setIsSaving,
    setDecisionSubmitState,
    setHasSavedSnapshot,
    setProjectGisUpload,
    setPortalProgress,
    setPreScreeningProcessId,
    setDocumentModalOpen,
    setDocumentUploadStatus,
    setProjectReport,
    setSupportingDocuments,
    setIsGeneratingReport,
    setReportError
  ])

  useEffect(() => {
    if (!projectId) {
      if (previousProjectIdRef.current !== projectId) {
        resetPortalState()
      }
      previousProjectIdRef.current = projectId
      setProjectLoadState((previous) => (previous.status === "idle" ? previous : { status: "idle" }))
      return
    }

    previousProjectIdRef.current = projectId

    const trimmed = projectId.trim()
    const parsedId = Number.parseInt(trimmed, 10)
    if (!Number.isFinite(parsedId)) {
      setProjectLoadState({ status: "error", message: "Invalid project identifier." })
      return
    }

    let isCancelled = false
    setProjectLoadState({ status: "loading" })
    setHasSavedSnapshot(false)
    setPortalProgress(createInitialPortalProgress())
    setPreScreeningProcessId(undefined)
    setDocumentUploadStatus(undefined)
    setDocumentModalOpen(false)
    setProjectReport(undefined)
    setSupportingDocuments([])
    setReportError(undefined)
    setIsGeneratingReport(false)

    loadProjectPortalState(parsedId)
      .then((loaded) => {
        if (isCancelled) {
          return
        }

        const nextFormData = applyGeneratedProjectId(cloneValue(loaded.formData), loaded.formData.id)
        setFormData(nextFormData)
        setGeospatialResults(cloneValue(loaded.geospatialResults))

        const checklistWithIds: PermittingChecklistItem[] = loaded.permittingChecklist.map(
          (item: LoadedPermittingChecklistItem) => ({
            ...item,
            id: generateChecklistItemId()
          })
        )
        setPermittingChecklist(ensureDefaultChecklistItems(checklistWithIds))
        setProjectGisUpload(cloneValue(loaded.gisUpload ?? {}))
        setPortalProgress(cloneValue(loaded.portalProgress))
        setPreScreeningProcessId(loaded.preScreeningProcessId)
        setProjectReport(loaded.projectReport ? cloneValue(loaded.projectReport) : undefined)
        setSupportingDocuments(cloneValue(loaded.supportingDocuments ?? []))

        const formattedTimestamp = (() => {
          if (loaded.lastUpdated) {
            const parsedTimestamp = Date.parse(loaded.lastUpdated)
            if (!Number.isNaN(parsedTimestamp)) {
              return new Date(parsedTimestamp).toLocaleString()
            }
            return loaded.lastUpdated
          }
          return undefined
        })()

        setLastSaved(formattedTimestamp)
        setSaveError(undefined)
        setIsSaving(false)
        setDecisionSubmitState({ status: "idle" })
        setHasSavedSnapshot(true)
        setProjectLoadState({ status: "idle" })
      })
      .catch((error) => {
        if (isCancelled) {
          return
        }
        console.error("Failed to load project data", error)
        const message =
          error instanceof ProjectPersistenceError
            ? error.message
            : error instanceof Error
            ? error.message
            : "Unable to load project data."
        setProjectLoadState({ status: "error", message })
        setHasSavedSnapshot(false)
        setPortalProgress(createInitialPortalProgress())
        setPreScreeningProcessId(undefined)
        setDocumentUploadStatus(undefined)
        setDocumentModalOpen(false)
        setProjectReport(undefined)
        setSupportingDocuments([])
        setReportError(undefined)
        setIsGeneratingReport(false)
      })

    return () => {
      isCancelled = true
    }
  }, [
    projectId,
    resetPortalState,
    setFormData,
    setGeospatialResults,
    setPermittingChecklist,
    setLastSaved,
    setSaveError,
    setIsSaving,
    setDecisionSubmitState,
    setHasSavedSnapshot,
    setProjectLoadState,
    setProjectGisUpload,
    setProjectReport,
    setSupportingDocuments,
    setReportError,
    setIsGeneratingReport
  ])

  useEffect(() => {
    persistedProjectFormState = {
      formData: cloneValue(formData),
      lastSaved,
      geospatialResults: cloneValue(geospatialResults),
      permittingChecklist: cloneValue(permittingChecklist),
      hasSavedSnapshot,
      gisUpload: cloneValue(projectGisUpload),
      portalProgress: cloneValue(portalProgress),
      preScreeningProcessId,
      projectReport: cloneValue(projectReport),
      supportingDocuments: cloneValue(supportingDocuments)
    }
  }, [
    formData,
    geospatialResults,
    lastSaved,
    permittingChecklist,
    hasSavedSnapshot,
    projectGisUpload,
    portalProgress,
    preScreeningProcessId,
    projectReport,
    supportingDocuments
  ])

  const locationSectionKey = projectId ?? "new-project"

  const locationFieldDetail = useMemo(
    () => projectFieldDetails.find((field) => field.key === "location_text"),
    []
  )

  const nepaFieldConfigs = useMemo(() => {
    const keys: NepaFieldKey[] = [
      "nepa_categorical_exclusion_code",
      "nepa_conformance_conditions",
      "nepa_extraordinary_circumstances"
    ]
    return keys.reduce(
      (accumulator, key) => {
        const detail = projectFieldDetails.find((field) => field.key === key)
        if (detail) {
          accumulator[key] = {
            title: detail.title,
            description: detail.description,
            placeholder: detail.placeholder,
            rows: detail.rows
          }
        }
        return accumulator
      },
      {} as Partial<Record<NepaFieldKey, { title?: string; description?: string; placeholder?: string; rows?: number }>>
    )
  }, [])

  const projectRequiredFields = useMemo<(keyof ProjectFormData)[]>(
    () => (projectSchema.required ?? []).filter((field): field is keyof ProjectFormData => typeof field === "string"),
    []
  )

  const missingProjectFields = useMemo(
    () =>
      projectRequiredFields.filter((field) => {
        const value = formData?.[field]
        return value === undefined || value === null || (typeof value === "string" && value.trim().length === 0)
      }),
    [formData, projectRequiredFields]
  )

  const coreProjectDataComplete = missingProjectFields.length === 0
  const coreProjectDataStarted = useMemo(() => {
    return CORE_PROJECT_DATA_FIELDS.some((field) => {
      const value = formData[field]
      if (typeof value === "number") {
        return Number.isFinite(value)
      }
      return typeof value === "string" && value.trim().length > 0
    })
  }, [formData])

  const manualPermitChecklistItems = useMemo(
    () => permitChecklistItems.filter((item) => !isAutoPopulatedChecklistItem(item)),
    [permitChecklistItems]
  )

  const geospatialComplete =
    geospatialResults.nepassist.status === "success" && geospatialResults.ipac.status === "success"
  const locationEstablished =
    Boolean(formData.location_text?.trim()) &&
    Boolean(formData.location_object?.trim()) &&
    geospatialComplete
  const permittingChecklistCreated = manualPermitChecklistItems.length > 0
  const environmentalReviewComplete = ([
    "nepa_categorical_exclusion_code",
    "nepa_conformance_conditions",
    "nepa_extraordinary_circumstances"
  ] as const).every((key) => {
    const value = formData?.[key]
    return !(value === undefined || value === null || (typeof value === "string" && value.trim().length === 0))
  })

  const startEditingPane = useCallback((pane: EditablePane) => {
    setActiveEditPane(pane)
    setCopilotOpenRequest((previous) => previous + 1)
  }, [])

  const stopEditingPane = useCallback((pane: EditablePane) => {
    setActiveEditPane((previous) => (previous === pane ? null : previous))
    // Keep the pane's summary expanded after editing so the result stays visible.
    setLastEditedPane(pane)
  }, [])

  const isPaneEditing = useCallback(
    (pane: EditablePane) => isNewProject || activeEditPane === pane,
    [activeEditPane, isNewProject]
  )

  const renderPaneAction = useCallback(
    (pane: EditablePane) => {
      if (isNewProject) {
        return null
      }

      const editing = activeEditPane === pane
      return (
        <button
          type="button"
          className="usa-button usa-button--outline secondary"
          onClick={() => (editing ? stopEditingPane(pane) : startEditingPane(pane))}
        >
          {editing ? "Done editing" : "Edit"}
        </button>
      )
    },
    [activeEditPane, isNewProject, startEditingPane, stopEditingPane]
  )

  const projectFormStatus: CollapsibleCardStatus = useMemo(() => {
    if (coreProjectDataComplete) {
      return { tone: "success", text: "Core Project Data complete" }
    }

    if (coreProjectDataStarted) {
      const label = `${missingProjectFields.length} required field${missingProjectFields.length === 1 ? "" : "s"} remaining`
      return { tone: "warning", text: label }
    }

    return { tone: "danger", text: "Add core project data" }
  }, [coreProjectDataComplete, coreProjectDataStarted, missingProjectFields.length])

  const nepaStatus: CollapsibleCardStatus = useMemo(() => {
    const missingFields = ([
      "nepa_categorical_exclusion_code",
      "nepa_conformance_conditions",
      "nepa_extraordinary_circumstances"
    ] as const)
      .filter((key) => {
        const value = formData?.[key]
        return value === undefined || value === null || (typeof value === "string" && value.trim().length === 0)
      })

    if (missingFields.length > 0) {
      const labels = missingFields
        .map((key) => nepaFieldConfigs[key]?.title ?? key.replaceAll("_", " "))
        .join(" and ")
      return { tone: "danger", text: `Add ${labels}` }
    }

    if (portalProgress.preScreening.completedAt) {
      return { tone: "success", text: "Pre-screening submitted" }
    }

    if (!locationEstablished) {
      return { tone: "danger", text: "Complete location and geospatial data" }
    }

    if (!permittingChecklistCreated) {
      return { tone: "danger", text: "Create the permitting checklist" }
    }

    if (!environmentalReviewComplete) {
      return { tone: "danger", text: "Complete environmental review information" }
    }

    if (!hasSavedSnapshot) {
      return { tone: "warning", text: "Save the project snapshot to submit" }
    }

    if (portalProgress.preScreening.hasDecisionPayloads || portalProgress.preScreening.initiatedAt) {
      return { tone: "warning", text: "Submit pre-screening data" }
    }

    return { tone: "warning", text: "Save pre-screening data" }
  }, [
    formData,
    environmentalReviewComplete,
    hasSavedSnapshot,
    locationEstablished,
    nepaFieldConfigs,
    permittingChecklistCreated,
    portalProgress.preScreening
  ])

  const formattedReportTimestamp = useMemo(() => {
    if (!projectReport?.generatedAt) {
      return undefined
    }
    const parsed = Date.parse(projectReport.generatedAt)
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toLocaleString()
    }
    return projectReport.generatedAt
  }, [projectReport?.generatedAt])

  const assignProjectField = (
    target: ProjectFormData,
    field: SimpleProjectField,
    value: ProjectFormData[SimpleProjectField] | undefined
  ) => {
    if (value === undefined) {
      delete target[field]
    } else {
      ;(target as Record<SimpleProjectField, ProjectFormData[SimpleProjectField]>)[field] = value
    }
  }

  const copilotProjectUpdateAttributes = useMemo(
    () => [
      { name: "id", type: "string" as const, description: "Project identifier (8 digits). Usually auto-generated; only set if user explicitly provides one.", required: false },
      { name: "title", type: "string" as const, description: "Project title (required).", required: false },
      { name: "description", type: "string" as const, description: "Project description / narrative (required).", required: false },
      { name: "sector", type: "string" as const, description: "Sector category.", required: false },
      { name: "lead_agency", type: "string" as const, description: "Lead agency (required).", required: false },
      { name: "participating_agencies", type: "string" as const, description: "Comma-separated participating agencies.", required: false },
      { name: "sponsor", type: "string" as const, description: "Project sponsor / applicant organization.", required: false },
      { name: "funding", type: "string" as const, description: "Funding summary.", required: false },
      { name: "location_text", type: "string" as const, description: "Location description/address/region narrative.", required: false },
      { name: "location_lat", type: "number" as const, description: "Project centroid latitude.", required: false },
      { name: "location_lon", type: "number" as const, description: "Project centroid longitude.", required: false },
      { name: "location_object", type: "string" as const, description: "GeoJSON geometry string.", required: false },
      { name: "nepa_categorical_exclusion_code", type: "string" as const, description: "Categorical exclusion determination narrative.", required: false },
      { name: "nepa_conformance_conditions", type: "string" as const, description: "Conditions for conformance.", required: false },
      { name: "nepa_extraordinary_circumstances", type: "string" as const, description: "Environmental/extraordinary circumstances narrative.", required: false },
      { name: "other", type: "string" as const, description: "Additional notes.", required: false }
    ],
    []
  )
  const projectSummaryForNepa = useMemo(() => formatProjectSummary(formData), [formData])
  const geospatialSummaryForNepa = useMemo(
    () => formatGeospatialResultsSummary(geospatialResults),
    [geospatialResults]
  )

  useCopilotReadable(
    {
      description: "Human-readable project summary",
      value: projectSummaryForNepa
    },
    [projectSummaryForNepa]
  )

  useCopilotReadable(
    {
      description: "Latest geospatial screening results including NEPA Assist and IPaC findings",
      value: limitCopilotReadableText(
        geospatialSummaryForNepa,
        "Geospatial screening summary"
      )
    },
    [geospatialSummaryForNepa]
  )

  useCopilotReadable(
    {
      description: "Reference list of major federal permits and authorizations",
      value: MAJOR_PERMIT_SUMMARIES,
      convert: (_, value) =>
        Array.isArray(value) && value.length > 0 ? value.join("\n") : "No major permit references available."
    },
    []
  )

  const permitInventoryForCopilot = useMemo(() => getPermitOptions(), [])

  useCopilotReadable(
    {
      description: "Federal permit inventory with IDs. When adding checklist items, prefer using permitId from this list for accurate linking.",
      value: permitInventoryForCopilot,
      convert: (_, value) =>
        Array.isArray(value) && value.length > 0
          ? limitCopilotReadableText(
              value
                .slice(0, COPILOT_PERMIT_INVENTORY_MAX_ITEMS)
                .map((p: { id: string; name: string; agency: string }) => `- ${p.id}: ${p.name} (${p.agency})`)
                .join("\n"),
              "Federal permit inventory"
            )
          : "No permit inventory entries available."
    },
    [permitInventoryForCopilot]
  )

  useCopilotReadable(
    {
      description: "Current permitting checklist items with completion status",
      value: permittingChecklist,
      convert: (_, value) =>
          Array.isArray(value) && value.length
            ? value
                .map(
                  (item: PermittingChecklistItem) =>
                    `- [${item.completed ? "x" : " "}] ${item.label}${item.notes ? ` — ${item.notes}` : ""}`
                )
                .join("\n")
            : "No permitting checklist items yet."
    },
    [permittingChecklist]
  )

  const checklistSummaryForNepa = useMemo(
    () =>
      permittingChecklist.length
        ? permittingChecklist
            .map(
              (item) =>
                `- [${item.completed ? "x" : " "}] ${item.label}${item.notes ? ` — ${item.notes}` : ""}`
            )
            .join("\n")
        : "No permitting checklist items yet.",
    [permittingChecklist]
  )

  const upsertPermittingChecklistItems = useCallback((entries: ChecklistUpsertInput[]) => {
    setPermittingChecklist((previous) => {
      if (!entries.length) {
        return previous
      }

        const normalized = entries
          .map((entry): ChecklistUpsertInput | null => {
            const label = typeof entry.label === "string" ? normalizeChecklistLabel(entry.label) : ""
            if (!label) {
              return null
            }
            const notes = entry.notes?.trim()
            return {
              label,
              completed: typeof entry.completed === "boolean" ? entry.completed : undefined,
              notes: notes && notes.length ? notes : undefined,
              source: entry.source,
              permitId: entry.permitId
            }
          })
        .filter((entry): entry is ChecklistUpsertInput => entry !== null)

      if (!normalized.length) {
        return previous
      }

      const next = [...previous]
      const indexByKey = new Map(next.map((item, index) => [toChecklistKey(item.label), index]))
      let changed = false

      for (const entry of normalized) {
        const key = toChecklistKey(entry.label)
        const existingIndex = indexByKey.get(key)
        if (existingIndex !== undefined) {
          const existing = next[existingIndex]
          let updated = false
          const completedValue = entry.completed
          if (typeof completedValue === "boolean" && existing.completed !== completedValue) {
            updated = true
          }
          const notesValue = entry.notes
          if (notesValue !== undefined && existing.notes !== notesValue) {
            updated = true
          }
          const sourceValue = entry.source
          if (sourceValue && existing.source !== sourceValue) {
            updated = true
          }
          let nextLink = existing.link
          const integrationLink = getChecklistIntegrationLink(entry.label, entry.permitId)
          if (integrationLink && !existing.link) {
            nextLink = integrationLink
            updated = true
          }
          if (updated) {
            next[existingIndex] = {
              ...existing,
              completed:
                typeof completedValue === "boolean" ? completedValue : existing.completed,
              notes: notesValue !== undefined ? notesValue : existing.notes,
              source: sourceValue ?? existing.source,
              link: nextLink
            }
            changed = true
          }
        } else {
          // Look up permit info link for special items first
          let itemLink: PermittingChecklistItem["link"] = getChecklistIntegrationLink(
            entry.label,
            entry.permitId
          )
          if (!itemLink && entry.permitId) {
            // Use permitId directly if provided (from CopilotKit action)
            itemLink = {
              href: getPermitInfoUrl(entry.permitId),
              label: "Info"
            }
          } else if (!itemLink) {
            // Fall back to fuzzy matching by label
            const matchedPermit = findPermitByLabel(entry.label)
            if (matchedPermit) {
              itemLink = {
                href: getPermitInfoUrl(matchedPermit.id),
                label: "Info"
              }
            }
          }

          const newItem: PermittingChecklistItem = {
            id: generateChecklistItemId(),
            label: entry.label,
            completed: typeof entry.completed === "boolean" ? entry.completed : false,
            notes: entry.notes,
            source: entry.source ?? "manual",
            link: itemLink
          }
          next.push(newItem)
          indexByKey.set(key, next.length - 1)
          changed = true
        }
      }

      return changed ? next : previous
    })
  }, [])

  const handleAddChecklistItem = useCallback(
    ({ label, permitId }: ManualChecklistItemInput) => {
      upsertPermittingChecklistItems([{ label, permitId, completed: false, source: "manual" }])
    },
    [upsertPermittingChecklistItems]
  )

  const handleBulkAddFromSeed = useCallback(
    (labels: string[], source: PermittingChecklistItem["source"] = "seed") => {
      const entries = labels.map((label) => ({ label, source, completed: false }))
      upsertPermittingChecklistItems(entries)
    },
    [upsertPermittingChecklistItems]
  )

  const handleToggleChecklistItem = useCallback((id: string) => {
    setPermittingChecklist((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    )
  }, [])

  const handleRemoveChecklistItem = useCallback((id: string) => {
    setPermittingChecklist((previous) => previous.filter((item) => item.id !== id))
  }, [])

  const handleAddRowAuthorization = useCallback(() => {
    upsertPermittingChecklistItems([{ label: ROW_AUTHORIZATION_LABEL, source: "seed" }])
  }, [upsertPermittingChecklistItems])

  const ensureProjectIdentifier = useCallback((): ProjectFormData => {
    let preparedFormData = formData
    const candidateId = formData.id ? Number.parseInt(formData.id, 10) : Number.NaN
    if (!formData.id || Number.isNaN(candidateId) || !Number.isFinite(candidateId)) {
      const generated = applyGeneratedProjectId(formData, formData.id)
      preparedFormData = generated
      if (generated.id !== formData.id) {
        setFormData(generated)
      }
    }
    return preparedFormData
  }, [formData, setFormData])

  const ensureProcessInformation = useCallback(async () => {
    if (processInformationState.status === "success" || processInformationState.status === "loading") {
      return
    }

    setProcessInformationState({ status: "loading" })

    try {
      const info = await loadProcessInformation(await resolvePreScreeningProcessModelId())
      if (!isMountedRef.current) {
        return
      }
      setProcessInformationState({ status: "success", info })
    } catch (error) {
      if (!isMountedRef.current) {
        return
      }
      const message =
        error instanceof ProjectPersistenceError
          ? error.message
          : "Unable to load process information."
      setProcessInformationState({ status: "error", message })
    }
  }, [loadProcessInformation, processInformationState.status])

  const handleShowProcessInformation = useCallback(() => {
    setProcessModalOpen(true)
    void ensureProcessInformation()
  }, [ensureProcessInformation])

  const handleRetryProcessInformation = useCallback(() => {
    void ensureProcessInformation()
  }, [ensureProcessInformation])

  const handleCloseProcessModal = useCallback(() => {
    setProcessModalOpen(false)
  }, [])

  const handleSavePreScreeningData = useCallback(async () => {
    if (!hasSavedSnapshot) {
      setDecisionSubmitState({
        status: "error",
        action: "save",
        message: "Save the project snapshot before saving pre-screening data."
      })
      return
    }

    setDecisionSubmitState({
      status: "saving",
      action: "save",
      message: "Saving pre-screening data…"
    })

    const preparedFormData = ensureProjectIdentifier()

    try {
      const evaluation = await submitDecisionPayload({
        formData: preparedFormData,
        geospatialResults,
        permittingChecklist,
        createCompletionEvent: false
      })
      setDecisionSubmitState({
        status: "success",
        action: "save",
        message: evaluation.isComplete
          ? "Pre-screening data saved. Ready to submit."
          : "Pre-screening data saved."
      })
      const nowIso = new Date().toISOString()
      setPortalProgress((previous) => ({
        projectSnapshot: { ...previous.projectSnapshot },
        preScreening: {
          hasDecisionPayloads: true,
          initiatedAt: previous.preScreening.initiatedAt ?? nowIso,
          completedAt: previous.preScreening.completedAt,
          lastActivityAt: nowIso
        }
      }))
    } catch (error) {
      console.error("Failed to save pre-screening data", error)
      let message = "Unable to save pre-screening data."
      if (error instanceof ProjectPersistenceError) {
        message = error.message
      } else if (error instanceof Error) {
        message = error.message
      }
      setDecisionSubmitState({ status: "error", action: "save", message })
    }
  }, [
    ensureProjectIdentifier,
    geospatialResults,
    permittingChecklist,
    hasSavedSnapshot,
    setPortalProgress
  ])

  const handleSubmitPreScreeningData = useCallback(async () => {
    if (!hasSavedSnapshot) {
      setDecisionSubmitState({
        status: "error",
        action: "submit",
        message: "Save the project snapshot before submitting pre-screening data."
      })
      return
    }

    const preparedFormData = ensureProjectIdentifier()

    let evaluation
    try {
      evaluation = evaluatePreScreeningData({
        formData: preparedFormData,
        geospatialResults,
        permittingChecklist
      })
    } catch (error) {
      console.error("Failed to evaluate pre-screening data", error)
      let message = "Unable to submit pre-screening data."
      if (error instanceof ProjectPersistenceError) {
        message = error.message
      } else if (error instanceof Error) {
        message = error.message
      }
      setDecisionSubmitState({ status: "error", action: "submit", message })
      return
    }

    if (!evaluation.isComplete) {
      setDecisionSubmitState({
        status: "error",
        action: "submit",
        message: "Complete all pre-screening data before submitting."
      })
      return
    }

    setDecisionSubmitState({
      status: "saving",
      action: "submit",
      message: "Submitting pre-screening data…"
    })

    try {
      await submitDecisionPayload({
        formData: preparedFormData,
        geospatialResults,
        permittingChecklist
      })
      setDecisionSubmitState({
        status: "success",
        action: "submit",
        message: "Pre-screening data submitted."
      })
      const nowIso = new Date().toISOString()
      setPortalProgress((previous) => ({
        projectSnapshot: { ...previous.projectSnapshot },
        preScreening: {
          hasDecisionPayloads: true,
          initiatedAt: previous.preScreening.initiatedAt ?? nowIso,
          completedAt: nowIso,
          lastActivityAt: nowIso
        }
      }))
    } catch (error) {
      console.error("Failed to submit pre-screening data", error)
      let message = "Unable to submit pre-screening data."
      if (error instanceof ProjectPersistenceError) {
        message = error.message
      } else if (error instanceof Error) {
        message = error.message
      }
      setDecisionSubmitState({ status: "error", action: "submit", message })
    }
  }, [
    ensureProjectIdentifier,
    geospatialResults,
    permittingChecklist,
    hasSavedSnapshot,
    setPortalProgress
  ])

  useCopilotAction(
    {
      name: "queryNepaMcp",
      description:
        "Ask the NEPA specialist assistant a project-specific question. This tool automatically includes the current project form, permitting checklist, and geospatial screening context from the portal.",
      parameters: [
        {
          name: "prompt",
          type: "string",
          description: "The NEPA-related question to answer using the current portal context.",
          required: true
        },
        {
          name: "includeProjectContext",
          type: "boolean",
          description: "Set to false only if you want to ask a generic NEPA question without the current project context.",
          required: false
        }
      ],
      handler: async ({
        prompt,
        includeProjectContext
      }: {
        prompt?: string
        includeProjectContext?: boolean
      }) => {
        const trimmedPrompt = typeof prompt === "string" ? prompt.trim() : ""
        if (!trimmedPrompt) {
          return "No NEPA MCP query was sent because the prompt was empty."
        }

        const shouldIncludeProjectContext = includeProjectContext !== false
        const contextSections = shouldIncludeProjectContext
          ? [
              "Current project context:",
              `Project summary:\n${projectSummaryForNepa || "No project summary available."}`,
              `Permitting checklist:\n${checklistSummaryForNepa}`,
              `Geospatial screening:\n${geospatialSummaryForNepa || "No geospatial screening results available."}`
            ]
          : []

        const enrichedPrompt = [...contextSections, `Question:\n${trimmedPrompt}`].join("\n\n")

        try {
          const response = await fetch("/api/nepa-mcp-query", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              prompt: enrichedPrompt,
              sessionId: formData.id || undefined
            })
          })

          const payload = (await response.json()) as {
            text?: string
            error?: string
            details?: string
            files?: Array<{ url?: string; filetype?: string; name?: string }>
          }
          if (!response.ok) {
            return payload.error || payload.details || "The NEPA MCP query failed."
          }

          const htmlMap = payload.files?.find((file) => file.filetype === "html" && file.url)
          if (htmlMap?.url) {
            window.open(htmlMap.url, "_blank", "noopener,noreferrer")
          }

          return payload.text || "NEPA MCP did not return a text response."
        } catch (error) {
          if (error instanceof Error) {
            return `The NEPA MCP query failed: ${error.message}`
          }
          return "The NEPA MCP query failed."
        }
      }
    },
    [checklistSummaryForNepa, formData.id, geospatialSummaryForNepa, projectSummaryForNepa]
  )

  useCopilotAction(
    {
      name: "updateProjectForm",
      description:
        "Update one or more fields on the CEQ Project form. Provide only the fields that should change.",
      parameters: [
        {
          name: "updates",
          type: "object",
          description:
            "Project field values to merge into the form. Prefer CEQ field IDs (title, lead_agency, description, sponsor, location_text, etc.). Common aliases like project_identifier, sponsor_name, lat/lon, and sponsor_contact_email are also accepted. Provide only changed fields.",
          attributes: copilotProjectUpdateAttributes
        },
        {
          name: "sponsor_contact",
          type: "object",
          description:
            "Sponsor point of contact information. Provide any subset of name, organization, email, and phone.",
          required: false,
          attributes: [
            { name: "name", type: "string", description: "Contact name" },
            { name: "organization", type: "string", description: "Contact organization" },
            { name: "email", type: "string", description: "Contact email address" },
            { name: "phone", type: "string", description: "Contact phone number" }
          ]
        }
      ],
      handler: async ({
        updates,
        sponsor_contact
      }: {
        updates?: object
        sponsor_contact?: ProjectContact
      }) => {
        let updateCount = 0
        let contactUpdateCount = 0
        let remainingRequiredAfterUpdate: string[] = []
        const appliedKeys = new Set<string>()
        const ignoredKeys = new Set<string>()
        setFormData((previous) => {
          const next: ProjectFormData = { ...previous }
          const sponsorContactPatch: Partial<ProjectContact> = {}
          if (updates && typeof updates === "object") {
            for (const [rawKey, rawValue] of Object.entries(updates as Record<string, unknown>)) {
              const target = normalizeCopilotProjectFieldTarget(rawKey)
              if (!target) {
                ignoredKeys.add(rawKey)
                continue
              }

              if (target.startsWith("sponsor_contact.")) {
                const contactKey = target.split(".")[1] as keyof ProjectContact
                if (
                  contactKey !== "name" &&
                  contactKey !== "organization" &&
                  contactKey !== "email" &&
                  contactKey !== "phone"
                ) {
                  ignoredKeys.add(rawKey)
                  continue
                }
                if (rawValue === null || rawValue === "" || rawValue === undefined) {
                  sponsorContactPatch[contactKey] = undefined
                } else {
                  sponsorContactPatch[contactKey] =
                    typeof rawValue === "string" ? rawValue : String(rawValue)
                }
                appliedKeys.add(`${rawKey}->${target}`)
                continue
              }

              const key = target as SimpleProjectField
              if (key !== "id" && !projectFieldDetails.some((field) => field.key === key)) {
                ignoredKeys.add(rawKey)
                continue
              }

              const shouldDelete = rawValue === null || rawValue === "" || rawValue === undefined
              if (isNumericProjectField(key)) {
                if (shouldDelete) {
                  assignProjectField(next, key, undefined)
                  updateCount += 1
                  appliedKeys.add(`${rawKey}->${key}`)
                } else if (typeof rawValue === "number") {
                  assignProjectField(next, key, rawValue as ProjectFormData[SimpleProjectField])
                  updateCount += 1
                  appliedKeys.add(`${rawKey}->${key}`)
                } else {
                  const parsed = Number(
                    typeof rawValue === "string" ? rawValue : String(rawValue)
                  )
                  if (!Number.isNaN(parsed)) {
                    assignProjectField(next, key, parsed as ProjectFormData[SimpleProjectField])
                    updateCount += 1
                    appliedKeys.add(`${rawKey}->${key}`)
                  } else {
                    ignoredKeys.add(rawKey)
                  }
                }
              } else {
                if (shouldDelete) {
                  assignProjectField(next, key, undefined)
                  updateCount += 1
                  appliedKeys.add(`${rawKey}->${key}`)
                } else {
                  let stringValue: string | undefined
                  if (Array.isArray(rawValue)) {
                    stringValue = rawValue
                      .map((value) =>
                        typeof value === "string"
                          ? value.trim()
                          : value !== undefined && value !== null
                            ? String(value).trim()
                            : ""
                      )
                      .filter((value) => value.length > 0)
                      .join(", ")
                  } else {
                    stringValue =
                      typeof rawValue === "string"
                        ? rawValue
                        : rawValue !== undefined && rawValue !== null
                          ? String(rawValue)
                          : undefined
                  }
                  if (stringValue !== undefined) {
                    assignProjectField(next, key, stringValue as ProjectFormData[SimpleProjectField])
                    updateCount += 1
                    appliedKeys.add(`${rawKey}->${key}`)
                  } else {
                    ignoredKeys.add(rawKey)
                  }
                }
              }
            }
          }

          if (sponsor_contact && typeof sponsor_contact === "object") {
            Object.assign(sponsorContactPatch, sponsor_contact)
          }

          if (Object.keys(sponsorContactPatch).length > 0) {
            const mergedContact: ProjectContact = { ...(previous.sponsor_contact ?? {}) }
            for (const [contactKey, value] of Object.entries(sponsorContactPatch)) {
              if (value === undefined || value === null || value === "") {
                delete mergedContact[contactKey as keyof ProjectContact]
                contactUpdateCount += 1
                appliedKeys.add(`sponsor_contact.${contactKey}`)
              } else {
                mergedContact[contactKey as keyof ProjectContact] = value as string
                contactUpdateCount += 1
                appliedKeys.add(`sponsor_contact.${contactKey}`)
              }
            }
            if (Object.keys(mergedContact).length > 0) {
              next.sponsor_contact = mergedContact
            } else {
              delete next.sponsor_contact
            }
          }

          const finalized = applyGeneratedProjectId(next, previous.id)
          remainingRequiredAfterUpdate = projectRequiredFields.filter((field) => {
            const value = finalized[field]
            return (
              value === undefined ||
              value === null ||
              (typeof value === "string" && value.trim().length === 0)
            )
          })
          return finalized
        })
        const parts = [
          `Updated project form (${updateCount} field changes, ${contactUpdateCount} sponsor contact changes).`
        ]
        if (appliedKeys.size > 0) {
          parts.push(`Applied keys: ${Array.from(appliedKeys).slice(0, 12).join(", ")}.`)
        }
        if (ignoredKeys.size > 0) {
          parts.push(
            `Ignored keys: ${Array.from(ignoredKeys).slice(0, 10).join(", ")}. Use CEQ field IDs like title, lead_agency, description, sponsor, location_text.`
          )
        }
        if (remainingRequiredAfterUpdate.length > 0) {
          parts.push(`Required fields still missing: ${remainingRequiredAfterUpdate.join(", ")}.`)
        } else {
          parts.push("All required project fields are present.")
        }
        return parts.join(" ")
      }
    },
    [copilotProjectUpdateAttributes, projectRequiredFields, setFormData]
  )

  useCopilotAction(
    {
      name: "resetProjectForm",
      description: "Clear the CEQ Project form back to its initial state.",
      handler: async () => {
        setFormData(createEmptyProjectData())
        setLastSaved(undefined)
        return "Project form reset to its initial state."
      }
    },
    [setFormData]
  )

  useCopilotAction(
    {
      name: "addPermittingChecklistItems",
      description:
        "Add or update permitting checklist entries. Use this to track likely permits, approvals, or consultations the project will require. Prefer using permitId from the federal permit inventory when available for accurate linking to permit info pages.",
      parameters: [
        {
          name: "items",
          type: "object[]",
          description: "Checklist items to merge into the permitting tracker.",
          attributes: [
            {
              name: "permitId",
              type: "string",
              description: "The ID from the federal permit inventory (e.g., 'section-404-clean-water-act'). When provided, the label and link will be automatically set from the inventory.",
              required: false
            },
            {
              name: "label",
              type: "string",
              description: "Name of the permit or authorization. Optional if permitId is provided.",
              required: false
            },
            {
              name: "status",
              type: "string",
              description: "Use 'pending' or 'completed' to set status.",
              enum: ["pending", "completed"],
              required: false
            },
            {
              name: "notes",
              type: "string",
              description: "Optional short note or reference for the item.",
              required: false
            }
          ]
        }
      ],
      handler: async ({ items }) => {
        if (!Array.isArray(items)) {
          return "No permitting checklist updates were applied because no items were provided."
        }
        const entries: ChecklistUpsertInput[] = items.map((item) => {
          const permitId = typeof item?.permitId === "string" ? item.permitId : undefined
          const permit = permitId ? getPermitById(permitId) : undefined

          // Use permit name if found, otherwise use provided label
          const label = permit?.name ?? (typeof item?.label === "string" ? item.label : "")
          const status = typeof item?.status === "string" ? item.status.toLowerCase() : undefined

          return {
            label,
            source: "copilot",
            notes: typeof item?.notes === "string" ? item.notes : undefined,
            completed:
              status === "completed" ? true : status === "pending" ? false : undefined,
            // Pass permitId so upsertPermittingChecklistItems can create the link
            permitId: permit?.id
          }
        })
        upsertPermittingChecklistItems(entries)
        return `Updated permitting checklist (${entries.length} item${entries.length === 1 ? "" : "s"} processed).`
      }
    },
    [upsertPermittingChecklistItems]
  )

  const instructions = useMemo(
    () =>
      [
        "You are a permitting domain expert helping complete the CEQ Project entity form.",
        "Use the updateProjectForm action whenever you can fill in or revise structured fields. Prefer exact CEQ keys: title, lead_agency, description, sponsor, participating_agencies, funding, location_text, location_lat, location_lon, and the NEPA narrative fields.",
        "If the user gives sponsor contact details, set sponsor_contact (or use aliases like sponsor_contact_email / sponsor_contact_phone).",
        "Prioritize required fields first: title, lead_agency, description. Then fill location and NEPA sections when details are available.",
        "Use addPermittingChecklistItems to maintain the permitting checklist. IMPORTANT: When adding permits, always use the permitId from the federal permit inventory (provided in context) instead of just the label. This ensures proper linking to permit information pages. For example, use permitId='section-404-clean-water-act' for CWA Section 404 permits.",
        "Use resetProjectForm when the user asks to start over."
      ].join("\n"),
    []
  )

  const [conversationStartersHidden, setConversationStartersHidden] = useState(false)

  const conversationStarters = useMemo(
    () => [
      {
        title: "How do I start?",
        message:
          "How do I start? Describe how this project portal form works and what information I should provide."
      },
      {
        title: "I have an idea for a project.",
        message:
          "I have an idea for a project. Ask me for the details you need and map them into the form and checklist."
      }
    ],
    []
  )

  const ConversationStartersList = useCallback(
    ({ suggestions, onSuggestionClick }: RenderSuggestionsListProps) => {
      if (conversationStartersHidden) {
        return null
      }

      return (
        <div className="conversation-starters-panel">
          <div className="conversation-starters-panel__header">
            <span className="conversation-starters-panel__title">Conversation starters</span>
            <button
              type="button"
              className="conversation-starters-panel__dismiss"
              onClick={() => setConversationStartersHidden(true)}
              aria-label="Hide conversation starters"
            >
              ×
            </button>
          </div>

          <div className="suggestions">
            {suggestions.map((suggestion, index) => (
              <RenderSuggestion
                key={index}
                title={suggestion.title}
                message={suggestion.message}
                partial={suggestion.partial}
                className={suggestion.className}
                onClick={() => onSuggestionClick(suggestion.message)}
              />
            ))}
          </div>
        </div>
      )
    },
    [conversationStartersHidden]
  )

  const handleChange = (event: IChangeEvent<ProjectFormData>) => {
    setFormData((previous) =>
      applyGeneratedProjectId(event.formData ?? createEmptyProjectData(), previous?.id)
    )
  }

  const persistProjectSnapshot = useCallback(
    async (next: ProjectFormData) => {
      setIsSaving(true)
      setSaveError(undefined)
      setDecisionSubmitState((previous) => (previous.status === "idle" ? previous : { status: "idle" }))

      try {
        const processId = await saveProjectSnapshot({
          formData: next,
          geospatialResults,
          gisUpload: {
            arcgisJson: projectGisUpload.arcgisJson,
            geoJson: next.location_object ?? undefined,
            source: projectGisUpload.source,
            uploadedFile: projectGisUpload.uploadedFile ?? null
          }
        })
        autoSaveBaselineRef.current = { projectId: next.id, serialized: JSON.stringify(next) }
        setPreScreeningProcessId(processId)
        const now = new Date()
        setLastSaved(now.toLocaleString())
        setHasSavedSnapshot(true)
        setPortalProgress((previous) => {
          const initiatedAt = previous.projectSnapshot.initiatedAt ?? now.toISOString()
          return {
            projectSnapshot: { initiatedAt },
            preScreening: { ...previous.preScreening }
          }
        })
      } catch (error) {
        console.error("Failed to save project snapshot", error)
        setLastSaved(undefined)
        setHasSavedSnapshot(false)
        if (error instanceof ProjectPersistenceError) {
          setSaveError(error.message)
        } else if (error instanceof Error) {
          setSaveError(error.message)
        } else {
          setSaveError("Unable to save project snapshot.")
        }
      } finally {
        setIsSaving(false)
      }
    },
    [geospatialResults, projectGisUpload, setPortalProgress]
  )

  const handleSubmit = async (event: IChangeEvent<ProjectFormData>) => {
    const next = applyGeneratedProjectId(event.formData ?? createEmptyProjectData(), formData?.id)
    setFormData(next)
    await persistProjectSnapshot(next)
  }

  const handleSaveNow = useCallback(() => {
    const prepared = ensureProjectIdentifier()
    void persistProjectSnapshot(prepared)
  }, [ensureProjectIdentifier, persistProjectSnapshot])

  // Auto-save: once the project has a title, persist the snapshot a few seconds after the
  // last change. The baseline resets when a different project loads so loading never
  // triggers a save, and manual saves fold into the same baseline.
  useEffect(() => {
    if (projectLoadState.status === "loading" || isSaving) {
      return
    }
    const serialized = JSON.stringify(formData)
    const baseline = autoSaveBaselineRef.current
    // Re-baseline only when a different project loads. An id appearing on a previously
    // id-less draft is the same project getting its generated identifier, not a switch.
    const isProjectSwitch =
      Boolean(baseline?.projectId) && Boolean(formData.id) && baseline?.projectId !== formData.id
    if (!baseline || isProjectSwitch) {
      autoSaveBaselineRef.current = { projectId: formData.id, serialized }
      return
    }
    if (baseline.projectId !== formData.id) {
      baseline.projectId = formData.id
    }
    if (baseline.serialized === serialized) {
      return
    }
    if (!formData.title?.trim()) {
      return
    }
    if (autoSaveLastAttemptRef.current === serialized) {
      return
    }
    const timer = window.setTimeout(() => {
      autoSaveLastAttemptRef.current = serialized
      const prepared = ensureProjectIdentifier()
      void persistProjectSnapshot(prepared)
    }, 2500)
    return () => {
      window.clearTimeout(timer)
    }
  }, [
    formData,
    projectLoadState,
    isSaving,
    ensureProjectIdentifier,
    persistProjectSnapshot
  ])

  const handleOpenDocumentModal = useCallback(() => {
    if (!canUploadDocument) {
      return
    }
    setDocumentModalOpen(true)
  }, [canUploadDocument])

  const handleCloseDocumentModal = useCallback(() => {
    setDocumentModalOpen(false)
  }, [])

  const handleDocumentUpload = useCallback(
    async ({ title, file }: DocumentUploadInput) => {
      const normalizedId = typeof formData?.id === "string" ? formData.id.trim() : ""
      const projectIdValue = normalizedId.length > 0 ? Number.parseInt(normalizedId, 10) : Number.NaN

      if (!Number.isFinite(projectIdValue)) {
        const error = new ProjectPersistenceError(
          "A numeric project identifier is required before uploading documents."
        )
        setDocumentUploadStatus({ type: "error", message: error.message })
        throw error
      }

      try {
        await uploadSupportingDocument({
          title,
          file,
          projectId: projectIdValue,
          projectTitle: typeof formData?.title === "string" ? formData.title : null,
          parentProcessId: preScreeningProcessId
        })
        setDocumentUploadStatus({ type: "success", message: "Document uploaded successfully." })
        if (typeof preScreeningProcessId === "number" && Number.isFinite(preScreeningProcessId)) {
          try {
            const refreshedDocuments = await loadSupportingDocumentsForProcess(preScreeningProcessId)
            setSupportingDocuments(refreshedDocuments)
          } catch (refreshError) {
            console.warn("Failed to refresh supporting documents", refreshError)
          }
        }
      } catch (uploadError) {
        const message =
          uploadError instanceof ProjectPersistenceError
            ? uploadError.message
            : uploadError instanceof Error
            ? uploadError.message
            : "Unable to upload document."
        setDocumentUploadStatus({ type: "error", message })
        throw uploadError
      }
    },
    [
      formData?.id,
      formData?.title,
      preScreeningProcessId,
      loadSupportingDocumentsForProcess
    ]
  )

  const handleGenerateProjectReport = useCallback(async () => {
    if (isGeneratingReport) {
      return
    }

    const normalizedId = typeof formData?.id === "string" ? formData.id.trim() : ""
    const projectIdValue = normalizedId.length > 0 ? Number.parseInt(normalizedId, 10) : Number.NaN

    if (!Number.isFinite(projectIdValue)) {
      setReportError("Save the project snapshot before generating a report.")
      return
    }

    if (typeof preScreeningProcessId !== "number" || !Number.isFinite(preScreeningProcessId)) {
      setReportError("Pre-screening must be initialized before generating a report.")
      return
    }

    setIsGeneratingReport(true)
    setReportError(undefined)

    try {
      const generatedAt = new Date()
      const pdfBytes = await createProjectReportPdf({
        project: formData,
        permittingChecklist,
        portalProgress,
        generatedAt
      })
      const pdfBuffer = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
      ) as ArrayBuffer
      const pdfBlob = new Blob([pdfBuffer], { type: "application/pdf" })
      const saved = await saveProjectReportDocument({
        blob: pdfBlob,
        projectId: projectIdValue,
        projectTitle: typeof formData.title === "string" ? formData.title : null,
        parentProcessId: preScreeningProcessId,
        generatedAt: generatedAt.toISOString()
      })
      setProjectReport(saved)
    } catch (error) {
      console.error("Failed to generate project report", error)
      const message =
        error instanceof ProjectPersistenceError
          ? error.message
          : error instanceof Error
          ? error.message
          : "Unable to generate report."
      setReportError(message)
    } finally {
      setIsGeneratingReport(false)
    }
  }, [
    formData,
    isGeneratingReport,
    permittingChecklist,
    portalProgress,
    preScreeningProcessId
  ])

  const handleReset = () => {
    resetPortalState()
  }

  const updateLocationFields = useCallback(
    (updates: LocationFieldUpdates) => {
      setFormData((previous) => {
        const base = previous ?? createEmptyProjectData()
        const next: ProjectFormData = { ...base }
        const mutableNext = next as Record<LocationFieldKey, ProjectFormData[LocationFieldKey]>
        let changed = false

        const applyUpdate = <K extends LocationFieldKey>(key: K, value: ProjectFormData[K] | undefined) => {
          if (!Object.prototype.hasOwnProperty.call(updates, key)) {
            return
          }
          if (value === undefined) {
            if (key in next) {
              delete mutableNext[key]
              changed = true
            }
            return
          }
          if (mutableNext[key] !== value) {
            mutableNext[key] = value as ProjectFormData[LocationFieldKey]
            changed = true
          }
        }

        applyUpdate("location_text", updates.location_text)
        applyUpdate("location_lat", updates.location_lat)
        applyUpdate("location_lon", updates.location_lon)
        applyUpdate("location_object", updates.location_object)

        if (!changed) {
          return base
        }
        return applyGeneratedProjectId(next, base.id)
      })

      setProjectGisUpload((previous) => {
        const next: ProjectGisUpload = { ...previous }
        let changed = false

        if (Object.prototype.hasOwnProperty.call(updates, "arcgisJson")) {
          const value = updates.arcgisJson
          if (value === undefined) {
            if ("arcgisJson" in next) {
              delete next.arcgisJson
              changed = true
            }
          } else if (next.arcgisJson !== value) {
            next.arcgisJson = value
            changed = true
          }
        }

        if (Object.prototype.hasOwnProperty.call(updates, "geometrySource")) {
          const value = updates.geometrySource
          if (value === undefined) {
            if ("source" in next) {
              delete next.source
              changed = true
            }
          } else if (next.source !== value) {
            next.source = value
            changed = true
          }
        }

        if (Object.prototype.hasOwnProperty.call(updates, "uploadedFile")) {
          const value = updates.uploadedFile ?? null
          if (value === null) {
            if (next.uploadedFile !== null || next.uploadedFile === undefined) {
              next.uploadedFile = null
              changed = true
            }
          } else if (
            !next.uploadedFile ||
            next.uploadedFile.base64Data !== value.base64Data ||
            next.uploadedFile.fileName !== value.fileName
          ) {
            next.uploadedFile = value
            changed = true
          }
        }

        if (Object.prototype.hasOwnProperty.call(updates, "location_object")) {
          const value = updates.location_object ?? undefined
          if (value === undefined) {
            if ("geoJson" in next) {
              delete next.geoJson
              changed = true
            }
          } else if (next.geoJson !== value) {
            next.geoJson = value
            changed = true
          }
        }

        return changed ? next : previous
      })
    },
    [setFormData, setProjectGisUpload]
  )

  const handleLocationTextChange = useCallback(
    (value: string) => {
      updateLocationFields({ location_text: value })
    },
    [updateLocationFields]
  )

  const handleLocationGeometryChange = useCallback(
    (updates: LocationFieldUpdates) => {
      const nextUpdates: LocationFieldUpdates = { ...updates }
      if (Object.prototype.hasOwnProperty.call(nextUpdates, "location_object") && !nextUpdates.location_object) {
        setGeospatialResults(createInitialGeospatialResults())
        nextUpdates.location_lat = undefined
        nextUpdates.location_lon = undefined
      }
      updateLocationFields(nextUpdates)
    },
    [setGeospatialResults, updateLocationFields]
  )

  const handleNepaFieldChange = useCallback(
    (key: NepaFieldKey, value: string | undefined) => {
      setFormData((previous) => {
        const base = previous ?? createEmptyProjectData()
        const next: ProjectFormData = { ...base }
        const mutableNext = next as Record<NepaFieldKey, ProjectFormData[NepaFieldKey]>
        const hasExistingValue = Object.prototype.hasOwnProperty.call(next, key)

        if (!value) {
          if (hasExistingValue) {
            delete mutableNext[key]
            return applyGeneratedProjectId(next, base.id)
          }
          return base
        }

        if (!hasExistingValue || mutableNext[key] !== value) {
          mutableNext[key] = value
          return applyGeneratedProjectId(next, base.id)
        }

        return base
      })
    },
    [setFormData]
  )

  const handleRunGeospatialScreen = useCallback(async () => {
    const prepared = prepareGeospatialPayload(formData.location_object ?? null)
    const messages = prepared.errors
    const ipacNotice = messages.find((message) => message.toLowerCase().includes("ipac"))
    const generalMessages = ipacNotice ? messages.filter((message) => message !== ipacNotice) : messages

    setGeospatialResults({
      environmentalMap: prepared.environmentalMap
        ? { status: "loading" }
        : { status: "error", error: generalMessages[0] ?? "Unable to prepare environmental map request." },
      nepassist: prepared.nepassist
        ? { status: "loading" }
        : { status: "error", error: generalMessages[0] ?? "Unable to prepare NEPA Assist request." },
      ipac: prepared.ipac
        ? { status: "loading" }
        : {
            status: "error",
            error: ipacNotice ?? generalMessages[0] ?? "IPaC is not available for this geometry."
          },
      lastRunAt: new Date().toISOString(),
      messages: generalMessages.length ? generalMessages : undefined
    })

    const tasks: Promise<void>[] = []

    if (prepared.environmentalMap) {
      const environmentalMapBody = {
        ...prepared.environmentalMap,
        sessionId: formData.id || undefined
      }

      tasks.push(
        (async () => {
          try {
            const response = await fetch("/api/geospatial/environmental-map", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(environmentalMapBody)
            })
            const text = await response.text()
            let payload: any = null
            if (text) {
              try {
                payload = JSON.parse(text)
              } catch {
                payload = { data: text }
              }
            }
            if (!response.ok) {
              const errorMessage =
                (payload && typeof payload === "object" && typeof payload.error === "string"
                  ? payload.error
                  : text) || `Environmental map request failed (${response.status})`
              throw new Error(errorMessage)
            }
            const map = payload && typeof payload === "object" ? payload.map : undefined
            if (!map?.url) {
              throw new Error("The environmental map service did not return a map URL.")
            }
            setGeospatialResults((previous) => ({
              ...previous,
              environmentalMap: {
                status: "success",
                summary: map,
                raw: payload,
                meta: { fileCount: Array.isArray(payload?.files) ? payload.files.length : 0 }
              }
            }))
          } catch (error) {
            const message = error instanceof Error ? error.message : "Environmental map request failed."
            setGeospatialResults((previous) => ({
              ...previous,
              environmentalMap: { status: "error", error: message }
            }))
          }
        })()
      )
    }

    if (prepared.nepassist) {
      const nepaBody = {
        coords: prepared.nepassist.coords,
        type: prepared.nepassist.type,
        bufferMiles: DEFAULT_BUFFER_MILES
      }

      tasks.push(
        (async () => {
          try {
            const response = await fetch("/api/geospatial/nepassist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(nepaBody)
            })
            const text = await response.text()
            let payload: any = null
            if (text) {
              try {
                payload = JSON.parse(text)
              } catch {
                payload = { data: text }
              }
            }
            if (!response.ok) {
              const errorMessage =
                (payload && typeof payload === "object" && typeof payload.error === "string"
                  ? payload.error
                  : text) || `NEPA Assist request failed (${response.status})`
              throw new Error(errorMessage)
            }
            const data = payload && typeof payload === "object" && "data" in payload ? payload.data : payload
            setGeospatialResults((previous) => ({
              ...previous,
              nepassist: {
                status: "success",
                summary: summarizeNepassist(data),
                raw: data,
                meta: payload?.meta
              }
            }))
          } catch (error) {
            const message = error instanceof Error ? error.message : "NEPA Assist request failed."
            setGeospatialResults((previous) => ({
              ...previous,
              nepassist: { status: "error", error: message }
            }))
          }
        })()
      )
    }

    if (prepared.ipac) {
      const ipacBody = {
        projectLocationWKT: prepared.ipac.wkt,
        includeOtherFwsResources: true,
        includeCrithabGeometry: false,
        saveLocationForProjectCreation: false,
        timeout: 5
      }

      tasks.push(
        (async () => {
          try {
            const response = await fetch("/api/geospatial/ipac", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(ipacBody)
            })
            const text = await response.text()
            let payload: any = null
            if (text) {
              try {
                payload = JSON.parse(text)
              } catch {
                payload = { data: text }
              }
            }
            if (!response.ok) {
              const errorMessage =
                (payload && typeof payload === "object" && typeof payload.error === "string"
                  ? payload.error
                  : text) || `IPaC request failed (${response.status})`
              throw new Error(errorMessage)
            }
            const data = payload && typeof payload === "object" && "data" in payload ? payload.data : payload
            setGeospatialResults((previous) => ({
              ...previous,
              ipac: {
                status: "success",
                summary: summarizeIpac(data),
                raw: data,
                meta: payload?.meta
              }
            }))
          } catch (error) {
            const message = error instanceof Error ? error.message : "IPaC request failed."
            setGeospatialResults((previous) => ({
              ...previous,
              ipac: { status: "error", error: message }
            }))
          }
        })()
      )
    }

    if (tasks.length === 0) {
      return
    }

    await Promise.allSettled(tasks)
  }, [formData.id, formData.location_object, formData.title])

  const isGeospatialRunning =
    geospatialResults.environmentalMap?.status === "loading" ||
    geospatialResults.nepassist.status === "loading" ||
    geospatialResults.ipac.status === "loading"

  const hasGeometry = Boolean(formData.location_object)

  const locationSummary = (
<div className="portal-static-panel">
                    <div className="portal-static-panel__section">
                      <h3>Location Description</h3>
                      <p>{formData.location_text?.trim() || "Not provided."}</p>
                    </div>
                    <div className="portal-static-panel__section">
                      <h3>Geometry</h3>
                      <p>{hasGeometry ? "Project geometry is attached." : "No project geometry attached yet."}</p>
                      {projectGisUpload.uploadedFile?.fileName ? (
                        <p className="portal-static-panel__meta">
                          Uploaded file: {projectGisUpload.uploadedFile.fileName}
                        </p>
                      ) : null}
                    </div>
                    <div className="portal-static-panel__section portal-static-panel__section--full">
                      <GeospatialResultsPanel geospatialResults={geospatialResults} />
                    </div>
                  </div>
  )
  const checklistSummary = (
<div className="portal-static-panel">
                  {!permitChecklistItems.length ? (
                    <p>No checklist items yet.</p>
                  ) : (
                    <ul className="portal-static-list">
                      {permitChecklistItems.map((item) => (
                        <li key={item.id} className="portal-static-list__item">
                          <div>
                            <p className="portal-static-list__title">{item.label}</p>
                            <p className="portal-static-list__meta">
                              {item.completed ? "Marked complete" : "Not complete"}
                              {item.notes ? ` • ${item.notes}` : ""}
                            </p>
                          </div>
                          {item.link ? (
                            <Link className="checklist-panel__link" to={item.link.href}>
                              {item.link.label}
                            </Link>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
  )
  const environmentSummary = (
<div className="portal-static-panel">
                  <div className="portal-static-panel__section">
                    <h3>{nepaFieldConfigs.nepa_categorical_exclusion_code?.title ?? "Categorical Exclusion"}</h3>
                    <p>{formData.nepa_categorical_exclusion_code?.trim() || "Not provided."}</p>
                  </div>
                  <div className="portal-static-panel__section">
                    <h3>{nepaFieldConfigs.nepa_conformance_conditions?.title ?? "Conditions for Conformance"}</h3>
                    <p>{formData.nepa_conformance_conditions?.trim() || "Not provided."}</p>
                  </div>
                  <div className="portal-static-panel__section portal-static-panel__section--full">
                    <h3>{nepaFieldConfigs.nepa_extraordinary_circumstances?.title ?? "Environmental Narrative"}</h3>
                    <p>{formData.nepa_extraordinary_circumstances?.trim() || "Not provided."}</p>
                  </div>
                </div>
  )
  const coreStepContent = isPaneEditing("core") ? (
              <CollapsibleCard
                className="form-panel"
                title="Core Project Data"
                description="Complete the core CEQ project fields."
                ariaLabel="Core project data"
                status={projectFormStatus}
                defaultExpanded
                actions={renderPaneAction("core")}
                dataAttributes={{
                  "data-tour-id": "portal-summary",
                  "data-tour-title": "Edit core project data",
                  "data-tour-intro":
                    "Open edit mode to update the core CEQ project fields. The Copilot can translate your notes into structured data."
                }}
              >
                <Form<ProjectFormData>
                  // Not the default "root": the page's mount node already has that id.
                  idPrefix="project"
                  schema={projectSchema}
                  uiSchema={projectUiSchema}
                  validator={projectValidator}
                  formData={formData}
                  onChange={handleChange}
                  onSubmit={handleSubmit}
                  onError={() => setHasAttemptedSave(true)}
                  liveValidate={hasAttemptedSave}
                  showErrorList={false}
                  transformErrors={transformProjectFormErrors}
                  templates={{ FieldErrorTemplate: PicFieldErrorTemplate }}
                >
                  <div className="form-panel__actions">
                    {documentUploadStatus ? (
                      <span
                        className={`form-panel__status-message status${
                          documentUploadStatus.type === "error" ? " status--error" : ""
                        }`}
                        aria-live="polite"
                      >
                        {documentUploadStatus.message}
                      </span>
                    ) : null}
                    <div className="form-panel__actions-group">
                      <button type="submit" className="usa-button primary" disabled={isSaving}>
                        {isSaving ? "Saving…" : "Save core project data"}
                      </button>
                      <button
                        type="button"
                        className="usa-button usa-button--outline secondary"
                        onClick={handleGenerateProjectReport}
                        disabled={!canGenerateReport || isGeneratingReport}
                        title={
                          !canGenerateReport
                            ? "Save the project data to enable report generation."
                            : undefined
                        }
                      >
                        {isGeneratingReport ? "Generating…" : "Generate PDF"}
                      </button>
                    </div>
                    <div className="summary-panel__status-group" aria-live="polite">
                      {isGeneratingReport ? (
                        <span className="summary-panel__status">Generating report…</span>
                      ) : projectReport?.generatedAt ? (
                        <span className="summary-panel__status">
                          {formattedReportTimestamp
                            ? `Generated ${formattedReportTimestamp}`
                            : `Generated ${projectReport.generatedAt}`}
                        </span>
                      ) : null}
                      {reportError ? (
                        <span className="summary-panel__status summary-panel__status--error" role="alert">
                          {reportError}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Form>
              </CollapsibleCard>
            ) : (
              <ProjectSummary
                data={formData}
                title="Core Project Data"
                defaultExpanded
                description="Review the saved project data here. Open edit mode when you want to update these fields."
                actions={
                  <>
                    <div className="summary-panel__buttons">
                      {renderPaneAction("core")}
                      <button
                        type="button"
                        className="usa-button usa-button--outline secondary"
                        onClick={handleGenerateProjectReport}
                        disabled={!canGenerateReport || isGeneratingReport}
                        title={
                          !canGenerateReport
                            ? "Save the project data to enable report generation."
                            : undefined
                        }
                      >
                        {isGeneratingReport ? "Generating…" : "Generate PDF"}
                      </button>
                      {projectReport ? (
                        <a
                          className="usa-button"
                          href={projectReport.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View latest PDF
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="usa-button"
                          disabled
                          title="Generate a report to enable the download."
                        >
                          View latest PDF
                        </button>
                      )}
                    </div>
                    <div className="summary-panel__status-group" aria-live="polite">
                      {isGeneratingReport ? (
                        <span className="summary-panel__status">Generating report…</span>
                      ) : projectReport?.generatedAt ? (
                        <span className="summary-panel__status">
                          {formattedReportTimestamp
                            ? `Generated ${formattedReportTimestamp}`
                            : `Generated ${projectReport.generatedAt}`}
                        </span>
                      ) : null}
                      {reportError ? (
                        <span className="summary-panel__status summary-panel__status--error" role="alert">
                          {reportError}
                        </span>
                      ) : null}
                    </div>
                  </>
                }
                dataAttributes={{
                  "data-tour-id": "portal-summary",
                  "data-tour-title": "Review core project data",
                  "data-tour-intro":
                    "Existing projects open in a read-only summary view. Select Edit on a pane when you want the Copilot and form controls."
                }}
              />
            )
  const locationStepContent = locationFieldDetail ? (
              isPaneEditing("location") ? (
                <LocationSection
                  key={locationSectionKey}
                  defaultExpanded
                  title="Location and Geospatial Data"
                  description={locationFieldDetail.description}
                  actions={renderPaneAction("location")}
                  placeholder={locationFieldDetail.placeholder}
                  rows={locationFieldDetail.rows}
                  locationText={formData.location_text}
                  geometry={formData.location_object}
                  activeUploadFileName={projectGisUpload.uploadedFile?.fileName}
                  enableFileUpload
                  onLocationTextChange={handleLocationTextChange}
                  onLocationGeometryChange={handleLocationGeometryChange}
                  geospatialResults={geospatialResults}
                  onRunGeospatialScreen={handleRunGeospatialScreen}
                  isRunningGeospatial={isGeospatialRunning}
                  hasGeometry={hasGeometry}
                  bufferMiles={DEFAULT_BUFFER_MILES}
                />
              ) : (
                <CollapsibleCard
                  className="location-section"
                  title="Location and Geospatial Data"
                  description="Review the saved location narrative, geometry, and geospatial screening outputs."
                  defaultExpanded
                  actions={renderPaneAction("location")}
                  status={
                    locationEstablished
                      ? { tone: "success", text: "Location established" }
                      : { tone: "danger", text: "Complete location and geospatial data" }
                  }
                  ariaLabel="Location and geospatial data"
                  dataAttributes={{
                    "data-tour-id": "portal-location",
                    "data-tour-title": "Review location data",
                    "data-tour-intro":
                      "Saved location text, geometry, and screening results appear here until you choose to edit them."
                  }}
                >
                  {locationSummary}
                </CollapsibleCard>
              )
            ) : null
  const checklistStepContent = isPaneEditing("checklist") ? (
              <PermittingChecklistSection
                title="Permitting Checklist"
                defaultExpanded
                description="Track anticipated permits and authorizations for this project."
                actions={renderPaneAction("checklist")}
                items={permitChecklistItems}
                onAddItem={handleAddChecklistItem}
                onToggleItem={handleToggleChecklistItem}
                onRemoveItem={handleRemoveChecklistItem}
                onBulkAddFromSeed={handleBulkAddFromSeed}
                hasRowAuthorization={hasRowAuthorizationChecklistItem}
                onAddRowAuthorization={handleAddRowAuthorization}
              />
            ) : (
              <CollapsibleCard
                className="checklist-panel"
                title="Permitting Checklist"
                description="Review the permits and authorizations currently associated with this project."
                defaultExpanded
                actions={renderPaneAction("checklist")}
                status={
                  permittingChecklistCreated
                    ? {
                        tone: "success",
                        text: `${manualPermitChecklistItems.length} item${manualPermitChecklistItems.length === 1 ? "" : "s"} listed`
                      }
                    : { tone: "danger", text: "Create the permitting checklist" }
                }
                ariaLabel="Permitting checklist"
                dataAttributes={{
                  "data-tour-id": "portal-checklist",
                  "data-tour-title": "Review permitting checklist",
                  "data-tour-intro":
                    "Checklist items and integration links stay visible here until you choose to edit the list."
                }}
              >
                {checklistSummary}
              </CollapsibleCard>
            )
  const environmentStepContent = isPaneEditing("environment") ? (
              <NepaReviewSection
                title="Environmental Review"
                defaultExpanded
                description="Capture environmental review information and pre-screening process details."
                actions={renderPaneAction("environment")}
                values={{
                  nepa_categorical_exclusion_code: formData.nepa_categorical_exclusion_code,
                  nepa_conformance_conditions: formData.nepa_conformance_conditions,
                  nepa_extraordinary_circumstances: formData.nepa_extraordinary_circumstances
                }}
                fieldConfigs={nepaFieldConfigs}
                onFieldChange={handleNepaFieldChange}
                onSavePreScreeningData={handleSavePreScreeningData}
                onSubmitPreScreeningData={handleSubmitPreScreeningData}
                preScreeningSubmitState={decisionSubmitState}
                isProjectSaving={isSaving}
                canSubmitPreScreening={hasSavedSnapshot}
                onShowProcessInformation={handleShowProcessInformation}
                isProcessInformationLoading={processInformationState.status === "loading"}
                status={nepaStatus}
              />
            ) : (
              <CollapsibleCard
                className="form-panel"
                title="Environmental Review"
                description="Review the environmental review information currently saved for this project."
                defaultExpanded
                actions={renderPaneAction("environment")}
                status={nepaStatus}
                ariaLabel="Environmental review"
                dataAttributes={{
                  "data-tour-id": "portal-nepa",
                  "data-tour-title": "Review environmental information",
                  "data-tour-intro":
                    "Environmental review information is read-only by default for existing projects and becomes editable when you open that pane."
                }}
              >
                {environmentSummary}
              </CollapsibleCard>
            )
  const uploadDocumentButton = (
                      <button
                        type="button"
                        className="usa-button usa-button--outline secondary"
                        onClick={handleOpenDocumentModal}
                        disabled={!canUploadDocument}
                        title={
                          !canUploadDocument
                            ? "Save the project data before uploading documents."
                            : undefined
                        }
                      >
                        Upload supporting document
                      </button>
  )
  const supportingDocumentsList = (
<>
                    {supportingDocuments.length > 0 ? (
                      <div className="supporting-documents" aria-live="polite">
                        <p className="supporting-documents__heading">Uploaded documents</p>
                        <ul className="supporting-documents__list">
                          {supportingDocuments.map((document) => {
                            const uploadedAt = formatDocumentTimestamp(document.uploadedAt)
                            const fileSizeLabel = formatFileSize(document.fileSize)
                            const metaParts: string[] = []
                            if (document.fileName) {
                              metaParts.push(document.fileName)
                            }
                            if (fileSizeLabel) {
                              metaParts.push(fileSizeLabel)
                            }
                            if (uploadedAt) {
                              metaParts.push(`Uploaded ${uploadedAt}`)
                            }
                            const metaText = metaParts.join(" • ")
                            return (
                              <li key={document.id} className="supporting-documents__item">
                                <a
                                  className="supporting-documents__link"
                                  href={document.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {document.title}
                                </a>
                                {metaText ? <span className="supporting-documents__meta">{metaText}</span> : null}
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    ) : null}
</>
  )

  const stepGroups: StepNavGroup[] = [
    {
      id: "setup",
      title: "PROJECT SETUP",
      steps: [
        { id: "overview", label: "Project Overview", done: coreProjectDataComplete },
        {
          id: "details",
          label: "Project Details",
          done: coreProjectDataComplete,
          missing: hasAttemptedSubmit && !coreProjectDataComplete
        },
        { id: "location", label: "Location and Screening", done: locationEstablished },
        { id: "documents", label: "Documents", done: supportingDocuments.length > 0 }
      ]
    },
    {
      id: "permits",
      title: "PERMITS AND REVIEWS",
      steps: [
        { id: "checklist", label: "Permitting Checklist", done: permittingChecklistCreated },
        { id: "environment", label: "Environmental Review", done: environmentalReviewComplete }
      ]
    },
    {
      id: "submit",
      title: "SUBMIT",
      steps: [{ id: "review", label: "Review and Submit", done: decisionSubmitState.status === "success" && decisionSubmitState.action === "submit" }]
    }
  ]
  const allSteps = stepGroups.flatMap((group) => group.steps)
  const requestedStep = searchParams.get("step")
  const activeStep =
    requestedStep && allSteps.some((step) => step.id === requestedStep)
      ? requestedStep
      : isNewProject
        ? "details"
        : "overview"
  const activeStepIndex = allSteps.findIndex((step) => step.id === activeStep)
  const previousStep = activeStepIndex > 0 ? allSteps[activeStepIndex - 1] : undefined
  const nextStep = activeStepIndex < allSteps.length - 1 ? allSteps[activeStepIndex + 1] : undefined
  const currentStepLabel = allSteps[activeStepIndex]?.label ?? "Project Overview"
  const goToStep = (stepId: string) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set("step", stepId)
    setSearchParams(nextParams)
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0 })
    }
  }
  const incompleteSteps = allSteps.filter(
    (step) => step.id !== "overview" && step.id !== "review" && step.id !== "documents" && !step.done
  )
  const linkedWorkflowItems = permitChecklistItems.filter((item) => Boolean(item.link))
  const handleReviewSubmit = () => {
    setHasAttemptedSubmit(true)
    if (!coreProjectDataComplete) {
      return
    }
    void handleSubmitPreScreeningData()
  }

  return (
    <CopilotSidebar
      instructions={instructions}
      suggestions={conversationStarters}
      defaultOpen={isNewProject}
      clickOutsideToClose={false}
      labels={{ title: "Permitting Copilot" }}
      RenderSuggestionsList={ConversationStartersList}
    >
      <CopilotOpenSync requestKey={copilotOpenRequest} />
      <main className="app app--case">
        <div className="project-bar" role="region" aria-label="Current project">
          <div className="project-bar__inner">
            <p className="project-bar__eyebrow">{isNewProject && !formData.id ? "New project" : "Project"}</p>
            <h1 className="project-bar__title">{formData.title?.trim() || "Untitled project"}</h1>
            {formData.id ? <p className="project-bar__meta">Project ID {formData.id}</p> : null}
          </div>
        </div>
        <div className="app__inner">
          {projectLoadState.status === "loading" ? (
            <div className="usa-alert usa-alert--info usa-alert--slim" role="status" aria-live="polite">
              <div className="usa-alert__body">
                <p className="usa-alert__text">Loading project data…</p>
              </div>
            </div>
          ) : null}

          {projectLoadState.status === "error" ? (
            <div className="usa-alert usa-alert--error" role="alert">
              <div className="usa-alert__body">
                <h3 className="usa-alert__heading">Unable to load project data.</h3>
                <p className="usa-alert__text">{projectLoadState.message ?? "Please try again."}</p>
              </div>
            </div>
          ) : null}

          {showRuntimeWarning ? (
            <div className="usa-alert usa-alert--warning usa-alert--slim" role="alert">
              <div className="usa-alert__body">
                <h3 className="usa-alert__heading">Copilot runtime URL not configured.</h3>
                <p className="usa-alert__text">
                  Set <code>VITE_COPILOTKIT_RUNTIME_URL</code> in <code>.env</code>. The form will continue to work
                  without live Copilot responses.
                </p>
              </div>
            </div>
          ) : null}

          <div className="portal-actionbar" role="region" aria-label="Project save and submit actions">
            <div className="portal-actionbar__status" aria-live="polite">
              {isSaving ? (
                <span className="portal-actionbar__saving">Saving…</span>
              ) : saveError ? (
                <span className="portal-actionbar__error" role="alert">
                  {saveError}
                </span>
              ) : lastSaved ? (
                <span className="portal-actionbar__saved">All changes saved · {lastSaved}</span>
              ) : (
                <span className="portal-actionbar__unsaved">
                  Changes save automatically once the project has a title.
                </span>
              )}
              {decisionSubmitState.status !== "idle" && decisionSubmitState.message ? (
                <span
                  className={`portal-actionbar__prescreening${
                    decisionSubmitState.status === "error" ? " portal-actionbar__error" : ""
                  }`}
                  role={decisionSubmitState.status === "error" ? "alert" : undefined}
                >
                  {decisionSubmitState.message}
                </span>
              ) : null}
            </div>
            <div className="portal-actionbar__buttons">
              <button
                type="button"
                className="usa-button usa-button--outline secondary"
                onClick={handleSaveNow}
                disabled={isSaving}
              >
                {isSaving ? "Saving…" : "Save project data"}
              </button>
            </div>
          </div>


          <div className="case-layout">
            <StepSideNav groups={stepGroups} activeStepId={activeStep} onSelect={goToStep} />
            <section className="case-layout__content" aria-labelledby="portal-step-heading">
              <h2 id="portal-step-heading" className="visually-hidden">
                {currentStepLabel}
              </h2>
              {activeStep === "overview" ? (
                <div className="step-card">
                  <div className="step-card__header">
                    <div>
                      <h2 className="step-card__title">Project Overview</h2>
                      <p className="step-card__intro">
                        Work through each step on the left, in any order. Save as you go; changes also save automatically
                        once the project has a title. The Permitting Copilot can fill in fields for you from a plain
                        description of your project.
                      </p>
                    </div>
                    <div className="step-card__actions">
                      <button type="button" className="usa-button secondary" onClick={() => startPortalTour()}>
                        Take a Tour
                      </button>
                      <button type="button" className="usa-button usa-button--outline secondary" onClick={handleReset}>
                        Reset Form
                      </button>
                    </div>
                  </div>
                  <PortalProgressIndicator
            progress={portalProgress}
            coreProjectDataStarted={coreProjectDataStarted}
            coreProjectDataComplete={coreProjectDataComplete}
            locationEstablished={locationEstablished}
            permittingChecklistCreated={permittingChecklistCreated}
            environmentalReviewComplete={environmentalReviewComplete}
          />

                  <h3 className="step-card__subheading">Your steps</h3>
                  <ul className="case-steps">
                    {stepGroups.flatMap((group) => group.steps).filter((step) => step.id !== "overview").map((step) => (
                      <li key={step.id} className="case-steps__item">
                        <button type="button" className="usa-button usa-button--unstyled link-button case-steps__link" onClick={() => goToStep(step.id)}>
                          {step.label}
                        </button>
                        <span className={`case-steps__state${step.done ? " case-steps__state--done" : ""}`}>
                          {step.done ? "Complete" : "Not complete"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <h3 className="step-card__subheading">Applications and reviews</h3>
                  {linkedWorkflowItems.length ? (
                    <ul className="case-steps">
                      {linkedWorkflowItems.map((item) => (
                        <li key={item.id} className="case-steps__item">
                          <span>{item.label}</span>
                          {item.link ? (
                            <Link className="case-steps__link" to={item.link.href}>
                              {item.link.label}
                            </Link>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="step-card__hint">
                      When your permitting checklist includes a permit or review that HelpPermitMe can start, it appears
                      here with a link to begin it.
                    </p>
                  )}
                </div>
              ) : null}
              {activeStep === "details" ? coreStepContent : null}
              {activeStep === "location" ? locationStepContent : null}
              {activeStep === "documents" ? (
                <div className="step-card">
                  <h2 className="step-card__title">Documents</h2>
                  <p className="step-card__intro">
                    Add supporting documents (PDF, DOCX, JPG or PNG) and create a PDF report of the project. Save the
                    project first; documents are attached to the saved project.
                  </p>
                  <div className="step-card__actions step-card__actions--start">
                    {uploadDocumentButton}
                    <button
                      type="button"
                      className="usa-button usa-button--outline secondary"
                      onClick={handleGenerateProjectReport}
                      disabled={!canGenerateReport || isGeneratingReport}
                    >
                      {isGeneratingReport ? "Generating…" : "Generate PDF Report"}
                    </button>
                    {projectReport ? (
                      <a className="usa-button usa-button--outline secondary" href={projectReport.url} target="_blank" rel="noopener noreferrer">
                        View Latest PDF Report
                      </a>
                    ) : null}
                  </div>
                  {!canGenerateReport ? (
                    <p className="step-card__hint">Save the project data to add documents and create a report.</p>
                  ) : null}
                  <div aria-live="polite">
                    {documentUploadStatus ? (
                      <p className={`status${documentUploadStatus.type === "error" ? " status--error" : ""}`}>
                        {documentUploadStatus.message}
                      </p>
                    ) : null}
                    {reportError ? <p className="status status--error">{reportError}</p> : null}
                    {projectReport?.generatedAt ? (
                      <p className="step-card__hint">
                        Report generated {formattedReportTimestamp ?? projectReport.generatedAt}
                      </p>
                    ) : null}
                  </div>
                  {supportingDocuments.length ? (
                    supportingDocumentsList
                  ) : (
                    <p className="step-card__hint">No documents added yet.</p>
                  )}
                </div>
              ) : null}
              {activeStep === "checklist" ? checklistStepContent : null}
              {activeStep === "environment" ? environmentStepContent : null}
              {activeStep === "review" ? (
                <div className="step-card">
                  <h2 className="step-card__title">Review and Submit</h2>
                  <p className="step-card__intro">
                    Check each section, then submit your project for pre-screening. Only the required project details
                    must be complete; other gaps are flagged but do not stop you.
                  </p>
                  <ReviewAccordion
                    sections={[
                      {
                        id: "details",
                        title: "Project Details",
                        missing: hasAttemptedSubmit && !coreProjectDataComplete,
                        content: <CoreReviewSummary data={formData} />
                      },
                      { id: "location", title: "Location and Screening", content: locationSummary },
                      {
                        id: "documents",
                        title: "Documents",
                        content: supportingDocuments.length ? supportingDocumentsList : <p>No documents added.</p>
                      },
                      { id: "checklist", title: "Permitting Checklist", content: checklistSummary },
                      { id: "environment", title: "Environmental Review", content: environmentSummary }
                    ]}
                  />
                  {incompleteSteps.length ? (
                    <div className="pic-alert pic-alert--warning" role="status">
                      <p className="pic-alert__heading">Not yet complete</p>
                      <ul className="pic-alert__list">
                        {incompleteSteps.map((step) => (
                          <li key={step.id}>
                            <button type="button" className="usa-button usa-button--unstyled link-button" onClick={() => goToStep(step.id)}>
                              {step.label}
                            </button>
                            {step.id === "details" ? " (required before you can submit)" : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {hasAttemptedSubmit && !coreProjectDataComplete ? (
                    <p className="pic-field-error" role="alert">
                      Complete the required project details before submitting.
                    </p>
                  ) : null}
                  {decisionSubmitState.status !== "idle" && decisionSubmitState.message ? (
                    <p
                      className={`status${decisionSubmitState.status === "error" ? " status--error" : ""}`}
                      role={decisionSubmitState.status === "error" ? "alert" : "status"}
                    >
                      {decisionSubmitState.message}
                    </p>
                  ) : null}
                  <div className="step-card__actions step-card__actions--start">
              <button
                type="button"
                className="usa-button primary"
                onClick={handleReviewSubmit}
                disabled={decisionSubmitState.status === "saving" || isSaving}
              >
                {decisionSubmitState.status === "saving" && decisionSubmitState.action === "submit"
                  ? "Submitting…"
                  : "Submit Pre-Screening"}
              </button>
                  </div>
                </div>
              ) : null}
              <div className="step-pager">
                {previousStep ? (
                  <button type="button" className="usa-button usa-button--outline secondary" onClick={() => goToStep(previousStep.id)}>
                    Previous: {previousStep.label}
                  </button>
                ) : (
                  <span />
                )}
                {nextStep ? (
                  <button type="button" className="usa-button" onClick={() => goToStep(nextStep.id)}>
                    Next: {nextStep.label}
                  </button>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      </main>
      <DocumentUploadModal
        isOpen={isDocumentModalOpen}
        onDismiss={handleCloseDocumentModal}
        onSubmit={handleDocumentUpload}
      />
      <ProcessInformationModal
        isOpen={isProcessModalOpen}
        state={processInformationState}
        onDismiss={handleCloseProcessModal}
        onRetry={handleRetryProcessInformation}
      />
    </CopilotSidebar>
  )
}

const defaultRuntimeUrl = getRuntimeUrl() ?? "/api/copilotkit-runtime"

function PortalPage() {
  const { runtimeMode } = useCopilotRuntimeSelection()
  const runtimeUrl = getRuntimeUrl()

  const effectiveRuntimeUrl =
    runtimeMode === "custom"
      ? CUSTOM_ADK_PROXY_URL
      : runtimeUrl ?? defaultRuntimeUrl
  const showRuntimeWarning = runtimeMode === "default" && !runtimeUrl

  return (
    <CopilotKit
      key={runtimeMode}
      runtimeUrl={effectiveRuntimeUrl}
      useSingleEndpoint
    >
      <ProjectFormWithCopilot showRuntimeWarning={showRuntimeWarning} />
    </CopilotKit>
  )
}

export default PortalPage
