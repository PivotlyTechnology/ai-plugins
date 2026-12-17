# Skeleton — Native App Maintainer Guide (repurposed Developer Guide)

Tailored from the Design Pipeline's Developer Guide. A native app exposes **no callable `fnc_*` surface** to
other developers — it is an end-user UI — so this repurposes the guide for a developer **maintaining or
extending** the app: how to add a page, wire a data source, use the runtime helpers, edit the manifests, and
run the build → publish loop.

**How to use:** substitute `<App>`. Reference the owning docs (manifest fields → LLD-4; endpoints → LLD-3;
runtime behaviour → LLD-2; data items → LLD-1) rather than restating them. Keep instructions concrete enough
that a new maintainer can make a change end-to-end.

**Counter-check:** **documented pages ↔ manifest pages (LLD-4) ↔ data-layer entries (LLD-1) ↔ tested pages
(Testing Strategy).** The guide may not document a page absent from the manifest, a source absent from the
data layer, or a page with no test.

---

# Pivotly <App> — Maintainer Guide

## 1. Overview & audience
What the app is, who maintains it, and the mental model (a manifest + a built bundle over published config
items — nothing server-side is authored here).

## 2. Project layout
The scaffold tour: `src/pages` (page components), `src/components` (DataTable / RecordForm / RecordCrud),
`src/pivotly` (`config.js`, `bridge.js`, `api/`, `storage.js`, `options.js`, `preview.js`, `pageFields.json`,
**`surface.json`**), `scripts`
(`verify.mjs`, `check_surface.py`). Name what each is responsible for.

## 3. Adding or modifying a page  *(the four-in-sync rule)*
To add a page, update **all four** in step, or the Step-7 `check_surface.py` gate fails:
1. build the page component (`src/pages`),
2. add its entry to `src/pivotly/surface.json` (page_slug · path · required_claims · reads · writes),
3. add the `app_page` manifest (LLD-4 shape),
4. route it in the `app` manifest `pages[]`, and add its own codes (`<page_slug>.view`, its action claims) to the
   app's `security.permission_codes`, so the role editor offers them; the permissions its calls need go on the
   platform role `app_<app>_services`, and an access grant on each script, workflow, prompt, report and process the page
   uses goes on the `app` role (LLD-4 §7, D-303).

A page `GenericPage` renders also gets its `src/pivotly/pageFields.json` entry (`verify` fails without it when
the page writes).
Then re-run verify + `check_surface.py`. Note the claim self-gate rule (`<page_slug>.view`).

## 4. Wiring a data source
- **Read a list:** from a domain (`coreDataRead`) or a data_view (`executeView`).
- **A report/aggregation:** a data_view read with `useView(slug, params, { aggregation: true })`.
- **A choice field:** a picklist (static: `usePicklist`; dynamic: `LazySelect` / `useLazyOptions`, F36), preference
  `picklist` → `fk` → inline.
- **Write:** always to a **domain** via `core_record_id` (even when the list came from a view: the edit form
  then reads the record from the domain by id first, for its values and its `version_token`).
Cite LLD-1 for the specific slugs.

## 5. The runtime helpers
The `src/pivotly/api/` helpers the app imports (`coreDataRead` / `coreDataWrite` / `executeView` / …; for a static picklist `usePicklist`;
for a dynamic picklist the `LazySelect` / `useLazyOptions` hooks, never `resolvePicklist` directly, F36) — signature and when to
use each (reference LLD-2 for behaviour, LLD-3 for the endpoints). Do not hand-roll `fetch`; use the helpers
so auth/caching/pagination are handled.

## 6. Build & ship workflow
`npm ci` (exactly the versions in `package-lock.json`; `npm install` only to add or remove a dependency, D-103)
→ `npm run verify` (build + release checks, the lockfile, the security rules and the dependency audit + headless
render) → `python3 scripts/check_surface.py`
→ upload `dist/index.html` → save → publish → the acceptance run. Cite the SKILL for the exact commands.

## 7. Extending safely
The Exceptions rule (inline choices must be listed in the TD); the state-once rule (a slug/claim lives in
one doc); re-run the close-out passes + tracker when the app changes materially.

## 8. Coverage
Confirm every page documented here appears in the manifests, `surface.json`, and the Testing Strategy — the
counter-check chain above.
