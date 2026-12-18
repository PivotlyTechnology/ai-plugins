# Publishing, verifying and handing over (Steps 9–10)

## Composing the manifests

The manifests are the files written at Step 7, so what is saved is what `check_surface.py` checked; they are kept
in step with every later change (F17, D-17). Compose one `app_page` manifest per page and the `app` manifest by the
rules of `manage-app` / `manage-app-page`: this file adds only what this skill decides (F2, F17).

**Page claims vs action claims.** A page's `security.required_claims` is its `<page_slug>.view` plus only a claim
the design requires of everyone who opens the page; each action's claim goes in that action's `required_claim`
only (`app-page.md` §6.4, §6.6, F17). Resolve refuses the page with 403 `PAGE_ACCESS_DENIED` unless every listed
claim is held (`app-page.md` §10.1), so an action claim there shuts out read-only users. Each gated form's `route`
actions are action claims like any other (F20, D-100).

**The `app` manifest** (F17):

| Key | What this skill sends |
|---|---|
| `identity` | from the design (`app.md` §6.2) |
| `runtime_package` | `{ package_type, file_storage_location_slug, path, entry_file }`: `runtime_package.path` is the `v<N>/` folder's id (a UUID, read back after the landing check, never the base folder's id or a folder path), with `entry_file` `index.html`, never renamed (F6, D-04, `app.md` §6.3). Always written `runtime_package.path`, never a bare `path`: `pages[].path` is the page's route (`app.md` §6.7). A `path` that is not a UUID fails the entry page with 500 `Internal server error`; another folder's id serves that folder's file or answers 404 `Entry file not found` (§2.2) |
| `offline` | always sent: `true` for offline reading or edits, `false` for online-only, from the offline level (F44 point 2, D-95; `app.md` §6.2, §9.1). A live `offline: true` the design does not record is shown with what it does and asked about once before the manifest changes it (`offline.md`) |
| `multi_tenant` | `true` for an app using a multi-tenant domain, since the Portal's role screens read the saved app's value to offer tenant roles for it (F40, D-301); it takes effect at the save, not the publish. A live `multi_tenant: true` is carried over unchanged on every update, even once no multi-tenant domain is used: an update replaces the whole `cfg_data` (`app.md` §8.5) and an absent key counts as `false` (`app.md` §6.2); never set back to `false`, and said when an amend removes the last multi-tenant domain; left out only when neither the design nor the live app has it (F17, D-95, D-96) |
| `security.claims` | the superset of every `<page_slug>.view`, every action claim and every claim a shell read declares. This skill's rule: the platform does not check it (`app.md` §6.5, §9.1, F17) |
| `security.permission_codes` | always sent, never empty (the platform itself does not require it, `app.md` §6.5): the app's catalog, each code once, as the paragraph **The permission catalog** further on in this section builds it, including each gated form's `<page_slug>-<form>-form.create` / `.edit` (F17, D-83, D-100) |
| `runtime_services.data` | exactly the layout's shell reads (`surface.json` `shell.reads`, F29), each `{ "source_type": "domain", "domain": … }` or `{ "source_type": "view", "source_slug": … }`; `[]` when the layout shows no data (`app.md` §6.6). A shell domain not published fails the app resolve (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.2) and the entry page (403 `APP_ACCESS_DENIED`, §2.2 step 7), so each is published first (F14, F17) |
| `pages[]` | one entry per page with its five required fields `page_slug`, `path`, `label`, `show_in_menu`, `display_order`; `page_slug` and `path` each unique (`app.md` §6.7); a detail page's entry has `show_in_menu: false` (F31) |
| `area` | the app's Functional Area code in every place the app tool takes one (today its item-level `area`); a page save carries it in its item-level `area` too (F17, F42 point 7) |

**The permission catalog** (F17, D-83). Built as `manage-app` builds it (one `{ code, object, action,
description }` per code, a plain description; an update keeps every stored entry, adds what is missing, and
removes a code nothing checks any more only on the user's yes) from: `app.access`, every page's `required_claims`,
every action's claim, every claim a shell read declares, and each process-engine action's own permissions, each
once. Never: the services role's codes (they count only from platform roles, so on the app's roles they would do
nothing; a live catalog that lists them keeps them until the user says yes to removing them, D-303), a wildcard,
the generic `page.view`, an authoring code (`app.create`, `app.edit`, `app.publish` …, `app.md` §3), data access
rules, folder grants or access grants on items. A form code's description is, for `.create`: "Open the <Form> form to create a record. Saving also needs <record claim> and Insert and Direct Write access to the domain."
and for `.edit`: "Open the <Form> form to edit a record. Saving also needs <record claim> and Update and Direct Write access to the domain."
(`<Form>` the form's name as the user sees it, `<record claim>` the claim of the page's `record_insert` or
`record_update` action; F17, D-100). The role editor offers these codes for the app's `app` and `tenant` roles,
read from the saved draft at once (`app.md` §6.5, D-83), so a `tenant` role's codes come from it too (D-85). A save
that adds a page view code also grants it to the app's two starter roles in the same save (`app.md` §6.5, §8.4,
§8.5). An amend that finds the live app without the list adds it with that amend's app update, or with an
app update of its own (a manifests-only change, F19) when the amend makes none (F17).

**Permissions that are not catalog codes** (F18, F30). When a page runs a report, its users need `report.execute`,
`folder.download` and a `read` grant on the "Report Outputs" folder; these go to the administrator, never into the
catalog. For a report, script or workflow a page runs as a service account (F7, F30, D-348), that account's
`platform` role, data group, the variable holding its id and the delegations replace the access grants on that
item, and on a report's source scripts, on the `app` role (D-248): the delegation of the tester's user group (as
F30 defines it) is closed by the acceptance run; the others are given and verified by the administrator.

**Index.html mode.** No Step 7 and no `check_surface.py`: compose the manifests at Step 9 from the intake record
(its pages and items; `package_type` `plain_html`), write them as `manifests/app.json` and
`manifests/<page_slug>.json` in the working folder, check them as "Check before every card" says and note them in
the record (F17, F26).

## Check before every card

Before LLD-4 is presented and before each save (F17, D-03):

1. Run `validate_schema` on `config-item_app` / `config-item_app-page` when the live tool lists it; otherwise
   self-check the manifest against the `manage-app` / `manage-app-page` rules. `validate_schema` checks shape only:
   a slug already taken, references to other items (pages, domains, the storage location), publish-time rules and
   permissions are not checked; they surface at save, publish or resolve (D-17).
2. Either way, this skill's own checks, which `validate_schema` cannot make:
   - `runtime_package.path` is the `v<N>/` folder's id (F6);
   - the app's `security.claims` hold every page's `<page_slug>.view` and action claims;
   - `security.permission_codes` holds every code of the permission catalog built in "Composing the manifests" above (D-83);
   - `runtime_services.data` is exactly the layout's shell reads (F29).

## Saving and publishing

- **Updates** resend the complete stored manifest with the changes, `permission_codes` kept current (`app.md` §8.5,
  F17).
- **Cards.** Each save and each publish is shown on the owning skill's Review card with the complete args, and each
  gets its own yes (F3, D-07); in a "Save and publish all" run, the plan's confirmation covers them (F38).
- **Order** (F18, K-04). Save each page, then the app; saving never publishes. Then publish each page, then the
  app, each its own decision and yes: publishing a native app does not publish its pages (`app.md` §9.1). After
  "Save and publish all" (`SKILL.md`, "Running a plan: one at a time or all", not restated), the saves and then
  the publishes of the confirmed plan run in one go, shown as its progress table instead of Review cards, followed
  by the checks of Step 10 (D-68).
- **A rejected save.** Show every error with a proposed fix, correct the manifest, show a fresh card and get a new
  yes; never retry automatically (F17, D-03, D-07); in a "Save and publish all" run, F38's one retry of a fix that
  does not change the design is the only exception. Two refusals are not manifest corrections:
  - *Missing permission* — an app save: 403 `ACCESS_DENIED` with `app.create is required to create this item`, a
    `You can't change this app. …` message, or `role_permission.create in the caller's session scope, or ACL manage on the app that owns the role, is required`
    (`app.md` §8.4, §8.5); a page save: 403 `ACCESS_DENIED` with `app_page.create is required to create this item`
    or a `You can't change this app page. …` message (`app-page.md` §8.5, §8.6). This is the permission blocker
    (F18): stop, name the permission and what it is for (F2), and make the administrator file then with its "Your
    own access" block (D-136): recommended, the administrator saves and publishes the pages, then the app, from
    the `manifests/` files through `manage-app-page` and `manage-app`; or grants the missing permissions (`app`
    `create`, `edit` and `publish`; `app_page` `create`, `edit` and `publish`, the `app_page` ones counting only
    outside any app or tenant, `app-page.md` §3.3). Once the user says so, the live items are checked against the
    manifests (first way, D-161) or the save is repeated. With the first way, every later amend that republishes
    stops here again, as the block says. The completion checklist is written then too, and uploaded once the
    `v<N>/` folder exists (`checklist.md`, D-139).
  - *Slug taken* — 400 `22023` or 409 `23505` whose message is `Slug "<slug>" already exists…`, or, for a deleted
    page's slug, 409 `23505` `duplicate key value violates unique constraint "<name>"`; 400 `22023` alone is not
    enough, since it answers other refusals too (`app.md` §8.4, `app-page.md` §8.5, §8.7). This is P16's case: in
    the build modes, a design change through F19 that needs a rebuild; in index.html mode before the app is saved,
    `intake.md`'s record edit, with a new file when the file sends or calls the old slug (D-40).
- **The app kit.** In the build modes, after the saves and their publishes (for a saved app not yet published,
  its last save), the app kit is packed and uploaded as `upload.md`, "The app kit" says, before the copies: it is
  the last of the build's files (F16, D-81).

## Verifying with resolve

Verify with resolve through the owning skill instead of trusting a call's success, and only once the app has an
active published record: a page resolve before that answers 404 `APP_NOT_FOUND` (`app-page.md` §10.1), which is
not a failed page publish (F18). On a first publish, report each page publish's own response; after the app
publish, resolve the app, check that every `pages[]` entry shows `visible: true` (`false`: that page is not
published, or the caller lacks one of its claims, `app.md` §10.2), then resolve each page. On an app already
live, resolve each item right after its publish. An access refusal on a verify is not a failed publish: the
publish's own response stands (F18).

## Publish and resolve answers

For this skill's own Step 10 calls through `manage-app` / `manage-app-page`; failures of the opened app stay in
`troubleshooting.md`. Each answer names its kind of fix (F19, D-23, D-28) or says nothing in the app changes. A
permission blocker means: stop, name the missing permission and what it is for, a Pivotly administrator grants it
(F2), never work around it, and repeat the refused call once the user says it is granted (F18).

| What the call answers | Cause | What to do |
|---|---|---|
| 403 `ACCESS_DENIED`: on a page publish `app_page.publish (and the item's resource ACL publish when restricted) is required`, or `You don't have access to this item.`; on the app publish `app.publish (and the item's resource ACL publish when restricted) is required`, or `You don't have access to this item.` | no `publish` on the page; a restricted page the caller may not view (`app-page.md` §9.1, §9.2); no `publish` on the app; a restricted app the caller may not view (`app.md` §9.1) | the permission blocker (F18), never a failed publish; the administrator file's "Your own access" block as for a refused save (D-136): a grant, no change to the app |
| 403 `APP_ACCESS_DENIED` | no `app.access` for this app (`app.md` §10.2) | the permission blocker (F18): a grant, no change to the app |
| 403 `PAGE_ACCESS_DENIED` | no `app.access`, or no claim of the page's `required_claims` (`app-page.md` §10.1) | the permission blocker (F18): a grant, no change to the app. Exception: a missing action claim listed in `required_claims` means the manifest is wrong; moving the claim to the action changes `surface.json`, a full amend (`amend.md`, F17, F19). On an app without a design set or source (index.html mode has no `surface.json`), a manifest-only update: that page's manifest on its own card, without markers, then its republish and the verify (`update-without-source.md`, F28, D-36) |
| 500 `APP_NOT_FOUND` on the app publish (`No app config found for slug "<slug>".`, `app.md` §9.1); 500 `PAGE_NOT_FOUND` on a page publish (`No app_page config found for slug "<slug>".`, `app-page.md` §9.1, §9.2) | no saved item with that slug, or one the caller may not view (`app.md` §9.1; `app-page.md` §9.1, §9.2) | check the slug, save it first (Step 9), then publish it under its saved slug; nothing in the app changes (F18) |
| 404 `APP_NOT_FOUND` on a resolve | the app has no published record (expected on a page resolve before the app publish, F18) | publish it: a publish-only fix (D-28; `amend.md`, "The publish-only fix") |
| 404 `PAGE_NOT_FOUND` on a page resolve | the page is not published (`app-page.md` §10.1) | publish it: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` on a page | `data.unresolved` names each failed source; `error_code` `SOURCE_NOT_RESOLVED` is a `domain` source whose domain is not published (`app-page.md` §10.1) | publish it through its skill in the F14 order, then resolve again: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` on the app, entry `SOURCE_NOT_RESOLVED` | an unpublished domain in `runtime_services.data` (`app.md` §10.2, F17) | when the layout reads it (`surface.json` `shell.reads`, F29), publish it the same way, a publish-only fix (D-28); otherwise removing it is a package fix (the short amend in `amend.md`, D-23) |
| 500 `DATA_SOURCE_UNRESOLVED` on the app, any other entry (its `error_code` a platform state code) or an empty `data.unresolved` (the data-access step failed as a whole, `app.md` §10.2) | a platform fault | an administrator's matter, no change to the app, as for any other 500 |
| route 404 `Route … not found` | a slug over 100 characters (P16) | a saved slug cannot change (`app.md` §6.1, §8.5; `app-page.md` §6.1, §8.6): replacing it is a design change, a full amend (F19) |
| any other 500: a platform state code with the platform's text, `App resolve exception` / `Page resolve exception`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`, a failed permission check | a platform fault (`app.md` §10.2, §11; `app-page.md` §10.1, §11) | no change to the app; show the text, never retry automatically (F17), ask the user |

## Who must open the app

Before the acceptance run, take who must open the app from F40's record (in index.html mode, ask) and tell the user
what each of those people needs; this skill grants none of it (F2, F18). Each grant is on the app's `app` role
unless said otherwise, never only through a tenant assignment or an included role (F40, D-85):

| Need | Where it is granted |
|---|---|
| `app.access` (§2.2, `app.md` §10.2; no `app.view`, D-252) | the `app` role |
| for each page they use, its `<page_slug>.view` and any other claim in its `required_claims`, and the claim of each action they use (`app-page.md` §10.1); for each form they open, a gated form's `.create` / `.edit` code or a form page's `<page_slug>.view` (D-100) | the `app` role |
| the permission each call those pages make requires (each §10 section's **Permission** line, as `endpoints.md` lists it); `picklist.resolve` for every picklist (`picklist.md` §3), and `picklist.view` too only when the app kept the published-values read, or its file, used as is, reads `/values` (D-304); `variable.view` when the app reads a Pivotly variable or a script or workflow that runs as the person reads a setting (D-116, D-350, D-389); `group.list` and `user_group.list` only when the design gate chose reading a user group's members in the app (D-241); for a report PDF, `report.execute`, `folder.download` and a `read` grant on "Report Outputs" (F30) | the app's services role `app_<app>_services`, a `platform` role assigned to their user group with no app and no tenant, their only platform role (F40, D-126, D-303); the "Report Outputs" grant is a folder grant |
| Core Data reads and writes: no permission code; the data access rules decide (§10.3, §10.4) | the role's data group |
| access grants (view and execute) on the scripts, workflows, prompts and reports the pages run, on each process the pages resolve or whose actions they run (D-303), and on the scripts their reports' script sources run (F40) | the `app` role |
| for an item that runs as a service account, and such a report's source scripts: a live delegation to the account for each user group, and the account its own role, data group and id (F7, F30, D-348) | the account's `platform` role; delegations per user group (D-248) |
| for a report's record source, Read on its domain (F40) | the `app` role's data group, or the `tenant` role's for a multi-tenant domain |
| for an app using a multi-tenant domain, their tenant's role, with the own permissions of the multi-tenant process-engine actions they use (P3, F40, D-303) | the `tenant` role, assigned to each person directly (`baked-values.md`, "The tenant") |

In index.html mode these items come from the intake record's "4. Items the file uses" (F18, F26).

## The acceptance run

Replay the Scenario Walkthrough against the live app and treat any divergence as a defect (F18): the CRUD round
trip, server-side search, a report (its preview and its PDF download, F30), a persistent dialog, on-demand
loading, every detail page opened the way the app opens it, one check each, showing its record, a page used as a
form saved once (F31), each automatic reaction fired once and its result read (F14, D-373), and each script or
workflow a page starts as a service account (F7, D-373).

- **Who performs each check.** The skill cannot open the app itself: the user (or the tester) performs each check
  in the Portal and says what happened, or the skill does, through a browser tool the host offers that is signed
  in to the Portal, asking before a check that changes data (F3, F18).
- **Confirming an effect.** After a check, the skill may read the affected records through `transact-core-data`:
  reads only, which need no approval; it never writes records in place of a check made through the app, and a
  read never stands in for a check that did not run (F18).
- **Results.** Record only observed results, one per check; a check that did not run is reported as not run, never
  as passed. The app is accepted only when every applicable check ran and each failure is fixed or is a known
  **Needs manual fix** item (F18, D-37).
- **Index.html mode** has no Scenario Walkthrough: check each page and each action listed in the intake record's
  "1. App" and "4. Items the file uses" against the live app and write each result in its "8. Acceptance" section
  (F26, D-37). A check whose call is an open item marked **Needs manual fix** is reported as that known failure,
  with its item, not as a defect (D-31); a check for a feature the file does not have is not applicable. A new
  failure of a call the file makes while running may be accepted under D-31 on the user's yes: mark it **Needs
  manual fix** in the record's open items with who must fix it.
- **A defect.** Find its cause with `troubleshooting.md` and fix it as the kind its row names (`amend.md`; on an
  app without a design set or source, `update-without-source.md`); a defect no row covers is a full amend (F19);
  then run the acceptance run again. A defect found before the amend ends re-opens its batch (F19 step 3), except a publish-only fix (D-28), which stays one call. (D-102)
- **A check that did not run** is asked again, and the app stays unaccepted until it runs (F18).

### When nothing can be checked now

Before the first check, ask through the host's choice control (F37), in exactly these words (D-292): "**Acceptance run:** the last step is checking the live app, page by page, the way its users will. Can you (or the tester) do it now? It takes one sitting in the Portal; I'll give you each check and what should happen."
— "Run it now" (recommended) or "Someone runs it later".

"Someone runs it later" (the user can't, or the tester is not available): no check is run, none is reported as
passed, and the app stays unaccepted. Say, in exactly these words: "Nothing has been checked yet, so the app is not accepted. Below is everything the tester needs. When they have done it, start a session about this app and the completion check takes their results."
Then one block the user can forward: the app's link (see "The app's link" below), who must open it and what each
needs (see "Who must open the app" above), and the checks as a numbered list, each with what to do and what
should happen. Each check becomes a Still-to-do item (`Who` `you`) and an `acceptance` row of the completion
checklist (F39, F45); the pipeline then goes on to "Still to do" and the uploads still in the upload plan (F16,
D-291), as after a run. In an amend the tracking item stays open (F19 step 7). A later session runs the checks
through the completion check's "fix" (`checklist.md`, "fix"), with the results as the tester reports them. A run
stopped part way keeps the results observed, and the checks not yet run take the same path (F18).

## The app's link

After every publish of the app whose app resolve then passes (the first publish, the republish of every amend
(F19), of a package fix and of an app updated without its source (F28), and a publish-only fix of the app, D-28),
give the user the address where it runs, on its own line, as a link (F18, D-102):

**Open the app:** <Portal address>/applications/<app_slug>

The Portal address is `pivotly_server_info`'s `portal_url`, else the address recorded in LLD-4 or the intake
record, else asked once in F5's sentence (`folders.md`, "The Portal address"); `<app_slug>` is the saved slug.
Opening it needs a Portal sign-in, and the app opens only for someone who holds its permissions (see "Who must
open the app" above). An app saved but not published has no link yet.

With nothing left, the message is the "**Open the app:**" line (when this run published or republished the app), then the template's one line, and no choice is asked.

## Still to do

The pipeline ends (after the acceptance run, before the write-back offer; and at the end of an amend, F19) with one
message made from `skeletons/STILL_TO_DO-skeleton.md`, opened, when this run published or republished the app, by
the "**Open the app:**" line (F39, D-70, D-73, D-102). Filled from the build's records, never invented; only the
sections that have something in them, in its order.

**Plain language.** Written for a user who may not be technical: what the user sees in the app first, a platform
word explained once in brackets, technical names in the last column only. The impact of each item in the
template's seven phrases, most serious first: **Nobody can open the app** · **A page doesn't work** · **One
feature doesn't work** · **Changes later will be hard** · **Might not open** · **Not tried yet** · **Rarely used**.
Items numbered across the whole message, each with its checklist ID (F39).

| Section | Its items come from |
|---|---|
| Checks not done or not passing | the acceptance run: failed before not run at the same impact; a failure the skill fixed is not listed (F18) |
| Known problems you agreed to leave for now | the **Needs manual fix** items (D-31), with the ways to fix each; "fix <n>" goes through them: the skill never edits a compiled `index.html` and never invents an item (F26) |
| Things the app relies on that aren't ready | a workflow or prompt not ready after Phase 0, a connection a workflow step needs, the processes and file sets of F7 not confirmed or not in the state they need; for an item the skill can publish, "fix <n>" (D-138) |
| Automatic runs not set up; Automatic reactions not set up | F14 step 4a, declined or failed, each with "fix <n>" as `checklist.md`, "fix" says (D-138) |
| Where the app is stored | only when it is not `fsl-local` (F5): "fix <n>" is a change to the app (F19) |
| Other environments | P17: an incomplete one, "env <n>" giving its value, an amend; one built without an app value, given the same way (F19); every built one, set up there after each transport and, once, part before and part right after its first transport, with the items the transport does not carry (P17 point 15) |
| Who can't use the app yet | F40's record and what is not yet in place |
| For your administrator | in this order: data groups; roles (data group, scope, app or tenant, assignment); permissions per role (on an `app` or `tenant` role each one on the app's catalog, F17; the services role's are the platform's, D-303); folder grants ("Report Outputs", F30; `write` on a top-level base folder the skill created, F5; the base folder kept to the maintainers' role, F16); script and workflow settings and secrets (F7: a secret's value never shown, each secret allowed for its script or workflow); connections not ready (F7); the storage location to enable (F5); the Functional Area to create, re-enable or publish (F42); the other environments' files to set up after each transport and, once per environment, the items the transport does not carry (P17 points 12 and 15, section 9) |
| Decisions you put off | the decisions put off with a note (F11); "change <n>" starts a change that reopens it at the design gate (F19) |
| Keep these files | F16, F22; a problem with impact "Changes later will be hard" only when the kit could not be stored |

**The administrator file.** The administrator tables are shown in full in the message; they and the step-by-step
Portal steps go into one file made from `skeletons/ADMIN_SETUP-skeleton.md`, named `<app_slug>-admin-setup`, for
the user to forward. The Portal steps are drafted by `admin-data-access-control` (data groups) and
`admin-roles-permissions` (roles, permissions, folder grants), and written by this skill for the service account
(its creation, its role and the delegation, D-137, D-359; no secret is named), settings, secrets, connections and
the storage location, saying where the Portal's steps aren't documented (F39). A script or workflow that runs as
the person and reads a setting needs `variable.view` on the services role (D-350, D-389). The file is a PDF when
the host can make one (checked as F23 says), else Markdown with the reason said; a Markdown copy is kept with the
design set; the file is never uploaded to Pivotly, but its items are, as the checklist's `administrator` rows,
from which it is made (F45, D-139). It is also made earlier, at each stop for an administrator's item (D-136):
Step 8 with no storage location enabled (F5), a save or publish refused for the user's own permissions (F18, its
"Your own access" block), and an amend's republish waiting for the services role or for a run moved to a service
account (F19). That copy holds what the records have so far, with the items the build waits for in its **Do
first** line. Each later copy has the same name and replaces the last: its header names the copy it replaces
(**Replaces:**), and each item already in place is kept and marked **Done** with its date; the copy made at the end
is the one the user forwards.

**The closing choice**, through the host's choice control (F37):

- "Wait and check" (recommended): the skill waits; when the user says items are done (all, or by number) it
  rechecks what it can (an item's published state through its skill; a resolve of the app and its pages as the
  user; a role's claims through `admin-roles-permissions`; a data group's effective access through
  `admin-data-access-control`, where a pass can take up to 15 minutes to be enforced and a fail stays open, D-154,
  D-184; a connection through `manage-connection`; a test run of a script through `manage-script`, which really
  runs it, only with the user's approval; then the acceptance checks those items blocked) and shows the list again,
  until it is empty or the user stops. Another person's permissions and settings it cannot read are confirmed by
  the user or by the check that needs them; an `event_rule.assign_run_as` row is closed only by the publish
  (D-221). Once every row an automatic run or reaction waits on is done, `service-account`, `delegation` and `event_rule.assign_run_as` rows apart (only the save or publish proves them, or, for the Run As of a report, script or workflow a page runs, the passing acceptance run, F45 points 1 and 6, D-142, D-167, D-221, D-248),
  it offers that item's "fix <n>" (D-138). When the wait ends, the checklist is uploaded if anything changed
  (D-139).
- "Finish now": the session ends with the list kept.

**The list kept** (F45, D-139). In both modes, the list is kept as the completion checklist beside the app, so
any later session asks about it at its start and checks it against the Portal (D-140): each item a row with its
`C-<n>`, who acts, its check and what it waits on, written as the items are known and uploaded as `checklist.md`
says, not restated. A row is marked done only through those checks. At the end of an amend, a row still open is
shown again and never added a second time; in index.html mode the intake record's open items stay as they are
(F39).

**Then the write-back offer** (F25): once the app is live, offer to feed the build's learnings back to the
solution's guides, which this skill does not own.

## The copies kept for the user

When: once the Step 9 saves and their publishes are done and, in the build modes, the kit's landing check has
passed, or the kit's LLD-4 line says "not stored" (then the copies are given at once and said to be the only ones,
F16) (F22, D-81); in index.html mode once the intake record and `manifests/app.json` carry the `v<N>/` folder's
id. Never earlier: copies taken before the upload hold the base folder's id, and F19 step 0 then reads them as out
of date (F22). This section covers both modes, since index.html mode skips `frontend.md`.

| Mode | The copies | Notes |
|---|---|---|
| build modes | `dist/index.html` and each `dist/index.<environment>.html` (P17), and the app kit `<app_slug>-kit.zip`, which holds the source and the design set (`upload.md`, "The app kit", D-42, D-43) | tell the user to keep the kit, for later changes; fresh copies after each amend's republish (for a saved app that is not live, after its last save), the kit packed last (`upload.md`, "The app kit", D-44, D-81) |
| index.html mode | the intake record, and again after the acceptance run, which adds its results (D-37), with the record kit packed then (`upload.md`, "The record kit", D-91) | tell the user to keep it; remind them of each open item marked **Needs manual fix**: what fails until then and who must fix it (F22, D-31) |
| an app without a design set or source | its intake record again whenever it changed | with the advice to keep it (F28, D-41) |
