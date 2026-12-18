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
is real), first in the design set and **before** the Implementation Checklist, which is *derived from this
document* in the same pass (D-108): its §5 mapping is complete before the checklist is written, and its open
Decisions are listed in the checklist's §5.1 and settled at the delivery gate's phase 3 (D-109).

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
`<page_slug>.view`). This is the app's "operations" section. A **detail page** (`show_in_menu: false`, D-58)
also names what opens it (the page and the row click or action) and the params it opens with (`id`, `mode`),
the same in `surface.json` (`"show_in_menu": false`, `"params"`) and `preview.js` (`params`). Each **form** a
page shows (D-100): its name, its kind (`page`: its own detail page; `modal`; `inline`), its modes (`create`,
`edit`) and whether it is gated (a modal or inline form: gated or open to everyone who can see the page, a
`decision` at the design gate), the same in `surface.json` `forms[]`.

**Layout** (F29): the build mode's layout around the pages. Describe mode: the `src/pivotly/shell.json`
settings (`header` or `sidebar`, the logo, an icon per page, the signed-in user's name shown or not) and
any other layout wish, logged as a gap.
Design handoff or source: each element of the design's layout (menu, branding, top bar or none, user block,
data in the menu, the phone layout) and where it is built in `src/shell/`; its icons (D-62: inside a Mantine
control its own icon; any other the design's own SVG, else the same `@tabler/icons-react` icon, else the user's
SVG or the user's yes to leave it out), naming any icon replaced or left out. Then each shell read: its source
(domain or view), what the layout shows from it, and its claim (always one for a view).

**Look** (handoff mode, D-62): the design's font and where it comes from (`@fontsource/<font>`, Latin subset
and the weights used; the handoff's files under `src/styles/fonts/`; the user's upload; or the named stand-in);
the colour scheme (`light`, `dark` or `auto`); what goes in `src/styles/app.css` and in each CSS module; and
`src/pivotly/design.json` (`colorScheme`, `width`, `expect`: the design's page background, body and heading
fonts, primary colour, default radius and menu width, read by `verify`, D-61).

**Reports** (F30): each report a page previews or downloads: the pair of published `html` reports (output
`html` for the preview, output `pdf` for the download, same template; only the `pdf` one for a port's
download-only view, F43 point 11), their images (`assets[].fileId`, uploaded per environment, F30), their
parameters and where each value
comes from (never a `{{userId}}`, `{{tenantId}}` or `{{now}}` default), their data sources (a data-view source
reads with the access of the data group the view was published for, and is returned only when whoever the run runs as has Read on the view; a record source on a multi-tenant domain with its `app_slug` parameter, `enum` and
mapping, P3), who needs `report.execute`, and for the PDF `folder.download` and the `read`
grant on "Report Outputs" (an administrator's decision, recorded); for a report the design gate gave Run As
(F30, D-248): the service account made for it (one per environment), the Pivotly variable `<app_slug>-run-as-<name>`
holding its id in each environment (LLD-2), its `platform` role (`report.execute`, the access grants on the report and on each script its script sources run, and what those scripts need, F40), its
data group (Read on exactly the report's sources, and the rights a script source needs on each domain it reads or writes; in a multi-tenant app, the row rule on the run's tenant or the
recorded exposure, always the exposure for a function-backed view, D-398) and the delegations of the user groups whose `app` role opens a page that runs it (the tester's
user group's, as F30 defines it, closed by the acceptance run; each other one given and verified by the
administrator).

**Scripts and workflows that use a connection or a secret** (F7, D-347): each one, the way it runs (after a save through an
event rule, started by the page as a service account, or on a schedule) and its account; for one a page starts, the same
facts as for a report given Run As, with `script_job.create` or `workflow.execute` in place of `report.execute`, the rights the item
needs on each domain it reads or writes in its data group, and the delegations only of the user groups whose `app` role may
use the action.

**Dynamic picklists** (F36): each dynamic picklist a page uses, with its source type; a `data_view` one's saved
value shows as stored outside the loaded pages; a `domain_query` one's label is read from its domain (that read
grant raised as a `decision`).

### 4.1 Handoff files

Handoff mode only (D-59): one row per file of the handoff; `check_handoff.py` reads this table.

| File | Kind | Read | Taken from it | Page |
|---|---|---|---|---|
| `<path inside the handoff>` | design source / static html / screenshot / screenshot (rendered) / readme / asset / other | yes — <how> | <what was taken> | <page_slug(s) for a screenshot, else —> |

The design source is the authority for layout, menu, colours, CSS values, fonts and icon SVGs; screenshots
show the rendered look; the README gives intent and roles (its screens table is a summary, not the page list).
Pages come from the design's menu; a screen opened from inside another is a detail page. A conflict between
files is an open item with the design source's version as the default. A screen with no screenshot gets one
rendered from the static HTML at the design's width ("screenshot (rendered)").

### 4.2 Design fidelity map

Handoff mode only (D-60): one subsection per page, headed `` #### `<page_slug>` ``, one
row per element of the screen (layout parts, page background, headings, fonts, colours, icons, tables, forms,
cards, badges, empty states, buttons):

| Element | In the design | Built with | Status | Reason | Accepted |
|---|---|---|---|---|---|
| <element> | <file and where> | <Mantine component, theme token, theme `components`, CSS module, `app.css`, SVG> | exact / same look, other means / substitute / not built | <the limit that forces it> | pending / yes |

Only a forced change is a substitute or not built (Mantine, the theme or CSS cannot build it as designed); each
needs its reason and the user's answer: `pending` when the set is first delivered, then settled with the design
decisions (`yes` only on the user's answer; a refused one is built as designed or logged as a `decision`), and a
scaffold limit is raised as a `decision`. A field with a date, time, number or amount drawn as a plain text box
is built with `TypedInput` styled to match: `same look, other means` (D-74). The preview's visual check (D-61) goes through these rows. Nothing else goes under 4.1 and 4.2:
`check_handoff.py` reads everything up to the next heading of their level as their tables.

## 5. § Data & capability mapping  *(MANDATORY — gates approval)*
Every screen/section and every input field → the backing config item + slug:
`data_view:<slug>` for anything aggregated/grouped/charted, `picklist:<slug>` for any choice field,
`domain:<slug>` for a stored entity. Mark each `[existing]` or `[to-author]`. **The design is not approved
while any row is unmapped.** This table is the traceability spine the Implementation Checklist and the
consistency check read from.

## 6. Runtime contract & configuration
`runtime_package` (`package_type`, `file_storage_location_slug`, `path` = folder **id**, `entry_file`); the
baked values (`VITE_PIVOTLY_API_BASE` = the API base without the version, from `pivotly_server_info`
`api_base_url`; `VITE_PIVOTLY_APP_SLUG`; the tenant, if any, `VITE_PIVOTLY_DATA_TENANT_ID`, LLD-2 §6a); the auth bridge
(`PIVOTLY_APP_READY` → `PIVOTLY_APP_CONFIG`; a refresh `PIVOTLY_REFRESH_AUTH_TOKEN` →
`PIVOTLY_AUTH_TOKEN_UPDATED`), 401-refresh-once, and
config-error surfacing when a baked value is missing or wrong. State each rule once; the scaffold's
`src/pivotly/bridge.js` and `src/pivotly/api/`
implements it — do not weaken it.

## 7. Security & claims model
Claim grammar (`object.action`, exactly two dot-segments); per-page self-gate (`<page_slug>.view`); action
claims (`workflow.execute`, `file.write`, …); the app `security.claims[]` as a superset of every page-view and
action claim (F17; resolve returns a `claims` entry only for a listed claim, `app.md` §10.2). Form gating
(D-100): a form page opens for those who hold its `<page_slug>.view`; a gated modal or inline form needs
`<page_slug>-<form>-form.create` / `.edit`, a `route` action on its page; Save needs the record action's claim
and the domain's create or update access, Delete its claim and delete access (on a multi-tenant domain only the
claim: the write decides); Edit and Delete also need read access, a record to select, while New does not. Every check runs when the page loads; only the data access is enforced by the server.

## 8. Key flows (one worked example throughout)
Trace the same concrete example through the app: a **CRUD flow** (list → search → create/edit → save) and,
when the app has one, a **report flow** (a data-view-backed page), page by page, in terms of the runtime helpers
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

<only when the design gate chose reading a user group's members in the app (D-130, D-241):> one row: the services
role `app_<app>_services` holds `group.list` and `user_group.list`, so everyone with it can list every user group and its members,
emails included, inside or outside <App>; accepted by <who> on <date> (OI-<n>).

<only when a prompt the pages run stays without required access grants (D-303):> one row each:
`app_<app>_services` holds `prompt.execute`, so everyone with it can run <item>, and every other prompt on the platform
that they may also view and that doesn't require access grants; accepted by <who> on <date> (OI-<n>).

<only when the pages run reports (D-309):> one row: `app_<app>_services` holds `report.execute`, so everyone with it can
run every report on the platform, access grants or not, each showing what that person's data access allows; accepted by
<who> on <date> (OI-<n>).

<only when the pages use attachments (D-308):> one row: `app_<app>_services` holds `<attachment codes>`, so everyone
with it can <add, list, download, remove> attachments on any record on the platform whose ids they know; accepted by
<who> on <date> (OI-<n>).

<only when the design gate kept a data view over a multi-tenant domain (D-246):> one row per view: `<view>` reads a
multi-tenant domain with no tenant, so every app user of every tenant sees every tenant's rows it returns, and a
row rule on the tenant shows them none (a function-backed view applies no row rule, D-398); accepted by <who> on <date> (OI-<n>).

<only when the design gate kept a `system` other than `core` (D-247):> one row: <App>'s system is `<system>`, so
its data views, process-engine saves and actions and reports read no data for its users; accepted by <who> on
<date> (OI-<n>).

<only when a report runs as a service account (D-248):> one row per report: everyone who runs <report> sees what
<service account> sees, and anyone delegated to it can run whatever it may run; accepted by <who> on <date>
(OI-<n>).

<only when a page starts a script or workflow as a service account (D-348):> one row per item: whoever starts <item> acts with
<service account>'s rights, and anyone delegated to it can run whatever it may run; accepted by <who> on <date> (OI-<n>).

## 11. Open questions to close the design
The explicit list of decisions/confirmations still needed before building — tag each **Decision** (a real
choice with trade-offs) or **Confirm** (a platform fact to verify). Always include a Confirm that **every
referenced view/picklist/domain slug is published** (validators are `within_config` only and won't catch a
missing reference). For an item still `[to-author]` it is checked before the build (the Implementation
Checklist's §5.2, after Phase 0), not before the design approval: written here, never logged in the tracker
(D-109).

## 12. Assumptions, dependencies & out-of-scope
What is deferred, external dependencies, and platform assumptions (e.g. which storage location / folder,
which API base).

## Appendix A — Glossary
Plain-language definitions of every app-specific term used.

## Appendix B — Traceability
Map each requirement → the page/section that realizes it. If a Design-Pipeline design set exists, also map
each app element → the upstream design section (Technical/Functional Design, LLD) it derives from, so
reviewers confirm nothing was dropped and nothing was restated inconsistently.
