# Publishing, accepting and handing over (Steps 9–10)

## Composing the manifests

The manifest rules are `manage-app`'s and `manage-app-page`'s: follow them there, never restate them (F2). In the build modes the manifests are the files written at Step 7, so what is saved is what `check_surface.py` checked; keep them in step with every later change (F17). This skill adds:

| Part | What this skill requires |
|---|---|
| Page `security.required_claims` | The page's `<page_slug>.view` plus only a claim the design requires of everyone who opens the page. Each action's claim goes in that action's `required_claim` only (`app-page.md` §6.3, §6.5, F17): resolve refuses the page with 403 `PAGE_ACCESS_DENIED` unless every listed claim is held, so an action claim there shuts out read-only users (`app-page.md` §10.1). `surface.json` lists the same page claims (F17). |
| App `security.claims` | The superset of every `<page_slug>.view`, every action claim and every claim a shell read declares. This is this skill's rule (F17): the platform does not check it, neither at save nor at publish (`app.md` §6.4.1, §9.1). |
| `pages[]` | One entry per page with its five required fields, `page_slug`, `path`, `label`, `show_in_menu`, `display_order`; `page_slug` and `path` each unique (`app.md` §6.6). A detail page has `show_in_menu: false` (F31). |
| `runtime_services.data` | Exactly the layout's shell reads (`surface.json` `shell.reads`), each `{ "source_type": "domain", "domain": … }` or `{ "source_type": "view", "source_slug": … }`; `[]` when the layout shows no data (`app.md` §6.4, F17, F29). Each shell domain is published before the app (F14): an unpublished one fails the app resolve (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.1) and the entry page (403 `APP_ACCESS_DENIED`, §2.2 check 6). |
| `offline` | Always sent: `true` for offline reading or offline edits, `false` for online-only, from the offline level LLD-2 records (in index.html mode the "Offline level" line of the intake record's "1. App"; online-only when it has none). Publish copies it and the Portal reads the published value, so a change of it needs a republish (`app.md` §6.2, §6.8, F17, F44, D-95). A live `offline: true` the design does not record (set outside this skill) is shown with what it does and asked about once before the manifest changes it (F44 point 2, `offline.md`). |
| `multi_tenant` | `true` when the app uses a multi-tenant domain: the Portal's role screens read the saved app's `multi_tenant` to decide whether to offer tenant roles for it, which F40 designs. Not published; it takes effect at the save (`app.md` §6.2, §6.5.2). A live `multi_tenant: true` is carried over unchanged on every update, even once the app uses no multi-tenant domain, since an update replaces the whole `cfg_data` (`app.md` §8.5) and an absent key counts as `false` (`app.md` §6.2) while a tenant role may still rely on it: the skill never sets it back to `false` and says so when an amend removes the app's last multi-tenant domain. The key is left out only when neither the design nor the live app has it (F17, D-95, D-96). |
| `security.permission_codes` | Always sent and never empty: the app tool behind `manage-app` refuses a save whose `claims` has entries without it, and this skill always sends it, though the platform itself does not require the field (`app.md` §6.5.1, F17). It is the app's permission catalog, what the role editor offers for this app's own roles (scope `app` or `tenant`), read from the saved draft at once and granting nothing (`app.md` §6.5, D-83). What it does for the app's roles: it only sets what the role editor offers; defining, disabling or removing a code never adds, changes or removes a grant, and resolve never consults it (`app.md` §6.5.2). Built, as F17 says, the way `manage-app` builds it (one `{ code, object, action, description }` per code with a plain description; an update keeps every stored entry, adds what is missing, and removes a code nothing checks any more only on the user's yes) from every code people need to use the app: `app.resolve`, `app.access`, `app.view`, every page's `required_claims`, every action's claim, every claim a shell read declares, and the permission each call the pages make requires (for example `data_view.run`, `report.run`, `folder.download`, `picklist.resolve`; for each process-engine action `action.run` or `simulator.run` and the action's own permissions; `simulator.resolve` or `simulator.view` when a page resolves a process), each once. The catalog also serves the app's `tenant` roles, so a tenant role's codes come from it (F17, D-85). Never a wildcard, the generic `page.view` (never an action claim either) or an authoring code (`app.create`, `app.change`, `app.publish` …); data access rules and folder grants are not codes (F17). |
| `runtime_package.path` | The UUID of the `v<N>/` folder the file landed in, read back after the landing check; never the base folder's id or a folder path; `entry_file` stays `index.html` (F6, D-04). The save enforces no format (`app.md` §6.3), but a `path` that is not a UUID fails the entry page with 500, another folder's id with 404 `Entry file not found` (§2.2). Always name it `runtime_package.path`, never a bare `path`: `pages[].path` is the page's route (`app.md` §6.6). |

The app save also carries the app's Functional Area code in its item-level `area`, never in `cfg_data`; a page save carries it only once the app-page tool accepts codes (F17, F42 point 7, D-84; `functional-area.md`, "Tagging").

The permissions people need are settled in the design (F40) and listed per person in "Who must open the app" below; a page that runs a report adds `report.run`, and for its PDF `folder.download` and a `read` grant on the "Report Outputs" folder (F18, F30).

**Index.html mode:** no Step 7 and no `check_surface.py`. Compose the manifests at Step 9 from the intake record (its pages and items; `package_type` `plain_html`), write them as `manifests/app.json` and `manifests/<page_slug>.json` in the working folder, check them as "Check before every card" says, and note them in the record (F17, F26). Phase 0 gates Step 9 there (F14).

## Check before every card

Before LLD-4 is presented and before each save (F17, D-03):

1. `validate_schema` on `config-item_app` / `config-item_app-page` when the live tool lists it; otherwise a self-check against the `manage-app` / `manage-app-page` rules.
2. Either way, this skill's own checks, which `validate_schema` cannot make (D-03): `runtime_package.path` is the `v<N>/` folder's id (F6); `security.claims` holds every page's `<page_slug>.view` and action claims; `security.permission_codes` holds every code named above (D-83); `runtime_services.data` is exactly the layout's shell reads (F29).
3. `validate_schema` checks shape only: a slug already taken, references to other items (pages, domains, the storage location), publish-time rules and permissions are not checked; they surface at save, publish or resolve (D-17).

Updates resend the complete stored manifest with the changes (`app.md` §8.5), `permission_codes` kept current; an amend that finds the live app without the list (saved before D-83, or outside this skill) adds it with that amend's app update, or with an app update of its own (a manifests-only change, F19) when the amend makes none (F17). Each save and publish card shows the complete args (complete `cfg_data`) on the owning skill's Review card, and each gets its own yes (F3, D-07), or, in a "Save and publish all" run, the plan's confirmation (F38).

## A rejected save

| Refusal | What to do |
|---|---|
| Any error on the manifest | Show every error the tool returned with a proposed fix, correct the manifest, show a fresh card for a new yes; never retried automatically (F17, D-03, D-07); in a "Save and publish all" run, F38's one retry of a fix that does not change the design is the only exception (F17, F38). |
| A bare 403: no `create` / `change` on `app` or `app_page` (`app.md` §3, `app-page.md` §3) | The permission blocker (F18), not a manifest correction: stop, name the permission and what it is for; a Pivotly administrator grants it (F2), and the save is repeated once the user says so (F17). |
| A slug taken: 400 `22023` or 409 `23505` whose message is `Slug "<slug>" already exists…` (400 `22023` alone is not enough, since it also answers other refusals; `app.md` §8.4, §11; `app-page.md` §8.5) | P16's case, not a manifest correction: in the build modes a design change through F19 that needs a rebuild; in index.html mode before the app is saved, `intake.md`'s record edit, with a new file when the file sends or calls the old slug (D-40). |

In the build modes, after the saves and their publishes (for a saved app not yet published, its last save), the app kit follows as `upload.md`, "The app kit" says, before the copies (D-81).

## Saving and publishing

Per-item save, then per-item publish, pages before the app, each with its own yes; saving never publishes, and publishing a native app does not publish its pages (`app.md` §9.1, `app-page.md` §9.1, §9.2, F18, K-04). Or, after F38's "Save and publish all" (`SKILL.md`, "Running a plan: one at a time or all", not restated here), the saves and then the publishes of the confirmed plan in one run, shown as F38's progress table instead of Review cards, followed by the checks of Step 10 (D-68).

## Verifying with resolve

Verify through the owning skill instead of trusting a call's success, and only once the app is published: before that a page resolve answers 404 `APP_NOT_FOUND`, which is not a failed page publish (`app-page.md` §10.1, F18).

1. First publish: report each page publish's own response; after the app publish, resolve the app and check that every `pages[]` entry shows `visible: true` (`false`: the page is not published, or the caller lacks one of its claims, `app.md` §10.1); then resolve each page.
2. An app already live: resolve each item right after its publish.
3. Classify any error with "Publish and resolve answers" below. An access refusal on a verify is the permission blocker, never a failed publish: the publish's own response stands (F18).

## Publish and resolve answers

For the skill's own Step 10 calls through `manage-app` / `manage-app-page`; failures of the opened app are in `troubleshooting.md`. Each answer, publish or resolve, names its kind of fix or says that nothing in the app changes (F19, D-23, D-28). The permission blocker: stop, name the permission and what it is for, a Pivotly administrator grants it (F2), never work around it, and the refused call is repeated once the user says it is granted (F18).

| What the call answers | Cause | What to do |
|---|---|---|
| A bare 403 `{"error": …}` | no `app.publish` on a publish, or no `app.resolve` on a resolve (`app.md` §3.3, `app-page.md` §3.2) | the permission blocker (F18), never a failed publish: a grant, no change to the app |
| 403 `APP_ACCESS_DENIED` | no `app.access` for this app (`app.md` §10.1) | the permission blocker (F18), never a failed publish: a grant, no change to the app |
| 403 `PAGE_ACCESS_DENIED` | no `app.access`, or no claim of the page's `required_claims` (`app-page.md` §10.1) | the permission blocker (F18), never a failed publish: a grant, no change to the app. Exception: a missing action claim listed in `required_claims` means the manifest is wrong; moving the claim to the action changes `surface.json`, so it is a full amend (`amend.md`, F17, F19). On an app without a design set or source (index.html mode has no `surface.json`) it is a manifest-only update: that page's manifest on its own card, without markers, then its republish and the verify (`update-without-source.md`, F28, D-36). |
| 500 `APP_NOT_FOUND` on the app publish (`No app config found for slug "<slug>".`, `app.md` §9.1), or 500 `PAGE_NOT_FOUND` on a page publish (`No app_page config found for slug "<slug>".`, `app-page.md` §9.1, §9.2) | no saved item with that slug | check the slug, save it first (Step 9), then publish it under its saved slug; nothing in the app changes (F18) |
| 404 `APP_NOT_FOUND` on a resolve | the app has no published record | publish it: a publish-only fix (D-28); expected on a page resolve before the app publish (F18) |
| 404 `PAGE_NOT_FOUND` on a page resolve | the page is not published (`app-page.md` §10.1) | publish it: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` | a domain source named in `data.unresolved` is not published (`app.md` §10.1, `app-page.md` §10.1) | on a page: publish it through its skill in the F14 order, then resolve again, a publish-only fix (D-28). On the app it sits in `runtime_services.data` (F17): when the layout reads it (`surface.json` `shell.reads`, F29), publish it the same way, a publish-only fix (D-28); otherwise removing it is a package fix (the short amend in `amend.md`, D-23) |
| A route 404 `Route … not found` | a slug over 100 characters (P16) | a saved slug cannot change (`app.md` §6.1, §8.5; `app-page.md` §6.7, §8.6): replacing it is a design change, a full amend (F19) |
| Any other 500: a platform state code with the platform's text, `App resolve exception` / `Page resolve exception`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`, a failed permission check | a platform fault | no change to the app: show the text, never retry automatically (F17), ask the user (`app.md` §10.1, §11.1; `app-page.md` §10.1, §11) |

## Who must open the app

Before the acceptance run, take who must open the app from F40's record (in index.html mode, ask) and tell the user what each of them needs, granted for the app or platform-wide and not only through a tenant assignment (F18): resolve evaluates the app with no tenant, so a grant on a `tenant` role, on an `app` role assigned with a tenant, or reached only through an included role never counts there (`app.md` §6.5.2, §10.1).

| For | Permission |
|---|---|
| Opening the app | `app.resolve`, `app.access` and `app.view` (§2.2, `app.md` §10.1) |
| Each page they use | its `<page_slug>.view` and any other claim in its `required_claims` (`app-page.md` §10.1) |
| Each action they use | that action's claim (`app-page.md` §10.1) |
| Each call those pages make | the permission the §10 intro table names for it, as `endpoints.md` lists it (for example `transaction.view` to follow a queued write, F20) |
| A dynamic picklist's resolve | `picklist.resolve` (`picklist.md` §3) |
| Core Data reads and writes | no permission: data access rules decide (§10.3, §10.4) |
| A report | `report.run`; its PDF download also `folder.download` and a `read` grant on the shared "Report Outputs" folder (F30) |
| An app that uses a multi-tenant domain | also their tenant's role, with the permissions of the calls that carry the tenant (P3, F40; `baked-values.md`, "The tenant") |

This skill grants none of them (F2).

## The acceptance run

1. **Who performs each check:** the skill cannot open the app itself; the user performs each check in the Portal and says what happened, or the skill does, through a browser tool the host offers that is signed in to the Portal, asking before a check that changes data (F3, F18).
2. **Build modes:** replay the Scenario Walkthrough against the live app: CRUD round trip, server-side search, a report (when a page runs one: its preview and its PDF download, F30), a persistent dialog, on-demand loading, and every detail page opened the way the app opens it, one check each, showing its record, a page used as a form saved once (F31). Any divergence is a defect (F18).
3. **Index.html mode** (no Scenario Walkthrough): check each page and each action listed in the intake record's "1. App" and "4. Items the file uses" against the live app, and write each result in its "8. Acceptance" section (F26). A check whose call is an open item marked **Needs manual fix** is reported as that known failure, with its item, not as a defect; a check for a feature the file does not have is reported as not applicable (D-37).
4. **Confirming an effect:** the skill may read the affected records through `transact-core-data`: reads only, which need no approval; never a write in place of a check made through the app, and a read never stands in for a check that did not run (F18).
5. **Only observed results**, one per check. A check that did not run is reported as not run, never as passed; it is asked again, and the app stays unaccepted until it runs (F18).
6. **Accepted** only when every applicable check ran and each failure is fixed or a known **Needs manual fix** item (F18, D-37).
7. **A defect:** its cause found with `troubleshooting.md`, fixed as the kind its row names (`amend.md`; on an app without a design set or source, `update-without-source.md`); a defect no row covers is a change to the app's behaviour, a full amend (F19). Then the acceptance run again (F18).
8. **Index.html mode:** a new failure of a call the file makes while running may be accepted under D-31 on the user's yes: marked **Needs manual fix** in the intake record's open items with who must fix it, and reported as that known failure (F18).

## Still to do

F39 (D-70, D-73): The pipeline ends (after Step 10's acceptance run and before the write-back offer, F25; and at the end of an amend, F19) with one message made from `skeletons/STILL_TO_DO-skeleton.md`, filled from the build's records and never invented, keeping only the sections that have something in them, in its order. It is written for a user who may not be technical: what the user sees in the app first, a platform word explained once in brackets, technical names in the last column only; the impact of each item in the template's seven phrases, most serious first; the items numbered across the whole message.

Its sections and where each item comes from:

- checks not done or not passing (F18's acceptance run: failed before not run at the same impact; a failure the skill fixed is not listed);
- known problems the user agreed to leave (the **Needs manual fix** items, D-31, with the ways to fix each, and "fix <n>" going through them: the skill never edits a compiled `index.html` and never invents an item, F26);
- things the app relies on that aren't ready (a workflow or prompt not ready after Phase 0, a connection a workflow step needs, or the processes and file sets of F7 not confirmed or not in the state they need);
- automatic runs and automatic reactions not set up (F14 step 4a, declined or failed);
- where the app is stored (only when it is not `fsl-local`, F5: "fix <n>" is a change to the app, F19);
- who can't use the app yet (from F40's record and what is not yet in place);
- for the administrator, in this order: data groups, roles (with their data group, scope, app or tenant and assignment), permissions per role (each one on the app's permission list, so the role editor offers it for the app's roles, F17), folder grants ("Report Outputs", F30; `write` on a top-level base folder the skill created, F5; the base folder kept to the maintainers' role, F16), script settings and secrets (F7: a secret's value never shown, each secret allowed for its script), connections not ready (F7), the storage location to enable (F5), the Functional Area to create or publish (F42);
- decisions put off with a note (F11), with "change <n>" starting a change that reopens it at the design gate (F19);
- the files to keep (F16, F22: a problem with impact "Changes later will be hard" only when the kit could not be stored).

With nothing left, the message is the template's one line and no choice is asked.

The template's seven impact phrases, most serious first: **Nobody can open the app** · **A page doesn't work** · **One feature doesn't work** · **Changes later will be hard** · **Might not open** · **Not tried yet** · **Rarely used**.

The administrator tables are shown in full in the message; the step-by-step Portal instructions are only in the file. The tables and those instructions (drafted by `manage-data-access-control` for data groups and `manage-roles-permissions` for roles, permissions and folder grants; written by this skill for settings, secrets, connections and the storage location, saying where the Portal's steps aren't documented) are written into one file made from `skeletons/ADMIN_SETUP-skeleton.md`, named `<app_slug>-admin-setup`, given to the user to forward: a PDF when the host can make one (checked as F23 says), otherwise Markdown with the reason said; a Markdown copy is kept with the design set; it is never uploaded to Pivotly (F39).

The message ends with a choice through the host's choice control (F37):

- "Wait and check" (recommended): the skill waits; when the user says items are done (all, or by number) it rechecks what it can (an item's published state through its skill; a resolve of the app and its pages as the user; a role's claims through `manage-roles-permissions`; a data group's effective access through `manage-data-access-control`; a connection through `manage-connection`; a test run of a script through `manage-script`, which really runs it, only with the user's approval; then the acceptance checks those items blocked) and shows the list again, until it is empty or the user stops; another person's permissions and settings it cannot read are confirmed by the user or by the check that needs them.
- "Finish now": the session ends with the list kept.

The list is kept, in the build modes, in the tracker as open `confirm` items (`python3 <skill>/scripts/issues.py add --class confirm --source handover --title "Still to do: <item>"`), each closed with `python3 <skill>/scripts/issues.py close <id> --resolution "<how it was checked>"` once it is done (each call with `--file <docset>/pivotly-open-issues.md` unless `<docset>` is the working folder, F27), so a later amend sees them and must clear or close each before its design approval (F11); in index.html mode, in the intake record's open items (F26, F39).

## The write-back offer

After the app is live, offer to feed the build's learnings back to the solution's guides; the skill does not own them (F25).

## The copies kept for the user

Only once the Step 9 saves and their publishes are done and, in the build modes, the kit's landing check has passed (D-81; in index.html mode once the intake record and `manifests/app.json` carry the `v<N>/` folder's id); never earlier, since copies taken before the upload hold the base folder's id (F22, F6).

| Mode | Copies (F22) |
|---|---|
| Build modes | `dist/index.html` and the app kit `<app_slug>-kit.zip`, which holds the source and the design set (`upload.md`, "The app kit", D-42, D-43), kept for later changes: tell the user to keep the kit, since a later change in another session needs it when the kit in the app's folder cannot be used. Fresh copies after each amend's republish (for a saved app not live, after its last save), the kit being the one packed last (`upload.md`, "The app kit", D-44, D-81). |
| Index.html mode | The intake record instead, and again after the acceptance run, which adds its results (D-37), with the record kit packed then (`upload.md`, "The record kit", D-91): tell the user to keep it, and remind them of each open item marked **Needs manual fix**: what fails until then and who must fix it (D-31). |
| An app without a design set or source | Its intake record again whenever it changed, with the advice to keep it (D-41). |
