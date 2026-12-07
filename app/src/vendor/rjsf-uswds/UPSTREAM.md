# rjsf-uswds upstream provenance

This directory is an unmodified source snapshot of the first-party
`rjsf-uswds` package: a U.S. Web Design System theme for React JSON Schema
Form that emits USWDS markup directly.

| Field | Value |
|---|---|
| Repository | `direwolfvm/uswds-rjsf` |
| Commit | `2a42bd6` |
| Source path | `packages/rjsf-uswds/src` |
| Package version | `0.1.0` |
| Declared license | `Apache-2.0` |
| Imported | `2026-12-07` |

The package is not published to the npm registry, so the app compiles this
source itself (import from `app/src/vendor/rjsf-uswds`). It adds no dependency: its
only requirements are `@rjsf/core` 6, `@rjsf/utils` 6 and React, which the app
already has, plus the USWDS stylesheet loaded in `src/main.tsx`.

To update: copy `packages/rjsf-uswds/src` from the new upstream commit over
this directory, review the diff, update the table above, and run lint,
test and build (`npm run lint`, `npm run test:run`, `npm run build`).
