# Updating an app without a design set or source

## When this file applies

A `plain_html` app with no design set yet (path 2 writes one), or a generated app whose copies can't be restored
(`amend.md`, "Restoring the design set and source"), has no design set and no source. So `amend.md`'s documents and
`check_delta.py` don't apply here, and the compiled file is never edited (F19, F28, D-21, D-35). A change that needs no new file (a manifests-only change, F19; a package fix, D-23; a publish-only fix, D-28; an action claim moved out of a page's `required_claims` to its action) is made with the same `manage-app` / `manage-app-page` / `manage-files` calls, each on its own card, without `check_delta.py` markers or design documents, then the republish and the verify (F18). It is recorded in the intake record, which is given to the user again whenever it changed (D-36, D-41). Re-uploading the same file needs the user's copy, and it counts as the same only when its SHA-256 equals the one on the intake record's line of the file now live; otherwise it is a new file (path 1). A SHA-256 the record took from the user's copy (a record written now) is that baseline only when the copy's size equals the live file's (the listing gives the size, `files.md` §6.1, D-43). Only a change to the app's behaviour takes one of the paths in the section "The four paths" below.

## First steps

1. Read the live app and page manifests through `manage-app` / `manage-app-page` (F28).
2. Every change here works from an intake record (D-41). Ask for the user's copy (F22): it is current only when its
   last "Version folder" line (its "2. Storage and folders") names the live `runtime_package.path`; else it is out
   of date: ask for the latest, or write one now.
3. When there is none, write one first from `skeletons/INTAKE_RECORD-skeleton.md` with the live manifests, the live
   `runtime_package.path` folder (its listing, `files.md` §10.9: the `index.html` size; its breadcrumb, `files.md`
   §10.21: the base folder is its parent) and the user's file when there is one (its size and SHA-256, and whether
   that size equals the live one), each value with its source (F26, F28).
4. Every change and every path records itself in it (the change, a new `v<N>/` folder's id, a file's size and
   SHA-256), and it is given to the user again whenever it changed (F22, D-41).
5. Paths 3 and 4 need the live `index.html`, which the files tool can't read: the user downloads it through the
   Portal folder link to the live `runtime_package.path` folder (`folders.md`, "The Portal folder link", D-42) and
   hands it over.

## The four paths

Offer the paths that fit the change, in this order, naming the risks of each (F28). The live entry file is read on every load, so a new file always goes into a new `v<N>/`, never over the old one (§6.5, F16).

1. **An updated file from the user.** Measure it in bytes and take its SHA-256: above 52,428,800 bytes ask for a
   smaller one; above 5,242,880 bytes the upload is the manual step (F16). Record both in the intake record; the
   upload and its landing check use this size, not the old file's. Run the index.html-mode checks on it
   (`selection-and-gaps.md`, "Index.html mode: remediation and mismatch checks") and check that it sends this app's
   slug (F26, D-25). Upload into the next `v<N>/` (`upload.md`), landing check, repoint `runtime_package.path`;
   page manifests only if pages changed; save, republish, verify (F16, F18). Update the intake record and give it
   to the user (F22).
2. **Source code from the user.** Source mode, scaffold projects only (`frontend.md`, "The four build modes", F21,
   D-27). The first time, write the design set from the source and the live manifests and pass the design gate
   (`design-gate.md`); then make the change through `amend.md`: from then on the app follows `amend.md`. For a
   `plain_html` app, its saved `package_type` stays `plain_html` until the republish, and becomes `react_vite`
   there. A source that isn't a scaffold project → path 3 or 4, with it as a further reference (F28).
3. **Rebuild from the live manifests, with the old file as a reference.** Generate mode, keeping the slug, pages,
   claims, data sources and actions; the old file only for look and behaviour. Suited only to very minor changes:
   logic not visible in the running app (validation rules, calculations, defaults, edge cases) can be lost. Say so
   before starting, and offer path 2 or 4 for anything larger. The app becomes `react_vite` (F28).
4. **Rebuild after a full analysis of the compiled code.** As path 3, plus the code analysed for logic. Before
   starting, warn that: the code is compiled and usually minified, so the analysis is best effort and may misread
   or miss logic; a large file may not be fully readable, and the skill says which parts it analysed; the result
   may still differ from the old app; it is a full build; and path 2 avoids these risks if the source exists. Then
   ask a separate yes. In the design set, list every recovered rule and behaviour, each marked as seen in the running app, read from the code, or not determined, for the user to confirm or correct; nothing undetermined is assumed. Compare the preview with the live app before asking for its approval.
   The app becomes `react_vite` (F28, D-27).

## After a rebuild

After paths 2–4 the app has a design set and source: later changes follow `amend.md` (F19, F28).
