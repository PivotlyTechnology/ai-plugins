# Manifests, saves, publishes and the end of the pipeline (Steps 9–10)

Read at Step 9 (compose, check, save) and Step 10 (publish, verify, accept, close). Every save and publish
goes through `manage-app` / `manage-app-page`, loaded before the first one; this skill decides what to send
and when, and never restates their arguments (F2, F3).

## Composing the manifests

The manifest rules (fields, shapes, the permission-code entries) are `manage-app`'s and `manage-app-page`'s:
follow them there (F17). In the build modes the manifests are the files Step 7 wrote (`manifests/app.json`,
`manifests/<page_slug>.json`), so what is saved is what `check_surface.py` checked; at Step 9 set
`runtime_package.path` and keep the files in step with every later change (F17). What this skill adds:

| Part | This skill's rule |
|---|---|
| Page claims vs action claims | A page's `security.required_claims` is its `<page_slug>.view` plus only a claim the design requires of everyone who opens the page; each action's claim goes in that action's `required_claim` only (`app-page.md` §6.4, §6.6, F17). Resolve refuses a page with 403 `PAGE_ACCESS_DENIED` unless every listed claim is held (`app-page.md` §10.1), so an action claim there shuts out read-only users. |
| `security.claims` | The superset of every `<page_slug>.view`, every action claim and every claim a shell read declares. This is this skill's rule (F17): the platform does not check it against pages or actions, at save or publish (`app.md` §6.5, §9.1). |
| `pages[]` | One entry per page with its five required fields `page_slug`, `path`, `label`, `show_in_menu`, `display_order`; `page_slug` and `path` each unique (`app.md` §6.7). A detail page's entry has `show_in_menu: false` (F31). |
| `runtime_services.data` | Exactly the layout's shell reads (`surface.json` `shell.reads`, F29), each `{ "source_type": "domain", "domain": … }` or `{ "source_type": "view", "source_slug": … }`; `[]` when the layout shows no data (F17). A shell domain not published fails the app resolve (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.2) and the entry page (for a caller holding `app.view`, 403 `APP_ACCESS_DENIED`, §2.2 step 7), so each is published before the app (F14). |
| `offline` | Always sent, from the offline level: `true` for offline reading or offline edits, `false` for online-only (LLD-2; in index.html mode the intake record's "Offline level" line in "1. App", online-only when it has none) (F44 point 2, D-95, `app.md` §6.2). Except a live `offline: true` the design does not record: it is shown with what it does and asked about once before the manifest changes it (F44 point 2, `offline.md`). Publish copies it and the Portal reads the published value (`app.md` §9.1). |
| `multi_tenant` | `true` when the app uses a multi-tenant domain (F7): the Portal's role screens read the saved app's value to offer tenant roles for it (F40, D-301); it takes effect at the save and is not published (`app.md` §6.2, §9.1). A live `multi_tenant: true` is carried over on every update, even once the app uses no multi-tenant domain: an update replaces the whole `cfg_data` (`app.md` §8.5) and an absent key counts as `false` (`app.md` §6.2), while a tenant role may still rely on it. Never set back to `false`; say so when an amend removes the app's last multi-tenant domain. Left out only when neither the design nor the live app has it (F17, D-95, D-96). |
| `security.permission_codes` | Always sent and never empty, with each gated form's `<page_slug>-<form>-form.create` / `.edit` code (F17, D-83, D-100). |
| `runtime_package` | `path` is the UUID of the `v<N>/` folder the file was uploaded into, `entry_file` `index.html` (F6, D-04, `app.md` §6.3). Always written `runtime_package.path`, never a bare `path`: `pages[].path` is the page's route (`app.md` §6.7). A `path` that is not a UUID fails the entry page with 500 `Internal server error`, and another folder's id (the base folder's, say) serves that folder's own file of that name or answers 404 `Entry file not found` (§2.2 step 5). |
| `area` | The app save carries the app's Functional Area code in every place the app tool takes an `area` (today only its item-level `area`, F17, F42 point 7, D-102); a page save carries it too, in the item-level `area` the app-page tool takes, as F42 point 7 says (F17, D-84, D-109). |

**`security.permission_codes`** (F17). Always sent and never empty: the app tool refuses a save whose `claims`
has entries without it, and this skill always sends it, although the platform itself does not require the
field (`app.md` §6.5). Build it as `manage-app` builds it (one `{ code, object, action, description }` per
code with a plain description), from every code F18 names as needed to use the app, each once: `app.access`
(D-252); every page's `required_claims`; every action's claim; every claim a shell read declares; and each
process-engine action's own permissions. The codes of F40's services role (`design-gate.md`, "Who uses the app:
roles and data access") are never in it: they count only from platform roles, so on the app's roles they would do
nothing; a live catalog that lists them keeps them until the user says yes to removing them, which the next amend
offers (D-303). Each gated form's `route` actions are action claims like any other (F20, D-100), and a form
code's description is, in F17's words (`<Form>` the form's name as the user sees it, `<record claim>` the
claim of the page's `record_insert` or `record_update` action):

- `.create`: Open the <Form> form to create a record. Saving also needs <record claim> and Insert and Direct Write access to the domain.
- `.edit`: Open the <Form> form to edit a record. Saving also needs <record claim> and Update and Direct Write access to the domain.

Never a wildcard, the generic `page.view` or an authoring code (`app.create`, `app.edit`, `app.publish` …);
data access rules, folder grants and access grants on items (F40's `app` roles hold them on the scripts, workflows, prompts and reports the pages run, on each process the pages resolve or run (D-303) and on the scripts their reports' script sources run, §3.3, §10.21) are not codes. What it does for the app's roles: it is the app's
permission catalog, from which the role editor offers the app's own permissions for this app's roles (scope
`app` or `tenant`), read from the saved draft at once, beside the platform's permissions, which are locked unless
the administrator holds `role_permission.manage`; it grants nothing and resolve never consults it (`app.md` §6.5,
D-83, D-306); a save that adds an enabled page view code (`<page_slug>.view` for a `pages[]` entry) also grants it to the app's two starter roles in the same save (`app.md` §6.5, §8.4, §8.5); a `tenant` role's codes come from
it too (D-85). An update keeps every stored entry, adds what is missing and removes a code nothing checks
any more only on the user's yes (`manage-app`, F17). An amend that finds the live app without it (saved
before D-83, or outside this skill) adds it with that amend's app update, or with an app update of its own
(a manifests-only change) when the amend makes none (F17).

**Index.html mode** has no Step 7: the manifests are composed at Step 9 from the intake record (its pages and
items; `package_type` `plain_html`), written as `manifests/app.json` and `manifests/<page_slug>.json` in the
working folder, checked as "Check before every card" says (there is no `check_surface.py`) and noted in the
record (F17, F26). Step 9 starts only when no intake-record item is `[to-confirm]`, every Phase-0 plan line
is checked, each declined fix has the user's decision and no page's or the app's data source is still
missing or unpublished (F14, F26).

## Check before every card

Before LLD-4 is presented and before each save (F17, D-03):

1. `validate_schema` on `config-item_app` / `config-item_app-page` when the live tool lists it; it checks
   shape only. When it is not listed, self-check the manifest against the `manage-app` /
   `manage-app-page` rules.
2. Either way, this skill's own checks, which `validate_schema` cannot make (D-03):
   - `runtime_package.path` is the `v<N>/` folder's id (F6), never a folder path;
   - `security.claims` holds every page's `<page_slug>.view` and action claims;
   - `security.permission_codes` holds every code "Composing the manifests" names (D-83);
   - `runtime_services.data` is exactly the layout's shell reads (F29).

`validate_schema` does not see whether a slug is taken, references to other items (pages, domains, the
storage location), publish-time rules or permissions (D-17): they surface at save, publish or resolve.
Updates resend the complete stored manifest with the changes (`app.md` §8.5), `permission_codes` kept
current. Each save and publish card shows the complete args (the complete `cfg_data`) and each gets its own
yes (F3, D-07, K-04), or, in a "Save and publish all" run, the plan's confirmation (F38).

**A rejected save** is never retried automatically (F17, D-03):

| The save answers | It is | What to do |
|---|---|---|
| Validation errors | a manifest error | Show every error with a proposed fix, correct the manifest, show a fresh card and get a new yes. In a "Save and publish all" run, F38's one retry of a fix that does not change the design is the only exception. |
| 403 `ACCESS_DENIED` for a missing permission: on an app save `app.create is required to create this item`, a `You can't change this app. …` message, or `role_permission.create in the caller's session scope, or ACL manage on the app that owns the role, is required` (`app.md` §8.4, §8.5); on a page save `app_page.create is required to create this item` or a `You can't change this app page. …` message (`app-page.md` §8.5, §8.6) | the permission blocker (F18), not a manifest correction | Stop, name the permission and what it is for (F2); the administrator file is made then, with its "Your own access" block (below, D-136); once the user says it is done, the live items are checked or the save is repeated. |
| 400 `22023` or 409 `23505` whose message is `Slug "<slug>" already exists…`, or, for a deleted page's slug, 409 `23505` `duplicate key value violates unique constraint "<name>"` (`app.md` §8.4, `app-page.md` §8.5, §8.7, D-107); 400 `22023` alone is not enough, since it answers other refusals too | P16's case, not a manifest correction | In the build modes, a design change through F19 that needs a rebuild; in index.html mode before the app is saved, `intake.md`'s record edit, with a new file when the file sends or calls the old slug (D-40). |

**Your own access** (F18, F39, D-136). A save or publish of a page or the app refused for the user's own
permissions also makes the administrator file then, opening with its "Your own access" block, which offers two
ways: recommended, the administrator saves and publishes the pages, then the app, from the manifest files given
with it (`manifests/`), through `manage-app-page` and `manage-app` (the Portal's steps for that aren't documented),
and once the user says it is done the skill reads the live pages and app and checks them against the manifests
before going on; or the administrator grants the missing permissions (`app` `create`, `edit` and `publish`;
`app_page` `create`, `edit` and `publish`, the `app_page` ones counting only when they apply outside any app or
tenant, `app-page.md` §3.3) and the refused call is repeated. With the first way, every later amend that
republishes stops here again, which the block says. The completion checklist is written then too, and uploaded
when the `v<N>/` folder exists (`checklist.md`, F45 point 3, D-139).

## Saving, publishing and the app kit

In the build modes, after the saves and their publishes (for a saved app not yet published, after its last
save), the app kit is packed and uploaded as `upload.md`, "The app kit" says: the last of the build's files
(only the completion checklist follows, F45, D-148), before the copies (D-81). In index.html mode the record kit comes after the acceptance run (`upload.md`, "The record
kit").

The order (F18, K-04):

1. Save each page, then the app, each with its own yes. Saving never publishes.
2. Publish each page, then the app, each as a separate decision with its own yes: publishing a native app
   does not publish its pages (`app.md` §9.1; a `form` app's publish differs).

With F38's "Save and publish all" (`SKILL.md`, "Running a plan: one at a time or all", not restated): the
saves and then the publishes of the confirmed plan, pages before the app, in one run, shown as F38's
progress table instead of Review cards, followed by the checks of Step 10 (the resolves, then the acceptance
run) (D-68). A manifest corrected during the run is still followed by the kit packed again before the
copies (F38, F16, D-44).

## Verifying with resolve

Verify through the owning skill instead of trusting a call's success, but only once the app has an active
published record: a page resolve before that answers 404 `APP_NOT_FOUND` (`app-page.md` §10.1), which is not
a failed page publish (F18).

- First publish: report each page publish's own response; after the app publish, resolve the app and check
  that every `pages[]` entry shows `visible: true` (`false`: that page is not published, or the caller lacks
  one of its claims, `app.md` §10.2); then resolve each page.
- An app already live: resolve each item right after its publish.

Classify every answer with "Publish and resolve answers" below. An access refusal on a verify is not a
failed publish: the publish's own response stands (F18).

## Publish and resolve answers

For this skill's own Step 10 calls through `manage-app` / `manage-app-page`; failures of the opened app are in
`troubleshooting.md`. Each answer names its kind of fix (F19, D-23, D-28) or says that nothing in the app
changes.

| What the call answers | Cause | What to do |
|---|---|---|
| 403 `ACCESS_DENIED` `app_page.publish (and the item's resource ACL publish when restricted) is required` on a page publish; 403 `ACCESS_DENIED` `You don't have access to this item.` on a page publish; 403 `ACCESS_DENIED` `app.publish (and the item's resource ACL publish when restricted) is required` on the app publish; 403 `ACCESS_DENIED` `You don't have access to this item.` on the app publish | No `publish` on the page; a restricted page the caller may not view (`app-page.md` §9.1, §9.2); no `publish` on the app; a restricted app the caller may not view (`app.md` §9.1) | The permission blocker (F18), never a failed publish: a grant, no change to the app. Name the permission and what it is for; a Pivotly administrator grants it; repeat the refused call once the user says so (for pages and an app the administrator saved and published, the check of the first way above instead, D-161). A refused publish also makes the administrator file ("Your own access" above, D-136) |
| 403 `APP_ACCESS_DENIED` | No `app.access` for this app (`app.md` §10.2) | The permission blocker (F18), never a failed publish: a grant, no change to the app |
| 403 `PAGE_ACCESS_DENIED` | No `app.access`, or no claim of the page's `required_claims` (`app-page.md` §10.1) | The permission blocker (F18), never a failed publish: a grant, no change to the app. Exception: a missing action claim listed in `required_claims` means the manifest is wrong; moving the claim to the action changes `surface.json`, so it is a full amend (`amend.md`, F17, F19). On an app without a design set or source (index.html mode has no `surface.json`) it is a manifest-only update: that page's manifest on its own card, without markers, then its republish and the verify (`update-without-source.md`, F28, D-36). |
| 500 `APP_NOT_FOUND` on the app publish (`No app config found for slug "<slug>".`, `app.md` §9.1), or 500 `PAGE_NOT_FOUND` on a page publish (`No app_page config found for slug "<slug>".`, `app-page.md` §9.1, §9.2) | No saved item with that slug, or an item the caller may not view (`app.md` §9.1; `app-page.md` §9.1, §9.2) | Check the slug, save it first (Step 9), then publish it under its saved slug; nothing in the app changes (F18) |
| 404 `APP_NOT_FOUND` on a resolve | The app has no published record | Publish it: a publish-only fix (D-28). Expected on a page resolve before the app publish (F18) |
| 404 `PAGE_NOT_FOUND` on a page resolve | The page is not published (`app-page.md` §10.1) | Publish it: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` on a page | A domain source named in `data.unresolved` is not published (`app-page.md` §10.1) | Publish it through its skill in the F14 order, then resolve again: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` on the app | `data.unresolved` names each source in `runtime_services.data` (F17) that failed (`app.md` §10.2); an entry whose `error_code` is `SOURCE_NOT_RESOLVED` is a `domain` source whose domain is not published | For `SOURCE_NOT_RESOLVED`, when the layout reads it (`surface.json` `shell.reads`, F29): publish it the same way, a publish-only fix (D-28); otherwise removing it is a package fix (the short amend in `amend.md`, D-23). On the app, any other entry in `data.unresolved` (one source failed to resolve: its `error_code` is a platform state code) or an empty `data.unresolved` (the data-access step failed as a whole, `app.md` §10.2) is a platform fault: an administrator's matter, no change to the app, as for any other 500 |
| A route 404 `Route … not found` | A slug over 100 characters (P16) | A saved slug cannot change (`app.md` §6.1, §8.5; `app-page.md` §6.1, §8.6): replacing it is a design change, a full amend (F19) |
| Any other 500: a platform state code with the platform's text, `App resolve exception` / `Page resolve exception`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`, a failed permission check | A platform fault (`app.md` §10.2, §11; `app-page.md` §10.1, §11) | No change to the app: show the text, never retry automatically (F17), ask the user |

## Who must open the app

Before the acceptance run, take who must open the app from F40's record (the Functional Design's §8 "Who uses
the app" and LLD-4 §7 "Roles"; in index.html mode, ask) and tell the user what each of them needs (F18,
F40). Each permission is granted on the app's `app` role unless the table says otherwise, never only through a
tenant assignment or an included role: resolve counts neither (F40, D-85). The permissions of the pages' calls
are on the app's services role, `app_<app>_services`: a platform role assigned to their user group with no app and
no tenant, and their only platform role (F40, D-126, D-303).

| For | They need |
|---|---|
| Opening the app | `app.access` (§2.2, `app.md` §10.2; no `app.view`, D-252) |
| Each page they use | its `<page_slug>.view` and any other claim in its `required_claims` (`app-page.md` §10.1) |
| Each action they use | the action's claim (`app-page.md` §10.1) |
| Each form they open | a gated form's `<page_slug>-<form>-form.create` / `.edit` code; for a form page, its `<page_slug>.view` (F40, D-100) |
| Each call the pages make | on the services role: the permission its §10 section's **Permission** line names, as `endpoints.md` lists it (D-303), such as `variable.view` when the app reads a Pivotly variable (D-116); for a script or workflow that runs as the person and reads a setting, `variable.view` (`python-sdk.md` §4.3, `variables-secrets.md` §10.2, D-389) |
| Every picklist | on the services role: `picklist.resolve` (`picklist.md` §3); `picklist.view` too only when the app kept the published-values read, which needs both, or its file, used as is, reads `/values` (§10.26, F18, D-304) |
| Core Data reads and writes | no permission: data access rules decide instead (§10.3, §10.4) |
| A page that runs a report | on the services role: `report.execute`, and for the PDF download `folder.download`; for that download also a `read` grant on the shared "Report Outputs" folder, on the `app` role (F18, F30, D-303) |
| The items the pages run | the access grants (view and execute), on the `app` role, on the scripts, workflows, prompts and reports the pages run, on each process the pages resolve or whose actions they run (D-303), and on the scripts their reports' script sources run (F40); an item that runs as a service account, and such a report's source scripts, apart (F7, F30, D-348): for those, each user group needs a live delegation to the account, and the account its own role, data group and id |
| A report's record source | Read on its domain, in the `app` role's data group or, for a multi-tenant domain, in the `tenant` role's data group (F40) |
| An app using a multi-tenant domain | also their tenant's role, with the own permissions of the multi-tenant process-engine actions they use (`baked-values.md`, "The tenant"; P3, F40, D-303) |

In index.html mode these items come from the intake record's "4. Items the file uses". This skill grants none of them (F2): a Pivotly administrator does, and the closing summary lists them (F39).

## The acceptance run

Before the first check, ask whether it can run now ("When nothing can be checked now" below, D-292). Then replay the Scenario Walkthrough against the live app (F18): the CRUD round trip, server-side search, a report
when a page runs one (its preview and its PDF download, F30), a persistent dialog, on-demand loading, every
detail page opened the way the app opens it and showing its record, one check each, a page used as a form
saved once (F31), each automatic reaction fired once and its result read (F14 step 4c, D-373), and each script or
workflow a page starts as a service account (F7). Any divergence is a defect.

| Rule | Detail |
|---|---|
| Who performs each check | The skill cannot open the app itself: the user performs the check in the Portal and says what happened, or the skill does, through a browser tool the host offers that is signed in to the Portal, asking before a check that changes data (F3, F18). |
| Confirming an effect | After a check, the skill may read the affected records through `transact-core-data`: reads only, no approval. It never writes records in place of a check made through the app, and a read never stands in for a check that did not run (F18). |
| Results | Only observed results, one per check; a check that did not run is reported as not run, never as passed (F18). |
| Index.html mode | No Scenario Walkthrough (D-37): check each page and each action listed in the intake record's "1. App" and "4. Items the file uses" against the live app and write each result in its "8. Acceptance" section (F26). A check whose call is an open item marked **Needs manual fix** (D-31) is reported as that known failure, with its item, not as a defect; a check for a feature the file does not have is not applicable. |
| Accepted | Only when every applicable check ran and each failure is fixed or is a known **Needs manual fix** item (F18, D-37). |
| A defect | Find its cause with `troubleshooting.md` and fix it as the kind its row names (`amend.md`; on an app without a design set or source, `update-without-source.md`; no row: a full amend, F19), then run the acceptance run again. A defect found before the amend ends re-opens its batch (F19 step 3), except a publish-only fix (D-28), which stays one call. |
| A check that did not run | Asked again; the app stays unaccepted until it runs. |
| A new failure in index.html mode | A call the file makes while running may be accepted under D-31 on the user's yes: marked **Needs manual fix** in the intake record's open items with who must fix it, and reported as that known failure. |

### When nothing can be checked now

Before the first check, ask in exactly these words, through the host's choice control (F37): "**Acceptance run:** the last step is checking the live app, page by page, the way its users will. Can you (or the tester) do it now? It takes one sitting in the Portal; I'll give you each check and what should happen." The choices are "Run it now" (recommended) and "Someone runs it later" (F18, D-292).

On "Someone runs it later" (the user can't, or the tester is not available):

- No check is run, none is reported as passed, and the app stays unaccepted. Say, in exactly these words: "Nothing has been checked yet, so the app is not accepted. Below is everything the tester needs. When they have done it, start a session about this app and the completion check takes their results."
- Then one block the user can forward: the app's link ("The app's link" below), who must open it and what each needs ("Who must open the app" above), and the checks as a numbered list, each with what to do and what should happen.
- Each check becomes a Still-to-do item (F39, `Who` `you`) and an `acceptance` row of the completion checklist (`checklist.md`, F45 point 1).
- The pipeline then goes on to F39 and the uploads still in the upload plan (`upload.md`, "The upload plan", D-291), as after a run. In an amend the tracking item stays open (F19 step 7).
- A later session runs the checks through the completion check's "fix" (`checklist.md`, F45 point 6), the results as the tester reports them.
- A run started and stopped part way keeps the results observed; the checks not yet run take the same path.

## The app's link

After every publish of the app whose app resolve then passes, give the user the address where it runs (F18, D-102). That covers the first publish, the republish of every amend (F19), of a package fix and of an app updated without its source (F28), and a publish-only fix of the app (D-28). Put it on its own line, as a link:

"**Open the app:** <Portal address>/applications/<app_slug>"

The Portal address is F5's: `pivotly_server_info`'s `portal_url`, else the address recorded in LLD-4 or the intake record, else asked once in F5's sentence (`folders.md`, "The Portal address"). `<app_slug>` is the saved slug. Opening it needs a Portal sign-in, and the app opens only for someone who holds its permissions (the list given before the acceptance run, "Who must open the app"). An app saved but not published has no link yet (F18).

## Still to do

After the acceptance run and before the write-back offer (F25), and at the end of every amend (F19), the
pipeline ends with one message made from `skeletons/STILL_TO_DO-skeleton.md`, opened, when this run published
or republished the app, by the "**Open the app:**" line of "The app's link" (F39, D-70, D-73, D-102):

- **Filled from the build's records**, never invented; only the sections that have something in them, in
  the template's order. With nothing left, the message is the "**Open the app:**" line (when this run published or republished the app), then the template's one line, and no choice is asked.
- **Plain language**: the user may not be technical. What the user sees in the app first, a platform word
  explained once in brackets, technical names in the last column only.
- **Impact** in the template's seven phrases only, most serious first: Nobody can open the app · A page
  doesn't work · One feature doesn't work · Changes later will be hard · Might not open · Not tried yet ·
  Rarely used.
- **Numbering** across the whole message, so the user can answer "3 and 7 done", "fix <n>" or "change <n>".

| Section | Its items come from |
|---|---|
| Checks not done or not passing | the acceptance run (F18): failed before not run at the same impact; a failure the skill fixed is not listed |
| Known problems you agreed to leave | the **Needs manual fix** items (D-31), with the ways to fix each; "fix <n>" goes through them. The skill never edits a compiled `index.html` and never invents an item (F26) |
| Things the app relies on that aren't ready | a workflow or prompt not ready after Phase 0, a connection a workflow step needs, the processes and file sets of F7 not confirmed or not in the state they need; "fix <n>" on one the skill can publish (D-138) |
| Automatic runs and automatic reactions not set up | F14 step 4a, declined or failed; each with "fix <n>", as `checklist.md`, "fix" says (F45 point 6, D-138) |
| Where the app is stored | only when it is not `fsl-local` (F5); "fix <n>" is a change to the app (F19) |
| Other environments | P17: an incomplete one (its API address or tenant not known yet), "env <n>" giving its value, which is an amend; one built without an app value, given the same way (F19); every built one, set up there after each transport and, once, part before and part right after its first transport, with the items the transport does not carry (`baked-values.md`, "Environments", point 15) |
| Who can't use the app yet | F40's record and what is not yet in place |
| For your administrator | in this order: data groups; roles (with their data group, scope, app or tenant and assignment); permissions per role (on an `app` or `tenant` role each one is on the app's permission list, F17; the services role's are the platform's, D-303, D-307); folder grants ("Report Outputs", F30; `write` on a top-level base folder the skill created, F5; the base folder kept to the maintainers' role, F16); script and workflow settings and secrets (F7: a secret's value never shown, each secret allowed for its script or workflow); connections not ready (F7); the storage location to enable (F5); the Functional Area to create, re-enable or publish (F42); the other environments' files to set up after each transport and, once per environment, the items the transport does not carry, and each tenant left for you (P17 points 12 and 15, `baked-values.md` "Environments"; section 9) |
| Decisions you put off | decisions put off with a note (F11); "change <n>" starts a change that reopens it at the design gate (F19) |
| Keep these files | F16, F22; a problem with impact "Changes later will be hard" only when the kit could not be stored |

**The administrator file.** The administrator tables are shown in full in the message. They and the
step-by-step Portal instructions go only into one file made from `skeletons/ADMIN_SETUP-skeleton.md`, named
`<app_slug>-admin-setup`, which the user forwards. The Portal steps are drafted by
`admin-data-access-control` for data groups and by `admin-roles-permissions` for roles, permissions and
folder grants; this skill writes them for the service account (its creation, its role and the
delegation, D-137, D-359, from `roles-permissions.md` §1.1, §10.2, §10.20 and `script.md` §6.4), settings, secrets,
connections and the storage location, saying where the Portal's steps aren't documented. The file is a PDF when the host can make one (checked as F23
says), else Markdown with the reason said; a Markdown copy is kept with the design set. It is made from the
checklist's `administrator` rows, each with its `C-<n>`, and is never uploaded to Pivotly; its items are, as
those rows (F39, D-139). The file is also made earlier, whenever the build stops for an administrator's item (D-136):
at Step 8 when no storage location is enabled yet (F5, `folders.md`), and when a save or publish is refused for
the user's own permissions ("Your own access" above), and when an amend's republish waits for the services role
or for a run moved to a service account (F19, D-304, D-363); that copy holds what the records have so far, with the
items the build waits for in its **Do first** line. Each later copy is made under the same name and replaces
the earlier one: its header names the copy it replaces (**Replaces:**) and each item already in place is kept
and marked **Done** with its date; the copy made at the end is the one file the user forwards.

**The choice** ends the message, through the host's choice control (F37):

- "Wait and check" (recommended): the skill waits. When the user says items are done (all, or by number), it
  rechecks what it can: an item's published state through its skill; a resolve of the app and its pages as
  the user; a role's claims through `admin-roles-permissions`; a data group's effective access through
  `admin-data-access-control` (a pass can take up to 15 minutes to be enforced; a fail stays open, D-154,
  D-184); a connection through `manage-connection`; a test run of a script through `manage-script`, which really runs it, only
  with the user's approval; then the acceptance checks those items blocked. It shows the list again, until
  it is empty or the user stops. Another person's permissions and settings it cannot read are confirmed by
  the user or by the check that needs them (an `event_rule.assign_run_as` row excepted: only the publish
  closes it, D-221). Once every row an automatic run or reaction waits on is done, `service-account`,
  `delegation` and `event_rule.assign_run_as` rows apart (only the save or publish proves them, or, for the Run As
  of a report, script or workflow a page runs, the passing acceptance run, F45 points 1 and 6, D-142, D-167, D-221, D-248), it offers that item's "fix <n>" (F45 point 6, D-138); when the wait ends, the checklist is uploaded
  if anything changed (F45 point 3, D-139).
- "Finish now": the session ends with the list kept.

**Where the list is kept** (D-70, D-73): in both modes, as the completion checklist beside the app, each item
a row with its `C-<n>`, who acts, its check and what it waits on, written and uploaded as `checklist.md` says,
not restated (F45, D-139), so any later session asks about it at its start and checks it against the Portal
(D-140); a row is marked done only through those checks. At the end of an amend, a row still open is shown
again in its message and never added a second time; in index.html mode the intake record's open items (F26)
stay as they are.

## The write-back offer

After the app is live and the closing summary is sent, offer to feed the build's learnings back to the
solution's guides; the skill does not own them (F25).

## The copies kept for the user

Written in full here for both modes, since index.html mode skips `frontend.md` (F22).

**When.** Once the Step 9 saves and their publishes are done and, in the build modes, the kit's landing check
has passed or the kit's LLD-4 line says "not stored" (then give the copies at once and say they are the only
ones, F16) (D-81); in index.html mode once the intake record and `manifests/app.json` carry the `v<N>/`
folder's id. Never earlier: copies taken before the upload hold the base folder's id, and a later amend's
step 0 then reads them as out of date (F22).

**Build modes.** Give downloadable copies of every built file (`dist/index.html` and each `dist/index.<environment>.html`, P17) and the app kit `<app_slug>-kit.zip` (the one
packed last), which holds the source and the design set (`upload.md`, "The app kit", D-42, D-43). Tell the
user to keep the kit: a later change in another session needs it when the kit in the app's folder cannot be
used (F19 step 0). Give fresh copies at the end of every amend, after its republish (for a saved app that is
not live, after its last save); the kit is the one packed last (`upload.md`, "The app kit", D-44, D-81).

**Index.html mode.** The intake record instead, with the record kit, and again after the acceptance run,
which adds its results (D-37), with the record kit packed then (`upload.md`, "The record kit", D-91). Tell the
user to keep it, and remind them of each open item marked **Needs manual fix**: what fails until then and who
must fix it (F22, D-31); those items are also in the closing summary (F39).

**An app without a design set or source** (F28): give its intake record again whenever it changed, with the
advice to keep it (D-41).
