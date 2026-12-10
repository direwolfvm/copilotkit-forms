# Master prompt: HelpPermitMe

This document is a prompt for a coding agent. Give it to any capable coding
agent, together with an empty repository, to build HelpPermitMe. It does not depend
on any particular agent, model, or vendor, and it refers only to public
resources.

## 1. How to use this prompt

1. Create an empty git repository and open it with your coding agent.
2. Give the agent this whole document as its instructions.
3. Work through the build phases in section 6 in order. Each phase ends with
   acceptance checks; ask the agent to show that they pass before moving on.
4. Decide up front which optional services in section 7 you have. Tell the
   agent to skip the rest.
5. Review the result yourself. Access control, accessibility, and any
   production deployment need human review; an agent's report is not sign-off.

Instructions to the agent:

- Read the public references in section 3 before writing code.
- If a referenced resource or service is unavailable to you, do not stop.
  Follow the fallback written next to it, record the gap in the README, and
  continue. Every optional service must be off by default and the application
  must work without it.
- **Do not create seed data.** Do not write sample records, demonstration
  content, default accounts, or reference lists into migrations, seed files,
  or scripts. The application starts empty; the user populates it. Tests
  create and remove their own synthetic records.
- Never commit credentials. Commit an example environment file with variable
  names and empty values only.
- Record significant decisions as short architecture decision records in
  `docs/decisions/`.

## 2. What you are building

A project intake and permitting portal for someone proposing a project that
needs federal permits or environmental review. It is a demonstration of a
"front door": one place to describe a project once, learn what it will
require, and hand off to the systems that process each permit.

A user can:

- describe a project in a structured form aligned to the federal permitting
  data standard, with an assistant panel that can explain fields and propose
  values;
- draw the project footprint on a map or upload it as GeoJSON, KML, or KMZ;
- run environmental screening for that footprint against public federal
  services and see the results summarized;
- build a permitting checklist: the permits and reviews the project is likely
  to need, added by hand or suggested by the assistant;
- record information for a NEPA review;
- save and resume, with autosave, and receive a short public-facing project
  identifier on first save;
- generate a PDF project report and upload supporting documents;
- continue into connected case-management systems (for example a right-of-way
  permit application, a complex environmental review, a species consultation,
  a historic preservation review) and see their status come back;
- browse their projects as a list, as a tree of projects and processes, and
  through an analytics view of workflow activity;
- read reference pages: a permit and authorization inventory, agency NEPA
  guidance, a shared-services directory, and developer tools.

Every page states that this is a demonstration, not an official government
website, and not a system of record.

Reference pages are driven by content files the user writes. Ship none; render
clear empty states.

## 3. Public references

| Resource | Where | Used for |
| --- | --- | --- |
| NEPA and Permitting Data and Technology Standard, version 1.2 | <https://github.com/GSA-TTS/pic-standards>, tag `v1.2.0`; `src/database/schema-v1.2.0.sql`, `src/jsonschema/`, `src/openapi/` | Entity names and fields |
| The same standard, version 1.3 (release candidate) | same repository, tag `v1.3.0-rc.1`; `docs/data-standard-v1.3.md`, `src/database/schema-v1.3.0.sql`, annexes under `src/data-standards-annex/` | Entity definitions, implementation guide, annexes |
| U.S. Web Design System (USWDS) | <https://designsystem.digital.gov> | Components, markup, accessibility guidance |
| react-jsonschema-form (RJSF) | <https://rjsf-team.github.io/react-jsonschema-form/> | The project form |
| USFWS IPaC | <https://ipac.ecosphere.fws.gov> (see its public API documentation) | Species and habitat screening; project-location handoff |
| EPA NEPAssist | <https://www.epa.gov/nepa/nepassist> | Environmental screening |
| NEPA MCP toolkit (PNNL) | <https://github.com/pnnl/nepa-mcp> | Optional research tools for the assistant |
| Model Context Protocol | <https://modelcontextprotocol.io> | Optional tool integration |
| Cloud Foundry documentation | <https://docs.cloudfoundry.org> | Deployment planning (section 9) |
| The Twelve-Factor App | <https://12factor.net> | Configuration and deployment shape |

Fallback: if you cannot reach the standards repository, ask the user for the
schema file. Do not invent the core tables.

## 4. Architecture and stack

| Layer | Stack | Property to keep |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, client-side routing | Single-page application with deep links |
| Server | Node.js, Express | Serves the built application and every same-origin proxy; the browser never calls a third-party service directly with a credential |
| Data | PostgreSQL behind a REST interface with row-level security, plus private object storage (the stack uses Supabase) | Tenant-scoped rows; public client key only in the browser path |
| Forms | RJSF with USWDS templates | The project form is a JSON Schema with field metadata |
| Maps | A web mapping library with drawing and place search | GeoJSON in and out |
| Assistant | An open-source in-application assistant framework with a self-hosted runtime, reached through a same-origin proxy | See section 7 |
| Tests | Unit tests, and browser end-to-end tests run against a non-production backend | |

Design decisions:

1. **The data standard's entities are the shared vocabulary.** The portal
   stores a project, a "pre-screening" process instance, decision payloads,
   case events, GIS data, and documents using the standard's tables. Connected
   systems use the same entities, which is what makes handoff possible.
2. **Runtime configuration.** The server emits browser configuration from its
   environment at a `no-store` endpoint, so changing a setting does not require
   a new build.
3. **Everything external goes through the server.** Database, storage,
   assistant runtime, screening services, and connected systems are reached by
   same-origin routes that validate and bound their input. Server-only keys
   never reach the browser.
4. **Linkage, not shared identifiers.** A record handed to another system
   carries the source project identifier in the standard's extension field.
   Never assume numeric identifiers match across systems or environments;
   resolve process models and steps by a stable reference name.
5. **The assistant is advisory.** It reads bounded context and proposes
   changes through a small set of registered actions. Application code
   normalizes, validates, and saves.
6. **Tenant scope on every row.** Each connected data domain is scoped by a
   tenant identifier enforced by row-level security.

## 5. Data

Use the standard's schema: `project`, `process_model`, `process_instance`,
`decision_element`, `process_decision_payload`, `case_event`, `gis_data`,
`document`. Add a `tenant` scope column and policies.

The portal needs one process model of its own, for pre-screening, with
decision elements for: core project information, each screening result, the
permitting checklist, and NEPA review information. Provide a documented setup
action that creates this structural record for a tenant the user names. It
contains no project data.

Save lifecycle:

1. A new draft lives in browser state.
2. Autosave or an explicit save creates or updates the project, the
   pre-screening process instance, GIS data, and case events.
3. The first save assigns the public-facing identifier.
4. Screening stores normalized summaries and the raw responses.
5. Saving or submitting pre-screening upserts one payload per decision element.
6. Reports and uploads go to private storage with a `document` record.
7. Project views reconstruct state from these records and merge in the status of
   linked external workflows.

## 6. Build phases

### Phase 1: Shell and project form

Application shell with USWDS, routing, the demonstration notice, runtime
configuration endpoint, health endpoint. The project form from a JSON Schema
of the standard's project entity, with field descriptions and UI hints.

Acceptance: public pages work with no backend configured; features that need
a missing dependency say so plainly instead of failing.

### Phase 2: Persistence

The same-origin data proxy, schema and policies, the pre-screening setup
action, save lifecycle, autosave, and "My projects".

Acceptance: a project round-trips; a second tenant cannot read it; tests show
the server-only key is absent from every browser response.

### Phase 3: Location and screening

Draw or upload a footprint; normalize to GeoJSON with centroid and extent.
Server proxies to the screening services, run in parallel, each with a
timeout and its own error state. A resource check page that screens a location
without creating a project.

Fallback: the services are public but may change or rate-limit. Show
"screening unavailable" and let the user continue.

Acceptance: geometry round-trips; proxies reject malformed and oversized
input; a project can be completed with both services down.

### Phase 4: Checklist, NEPA information, reports, documents

Permitting checklist with add, edit, complete, and remove. NEPA information
page. PDF project report. Supporting document upload with type and size
validation.

### Phase 5: Assistant (optional)

Define one server-side interface for language model calls (chat completion
with streaming, structured output against a JSON Schema, and tool calling
where needed). Select the provider, model name, endpoint, and credential by
environment variables with neutral names. Write no provider's name into
application logic, prompts, or UI; any provider with these capabilities,
including a self-hosted model, must work by changing configuration. When
nothing is configured, hide every model-backed control. Treat user content,
uploaded files, and tool results as untrusted input to the model, and
rate-limit model-backed routes.

- A side panel that reads the form, a human-readable project summary,
  screening results, and the checklist.
- Registered actions: update project fields (with type coercion and schema
  validation), reset the form, add or update checklist items, and ask a NEPA
  research question with the current project as optional context.
- A settings page that switches between configured runtimes without changing
  saved data.
- A failure to initialize disables the panel and leaves the form usable.

Acceptance: with nothing configured there are no assistant controls; with a
stub runtime, tests cover each action and rejection of invalid field values.

### Phase 6: Connected workflows (optional)

Define one adapter interface for a connected case-management system: find the
target process model and its steps by stable reference name, authenticate as
the user, create or update a linked project and process, save section
payloads, upload file fields, submit, and read back status and case events.
Implement an adapter only for systems the user actually has. For each, keep a
local shadow process and a linkage event so status can be shown and linkage
can be recovered.

If you also build the sibling permit application and review applications from
their own master prompts, they are natural targets. Otherwise leave the
"continue into" controls hidden.

Acceptance: with no connected system configured the portal is complete; with a
stub system, tests cover create, update, submit, status read, and linkage
recovery.

### Phase 7: Explorer, analytics, reference pages

Project tree and detail views, workflow analytics from case events, reference
pages driven by user content files, guided tours, themes, and a cleanup tool
for a user's own test projects.

### Phase 8: Hardening

Security headers, input limits, dependency audit, license check, software
bill of materials, secret scan, accessibility checks.

## 7. External services

| Service | Needed for | Status | If you do not have it |
| --- | --- | --- | --- |
| PostgreSQL with a REST layer, and object storage | Saving anything | Required, open-source options exist | None |
| Screening services | Phase 3 | Public, no account | Skip screening |
| Map tiles and drawing library | Phase 3 | Public and open-source options exist | Use an open-source library with OpenStreetMap tiles |
| Language model and assistant runtime | Phase 5 | Optional, your own | Skip phase 5 |
| NEPA research tools | Phase 5 research action | Optional, public source, you host it | Omit the action |
| Connected case-management systems | Phase 6 | Optional, your own | Skip phase 6 |

## 8. Sign-in

The portal itself is open: anyone can start a project, and projects are
scoped to a tenant. Do not put sensitive information in it, and say so on the
page. Connected systems manage their own sign-in; the portal signs the user
in to each one when they continue into it and holds that session only in
memory.

If you want accounts on the portal itself:

- Use an identity service or a maintained library rather than writing password
  or session handling yourself. Support OpenID Connect with a provider the
  user configures, and local accounts where the application needs them.
- Cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, and host-prefixed. There is
  no default secret; refuse to start if one is missing.
- Link single sign-on identities by the provider's stable subject identifier,
  never automatically by email address.
- Redirects after sign-in go only to same-site paths.
- If the user wants one-click demonstration accounts, put them behind an
  explicit setting that is off by default. The accounts and their credentials
  are the user's to create.

## 9. Deployment planning

Plan for a Cloud Foundry based platform as a service, such as cloud.gov. This
section describes what to prepare. It deliberately contains no organization,
space, application name, route, or credential; supply your own.

- **Process.** One Node.js web process on a platform-maintained buildpack,
  serving the static build and the proxies.
- **Backing services.** PostgreSQL and object storage from the platform's
  marketplace, or an external managed service, reached only by the server.
- **Deploy input.** The deploy script refuses an environment file that
  contains a privileged database key; this application uses only the public
  client key and row-level security.
- **Configuration.** All settings and credentials are environment variables
  set on the platform, or service bindings. The manifest lists no secret
  values and is written so that a push does not erase variables set on the
  platform. Fail at start-up when a required server credential is missing.
- **Network.** Platforms of this kind often restrict outbound traffic. Plan an
  egress proxy and allow-list for each external service you enabled, and make
  outbound requests honor the proxy variables.
- **Health and rollout.** An HTTP health check on the health endpoint, a
  rolling push, and a documented rollback to the previous build.
- **Deploy script.** Dry run by default, acting only with an explicit flag. It
  confirms the target it is logged in to, builds, pushes, sets configuration,
  binds services, and checks health.
- **Before production.** A risk assessment, the security authorization your
  organization requires, an accessibility review against Section 508, and
  backup and recovery for any stored data. A demonstration deployment should
  say plainly on every page that it is a demonstration.

Write a "Deploy" section in the README that names your own target, the
command, and the health URL.

## 10. Done checklist

- [ ] A project can be described, located, screened, given a checklist, saved,
      resumed, and reported, with every optional service unconfigured except
      the database.
- [ ] The repository contains no seed data, reference catalog entries, default
      accounts, or credentials.
- [ ] Tables match the chosen version of the data standard, stated in the
      README.
- [ ] No server-only credential appears in any browser response.
- [ ] No numeric identifier is assumed to match across systems.
- [ ] The assistant is provider-neutral, off by default, and cannot save
      without application validation.
- [ ] Automated accessibility checks pass and a person has reviewed keyboard
      and screen reader behavior.
