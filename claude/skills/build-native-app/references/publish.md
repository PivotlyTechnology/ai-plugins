# Save, publish and accept (Steps 9 and 10)

## Composing the manifests

Compose one `app_page` manifest per page and the `app` manifest, following the rules in `manage-app` /
`manage-app-page` (F2, F17). In the build modes they are the files written at Step 7, so what is saved is what
`check_surface.py` checked (F17). In index.html mode, compose them at Step 9 from the intake record (its pages and
items; `package_type` `plain_html`), write them as `manifests/app.json` and `manifests/<page_slug>.json` in the
working folder, and check them as "Check before every card" below says; there is no `check_surface.py` (F17,
F26).

- **Page claims:** a page's `security.required_claims` is its `<page_slug>.view` plus only a claim the design
  requires of everyone who opens the page. Each action's claim goes in that action's `required_claim` only
  (`app-page.md` §6.4, §6.6). Resolve refuses a page with 403 `PAGE_ACCESS_DENIED` unless every listed claim is
  held, so an action claim there shuts out read-only users (`app-page.md` §10.1, F17).
- **The app:** `identity`; `runtime_package` (F6); `security.claims` as the superset of every `<page_slug>.view`
  and action claim (`app.md` §6.5); `runtime_services` with `data` left `[]`: the shell reads no data (F20), and a
  shell domain that is not published fails the app resolve and the entry page (`app.md` §10.1, §3.7, F17).
- **`pages[]`:** one entry per page with `page_slug`, `path`, `label`, `show_in_menu` and `display_order`, all
  required, `page_slug` and `path` each unique (`app.md` §6.8). This `pages[].path` is the page's route, never a
  folder id (F17).
- **`runtime_package.path`:** always named so, never a bare `path`. It is the `v<N>/` folder's UUID (set at Step 9
  from the landing check), not a folder path as in `manage-app`'s example (`app.md` §6.4): a value that is not a
  UUID makes the entry page fail with 500 (§6.5, F6, D-04).

## Check before every card

Before LLD-4 is presented and before each save: run `validate_schema` on the app or page manifest when the live
tool lists it; otherwise self-check the manifest against the `manage-app` / `manage-app-page` rules, with the
`runtime_package.path` rule in "Composing the manifests" above winning over `manage-app`'s example (F17).
`validate_schema` checks shape only: a slug already taken, references to other items (pages, domains, the storage
location), publish-time rules and permissions are not checked; they surface at save, publish or resolve (D-17).

Updates resend the complete stored manifest with the changes (`app.md` §8.6). Each save and publish card shows the
complete arguments, with its own yes (F3, D-07, K-04).

## A rejected save

Show every error the tool returned, each with a proposed fix, correct the manifest and show a fresh card with a new
yes; never retry a rejected write automatically (F17, D-03).

- **A slug taken** (500 `22023` or `23505`, `app.md` §8.5, `app-page.md` §8.5) is not corrected in the manifest
  alone: it is P16's case. In the build modes it is a design change through `amend.md` that needs a rebuild (F19);
  in index.html mode, before the app is saved, it is `intake.md`'s record edit, with a new file when the file sends
  or calls the old slug (D-40).
- **A bare 403** (no `create` / `change` on `app` or `app_page`, `app.md` §3, `app-page.md` §3) is the permission
  blocker (F18), not a manifest correction: stop, name the permission and what it is for; a Pivotly administrator
  grants it (F2); repeat the refused save once the user says it is granted.

In the build modes, once the corrected save and any save after it are done, and before the copies, pack the kit
again and have the user replace it (`upload.md`, "The app kit", D-44).

## Save, then publish

Save each page, then the app, each with its own yes; saving never publishes. Publishing is a separate decision per
item, pages before the app: publishing an app does not publish its pages (`app.md` §9.1, F18, K-04).

## Verifying with resolve

Verify with resolve, through the owning skill, instead of trusting a call's success, but only once the app has an
active published record: a page resolve before that answers 404 `APP_NOT_FOUND`, which is not a failed page
publish (`app-page.md` §10.1, F18).

- **First publish:** report each page publish's own response; after the app publish, resolve the app, check that
  every `pages[]` entry shows `visible: true` (`false`: that page is not published, or the caller lacks one of its
  claims, `app.md` §10.1), then resolve each page (F18).
- **An app already live:** resolve each item right after its publish (F18).

Classify an error with "Publish and resolve answers" below. An access refusal on a verify is not a failed publish:
the publish's own response stands (F18).

## Publish and resolve answers

For this skill's own Step 10 calls through `manage-app` / `manage-app-page`; failures of the opened app are in
`troubleshooting.md`. A permission blocker means: stop, name the permission and what it is for; a Pivotly
administrator grants it or adjusts the role (F2); repeat the refused call once the user says it is granted; never a
failed publish (F18).

| What the call answers | Cause | What to do |
|---|---|---|
| A bare 403 `{"error": …}` | no `app.publish` on a publish, or no `app.resolve` on a resolve (`app.md` §3) | the permission blocker (F18): a grant, no change to the app |
| 403 `APP_ACCESS_DENIED` | no `app.access` for this app (`app.md` §10.1) | the permission blocker (F18): a grant, no change to the app |
| 403 `PAGE_ACCESS_DENIED` | no `app.access`, or no claim of the page's `required_claims` (`app-page.md` §10.1) | the permission blocker (F18): a grant, no change to the app. Except a missing action claim listed in `required_claims`: the manifest is wrong; moving the claim to the action changes `surface.json`, a full amend (`amend.md`, F17, F19). On an app without a design set or source: a manifest-only update of that page on its own card, without markers, then its republish and the verify (`update-without-source.md`, F28, D-36) |
| 500 `APP_NOT_FOUND` on the app publish (`No app config found for slug "<slug>".`, `app.md` §9.1) | no saved app with that slug | save it first and check the slug |
| 500 `PAGE_NOT_FOUND` on a page publish (`No app_page config found for slug "<slug>".`, `app-page.md` §9.1, §9.2) | no saved page with that slug | save it first and check the slug |
| 404 `APP_NOT_FOUND` on a resolve | the app has no published record (expected on a page resolve before the app publish, F18) | publish it: a publish-only fix (D-28) |
| 404 `PAGE_NOT_FOUND` on a page resolve | the page is not published (`app-page.md` §10.1) | publish it: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` on a page | a domain source in `data.unresolved` is not published (`app-page.md` §10.1) | publish it through its skill in the Phase-0 order (F14), then resolve again: a publish-only fix (D-28) |
| 500 `DATA_SOURCE_UNRESOLVED` on the app | a domain in `runtime_services.data`, which stays empty (`app.md` §10.1, F17) | remove it: a package fix, the short amend in `amend.md` (D-23) |
| A route 404 `Route … not found` | a slug over 100 characters (P16) | a saved slug cannot change (`app.md` §6.1, §8.6; `app-page.md` §6.1): replacing it is a design change, a full amend (F19) |
| Any other 500 (a platform state code with its text, `App resolve exception` / `Page resolve exception`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`, a failed permission check) | a platform fault (`app.md` §11.4, `app-page.md` §11.4) | no change to the app; show the text, never retry automatically, ask the user (F17) |

## Who must open the app

Before the acceptance run, ask who must open the app and tell the user what each of them needs, granted for the app
or platform-wide and not only through a tenant assignment (F18):

- `app.resolve`, `app.access` and `app.view` (§3.7);
- for each page they use, its `<page_slug>.view` and any other claim in its `required_claims`, and the claim of each
  action they use (`app-page.md` §10.1);
- the permission of each call those pages make (the §10 index, as `endpoints.md` lists it); a dynamic picklist's
  resolve needs `picklist.resolve` (`picklist.md` §3); Core Data read and write check data access rules instead
  (§10.3, §10.4).

This skill grants none of them (F2).

## The acceptance run

- **Build modes:** replay the Scenario Walkthrough against the live app (CRUD round trip, server-side search, a
  report, a persistent dialog, on-demand loading); any divergence is a defect (F18).
- **Index.html mode** has no Scenario Walkthrough: check each page and each action listed in the intake record's
  "1. App" and "4. Items the file uses" against the live app, and write each result in its "8. Acceptance" section.
  A check whose call is an open item marked "Needs manual fix" is reported as that known failure, with its item,
  not as a defect; a check for a feature the file does not have is not applicable (F26, D-31, D-37).
- **Who performs each check:** the user, in the Portal, saying what happened; or the skill, through a browser tool
  the host offers that is signed in to the Portal, asking before a check that changes data (F3, F18).
- **Confirming an effect:** the skill may read the affected records through `transact-core-data`: reads only, no
  approval; it never writes records in place of a check, and a read never stands in for a check that did not run
  (F18).
- **Results:** only observed ones, one per check; a check that did not run is reported as not run, asked again, and
  the app stays unaccepted until it runs (F18).
- **Accepted** only when every applicable check ran and each failure is fixed or a known "Needs manual fix" item
  (D-37).
- **A defect:** find its cause with `troubleshooting.md` and fix it as the kind its row names (`amend.md`; on an app
  without a design set or source, `update-without-source.md`; no row: a full amend, F19), then run the acceptance
  run again (F18).
- In index.html mode a new failure of a call the file makes while running may be accepted under D-31 on the user's
  yes: mark it "Needs manual fix" in the intake record's open items with who must fix it, and report it as that
  known failure (F18, D-31).

## The write-back

After the acceptance run, offer to feed the build's learnings back to the solution's guides; the skill does not
own them (F25).

## The copies kept for the user

Once the Step 9 saves are done (the landing check passed, and LLD-4, or in index.html mode the intake record, and
`manifests/app.json` carry the `v<N>/` folder's id), give the user (F22):

- **Build modes:** downloadable copies of `dist/index.html` and the app kit `<app_slug>-kit.zip`, which holds the
  source and the design set (`upload.md`, "The app kit", D-42, D-43). Tell them to keep the kit: a later change in
  another session needs it when the kit in the app's folder cannot be used. Never earlier: copies taken before the
  upload hold the base folder's id, and an amend's step 0 then reads them as out of date. Fresh copies at the end
  of every amend, after its republish (for a saved app that is not live, after its last save); the kit is the one
  packed last (after a rejected Step 9 save or an amend that uploads no new `v<N>/`, `upload.md`, "The app kit",
  D-44).
- **Index.html mode:** the intake record instead, with the app, and again after the acceptance run, which adds its
  results (D-37). Tell the user to keep it, and remind them of each open item marked "Needs manual fix": what fails
  until then and who must fix it (F22, D-31).
- **An app without a design set or source:** its intake record again whenever it changed, with the advice to keep
  it (D-41).
