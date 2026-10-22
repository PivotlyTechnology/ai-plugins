# Skeleton — Native App LLD-4 Manifests (app + app_page)

Tailored from the Design Pipeline's LLD-4 (Config/Registration). For a native app the config/registration
layer **is** the `app` + `app_page` manifests — the exact artifacts the plugin authors, validates, saves,
and publishes. This document specifies **this app's manifest instances**; it **references** the manifest
rules of the `manage-app` / `manage-app-page` skills for the generic grammar rather than restating them.

**How to use:** substitute `<App>` / `<app-slug>`. Give the concrete instance values (slugs, claims, data
sources) here; for the rules (claim grammar, DataSource keying, forbidden fields) cite `manage-app` /
`manage-app-page`, and for built-assets-only `runtime_package` cite F6 / P14. Each page here has a matching
entry in `src/pivotly/surface.json` (what `check_surface.py` traces back to at Step 7) and in the Technical
Design's §5 mapping.

**Counter-check:** each manifest passes `validate_schema` (`validate_schema_as: "create"` or `"update"`) on
`config-item_app` / `config-item_app-page` when the live tool offers it; otherwise the self-check against the
`manage-app` / `manage-app-page` cfg_data rules — a schema-grade gate. The Step-7 `check_surface.py` gate
then confirms these manifests match the built surface.

---

# Pivotly <App> — LLD-4: Manifests

## 1. App manifest (`app` cfg_data)
- **identity:** `app_slug`, `name`, `description`.
- **runtime_package:** `package_type`, `file_storage_location_slug`, `path` (folder **id**), `entry_file`
  (`index.html`, never renamed).
  `file_storage_location_slug` is the slug chosen at intake. When it is not `fsl-local`, record here that
  the user was warned the app will likely not open (an external provider keeps the bytes; the entry page
  reads only the platform's own storage) and confirmed it anyway: the date and the user's wording.
  `path` is the id of the `v<N>/` folder `index.html` was uploaded into (never the base folder): record the
  base folder's id here at design time, and replace it with the `v<N>/` folder's id after the upload's
  landing check, so this document always matches the live app.
- **Uploaded files:** one line per `v<N>/` folder whose `index.html` landing check passed (F16):
  `<YYYY-MM-DD> · v<N>/ · <folder id> · index.html · <size> bytes`. Never edit a line; add one. A repoint
  targets only the folder of the latest line here (or the kit's folder chosen at an amend's step 0), its file
  compared with that line: equal size → repoint; a differing size, no line, an older `v<N>/`, or a folder
  whose stored content cannot be read or whose entry file is missing → no repoint: the build goes into a new
  `v<N>/` (F16, D-52).
- **Portal host:** the address the Portal folder links use (`https://<portal host>/files?…`), and its
  source: `portal_url` from `pivotly_server_info`, or the user's answer.
- **Folder tag:** the slug the base or a `v<N>/` folder was tagged with (`info.native_app`) when it differs
  from the app slug (an app slug replaced after the folder step, P16): this app's, and the ownership check
  counts it so (F16). "None" while every folder carries the app slug.
- **App kit:** one line per kit, written after the kit's landing check in its folder (so the kit's own copy
  of this document never holds its line), with the kit's file `id` from that check's listing:
  `<YYYY-MM-DD> · v<N>/ · <app_slug>-kit.zip · <size> bytes · <SHA-256> · id <file id>`, or
  `<YYYY-MM-DD> · v<N>/ · not stored` when the user did not upload it.
  A folder can get a newer kit: an amend that uploads no new `v<N>/` (manifests only, a repoint, an
  `entry_file` or `runtime_services.data` fix) and a manifest corrected after the kit was packed end with a
  fresh kit that replaces the one in the live `v<N>/` (F16). Never edit a line; add one. The latest line is
  the current kit.
- **security.claims[]:** the full claim inventory — a **superset** of every page's `<page_slug>.view` and
  every action claim (required for resolve visibility). Cite LLD-0 C7.
- **runtime_services:** `{ data: [], actions: [] }` — `data` stays empty (the shell reads no data; a shell
  domain that is not published blocks opening the app).
- **pages[]:** routing/nav only — `page_slug · path · label · show_in_menu · display_order`. No claims
  here (they live on the page); `visible` is calculated at resolve, never stored.

## 2. Per app_page (`app_page` cfg_data)
One subsection per page:
- **identity.page_slug** — equals the outer cfg-item slug and the `app.pages[]` reference.
- **security.required_claims** — `<page_slug>.view`, plus only a claim every viewer of the page needs; action
  claims go in each `actions[].required_claim` (a claim listed here is required to open the page).
- **data[]** — DataSource per source: `source_type:"domain"` uses `domain`; `view`/`file_set` uses
  `source_slug`. No duplicates on `(source_type, domain/source_slug)`.
- **actions[]** — each keyed by `slug`.

## 3. Surface declaration link
Confirm each page here has a matching `surface.json` entry (page_slug · path · required_claims · reads ·
writes) — this is what `check_surface.py` diffs at Step 7.

## 4. Rules (referenced, not restated)
Claim grammar (two dot-segments; page self-gate; reject `page.view`), DataSource key selection,
actions-use-slug, forbidden page fields — see `manage-app` / `manage-app-page`; `runtime_package` = built
assets only — see F6 / P14.

## 5. Cross-check
The exact checks to run (`validate_schema` when the live tool offers it, otherwise the self-check) and their
expected clean result; note that the tool re-checks every save before it is sent.

## 6. Change log
One dated line per amend, a package fix included, written after `check_delta.py --start` and before the
delta check, never edited afterwards (F19); "None yet." until the first amend:
- `<YYYY-MM-DD> · <package fix | amend> · <cause> · <what changes> · <v<N>/ or "path stays"> · <OI-…>`

When the upload moves the target (a duplicate name at the `v<N>/` create, or a landing check that fails with a
wrong file landed, F16), add one dated follow-up line under it for each move, never an edit of the line above:
- `<YYYY-MM-DD> · <OI-…> · target moved to v<N+1>/: <why>`

An amend that takes in changes made outside the skill (found at F19 step 0, the live value as the target)
names each in `<what changes>`: the item, the field and the live value taken in.

A `v<N>/` folder named here gets its id in §1 only after its landing check (F16).
