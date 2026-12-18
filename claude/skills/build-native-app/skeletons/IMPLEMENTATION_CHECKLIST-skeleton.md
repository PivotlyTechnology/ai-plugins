# Skeleton — Native App Implementation Checklist

Tailored from the Pivotly Design Pipeline's Build & Sequencing Plan for a **native app**. It turns the
approved Technical Design into an **ordered, gated build backlog** and is the single source of truth for
**open items** — the native-app analog of the pipeline's Phase-0 checklist and open-issues tracker. It
consumes the Technical Design (esp. its **§5 Data & capability mapping** and **§10 Exceptions**).

**Sequence (strict):** written in the same pass as the rest of the design set, after the Technical Design,
with the TD's §5 mapping complete (D-108). The checklist is strictly **downstream** of the TD (it is
*derived* from it): the TD's open Decisions are listed in §5.1 below as the tracker's open `decision` items
and settled at the delivery gate's phase 3, and a change to the TD is carried here (D-109).

**How to use:** substitute `<App>`. Check items off as you go. **A gate line left unresolved is a HARD
STOP** — do not advance past its phase. Every build item traces back to a TD section and a mapping row.

---

# Pivotly <App> — Implementation Checklist

## 1. Purpose & how to use this plan
The ordered path from the approved Technical Design to a **built, uploaded, published** app. Each phase has
work items (mapped to TD sections) and a verification gate; an unresolved gate halts the build.

**Snapshots chosen at Step 4 (F10, D-229, D-259):** none (also when the question was not asked, D-258) | <03 Technical
Design deck · 05 Functional Walkthrough · 06 Functional Design deck, the ones the user chose>. Read back after the
design approval to write them into `<docset>/snapshots/`; never part of this plan's gates, and an amend never reads or
changes it.

## 2. Sequencing principles
Author + publish any missing config items **before** app code; contracts (published slugs, claims) before
UI; reuse before create; converge everything on the TD's one worked example; nothing net-new invented in
app code.

## 3. Prerequisites — create, update, publish (the `[to-author]` items, Phase 0)
One line per row of LLD-1's **Phase-0 plan**, **in that order** (cite the row number; never re-order here):
- [ ] 1 · `script:<slug>` · create + publish (via `manage-script`)
- [ ] 2 · `picklist:<slug>` · create + publish (via `manage-picklist`)
- [ ] 3 · `domain:<slug>` · create + publish (via `manage-domain`)
- [ ] 4 · `data_view:<slug>` · create + publish (via `manage-data-view`)
(Each save and each publish is a separate, confirmed decision — see the pipeline's save/publish gates.)

## 4. Build phases
Phase 0 = author and publish the §3 items, then pass the pre-build gate (§5.2). Then: **Phase 1** scaffold setup → **Phase 2** per-page components → **Phase 3**
data/action wiring → **Phase 4** claim gating → **Phase 5** preview → **Phase 6** verify + build → **Phase 7**
upload → **Phase 8** save → **Phase 9** publish. Each later phase lists its work items and its verification gate.

## 5. ⛔ Gates  *(HARD STOP — do not pass a gate while any of its lines is unresolved)*

### 5.1 Before the design approval
Every open item from the TD (except §11's Confirm that every `[to-author]` slug is published, checked in §5.2)
gathered into one list, each tagged **Decision** or **Confirm** (they are the
tracker's open `decision` / `confirm` items: `issues.py phase0`), PLUS these mandatory lines:
- [ ] Every dropdown/select/choice field is bound to a **picklist** (slug: ______, `[existing]` and published, or `[to-author]` in §3), OR listed under **Exceptions** in the TD with a reason.
- [ ] Every aggregated / grouped / charted dataset is backed by a **data_view** (slug: ______, `[existing]` and published, or `[to-author]` in §3), OR listed under **Exceptions** in the TD with a reason.
- [ ] No aggregation is computed in app code and no option set is hardcoded, except entries listed under **Exceptions** in the TD.
- [ ] **Every row in the TD's §5 Data & capability mapping is mapped** (no unmapped row).
- [ ] `runtime_package` resolved as far as the design can: `package_type`, `file_storage_location_slug`, the base folder's **id**, `entry_file`. The `v<N>/` folder whose id becomes `path` is created at upload (§8).
- [ ] Every open **Decision** in the TD is resolved (or explicitly deferred with a note); every **Confirm** is checked, except the `[to-author]` slugs' published Confirm, checked in §5.2.
- [ ] **Who uses the app** is settled (FD §8, LLD-4 §7): each group, its pages and actions, and its `app` role (and, when the app uses a multi-tenant domain, its `tenant` role beside it) with scope, app or tenant, and assignment, plus, when a call of the pages needs one, the services role `app_<app>_services` with the platform codes the pages' calls need (D-303); no `*.*` or other wildcard claim (F40).
- [ ] **Data access per role** is derived (LLD-1 §9): every data set the role's pages read or write has its grant, at Data Set level only (never Global); roles with identical grants, row rules and exceptions share one data group, and each row rule is written there (F40).
- [ ] Every script's and workflow's **settings, secrets and connections** are recorded in LLD-1 §5 and §6.1 (each secret allowed for its script or workflow; a setting a workflow reads has scope `global`; designed setting names prefixed with the app); a missing, inactive or unfinished connection is decided (F7). No script or workflow that uses a connection or a secret runs as the person using the app: each has its way and its service account (F7, D-347).
- [ ] Handoff mode: `python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder>` passes, run without `--pending` (that flag is only for the first delivery): every handoff file listed and read, every screenshot matched to a page, each fidelity-map substitute or element not built accepted with its reason (D-59, D-60).

### 5.2 Before the build (after Phase 0 has authored and published the §3 items)
- [ ] All referenced view/picklist/domain slugs are **confirmed published** (NOT assumed) — validators are `within_config` only and won't catch a missing reference.
- [ ] Every picklist the app uses resolves, static ones too (no error, no null values; a static one isn't resolved in an app that kept the published values, D-304).
- [ ] Every schedule (LLD-1 §5, "runs on its own") is set up and every event rule (LLD-1 §10) is published, or is listed for the closing summary because it was declined, failed, or waits for its service account or that account's id (F14, F39, D-375).

## 6. Per-page build items
One block per page (from TD §4): the component(s) to use (`DataTable` / `RecordForm` / `RecordCrud`); data
wiring (`coreDataRead` / `executeView` / `coreDataWrite`); field option sources in preference order
(`picklist` → `fk` → inline `options`); claim gating on the resolved `claims`/`data_access`; for a page
`GenericPage` renders, its field specs written from LLD-1 into `src/pivotly/pageFields.json` (D-49), a dynamic
picklist with `"dynamic": true` and its `source` from Phase 0 (`type`; for `domain_query` also `domain`,
`value_attribute`, `label_attribute`), D-63, and its `detailPage` / `formPage` (D-58); each field
`{ "name", "label", "type", "required" }` plus, when it has one, `"picklist": { "slug": "<picklist slug>" }` (an
object, never a bare slug), `options`, `fk` or `input` / `format` (`frontend.md`, `pageFields.json`, D-109); its sample rows in
`src/pivotly/preview.js`, and for a detail page its sample `params`.

## 7. Build & verify gate
- [ ] `npm ci` (`npm install` only after adding or removing a dependency or merging a source's `package.json`; keep the lockfile it writes, D-103)
- [ ] Env files written from LLD-2 §6a, one per environment (`.env.<environment>` for each, the home one named in `src/pivotly/environments.json`, D-115; the same keys in each, no secret, no `VITE_` value set in the shell, D-114), then `VERIFY_REQUIRE_BROWSER=1 npm run verify` (`VITE_PIVOTLY_DATA_TENANT_ID` set only when LLD-2 §6a records a tenant; never `VITE_PIVOTLY_TENANT_ID`, which is retired); every incomplete environment named
- [ ] `verify` passes: one self-contained file per complete environment (`dist/index.html` for the home one, `dist/index.<environment>.html` for the others), each holding its own environment's values, one lowercase `</head>`, utf-8 charset, no external refs, no tokens or dev-token names, frame and bridge rules, `package-lock.json` in step with `package.json`, no security-rule finding in `src/` (raw HTML, code from text, a link built from a value without `safeUrl()`, code loaded from elsewhere; never waived), the dependency audit (no known issue in any package that the user has not accepted; a skipped audit is not a pass, D-103, D-394), and the render walk with no errors (required: a skipped walk is not a pass), detail pages and, in handoff mode, the design's values (`design.json`) included. **Halt on any failure.**
- [ ] Handoff mode: `python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder> --surface <app folder>/src/pivotly/surface.json --design <app folder>/src/pivotly/design.json` passes (D-59, D-60, D-61).

## 8. Upload / save / publish gates  *(each confirmation-gated; save and publish are separate decisions)*
- [ ] Check the target folder for an existing `index.html`; on conflict, STOP and ask (version it, or resolve in the platform first) — never auto-overwrite.
- [ ] Upload **only** `dist/index.html` into a new `v<N>/` folder through `manage-files`' transfer upload, or the manual step (**Action required**, with the Portal folder link to `v<N>/`) when the transfer is refused or not possible (F16); then the landing check (exactly one `index.html`, size matches the build) before `runtime_package.path` is set to that folder's id and recorded in LLD-4.
- [ ] The manifests carry every mapped claim and action (LLD-0 C7, LLD-4 §1–§2): each page's `<page_slug>.view` and every action's claim in `security.claims`; each action (`action_key`, `action_type`, target `slug`, `required_claim`) on its page; every code the app itself checks, and none of the services role's, in `security.permission_codes` (D-109, D-303).
- [ ] Author + validate the `app` + `app_page` manifests; approve the **SAVE** (saving does NOT publish).
- [ ] **PUBLISH** as a separate yes per item: pages THEN app.
- [ ] Then, last (D-81), pack the app kit: `python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <the saved runtime_package.path>` writes `<app_slug>-kit.zip`.
- [ ] Upload the kit the same way into that `v<N>/` (or its manual step); then its landing check (exactly one `<app_slug>-kit.zip`, size equal to the local file, no `(n)` copy) and its size and SHA-256 recorded in LLD-4 (or "not stored", F16) — after the **PUBLISH**, before the copies are handed over.

## 9. Acceptance (the native-app oracle)
Each check is performed by the user (or a browser tool the host offers) and recorded as observed: pass,
fail or not run.
Exercise the TD's one worked example in the **published** app: on-demand per-page loading; server-side
search on a list; a CRUD round-trip that persists (create → edit, and delete when the app has one); a
report or aggregation page renders, when the app has one; a form dialog stays open on an outside click (D-109). This is the definition of "works", mirroring the
pipeline's acceptance-oracle idea without a DB write-ledger.

## 10. Definition of done — net-new artifact inventory
The complete list so "done" is unambiguous: every `[to-author]` config item authored + published; the
per-page components; the `app` + `app_page` manifests saved + published; the built `index.html` uploaded to
the chosen folder; the app kit stored beside it (or recorded "not stored"); and downloadable copies of
`dist/index.html` and the kit packed last (which holds the source and the design set) presented to the user.
