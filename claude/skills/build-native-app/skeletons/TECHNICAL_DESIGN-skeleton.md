# Skeleton — Native App Technical Design

Tailored from the Pivotly Design Pipeline's Technical Design skeleton for a **native app** — a
`app` + `app_page` manifest pointing at a **built `index.html` bundle**, running over **already-published**
`domain` / `data_view` / `picklist` config items. It is NOT a feature LLD: there is no new DDL, no
worker, no API layer authored here (those are config items / the Design Pipeline's territory).

**How to use:** substitute `<App>` / `<app-slug>`. Follow the section order; drop only a section the app
genuinely doesn't need. State every fact **once** and **reference** it elsewhere (a slug, a claim, a
runtime rule is written in one place and cited, never restated differently). Carry **one worked example**
through §8. If the Design Pipeline supplied a full design set, this document is the thin **app layer** over
it — reference the upstream Technical Design / LLDs in Appendix B, do not duplicate them.

**Approval rule:** this design is NOT approvable while any row in **§5 Data & capability mapping** is
unmapped, or any line of the Implementation Checklist's **§5.1 (before the design approval)** is unresolved.
Its §5.2 lines (every reference published) are checked before the build, after Phase 0.

**Sequence (strict):** authored **after** the gap analysis (pipeline step 3, so the reuse-vs-to-author map
is real) and **before** the Implementation Checklist, which is *derived from this document once it is
settled* — mapping complete and open Decisions resolved or deferred. Do not begin the checklist until this
TD is settled and presented.

---

# Pivotly <App> — Technical Design (Native App)

## 1. Purpose & audience
What the app is, the problem it solves for its users, and who operates it. Plain framing; name the one
governing rule of its architecture (it is a manifest + a built bundle over published config items).

## 2. Scope
What this app does and explicitly does **not** do. Out of scope by construction: new domains/DDL, workers,
API endpoints, and any server-side compute — those are config items (author via `manage-domain` /
`manage-data-view` / `manage-picklist`) or belong to the Design Pipeline.

## 3. Architecture overview & platform mapping
The app as an `app`/`app_page` manifest pointing at a built single-file `index.html`; the runtime contract
in one rule (blob-URL iframe, **absolute API base baked at build**, auth bridge). Then **reuse vs to-author**:
a table of the published `domain`/`data_view`/`picklist` items the app reuses, and the ones that must be
**authored and published first** (from the gap analysis, step 3 of the pipeline). Nothing net-new is
invented in app code.

## 4. Pages
One row per page: purpose, route `path`, menu `label`, `display_order`, `show_in_menu`; the data sources it
reads/writes (domains/dataviews); the actions it exposes; and its `required_claims` (always including
`<page_slug>.view`). This is the app's "operations" section.

## 5. § Data & capability mapping  *(MANDATORY — gates approval)*
Every screen/section and every input field → the backing config item + slug:
`data_view:<slug>` for anything aggregated/grouped/charted, `picklist:<slug>` for any choice field,
`domain:<slug>` for a stored entity. Mark each `[existing]` or `[to-author]`. **The design is not approved
while any row is unmapped.** This table is the traceability spine the Implementation Checklist and the
consistency check read from.

## 6. Runtime contract & configuration
`runtime_package` (`package_type`, `file_storage_location_slug`, `path` = folder **id**, `entry_file`); the
baked values (`VITE_PIVOTLY_API_BASE` = the API base without the version, from `pivotly_server_info`
`api_base_url`; `VITE_PIVOTLY_APP_SLUG`; the tenant, if any, with its confirmed scope: records only
`VITE_PIVOTLY_DATA_TENANT_ID` or every call `VITE_PIVOTLY_TENANT_ID`, LLD-2 §6a); the auth bridge
(`PIVOTLY_APP_READY` → `PIVOTLY_APP_CONFIG` → `PIVOTLY_AUTH_TOKEN_UPDATED`), 401-refresh-once, and
config-error surfacing when a baked value is missing or wrong. State each rule once; the scaffold's
`src/pivotly/bridge.js` and `src/pivotly/api/`
implements it — do not weaken it.

## 7. Security & claims model
Claim grammar (`object.action`, exactly two dot-segments); per-page self-gate (`<page_slug>.view`); action
claims (`workflow.run`, `file.write`, …); the app `security.claims[]` as a superset of every page-view and
action claim (needed for resolve visibility).

## 8. Key flows (one worked example throughout)
Trace the same concrete example through the app: a **CRUD flow** (list → search → create/edit → save) and a
**report flow** (a data-view-backed page), page by page, in terms of the runtime helpers
(`coreDataRead` / `coreDataWrite` / `executeView` / `resolvePicklist`) — behaviour and data shape, **not**
code.

## 9. Reliability & runtime behaviour
On-demand loading (only the active page mounts; options load when a dialog opens); caching/dedupe via
TanStack Query (short freshness for lists, long for option/label maps; shared picklist queries; writes
invalidate the list); pagination by default; dynamic picklists as lazy + server-side search; persistent
dialogs (`closeOnClickOutside={false}`); 401 retried exactly once then a reauth state.

## 10. § Exceptions (auditable)  *(MANDATORY)*
Every place a need is satisfied **inline/hardcoded** instead of via a config item, each with a one-line
reason (e.g. a two-option active/inactive toggle). This is the ONLY sanctioned waiver path; an undocumented
inline choice is not permitted. If there are none, state "None."

## 11. Open questions to close the design
The explicit list of decisions/confirmations still needed before building — tag each **Decision** (a real
choice with trade-offs) or **Confirm** (a platform fact to verify). Always include a Confirm that **every
referenced view/picklist/domain slug is published** (validators are `within_config` only and won't catch a
missing reference).

## 12. Assumptions, dependencies & out-of-scope
What is deferred, external dependencies, and platform assumptions (e.g. which storage location / folder,
which API base).

## Appendix A — Glossary
Plain-language definitions of every app-specific term used.

## Appendix B — Traceability
Map each requirement → the page/section that realizes it. If a Design-Pipeline design set exists, also map
each app element → the upstream design section (Technical/Functional Design, LLD) it derives from, so
reviewers confirm nothing was dropped and nothing was restated inconsistently.
