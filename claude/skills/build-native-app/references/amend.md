# Amending an app

Any change after Step 4 starts (in index.html mode only once the app is saved: before that, `intake.md`, D-40), and every troubleshooting fix, runs here (F19, K-06). For a saved app, first read it through `manage-app`: an `app_type` other than `native` is not this skill's, so say so and hand it off to `manage-app` / `manage-app-page` (F1, F19). Wherever this file lists the steps, each is named by its command, never by a number (F19).

## For a saved app, the restore comes first

Before the changes are asked for (F19 step 0, D-93):

1. Read the live manifests through `manage-app` / `manage-app-page`.
2. List the live `runtime_package.path` folder through `manage-files` (a read, no approval).
3. Restore as "Restoring the design set and source" says.
4. Say in plain words what was found: current copies, an app kit, a record kit, or none and the question in "When no kit is found".
5. Show any change made outside the skill (D-48).
6. Only then ask for the changes.

Never say that a kit, a copy or a file exists or will be used before a listing or a read has shown it.

## Batching the change

On the first change request, once the restore is done, run `--start`. Don't edit yet: acknowledge, ask "anything else before I update the design?", and keep gathering until an explicit end signal; new input is not consent. On the end signal, run `--close-batch` (F19). The commands are in "`check_delta.py` markers" below.

## The doc-grounded delta

In F19 step 4's order:

1. Settle the app's Functional Area first, as `functional-area.md` says (F42 point 2): from the live app's `area` and LLD-4 §8, both read at step 0; the delta's new items take its code (F42 point 7).
2. Update the affected documents keystone-first and derive the code change in the same pass; a page the delta adds gets the P16 slug check before the documents use its slug.
3. Changes made outside the skill, found at step 0, are part of this delta: update the design documents and LLD-4 from their live values, keystone-first. The amend's kind follows from all its changes together: names, descriptions, menu values (`label`, `display_order`) or the app's `permission_codes`, `area`, `multi_tenant` or `offline` (F17, F42, F44, D-83, D-84, D-95, D-96) only make a manifests-only amend; claims, a page added or removed, a page's `show_in_menu` (a page turned into a detail page or back, F31), or a page's `data[]`, `actions[]` or route `path` make the full amend, so `surface.json`, the page registry (`src/pages/index.js`), `src/pivotly/pageFields.json` (from LLD-1, for a page `GenericPage` renders) and `preview.js` follow (D-48).
4. Add the amend item: `python3 <skill>/scripts/issues.py add --class amend --source amend --title "<the change>"` (with `--file` as "`check_delta.py` markers" says). It stays open until the amend ends; `gate` and `phase0` ignore it (F19).
5. After the amend item is added, write its dated line in LLD-4's "Change log" as for a package fix: the date, "amend", the cause, what changes (naming each change made outside the skill that it takes in), the target `v<N>/` folder or "path stays", and the item's id (D-33).
6. Re-run the F10 close-out passes (a change can ripple across the set) until `issues.py gate` passes, then run the consistency check (F10). Findings raised during the amend take the usual classes; only the tracking item is `amend` (F19).
7. Present the delta only when the delta check (`python3 <skill>/scripts/check_delta.py <docset> --src <src>`, or `--no-code-change` in place of `--src`) exits 0. On a pass it writes `.delta-checked` and clears `.preview-approved`, so a delta checked again after the preview needs a fresh preview approval (F19, D-26).
8. The delta approval leads only to the preview; after the preview approval, `--preview-approved` (F19).

## The publish-only fix

Not an amend (D-28): publishing or republishing, unchanged, a config item the approved design already uses (a domain, data view or picklist; the app or a page never published, or whose Step 10 publish did not finish). One call through that item's skill, with its own card and yes, then the failing check or the acceptance run again. No marker, document, build or kit: it packs nothing (D-44). Changing the item's definition (a parameter, a column, a page's claims) is not publish-only: it is a design change and takes the full sequence (F19).

## `check_delta.py` markers

Run every script with `python3` from the working folder that holds `<docset>` and the source, each called by its full path; every path argument must be inside that folder, else it stops with exit 2 (F27). `<skill>` is this skill's folder (the one holding `SKILL.md`), `<docset>` the folder holding the design set and `pivotly-open-issues.md`, and `<src>` is `<app folder>/src` (F27).

| Command | Needs | Writes | Clears |
|---|---|---|---|
| `python3 <skill>/scripts/check_delta.py --start <docset>` | — | `.amend-start` | `.batch-closed`, `.delta-checked`, `.preview-approved` |
| `python3 <skill>/scripts/check_delta.py --close-batch <docset>` | `.amend-start`; the user's explicit end signal | `.batch-closed` | `.delta-checked`, `.preview-approved` |
| `python3 <skill>/scripts/check_delta.py <docset> --src <src>`, or `python3 <skill>/scripts/check_delta.py <docset> --no-code-change "<what changed instead>"` | `.batch-closed` for this amend; a design document (`NN_*.md` or `NN_*.pptx`) and the tracker both changed since `--start`; an open `amend` item | `.delta-checked` | `.preview-approved` |
| `python3 <skill>/scripts/check_delta.py --preview-approved <docset>` | `.delta-checked` for this amend | `.preview-approved` | — |
| `python3 <skill>/scripts/check_delta.py --republish-gate <docset>` | `.batch-closed`, `.delta-checked` and `.preview-approved` all newer than `.amend-start`, in that order | — | — |

- The four markers: `.amend-start`, `.batch-closed`, `.delta-checked`, `.preview-approved`. A step run before the one it follows is refused; re-running a step clears the markers of the steps after it, which are then redone (D-26). Never run `--start` again within the same amend: it deletes the later markers, and the gate then fails (F19).
- `--src` counts only `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs` and `.cjs` files under `<src>` changed since `--start`. Pass `--no-code-change` with a non-empty reason (the script refuses an empty one) when the amend changes none of them (only `surface.json`, a stylesheet or the manifests, or no source at all), never to put off a code change the updated design needs (F19).
- `issues.py` calls take `--file <docset>/pivotly-open-issues.md` unless `<docset>` is the working folder itself (F27).

## Rejoining the pipeline

The amend rejoins the pipeline where what is persisted (the markers, the tracker, LLD-4's "Change log" and "Uploaded files" lines) says it stands (F19). Close the amend item (`python3 <skill>/scripts/issues.py close <id> --resolution "…"`) when the amend ends: after the last acceptance run for a live app, after the preview approval for an app not live yet (F19).

| Amend | Runs |
|---|---|
| Manifests-only: only values the built file takes from resolve (app and page names and descriptions, the menu `label` and `display_order`), or the app's `permission_codes`, `area`, `multi_tenant` or `offline`, which the built file never reads; nothing under `<src>` but `preview.js`, updated to preview the change | Skips the build, `verify` and the upload (`runtime_package.path` stays, but see the corrected path below); still runs the batching, the delta, the preview, `check_surface.py` on the updated manifest files (F15), the manifest updates, the republish (F18), the acceptance run, the amend item closed, then the fresh kit (`upload.md`, "The app kit", D-44). A change of only `permission_codes`, `area` or `multi_tenant` needs no republish and no acceptance run, and the amend item is closed after the app update: the role editor and the Portal's role screens read the saved draft, and publish copies neither `area` nor `multi_tenant` (`app.md` §6.1, §6.5.2, §6.8, §9.1). A change of `offline` needs the republish, since the Portal reads the published value, but no rebuild (`app.md` §6.2, §6.8, D-95, D-96). Not live yet: no republish gate, republish or acceptance run; the item closed after the preview approval (F19). |
| Full: anything else, including a page added or removed or a changed path, claim, read or write (each changes `surface.json`) | Rebuild, `verify`, `check_surface.py`, a new `v<N>/` with its upload and landing check, the manifest updates, the republish and the acceptance run; its new kit comes last (F16, D-81). |

- **A corrected `runtime_package.path`:** when step 0 corrected it (the user chose the kit's folder id), that amend's app manifest update also repoints it, after that folder's landing check against the size the restored LLD-4 records, run at step 0 when the user picks the kit's folder id, before `--start`. A pass → the repoint is one of the amend's changes; a fail → the corrected path is a new `v<N>/`: after the preview approval `npm run verify`, then that `dist/index.html` into a new `v<N>/` with its upload and landing check (its new kit comes last, after the republish, D-81), the Change-log line naming that target, no fresh kit for the old folder (F16, D-52). A package fix does it the same way (D-50).
- **A scaffold change is a code change:** an amend whose step-0 refresh changed the content of, or added, a file the build reads (under `<src>`, `index.html`, `vite.config.js`), or changed `package.json`'s `scripts`, `sideEffects`, `dependencies` or `devDependencies` in the merge, is a full amend whatever its other changes, since the served file is rebuilt from it; a refresh whose replacements are all byte-identical changed nothing and leaves the amend's kind to its other changes (D-51).

## The package fix

The short amend (D-23), for a saved app whose build is right but whose package is wrong: repointing `path` to the folder of LLD-4's latest "Uploaded files" line (or the kit's folder chosen at step 0) after its landing check, never an older `v<N>/` (F16, D-52); correcting a published `entry_file` that is not exactly `index.html` (P14); the same verified build into a new `v<N>/` (stored content that cannot be read, a missing, renamed or empty entry file, §2.2); or correcting `runtime_services.data` (F17, F29). In place of the document delta it adds the amend item and updates only LLD-4 and `manifests/app.json` (F19). In order:

1. Step 0's check, `--start`, the "anything else?" batching, `--close-batch` (the delta check fails without it).
2. The amend item added (`python3 <skill>/scripts/issues.py add --class amend --source amend --title "<the change>"`).
3. LLD-4's dated "Change log" line, always written: the date, "package fix", the cause, what changes, the target `v<N>/` folder by name or "path stays", the item's id; with the new `path` or data list when known, else the id after the landing check (F16); a repoint to an existing `v<N>/` written only after its landing check against the size recorded for it (D-52). The line is never skipped: when LLD-4 already holds the right values (a wrong saved value, a data list it records as `[]`) or the id comes later, it is the design-document change the delta check needs (D-33). `manifests/app.json` updated.
4. `issues.py gate` passing (F10), then `python3 <skill>/scripts/check_delta.py <docset> --no-code-change "package fix: <what>"`.
5. The fix plan (the cause, read from the real answer as `troubleshooting.md` says; what changes; which `v<N>/` folder) and its yes in place of the preview approval, then `--preview-approved`.
6. Any new `v<N>/` with its upload and landing check; its new kit comes last, after the republish (F16, D-81). When Step 8 moves the target (a duplicate name at its create, or a landing check that fails with a wrong file landed), one dated follow-up line in the Change log for each move, `<date> · <OI-…> · target moved to v<N+1>/: <why>`, never an edit of the line; a full amend's line likewise (F16).
7. `--republish-gate` for a live app, then the app update and republish (F17, F18), the acceptance run, and `issues.py close` on the amend item.
8. The kit, the last upload: the new `v<N>/`'s kit, or, when no new `v<N>/` was uploaded, the fresh kit in the live folder (`upload.md`, "The app kit", D-44); then fresh copies (F22, as `publish.md`, "The copies kept for the user" says).

For an app not live yet: no republish gate, republish or acceptance run (Step 10 does them later); the item is closed after the fix plan's yes, then the app update, the fresh kit and the copies (F19). A code or baked-value fix (a rebuild with this app's slug, the `</head>` repair) is never a package fix: it is the full amend (F19). Nothing in this section applies to an app without a design set or source: only "An app without a design set or source" below covers it.

## The live-app sequence

A live app keeps serving the old build until it is republished (§2.2), but every domain, data view, picklist and page published during the amend reaches that old build at once, so each published step must work with both builds (F19):

1. Compatible changes first: additions (new attributes, views, picklist values, pages), updated and republished in the F14 order.
2. The new build in a new `v<N>/`, the manifests as updates, the republish, the acceptance run.
3. Removals and renames of what the old build uses only after that, as a further pass in the F14 order with its removal rule (mind existing data), then the acceptance run again.

A change the old build cannot take in between (a retyped attribute, a changed view parameter) is named with what breaks until the republish, and runs only on the user's yes (F19).

## The republish gate

For a live app, `python3 <skill>/scripts/check_delta.py --republish-gate <docset>` must pass before the app manifest is updated and republished (F19, D-26).

## Republishing, copies and the closing summary

1. Updates resend the complete stored manifest (F17, `app.md` §8.5), checked as `publish.md`, "Check before every card" says.
2. Pages before the app, each save and publish with its own yes, or all of them in one F38 run after its confirmation (F18, F38).
3. Verify with resolve, then the acceptance run (`publish.md`, "Publish and resolve answers"); then close the amend item (F19).
4. The app kit, the last upload (`upload.md`, "The app kit", D-81), then fresh F22 copies, the kit being the one packed last (F22, D-44).
5. F39's closing summary (`publish.md`, "Still to do", D-70).

## Restoring the design set and source

Make sure the working folder (F24) holds this app's design set (with `pivotly-open-issues.md`) and, once Step 5 has started, its source, never rewriting them from memory. Restore them in this order (F19, D-42):

1. The working folder's own copies when current: LLD-4's latest "Uploaded files" line names the live `runtime_package.path` (D-81).
2. Else the kit in the live `runtime_package.path` folder, listed through `manage-files` at step 0 and restored as the rules after this list say. A `v<N>/` later than the live one holds no kit, since the kit is uploaded only after the saves: it is left as it is (D-81).
3. Else, for a `plain_html` app: `update-without-source.md` straight away, which asks for its record kit or intake record (D-91, D-92).
4. Else the two questions in "When no kit is found" below (D-92).
5. Else `update-without-source.md`: a saved app whose user has no copies is updated as an app without a design set or source (F28).

Each kit, the folder's (downloaded first) or the user's, is verified and unpacked as `upload.md`, "The app kit" says, not restated here (D-42, D-43). A kit whose verify fails is never unpacked: say what failed (F19).

When verify's only problem is `folder_id mismatch` (a kit in the live folder whose saved `runtime_package.path` was changed outside the skill), show the kit's folder id and the live `runtime_package.path` and ask which is right: the kit's (a wrong saved value, D-23) → run `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <the kit's folder id>`, then the build-date question and `unpack` as `upload.md`, "The app kit" says; the live one → that kit is out of date: go on in the restore order.

- When the user picks the kit's folder id, the saved `runtime_package.path` is corrected in this amend as one of its changes: a manifests-only amend repoints it after the landing check on that folder, as a package fix does; a full amend's new `v<N>/` replaces it (D-50).
- After `unpack`, `<dir>/design/` is `<docset>` and `<dir>/<app_slug>/` (as `unpack` prints it) the `<app folder>`; run `npm install` there before a build (F13).
- After any kit is restored, a kit that `kit.py verify` reports as `RECORD KIT OK` means an app without a design set or source: `update-without-source.md` instead (D-91).
- Close (`issues.py close`) an `amend` item still open in its tracker whose LLD-4 "Change log" line names the live `runtime_package.path` folder, or says "path stays", before `--start` (D-43); when the user chose the kit's folder id, also the item whose line names that kit's folder, its work joining this amend (D-50).
- An `amend` item logged during a port (source `port-log`) is never closed by these rules: it starts the next amend; after `--start` the amend's own tracking item names the logged items' ids, and they close with it when the amend ends (F43, D-90).

Copies that aren't scaffold-shaped are ported first, as their own cycle (Step 1b, the full design gate and Steps 5–10), and this amend then starts from the ported, accepted app with `--start` (F19, F43).

Once the source is restored (a kit or the user's copies), and before the build that checks it is current, refresh the `<app folder>` as a source `.zip` is refreshed (`frontend.md`, "The four build modes"; the files that stay as shipped are those in "Copying the scaffold: customized vs as shipped"): each shipped file replaced with the current scaffold's, each named and asked about first where it differs by a hand change; each customized file it lacks added as F21 lists them (`src/pivotly/pageFields.json` filled from LLD-1, D-49) and each file that stays as shipped which it lacks added; `package.json` merged (D-29); then `npm install` (F21, F13).

Checking they are current, only for an app already saved: LLD-4's `runtime_package.path` must equal the folder id the kit passed verify with (the saved app's, read through `manage-app`, or the kit's when the user chose it), and the source must build with the values LLD-2 records (`npm run verify` as `frontend.md` gives it). Either failing → the copies are out of date: ask for the latest. But a failure from a check the restored `verify` lacked before the refresh is fixed in this amend, not taken as out-of-date copies (D-50).

Only for an app already saved, compare the restored copies (LLD-4's manifests and `manifests/*.json`) with the live app read through `manage-app` / `manage-app-page`: every field of the manifests (`runtime_package.path` has its own check), the app and each page matched by slug (slugs never change); a page on one side only differs too. When anything differs, tell the user that the app was changed outside the skill and show each change: the item, the field, the copies' value and the live value. The changes join this amend's batch beside what the user asks for, with the live value as the target; nothing is written before `--start` (D-48). When the user chose the kit's folder id, show each other difference and ask, for each, whether it is unsaved work of the amend that uploaded the kit (the kit's value is the target) or a change made outside the skill (the live value is the target); either way it joins this amend's batch, and the amend's kind follows from all its changes (D-48); the corrected path is one of them (D-23). A live value that breaks a rule (an `entry_file` other than `index.html`, P14; a `runtime_services.data` other than the layout's shell reads, F17, F29) is shown as a package-fix cause (D-23), never taken in. A live `offline: true` the design's offline level does not record is neither taken in nor reset silently: it is F44 point 2's question (`offline.md`, D-95), and the answer sets the level and the manifest together; a live `multi_tenant: true` is always kept (F17, D-96).

Before the first save in a build mode there is no saved record to compare with, and no copies means starting again from Step 1; in index.html mode F26 applies (D-40).

### When no kit is found

D-92, for a saved app that is not `plain_html` when no kit was restored (F19 step 0). First, through the host's choice control (F37), in exactly these words: "What do you have for this app?"

| Answer | What follows |
|---|---|
| 'The app kit, or the design set and source' (recommended) | a kit verified and unpacked, and loose copies checked as current, as "Restoring the design set and source" says |
| 'The source code only' | no design set: F28 path 2, which writes the design set from the source and the live manifests and passes the design gate first; a source that isn't scaffold-shaped is ported (F43), with D-90's question |
| 'Both: the kit and a newer source' | the kit restored as above, then the newer source replaces its source: each file that differs from the kit's is listed and the user says whether those changes are live already (the design documents then updated to match in this amend's delta) or not (each then joining this amend's batch as a change made outside the skill, D-48) |
| 'None of these' | F28 (`update-without-source.md`) |

Then, for any answer but the last, the request in its own message, as F4 requests a file (`intake.md`, "Requesting the file", D-87), naming only the ways this host can take the files: a `.zip` attached in the chat; a linked local folder holding a `.zip` or the files as they are (the host's folder access asked for when it can reach the user's computer, F24); the Pivotly route when the chat refuses the attachment. A kit given this way that `kit.py verify` reports as `RECORD KIT OK` means an app without a design set or source: `update-without-source.md` (F28, D-91).

## An app without a design set or source

A `plain_html` app with no design set yet (F28 path 2 writes one), or one whose copies can't be restored, follows F28: a change that needs no new file is made there with the same calls, and only a change to the app's behaviour takes one of its four paths; read `update-without-source.md` then (F28, D-35, D-36).
