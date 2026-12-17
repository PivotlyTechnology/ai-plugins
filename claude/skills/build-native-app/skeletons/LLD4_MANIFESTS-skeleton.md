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
  the user was warned the app will likely not open (an external provider keeps the bytes, and the entry file's content must
  also open) and confirmed it anyway: the date and the user's wording.
  `path` is the id of the `v<N>/` folder `index.html` was uploaded into (never the base folder): record the
  base folder's id here at design time, and replace it with the `v<N>/` folder's id after the upload's
  landing check, so this document always matches the live app.
- **offline:** `true` or `false`, from LLD-2's offline level (`true` for offline reading or offline edits,
  F44, D-95). Published, so a change needs a republish. A live `true` the level does not record is asked about
  once before it is changed (F44 point 2).
- **multi_tenant:** `true` when the app uses a multi-tenant domain (LLD-2's tenant), so the Portal offers
  tenant roles for it (F40, D-96); a live `true` is carried over on every update even without one (an update
  replaces the whole `cfg_data`, and an absent key counts as `false`); left out only when neither has it. Not
  published; the skill never sets it back to `false`.
- **Uploaded files:** one line per `v<N>/` folder whose `index.html` landing check passed (F16):
  `<YYYY-MM-DD> · v<N>/ · <folder id> · index.html · <size> bytes`. Never edit a line; add one. A repoint
  targets only the folder of the latest line here (or the kit's folder chosen at an amend's step 0), its file
  compared with that line: equal size → repoint; a differing size, no line, an older `v<N>/`, or a folder
  whose stored content cannot be read or whose entry file is missing → no repoint: the build goes into a new
  `v<N>/` (F16, D-52).
- **Portal address:** what the Portal folder links start with (`<Portal address>/files?…`): everything
  before `/files` in the Files screen's address, path included, no trailing `/`; and its source: `portal_url`
  from `pivotly_server_info`, or the user's answer.
- **Folder tag:** the slug the base or a `v<N>/` folder was tagged with (`info.native_app`) when it differs
  from the app slug (an app slug replaced after the folder step, P16): this app's, and the ownership check
  counts it so (F16). "None" while every folder carries the app slug.
- **App kit:** one line per kit, written after the kit's landing check in its folder (so the kit's own copy
  of this document never holds its line), with the kit's file `id` from that check's listing:
  `<YYYY-MM-DD> · v<N>/ · <app_slug>-kit.zip · <size> bytes · <SHA-256> · id <file id>`, or
  `<YYYY-MM-DD> · v<N>/ · not stored` when the kit was not stored (above 52,428,800 bytes, or the user declined it).
  The kit is the last of the build's files, after the saves and publishes (D-81); only the completion
  checklist follows it (F45, D-139). A folder can get a newer kit: an amend
  that uploads no new `v<N>/` (manifests only, a repoint, an `entry_file` or `runtime_services.data` fix) ends
  with a fresh kit that replaces the one in the live `v<N>/` (F16). Never edit a line; add one. The latest line is
  the current kit.
- **security.claims[]:** the full claim inventory — a **superset** of every page's `<page_slug>.view`,
  every action claim and every claim a shell read declares (F17; resolve returns a `claims` entry only for a listed claim, `app.md`
  §10.2). Cite LLD-0 C7.
- **security.permission_codes[]:** always present and never empty (the app tool refuses it otherwise). One
  `{ code, object, action, description }` per code the app itself checks: `app.access`, every claim above and each
  process-engine action's own permissions, each once, with a plain description. Never a code of
  `app_<app>_services` (§7): those count only from platform roles (D-303; a live catalog that lists one keeps it
  until the user says yes to removing it). From this list the role editor offers the app's own permissions for its
  roles, `app` and `tenant` alike, so a tenant role's codes come from it too; it grants nothing (F17, D-83, D-85,
  D-306).
- **runtime_services:** `{ data: [<shell reads>], actions: [] }` — `data` lists exactly the layout's shell
  reads (`surface.json` `shell.reads`), each `{ source_type: "domain", domain }` or `{ source_type: "view",
  source_slug }`, and is `[]` when the layout shows no data (F29). A shell domain that is not published
  blocks opening the app for everyone: publish each before the app.
- **pages[]:** routing/nav only — `page_slug · path · label · show_in_menu · display_order`. No claims
  here (they live on the page); `visible` is calculated at resolve, never stored.

## 2. Per app_page (`app_page` cfg_data)
One subsection per page:
- **identity.page_slug** — equals the outer cfg-item slug and the `app.pages[]` reference.
- **security.required_claims** — `<page_slug>.view`, plus only a claim every viewer of the page needs; action
  claims go in each `actions[].required_claim` (a claim listed here is required to open the page).
- **data[]** — DataSource per source: `source_type:"domain"` uses `domain`; `view`/`file_set` uses
  `source_slug`. No duplicates on `(source_type, domain/source_slug)`.
- **actions[]** — each keyed by `action_key` (unique, `app-page.md` §6.6), with `action_type`, target `slug` and
  `required_claim`, and its button label in the user's words (not part of the manifest: the build puts it in
  `pageFields.json` `"actions"`, never the `action_key` as button text, D-290). A gated modal or inline form (D-100) adds one `route` action per mode:
  `open_<form>_form_<mode>`, `slug` the form name, `required_claim` `<page_slug>-<form>-form.create` / `.edit`.

## 3. Surface declaration link
Confirm each page here has a matching `surface.json` entry (page_slug · path · required_claims · reads ·
writes · forms) — this is what `check_surface.py` diffs at Step 7.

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

When a change or an acceptance-run defect arrives after the batch closed and re-opens it (F19 step 3), add one
dated follow-up line under the amend's line, never an edit of it, ending `; now full amend` when the added
changes make a package fix a full amend, or `; now v<N>/` when they move its target from "path stays" to a new
`v<N>/`:
- `<YYYY-MM-DD> · <OI-…> · added: <the changes>[; now <full amend | v<N>/>]`

An amend that takes in changes made outside the skill (found at F19 step 0, the live value as the target)
names each in `<what changes>`: the item, the field and the live value taken in.

A `v<N>/` folder named here gets its id in §1 only after its landing check (F16).

## 7. Roles (who uses the app)
The roles the app's users get (F40); this skill creates none. Creating the app made two starter roles (D-296):
`app_<app>_user` (`app.access` and each page's view code; held by the app's creator) and `app_<app>_admin` (Manage on
the app item: never given to the app's users). The user group that uses every page gets `app_<app>_user`, written
in the Role column as `app_<app>_user` (starter role: add its claims, don't create it); every other role's code is
neither starter code (a role with that code is refused). The codes the pages' other calls need count only from
platform roles, so they go on one platform role per app, `app_<app>_services`, assigned to each group that uses the
app with no app and no tenant; it holds no access grant and no data access (F40, D-303). One row per role, then its
claims. A role's scope, app and tenant can't be changed after it is created, so they are settled here, at the
design gate.

| Role | Scope | App / tenant | Data group (LLD-1 §9) | Assign to | For |
|---|---|---|---|---|---|
| <name> | `app` / `tenant` | `<app-slug>` / `<tenant name> (<tenant UUID>)`, as the user gave it: not checked by the skill | <data group> | a group (`app` role) / each person directly, a member of the tenant (`tenant` role) | <what the group does> |
| `app_<app>_services` | `platform` | none | none | each group that uses the app, with no app and no tenant | the platform services below (D-303); leave this row out when no call of the pages needs one |

When the app uses a multi-tenant domain (P3), each group has two rows, side by side: its `app` role (every claim
below; the data groups of the domains that are not multi-tenant) and its `tenant` role (bound to the tenant LLD-2
§6a records: the data group of the multi-tenant domains, and a copy of the own claims of the multi-tenant process-engine actions, since an `app` role assigned without a
tenant does not count on them; a plain permission check carries no tenant, so the `app` role keeps them too). Each person in the group gets both: the `app` role opens the app, the
`tenant` role reads that tenant's records and runs its multi-tenant actions (F40).

Per role, its claims (all `allow`; never `*.*` or another wildcard; a `deny` only where the design names one):

| Group | Claims | What they unlock |
|---|---|---|
| Opening the app | `app.access` | open the app |
| Pages | `<page_slug>.view` …, a detail page's beside the page that opens it: `<detail_slug>.view` (opened from <page>) | <pages>; a role with a page also has the detail pages it opens, except a form page, which it has only when the design grants it (F40, D-100) |
| Forms | `<page_slug>-<form>-form.create` · `<page_slug>-<form>-form.edit` (gated modal or inline forms only) | <forms they open: new, edit> |
| Actions | `<page_slug>.<action>` … | <actions> |
| Platform services (on `app_<app>_services` only, never on an `app` or `tenant` role, where they count for nothing, D-303) | `picklist.resolve` (every picklist) · `picklist.view` (only when the app kept the published-values read, or its file, used as is, reads `/values`, D-304) · `report.execute` · `folder.download` · `attachment.view` (whenever attachments are used: an upload reads the list first) · `attachment.create` · `attachment.download` · `attachment.delete` (only when a page removes or replaces attachments, D-308) · `transaction.view` (a queued write a page follows) · `variable.view` (a Pivotly variable the app reads, or a setting a script or workflow that runs as the person reads) · `prompt.execute` · `script_job.view` · `workflow.view` · `workflow_execution.view` (the runs the pages start and follow) · `group.list` · `user_group.list` (only when the design gate chose reading a user group's members in the app, D-241) (as the pages need them; never `process.view` or `process.execute`: an access grant on the process instead) | <dropdowns, reports, attachments, values, runs> |
| Multi-tenant actions (`tenant` role, P3) | a multi-tenant process-engine action's own claims | <actions on that tenant's records> |

Folder grants on a role (for example `read` on "Report Outputs") are listed here too, one line per folder.

Runs the pages start (F40, D-119, D-120, D-126): each runs as the person using the app (no `run_as_id`; its publication
names no default Run As account), except an item that runs as a service account (F7, D-347, D-348), and is decided again with no app when it is queued, where a permission code counts
only through platform roles assigned with no app and no tenant and an access grant through every role of the
person (§3.3). The script and workflow tasks a page's process-engine action queues are never relied on and get no access grant
(§10.24, §14.6, D-250): a page that needs such a run after the action starts it itself, and the design gate's decision on each is in LLD-1 §6.3. The script source of a report a page runs is queued like a script run, as the account the report runs as (D-248), else the script's
default Run As account when it has one, and refused the same way, failing the report (§10.21): its script follows
the same decision. A report a page runs is itself checked the same way when the run is recorded (§10.21). So each
group's `app` role holds an access grant on exactly these items (an item that runs as a service account, and such a report's source scripts, on that account's role instead, D-248, D-348; a grant carries no app and no tenant, §3.3; app
users get no `platform` role besides `app_<app>_services`, D-303); a run on a schedule runs as the service account
its schedule's `run_as_id` names (LLD-1 §5, §6.1), and a platform role
of its own, assigned only to that account with no app and no tenant (never an `app` role), holds the access grant on that item
and the permission the Run As checks ask of the account, `script_job.create` (a script) or `workflow.execute` (a
workflow), which counts only from platform roles assigned without context (§3.4, §10.14, §10.17), and what the item itself
needs (F40, D-350): `connection.view`, `secret.view` and `variable.view` as it uses connections, secrets and settings, and the
permission of each Pivotly call a script makes. These are the only permissions outside the access grants, never on an `app` role.
A script an event rule runs needs the access grant and what it needs itself, not `script_job.create`; a script or workflow a
page starts as a service account needs the same as a scheduled one, and a live delegation for each user group that starts it:

| Item | Type | Started by | Runs as | Access grant |
|---|---|---|---|---|
| `<slug>` | script / workflow / prompt / report | `<page_slug>` · action `<action_key>` / report `<report_slug>` / source of report `<report_slug>` / schedule `<cron>` / event rule `<slug>` | the person using the app / service account `<name>` | view and execute, to `<app role>` / to a platform role of its own, assigned only to `<service account>` with no app and no tenant (never an `app` role), which also holds `script_job.create` (a script, unless only an event rule runs it), `workflow.execute` (a workflow), what the item itself needs, or `report.execute` (a report given Run As, F30, D-248) |

Prompts the pages run, and F40's access-grants decision on each (D-303): `<slug>` · access grants
required: yes (turned on in the save pass) / no (the reach accepted, Technical Design §10).

<only when the pages run reports (D-309):> Reports: `report.execute` on `app_<app>_services`, the reach accepted
(Technical Design §10).

<only when the pages use attachments (D-308):> Attachments: `<codes>` on `app_<app>_services`, the reach accepted
(Technical Design §10).

Access grants on every process the pages resolve or run, and on a workflow that requires them (view; view and
execute for a process action; D-303) are listed here too, one line per item and role, on the `app` role (a grant carries no app and no tenant, §3.3, and the `app` role,
assigned with no tenant, counts for it in tenant context too, §3.3).

## 8. Functional Area
The app's Functional Area (F42): one per app. Never decided from codes on other items.

- **Area:** <name> · code `<code>` · slug `fa-<code>` · state `set` / `skipped` / `waiting for the administrator`
  · how it was settled (chosen from the list, created and published, re-enabled and published, published, kept as found on the app) ·
  <YYYY-MM-DD>. Add a line when it changes; never edit one.

Per item, its tag (the code in every place the item's tool takes an `area` of codes: the item-level `area`, the `area`
inside `cfg_data`, or both, kept equal, F42 point 7; added, never replacing, except a code no longer published,
which a save drops; the item-level `area` holds codes only, so a legacy `cfg_data.area` value that is not a
published code stays in `cfg_data.area` only):

| Item (type · slug) | Tag |
|---|---|
| <type> · `<slug>` | to tag at its <Phase-0 / Step 9> save (at design time, until that save succeeds, D-109) / tagged (<Phase 0 / Step 9>) / already tagged / waiting for its tool (<tool>) / skipped: its draft differs from its published version (listed for the user) / not tagged (area not set) |
