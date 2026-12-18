# Skeleton — Native App Intake Record (index.html mode, and a saved app without a design set or source)

Index.html mode uses the user's `index.html` as is and writes none of the 11 design documents. This one short
record holds what those documents would otherwise hold for this app: the choices made at intake, what the file
was checked for, the Phase-0 plan, the folder the file was uploaded into, the manifests composed from it and
the acceptance run's results. It is also the record of any saved app that has no design set or source (a
`plain_html` app, or a generated app whose copies are lost): every change to such an app works from it (F28).

**How to use:** write it as `00_INTAKE_RECORD.md` in the working folder at Step 1, and keep it current through
Step 10: each section is filled when its step runs, and nothing is recorded that did not happen. Give it to the
user with the app once the Step 9 saves are done, and again after the acceptance run (§8), with the advice to
keep it: a later update of this app reads it.

**A saved app without a design set or source and without this record:** write it before the first change
(F28) from the live app and page manifests (read through `manage-app` / `manage-app-page`), the live
`runtime_package.path` folder (its listing gives the `index.html` size; its breadcrumb the base folder, its
parent) and the user's `index.html` when there is one, and name each value's source. A section about a check
the app never had at intake says "not recorded". From then on record every change in §9, and give the
record to the user again whenever it changed, with the advice to keep it.

**Counter-check:** Step 9 starts only when no line in §4 is `[to-confirm]`, every line in §5 is checked, each
fix the user declined is in §7 with the user's decision, and no page's or the app's data source is still
missing or unpublished: wait until it is published (by its fix, or by the user who authors it) or a corrected
file no longer needs it. Before the first save, §2's last "Version folder" line names the
`runtime_package.path` in §6's app manifest. The app is accepted only when every applicable check in §8 ran
and each failure is fixed or is a known **Needs manual fix** item in §7.

---

# Pivotly <App> — Intake Record

## 1. App
- **App slug** `<app-slug>` · **name** · **description**.
- **Pages:** one line each: `page_slug` · name · purpose · path · label · `show_in_menu` (false for a detail
  page) · `display_order` (10, 20, 30 …) · `<page_slug>.view` plus any other required claim · data sources
  (type · slug) · actions, one each as `action_key` · `action_type` · target slug · `required_claim`.
- **The file:** name `index.html` · size in bytes · SHA-256 · the date the user supplied it. A corrected or
  replacement file gets a new line with its own size, SHA-256 and date; never rewrite an earlier one. In a
  record written for a saved app: the live `index.html`'s size from its folder's listing (the listing gives
  no checksum) and, when the user supplied their copy, its size and SHA-256 and whether the sizes match.
- **Environment:** the supplied file serves only the environment whose API base it calls (the base it sends,
  from the Step 1 checks); another environment needs its own file from the user, uploaded beside it as
  `index.<environment>.html` (D-114). One line per file, its environment named.
- **Security checks** (D-103), run at Step 1 right after the file is measured: each finding of
  `python3 <skill>/scripts/check_html.py <file>` (a script, stylesheet or module loaded from another site; a
  `javascript:` link in the markup) with why and the user's decision, or "none"; then always the line "Raw-HTML
  use is not checked: a built file cannot be checked for it." A corrected file gets its own line.
- **Functional Area** (F42), settled after the Step 3 checks and before the Phase-0 fixes: <name> · code
  `<code>` · state `set` / `skipped` / `waiting for the administrator`, and per item its tag (to tag at its <Phase-0 / Step 9> save, until that save succeeds / tagged / already
  tagged / waiting for its tool / skipped: its draft differs from its published version (listed for the user) /
  not tagged). Add a line when it changes; never edit one.
- **Slug the file sends** as `X-App-Slug`, read at Step 1 before the folder step: the injected `appSlug`, the
  declared slug, or what else was found, and what the user decided. The app slug above is the one settled
  here and checked (or one changed since, F26), and the base folder's tag holds it unless §2 names an
  earlier slug.
- **Offline level** (F44 point 2): online-only / offline reading / offline edits, from the Step 3 checks (a file
  that keeps data or edits offline, checked against F44 points 3 to 6) or the answer about a live
  `offline: true` (D-95); online-only when nothing set it. The manifest's `offline` follows it. Add a line when
  it changes; never edit one.

## 2. Storage and folders
- **Storage location:** its slug. When it is not `fsl-local`: the warning given (an external provider keeps the
  bytes, and the entry file's content must also open, so the app will likely not open) and the user's
  yes, with the date and the user's wording.
- **Base folder:** breadcrumb and id; whether the skill created it (tagged `info.native_app`) or the user chose
  an existing one.
- **Version folder:** `v<N>/` breadcrumb and id, and the `index.html` size that folder's landing check
  confirmed, after the check passed (the id `runtime_package.path` holds); a repoint compares with this size
  (D-52). On every later upload or repoint, add a line naming the folder `runtime_package.path` now holds;
  never rewrite an earlier one. The last line is the live one.
- **Record kit:** one line per record kit stored in the live `v<N>/` (F16, D-91): `<YYYY-MM-DD>` · the folder
  · `<app_slug>-kit.zip` · its size and SHA-256, or "not stored" with why. The last line is the current kit.
- **Folder tag:** the slug the base and `v<N>/` folders were tagged with (`info.native_app`, set only at
  creation) when it differs from §1's (an app slug changed after the folder step, F26): this app's, and the
  ownership check counts it so. One line per earlier slug; never remove one.
- **Portal address** (for the links that open a folder in the Portal's Files screen): everything before
  `/files` in the Files screen's address, path included, no trailing `/`; and its source
  (`pivotly_server_info`'s `portal_url`, or the user's answer with the date).

## 3. Tenant
Nothing is baked in this mode. What the file sends, as read from it: `X-Tenant-Id` (which UUID), `tenant_id`
on Core Data calls (which UUID, which domains), or none. An `X-Tenant-Id` the file sends narrows which roles
count on those calls: record P3's consequence, that on them the app's roles stop counting, so its users need a
tenant role holding the app's own permissions those calls check; the platform codes stay on the services role (F40,
D-303). List each domain the file uses whose schema has `multi_tenant: true`, or
whose FK targets one, and whether the file sends `tenant_id` on its calls to it (Core Data never reads
`X-Tenant-Id`). The file is never edited: a multi-tenant domain the file calls without `tenant_id` is flagged,
and the user supplies a corrected file or accepts that those calls fail; record which, in the user's words.

## 4. Items the file uses
One line per domain, data view, picklist, script, workflow, prompt, process and file set the file calls:
type · slug · status at gap analysis · what was done. Mark items no skill owns (workflows, prompts, processes,
file sets) `[existing]` once the user confirms them, `[to-confirm]` until then. Also list slugs the file calls
that were not declared, slugs declared but never called, and what the user decided for each.
For a script, also what it and the scripts it imports read, on its line: each setting (its name and what it holds), secret (its name,
why, and its allowed-secret entry for the script) and connection (its slug, and whether it exists and is
active); never a value. For a workflow, the same for what its steps and triggers read.

## 5. Phase 0
The plan as shown before the first call: position · type · slug · action (create, update, publish, or the
later update that restores a cycle reference) · what it waits for. One checkbox per line, checked when that
call succeeded. A fix the user declines leaves the plan and goes to §7. Phase 0 is done when every line is
checked.

## 6. Manifests
Composed at Step 9 from §1 and §4 and written as `manifests/app.json` and `manifests/<page_slug>.json` in the
working folder (there is no `check_surface.py` in this mode): how each was checked (`validate_schema`, or the
self-check against the `manage-app` / `manage-app-page` rules) and when each was saved and published.

## 7. Open items
Anything flagged and not resolved (an unreadable part of the file, a check that was only partial, a relative
URL, an earlier `</head>` text), and each fix the user declined with what fails without it, each with what the
user decided.
Mark **Needs manual fix** on each failure the user accepted (only a call the file makes while running; never a
page's or the app's data source) and each item to be authored outside this skill, with what fails until then and
who must fix it (the item's author, or a corrected file). The user is reminded of each one at the hand-over.

## 8. Acceptance
Filled at Step 10, after the publish: there is no Scenario Walkthrough in this mode. One line per check, for
each page and each action listed in §1 and §4: the page or action · what was done in the live app · the
observed result (passed; failed, with what was seen; not run; or not applicable, for a feature the file does
not have) · who performed it and the date. A check whose call is an open item marked **Needs manual fix** in
§7 is recorded as that known failure, with its item, not as a defect. Only observed results are recorded: a
check that did not run is "not run", never "passed".

## 9. Changes
One dated line per change made to the saved app (a manifests-only change, a package fix, a publish-only fix, a
claim moved, a new file, or the update path taken, F28), never edited afterwards; "None yet." until the first:
`<YYYY-MM-DD>` · the change · the new `v<N>/` folder's id or "path stays" · the uploaded file's size and
SHA-256, when a file was uploaded.
