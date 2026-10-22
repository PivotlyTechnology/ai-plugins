# Amend (any change after Step 4 starts)

Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the
step under way); there is no fast path: a package fix is a short amend, not a skipped one (F19, K-06). In
index.html mode, before the first app save, a change follows `intake.md` instead (F26, D-40). For an app already
saved, first read it through `manage-app`: an `app_type` other than `native` is not this skill's (hand off to
`manage-app` / `manage-app-page`, F1); an app without a design set or source follows "An app without a design set or source" below.

The steps run in this order, each named by its command; `check_delta.py` refuses a step before the one it follows,
and re-running a step clears the markers of the steps after it, which are then redone (D-26): step 0 (see
"Restoring the design set and source" below), `--start`, the batching, `--close-batch`, the delta and its check,
`--preview-approved`, `--republish-gate` for a live app, then `issues.py close` on the amend item.

## Batching

On the first change request, once step 0 is done, run `python3 <skill>/scripts/check_delta.py --start <docset>` (it
writes `.amend-start` and deletes every later marker). Don't edit yet: acknowledge, ask "anything else before I
update the design?", and keep gathering until an explicit end signal; new input is not consent. On the end signal:
`python3 <skill>/scripts/check_delta.py --close-batch <docset>` (F19). Never run `--start` again within the same
amend: it deletes the later markers and the gate then fails (F19).

## The delta

Update the affected documents keystone-first and derive the code change in the same pass; a page the delta adds
gets the P16 slug check (`intake.md`, "The slug rule") before the documents use its slug (F19, P16). Changes made outside the skill, found at step 0, are part of this delta: update the design documents and LLD-4 from their live values, keystone-first. The amend's kind follows from all its changes together: names, descriptions or menu values only (`label`, `display_order`, `show_in_menu`) make a manifests-only amend; claims, a page added or removed, or a page's `data[]`, `actions[]` or route `path` make the full amend, so `surface.json`, the page registry (`src/pages/index.js`), `src/pivotly/pageFields.json` (from LLD-1, for a page `GenericPage` renders) and `preview.js` follow (D-48).

Add the amend's tracking item: `python3 <skill>/scripts/issues.py add --class amend --source amend --title "<the change>"`.
It stays open while the amend runs; `gate` and `phase0` ignore it (F19). After the amend item is added, write its dated line in LLD-4's "Change log" as for a package fix: the date, "amend", the cause, what changes (naming each change made outside the skill that it takes in), the target `v<N>/` folder or "path stays", and the item's id (D-33).

Re-run the close-out passes (`design-gate.md`, "Close-out passes and the tracker"; a change can ripple across the
set) until `issues.py gate` passes, then the consistency check (F10). Present the delta only when
`python3 <skill>/scripts/check_delta.py <docset> --src <src>` exits 0 (F19). The delta approval leads only to the
preview; after the preview approval, `check_delta.py --preview-approved <docset>` (F19).

## The publish-only fix

Not an amend: publishing or republishing, unchanged, a config item the approved design already uses (a domain,
data view or picklist; the app or a page that was never published or whose Step 10 publish did not finish) is one
call through that item's skill, with its own card and yes; then the failing check or the acceptance run is
repeated. No marker, document, build or kit (D-28, D-44). Changing the item's definition (a parameter, a column, a
page's claims) is a design change: the full sequence (F19).

## `check_delta.py` markers

| Command | Needs | Writes | Clears |
|---|---|---|---|
| `--start <docset>` | step 0 done | `.amend-start` | `.batch-closed`, `.delta-checked`, `.preview-approved` |
| `--close-batch <docset>` | `.amend-start` | `.batch-closed` | `.delta-checked`, `.preview-approved` |
| `<docset> --src <src>` (or `--no-code-change "<what>"`) | `.batch-closed` for this amend, a design document (`NN_*.md` / `NN_*.pptx`) and the tracker both changed since `--start`, an open `amend` item | `.delta-checked` | `.preview-approved` |
| `--preview-approved <docset>` | `.delta-checked` for this amend | `.preview-approved` | — |
| `--republish-gate <docset>` | `.batch-closed`, `.delta-checked`, `.preview-approved` all newer than `.amend-start`, in that order | — | — |

A delta checked again after the preview needs a fresh preview approval (D-26). `--src` counts only `.js`, `.jsx`,
`.ts`, `.tsx`, `.mjs` and `.cjs` files under `<src>` changed since `--start`; when the amend changes none of them
(only `surface.json`, a stylesheet or the manifests, or no source), pass `--no-code-change "<what changed instead>"`
in its place, never to put off a code change the updated design needs (F19).

Placeholders: `<skill>` is this skill's folder, `<docset>` the folder holding the design set and
`pivotly-open-issues.md`, `<src>` is `<app folder>/src`. Run every script from the local working directory, by its
full path with `python3` (`design-gate.md`, "Where the scripts run from"); `issues.py` calls take
`--file <docset>/pivotly-open-issues.md` unless `<docset>` is the working folder (F27).

## Rejoining the pipeline

The amend rejoins the pipeline by what is persisted (F19):

- **Manifests-only amend:** only values the built file takes from resolve (app and page names and descriptions,
  the menu `label`, `display_order`, `show_in_menu`) and nothing under `<src>` but `preview.js`, updated to preview
  the change. It skips the build, `verify` and the upload (`runtime_package.path` stays) and still runs every
  marker step with the preview, `check_surface.py` on the updated manifest files (F15), the manifest updates, the
  republish (F18), the acceptance run, the amend item closed, then the fresh kit (`upload.md`, "The app kit",
  D-44). For an app not live yet: without the republish gate, republish or acceptance run, the item closed after
  the preview approval (F19).
- **Step 0 corrected `runtime_package.path`** (the user chose the kit's folder id): that amend's app manifest update
  also repoints it, as a package fix does (D-50), after that folder's landing check against the size the restored
  LLD-4 records, run at step 0 when the user picks the kit's folder id, before `--start`: a pass → the repoint is
  one of the amend's changes; a fail → the corrected path is a new `v<N>/`: after the preview approval
  `npm run verify`, then that `dist/index.html` into a new `v<N>/` with its upload, landing check and new kit, the
  Change-log line naming that target, and no fresh kit for the old folder (F16, D-52).
- **A step-0 refresh that changed the build:** an amend whose refresh changed the content of, or added, a file the
  build reads (under `<src>`, `index.html`, `vite.config.js`) or changed `package.json`'s `scripts`,
  `sideEffects`, `dependencies` or `devDependencies` in the merge is a full amend whatever its other changes: a
  scaffold change is a code change. A refresh whose replacements are all byte-identical changed nothing (D-51).
- **Full amend:** anything else (a page added or removed, a changed path, claim, read or write) takes the full
  sequence: rebuild, `verify`, `check_surface.py`, a new `v<N>/` (`upload.md`), the manifest updates, the republish
  and the acceptance run (F19).

## The package fix

A short amend for a saved app whose build is right but whose package is wrong (D-23). It qualifies only for:

- repointing `path` to the folder of LLD-4's latest "Uploaded files" line (or the kit's folder chosen at step 0)
  after its landing check, never an older `v<N>/` (F16, D-52);
- correcting a published `entry_file` that is not exactly `index.html` (P14, §6.5);
- uploading the same verified build into a new `v<N>/` (stored content that cannot be read, a missing, renamed or
  empty entry file);
- correcting `runtime_services.data` (F17).

A fix that changes the source or a baked value (a rebuild with this app's slug, the `</head>` repair) is never a
package fix: it is the full amend (F19). Its steps, in order:

- step 0's check, then `check_delta.py --start`, the "anything else?" batching, then `--close-batch` (the delta
  check fails without it);
- the amend item added (`issues.py add --class amend …`);
- LLD-4's dated "Change log" line, always written: the date, "package fix", the cause, what changes, the target
  `v<N>/` folder by name or "path stays", the item's id (the delta check fails without it when LLD-4 has no new
  value, D-33); with the new `runtime_package.path` or data list when known, else the id after the landing check
  (F16); a repoint to an existing `v<N>/` written only after its landing check against the size recorded for it
  (D-52); and `manifests/app.json` updated;
- `issues.py gate` passing (F10), then `check_delta.py <docset> --no-code-change "package fix: <what>"`;
- the fix plan (the cause, read from the real answer as `troubleshooting.md` says; what changes; which `v<N>/`) and
  its yes in place of the preview approval, then `check_delta.py --preview-approved`;
- any new `v<N>/` with its upload, landing check and new kit (`upload.md`, F16). When Step 8 moves the target (a
  duplicate name at its create, or a landing check that fails with a wrong file landed), add one dated follow-up
  line in the Change log for each move, `<date> · <OI-…> · target moved to v<N+1>/: <why>`; never edit the line. A
  full amend's line follows the same rule;
- `check_delta.py --republish-gate` for a live app;
- the app update and republish (F17, F18);
- the acceptance run (`publish.md`, "The acceptance run");
- `issues.py close` on the amend item;
- when no new `v<N>/` was uploaded, the fresh kit (`upload.md`, "The app kit", D-44); then fresh copies (F22, as
  `publish.md`, "The copies kept for the user" says).

For an app that is not live yet: no republish gate, republish or acceptance run (Step 10 does them later); the
amend item is closed after the fix plan's yes; then the app update, the fresh kit and the copies (F19). Nothing in
this section applies to an app without a design set or source: only "An app without a design set or source" below
covers it (D-36).

## The live-app sequence

A live app keeps serving the old build until the app is republished, but every domain, data view, picklist and page
published during the amend reaches that old build at once (F19). Order it so each published step works with both
builds:

1. Compatible changes first: additions (new attributes, views, picklist values, pages), updated and published in
   the Phase-0 order.
2. The new build in a new `v<N>/`, the manifests as updates, the republish and the acceptance run.
3. Removals and renames of what the old build uses, only after that, as a further pass in the Phase-0 order with
   its removal rule (mind existing data), then the acceptance run again.

A change the old build cannot take in between (a retyped attribute, a changed view parameter) is named with what
breaks until the republish, and runs only on the user's yes (F19).

## The republish gate

For a live app, `python3 <skill>/scripts/check_delta.py --republish-gate <docset>` must pass before the app manifest
is updated and republished (F19, D-26).

## Republishing

Updates resend the complete stored manifest with the changes (F17, `app.md` §8.6). Pages before the app, each save
and each publish with its own yes, then the verify with resolve (F18; `publish.md`, "Verifying with resolve"). Close
the amend item when the amend ends: after the last acceptance run for a live app, after the preview approval for an
app that is not live yet (F19). Then fresh copies for the user (F22).

## Restoring the design set and source

Step 0: the working folder (F24) must hold this app's design set (with `pivotly-open-issues.md`) and, once Step 5
has started, its source. If not (a new session, another machine), restore them there in this order, never
rewriting the documents or the source from memory (F19, D-42):

1. The kit in the live `runtime_package.path` folder, when its listing holds `<app_slug>-kit.zip`. Also list the
   base folder: a kit in a `v<N>/` later than the live one (uploaded by an amend whose app save never happened) is
   offered the same way (D-50).
2. Else the user's copies (the design set delivered at Step 4; after the build, the kit they were given), a kit
   verified and unpacked the same way.
3. Else `update-without-source.md`.

Each kit, the folder's or the user's, is restored as `upload.md`, "The app kit" says (D-42, D-43). When verify's only problem is `folder_id mismatch` (a kit in the live folder, or in a later `v<N>/` of the base folder), show the kit's folder id and the live `runtime_package.path` and ask which is right: the kit's (a wrong saved value, D-23) → run `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <the kit's folder id>`, then the build-date question and `unpack` as `upload.md`, "The app kit" says; the live one → that kit is out of date: go on in the restore order. When the
user picks the kit's folder id, the saved `runtime_package.path` is corrected in this amend as one of its changes: a
manifests-only amend repoints it after the landing check on that folder, as a package fix does; a full amend's new
`v<N>/` replaces it (D-50).

After unpacking, `<dir>/design/` is `<docset>` and `<dir>/<app_slug>/` (as `unpack` prints it) the `<app folder>`;
run `npm install` there before a build (F13). After any kit is restored, close an `amend` item still open in its
tracker whose LLD-4 "Change log" line names the live `runtime_package.path` folder, or says "path stays", before
`--start` (D-43); when the user chose the kit's folder id, also close the item whose line names that kit's folder:
its work joins this amend (D-50).

Once the source is restored (a kit or the user's copies), and before the build that checks it is current, refresh the `<app folder>` as a source `.zip` is refreshed (`frontend.md`, "The four build modes"; the files that stay as shipped are those in "Copying the scaffold: customized vs as shipped"): each shipped file replaced with the current scaffold's, each named and asked about first where it differs by a hand change; a customized file it lacks added (such as `src/pivotly/pageFields.json`, filled from LLD-1, D-49); `package.json` merged (D-29); then `npm install` (F21, F13).

## Checking the copies are current

Only for an app already saved (F19):

- LLD-4's `runtime_package.path` must equal the folder id the kit passed verify with: the saved app's, read through
  `manage-app`, or the kit's when the user chose it (D-50);
- the source must build with the values LLD-2 records (`npm run verify` as `frontend.md`, "Baking and `verify`" gives it).

Either failing → say the copies are out of date and ask for the latest. But a failure from a check the restored
`verify` lacked before the refresh is fixed in this amend, not taken as out-of-date copies (D-50).

## Comparing with the live app

Only for an app already saved, compare the restored copies (LLD-4's manifests and `manifests/*.json`) with the live app read through `manage-app` / `manage-app-page`: every field of the manifests (`runtime_package.path` has its own check), the app and each page matched by slug (slugs never change); a page on one side only differs too. When anything differs, tell the user that the app was changed outside the skill and show each change: the item, the field, the copies' value and the live value. The changes join this amend's batch beside what the user asks for, with the live value as the target; nothing is written before `--start` (D-48). When the user chose the kit's folder id, show each other difference and ask, for each, whether it is unsaved work of the amend that uploaded the kit (the kit's value is the target) or a change made outside the skill (the live value is the target); either way it joins this amend's batch, and the amend's kind follows from all its changes (D-48); the corrected path is one of them (D-23). A live value that breaks a rule (an `entry_file` other than `index.html`, P14; a non-empty `runtime_services.data`, F17) is shown as a package-fix cause (D-23), never taken in.

Before the first save there is no saved record to compare with: the presence check is all. In a build mode, before
the first save, no copies means starting again from Step 1 (in index.html mode `intake.md` applies, F26, D-40). A
saved app with no copies is updated as an app without a design set or source (F28).

## An app without a design set or source

A `plain_html` app with no design set yet (F28 path 2 writes one), or one whose copies can't be restored, follows F28: a change that needs no new file is made there with the same calls, each on its own card, without the markers
or design documents, and recorded in its intake record; only a change to the app's behaviour takes one of its four
paths. Read `update-without-source.md` then (F28, D-35, D-36).
