# Skeleton — Native App Implementation Checklist

Tailored from the Pivotly Design Pipeline's Build & Sequencing Plan for a **native app**. It turns the
approved Technical Design into an **ordered, gated build backlog** and is the single source of truth for
**open items** — the native-app analog of the pipeline's Phase-0 checklist and open-issues tracker. It
consumes the Technical Design (esp. its **§5 Data & capability mapping** and **§10 Exceptions**).

**Sequence (strict):** author this **only after the Technical Design is settled** — its §5 mapping complete
and its open Decisions resolved or deferred. The checklist is strictly **downstream** of the TD (it is
*derived* from it), never written alongside it. This mirrors the pipeline rule that the Build & Sequencing
Plan is authored last, once the design it plans is fixed.

**How to use:** substitute `<App>`. Check items off as you go. **A gate line left unresolved is a HARD
STOP** — do not advance past its phase. Every build item traces back to a TD section and a mapping row.

---

# Pivotly <App> — Implementation Checklist

## 1. Purpose & how to use this plan
The ordered path from the approved Technical Design to a **built, uploaded, published** app. Each phase has
work items (mapped to TD sections) and a verification gate; an unresolved gate halts the build.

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
Phase 0 = author and publish the §3 items, then pass the pre-build gate (§5.2). Then: **P1** scaffold setup → **P2** per-page components → **P3**
data/action wiring → **P4** claim gating → **P5** preview → **P6** verify + build → **P7** upload → **P8**
save → **P9** publish. Each later phase lists its work items and its verification gate.
*(Input-mode note: P1/P2/P3/P5/P6 apply to a **generated** `react_vite`→built app. For a hand-provided or
already-uploaded `plain_html` `index.html`, mark those phases **N/A** — the prerequisites (§3), the gates
(§5), and the upload/save/publish gates (§8) still apply in full.)*

## 5. ⛔ Gates  *(HARD STOP — do not pass a gate while any of its lines is unresolved)*

### 5.1 Before the design approval
Every open item from the TD gathered into one list, each tagged **Decision** or **Confirm** (they are the
tracker's open `decision` / `confirm` items: `issues.py phase0`), PLUS these mandatory lines:
- [ ] Every dropdown/select/choice field is bound to a **picklist** (slug: ______, `[existing]` and published, or `[to-author]` in §3), OR listed under **Exceptions** in the TD with a reason.
- [ ] Every aggregated / grouped / charted dataset is backed by a **data_view** (slug: ______, `[existing]` and published, or `[to-author]` in §3), OR listed under **Exceptions** in the TD with a reason.
- [ ] No aggregation is computed in app code and no option set is hardcoded, except entries listed under **Exceptions** in the TD.
- [ ] **Every row in the TD's §5 Data & capability mapping is mapped** (no unmapped row).
- [ ] `runtime_package` resolved as far as the design can: `package_type`, `file_storage_location_slug`, the base folder's **id**, `entry_file`. The `v<N>/` folder whose id becomes `path` is created at upload (§8).
- [ ] Every open **Decision** in the TD is resolved (or explicitly deferred with a note); every **Confirm** is checked.

### 5.2 Before the build (after Phase 0 has authored and published the §3 items)
- [ ] All referenced view/picklist/domain slugs are **confirmed published** (NOT assumed) — validators are `within_config` only and won't catch a missing reference.
- [ ] Every dynamic picklist resolves (no error, no null values).

## 6. Per-page build items
One block per page (from TD §4): the component(s) to use (`DataTable` / `RecordForm` / `RecordCrud`); data
wiring (`coreDataRead` / `executeView` / `coreDataWrite`); field option sources in preference order
(`picklist` → `fk` → inline `options`); claim gating on the resolved `claims`/`data_access`; for a page
`GenericPage` renders, its field specs written from LLD-1 into `src/pivotly/pageFields.json` (D-49); and its
sample rows in `src/pivotly/preview.js`.

## 7. Build & verify gate
- [ ] `npm install`
- [ ] Build with the values baked: `VITE_PIVOTLY_API_BASE="<api_base_url, no version>" VITE_PIVOTLY_APP_SLUG="<app_slug>" npm run verify` (plus the tenant only as LLD-2 §6a records it: `VITE_PIVOTLY_DATA_TENANT_ID` for records only, or `VITE_PIVOTLY_TENANT_ID` for every call)
- [ ] `verify` passes: single self-contained `dist/index.html`, one lowercase `</head>`, utf-8 charset, no external refs, no tokens or dev-token names, frame and bridge rules, and (if a browser is available) the render walk with no errors. **Halt on any failure.**

## 8. Upload / save / publish gates  *(each confirmation-gated; save and publish are separate decisions)*
- [ ] Check the target folder for an existing `index.html`; on conflict, STOP and ask (version it, or resolve in the platform first) — never auto-overwrite.
- [ ] Upload **only** `dist/index.html` into a new `v<N>/` folder: through `manage-files` when it is at most 5 MB, otherwise by hand (**Action required**, with the Portal folder link to `v<N>/`); then the landing check (exactly one `index.html`, size matches the build) before `runtime_package.path` is set to that folder's id and recorded in LLD-4.
- [ ] Pack the app kit: `python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>` writes `<app_slug>-kit.zip`.
- [ ] Upload the kit by hand into the same `v<N>/` (**Action required**, with the Portal folder link); then its landing check (exactly one `<app_slug>-kit.zip`, size equal to the local file, no `(n)` copy) and its size and SHA-256 recorded in LLD-4 (or "not stored", F16) — all before the **SAVE**.
- [ ] Author + validate the `app` + `app_page` manifests; approve the **SAVE** (saving does NOT publish).
- [ ] A manifest corrected after the kit was packed (a rejected **SAVE**): after the last save, pack the kit again (rename the earlier `<app_slug>-kit.zip` in the working folder first: `pack` never overwrites), the user replaces the kit in `v<N>/` (removes the old one in the Files screen, uploads the new one), then its landing check and a new kit line in LLD-4 (F16).
- [ ] **PUBLISH** as a separate yes per item: pages THEN app.

## 9. Acceptance (the native-app oracle)
Each check is performed by the user (or a browser tool the host offers) and recorded as observed: pass,
fail or not run.
Exercise the TD's one worked example in the **published** app: on-demand per-page loading; server-side
search on a list; a CRUD round-trip (create → edit → delete) that persists; a report/aggregation page
renders; a form dialog stays open on an outside click. This is the definition of "works", mirroring the
pipeline's acceptance-oracle idea without a DB write-ledger.

## 10. Definition of done — net-new artifact inventory
The complete list so "done" is unambiguous: every `[to-author]` config item authored + published; the
per-page components; the `app` + `app_page` manifests saved + published; the built `index.html` uploaded to
the chosen folder; the app kit stored beside it (or recorded "not stored"); and downloadable copies of
`dist/index.html` and the kit packed last (which holds the source and the design set) presented to the user.
