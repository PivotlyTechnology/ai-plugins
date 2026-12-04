# Amending an app

Read for any change after Step 4 starts (in index.html mode only once the app is saved: before that,
`intake.md`, D-40) and for every troubleshooting fix that changes the app (F19, K-06). There is no fast path;
a package fix is a short amend, not a skipped one.
A slip in an approved document that changes nothing the user approved (a shape the scaffold needs, a typo, a value format the reference names) is not a change: it is a mechanical tracker item, fixed in place, logged and closed with `issues.py`, and named in the next message to the user. (F19, D-109)
Wherever this file lists the steps, each is named by its command.

## Restore first, then ask for the changes

For a saved app, step 0 runs first, before the changes are asked for (F19 step 0, D-93):

1. Read the live manifests through `manage-app` / `manage-app-page` (an `app_type` other than `native` is not
   this skill's: say so and hand off to them, F1).
2. List the live `runtime_package.path` folder through `manage-files` (a read, no approval).
3. Restore, as "Restoring the design set and source" below says.
4. Say in plain words what was found (current copies, an app kit, a record kit, or none and the question in
   "When no kit is found") and show any change made outside the skill (D-48).
5. Only then ask for the changes.

Never say that a kit, a copy or a file exists or will be used before a listing or a read has shown it.

## Batching

On the first change request, once step 0 is done, run `--start` (see "`check_delta.py` markers" below). Don't
edit yet: acknowledge, ask "anything else before I update the design?" and keep gathering until an explicit
end signal; new input is not consent. On the end signal, run `--close-batch` (F19 steps 1–3).

**A change after the batch closed** (F19 step 3, D-102). A change or bug report that arrives while this amend is under way but after `--close-batch` (at the delta approval, at the preview, or later, before the amend ends) re-opens the batch and is never edited in on its own:

1. Acknowledge it, ask "anything else before I update the design?" and keep gathering until an explicit end signal (new input is not consent), with no edit, preview update or card in between.
2. Then run `--close-batch` again, never `--start` while that amend is under way (`check_delta.py --close-batch <docset>`): this is still the same amend, with the same tracking item and Change-log line, neither of them edited (never an edit of the line or of the tracking item's title).
3. The added changes go in one dated follow-up line under that Change-log line, in exactly these words: `<date> · <OI-…> · added: <the changes>` (D-33), ending `; now <full amend | v<N>/>` when the added changes make a package fix a full amend or move its target from "path stays" to a new `v<N>/`; the amend then runs as that kind from step 4 on (F19 step 3).
4. Then redo step 4 in full for the added changes, the documents first ("The doc-grounded delta" below: the documents updated keystone-first, the close-out passes and the consistency check, the open `decision` items gone through with the user, then the delta check again), and step 5 (a fresh preview, its approval and `--preview-approved` again).

A defect found by the acceptance run before the amend ends re-opens its batch the same way, except a publish-only fix (D-28, "The publish-only fix" below), which stays one call (F19 step 3).

A change that arrives after the amend ended (its tracking item closed) starts a new amend at step 1 with `--start` (D-102).

## The doc-grounded delta

In F19 step 4's order:

1. Settle the app's Functional Area first, as `functional-area.md` says (F42: from the live app's `area` and
   LLD-4 §8, both read at step 0; the delta's new items take its code).
2. Then, after the area and before the first document is changed, say in exactly these words: "Updating the design documents for this change. This can take a few minutes; I'll show you the changes when they're ready." It waits for nothing, so it has no **Next** block (F37, D-102).
3. Update the affected documents keystone-first and derive the code change in the same pass. A page the delta
   adds gets the P16 slug check before the documents use its slug (as `intake.md`, "The slug rule" says: a
   slug found, disabled or not, is taken).
4. Changes made outside the skill, found at step 0, are part of this delta: update the design documents and LLD-4 from their live values, keystone-first. The amend's kind follows from all its changes together: names, descriptions, menu values (`label`, `display_order`) or the app's `permission_codes`, `multi_tenant` or `offline`, or the `area` of the app or a page (F17, F42, F44, D-83, D-84, D-95, D-96, D-110) only make a manifests-only amend; claims, a page added or removed, a page's `show_in_menu` (a page turned into a detail page or back, F31), or a page's `data[]`, `actions[]` or route `path` make the full amend, so `surface.json`, the page registry (`src/pages/index.js`), `src/pivotly/pageFields.json` (from LLD-1, for a page `GenericPage` renders) and `preview.js` follow (D-48).
5. Add the amend item: `python3 <skill>/scripts/issues.py add --class amend --source amend --title "<the change>"`
   (it stays open; `gate` and `phase0` ignore it).
6. After the amend item is added, write its dated line in LLD-4's "Change log" as for a package fix: the date, "amend", the cause, what changes (naming each change made outside the skill that it takes in), the target `v<N>/` folder or "path stays", and the item's id (D-33). A re-opened batch adds neither again: its changes go in the follow-up line ("Batching" above, F19 step 3).
7. Re-run the F10 close-out passes (a change can ripple across the set) until `issues.py gate` passes, then
   run the consistency check (F10).
8. Go through the amend's open `decision` items with the user as F11's phase 3 lays them out (D-107).
9. Present the delta only when the delta check exits 0 (`check_delta.py <docset> --src <src>`).

## The publish-only fix

Not an amend (D-28): publishing or republishing, unchanged, a config item the approved design already uses (a
domain, data view or picklist; the app or a page that was never published or whose Step 10 publish did not
finish) is one call through that item's skill, with its own card and yes; then the failing check or the
acceptance run is repeated. No marker, document, build or kit is involved, and nothing is packed (D-44).
Changing the item's definition (a parameter, a column, a page's claims) is a design change: the full
sequence (F19).
A publish-only fix of the app also gives the app's link (`publish.md`, "The app's link", F18).

## `check_delta.py` markers

The four markers, written in `<docset>` (D-26). Each step refuses to run before the one it follows, and
re-running a step clears the markers of the steps after it, which are then redone (F19):

| Marker | Written by | Needs | Cleared by |
|---|---|---|---|
| `.amend-start` | `--start`, on the first change request after step 0 | — | (rewritten only by `--start`) |
| `.batch-closed` | `--close-batch`, on the explicit end signal | `.amend-start` | `--start` |
| `.delta-checked` | the delta check, on a pass | `.batch-closed` for this amend, a design document (`NN_*.md` / `.pptx`) and the tracker both changed since `--start`, and an open `amend` item | `--start`, `--close-batch` |
| `.preview-approved` | `--preview-approved`, after the preview approval | `.delta-checked` for this amend | `--start`, `--close-batch`, a passing delta check (a delta checked again after the preview needs a fresh preview approval) |

`--republish-gate` writes nothing: it passes only when `.batch-closed`, `.delta-checked` and
`.preview-approved` are all newer than `.amend-start`, in that order (F19 step 6). Never run `--start` again
within the same amend: it deletes the markers of steps 3 to 5, and the gate then fails. Findings raised
during the amend use the usual classes (F10); only the tracking item is `amend`, closed with
`issues.py close <id> --resolution "…"` when the amend ends: after the last acceptance run for a live app,
after the preview approval for an app that is not live yet (F19 step 7).

The commands, run from the working folder that holds the docset and the app source (F27):

```
python3 <skill>/scripts/check_delta.py --start <docset>
python3 <skill>/scripts/check_delta.py --close-batch <docset>
python3 <skill>/scripts/check_delta.py <docset> --src <src>
python3 <skill>/scripts/check_delta.py <docset> --no-code-change "<what changed instead>"
python3 <skill>/scripts/check_delta.py --preview-approved <docset>
python3 <skill>/scripts/check_delta.py --republish-gate <docset>
```

`<skill>` is this skill's folder (the one holding `SKILL.md`), `<docset>` the folder holding the design set
and `pivotly-open-issues.md`, `<src>` is `<app folder>/src`; every path must be inside the working folder
(F27). `--src` counts only `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs` and `.cjs` files under `<src>` changed since
`--start`. Pass `--no-code-change "<what changed instead>"` in place of `--src` only when the amend changes
none of them (only `surface.json`, a stylesheet or the manifests, or no source at all), never to put off a
code change the updated design needs (F19 step 4).

`issues.py` calls take `--file <docset>/pivotly-open-issues.md` unless `<docset>` is the working folder: it
is the tracker `check_delta.py` reads (F27).

## Rejoining the pipeline

The amend rejoins the pipeline by what is persisted: the markers (a resumed session goes on from the first
one `check_delta.py` reports missing or stale), LLD-4 and the tracker (D-26).

**A full amend's tail**, in this order (the app manifest is never updated before the gate passes, F19 step 6,
D-26):

1. Phase 0: after the preview approval, the items Phase 0 changes (F14). For a live app, only what the old build can also take, as "The live-app sequence" below says: the additions, and a change the old build cannot take only on the user's yes; its removals and renames after the republish and the acceptance run (F19).
2. The rebuild, `verify` and `check_surface.py`, for every complete environment (P17).
3. The new `v<N>/` with every built file's upload and landing check (P17).
4. The page updates.
5. `--republish-gate`, for a live app.
6. The app update, the republish, the app's link (`publish.md`, "The app's link", F18, D-102) and the acceptance run.
7. For a live app with removals or renames, its removal pass (as "The live-app sequence" says), then the acceptance run again (with none, the first acceptance run is the last).
8. The amend item closed; for a live app only after the last acceptance run (F19 step 7).
9. The new kit last (D-81), then fresh copies (F22).

**Every environment (P17, D-114, D-115).** Every amend starts with the line saying where the work happens and
rebuilds every complete environment into its new `v<N>/`; the environment message comes back only when something
changed, else "Building for <names>, as before.", and the user may "add <name>". A change to one environment's
values alone is an amend whose LLD-2 table changes, with a new `v<N>/`: the live files are never overwritten
(F16). An app built before D-114 has no env files, and one built before D-115 no `src/pivotly/environments.json`
(its home is `development`): its first amend writes them and says so in its summary. All of it as
`baked-values.md`, "Environments" (points 4 and 13), says; read it at every amend's start.

**A manifests-only amend** changes only names, descriptions, menu values or the app's `permission_codes`,
`multi_tenant` or `offline`, or the `area` of the app or a page, and nothing under `<src>` but `preview.js`, updated to
preview the change (F19). It skips the build, `verify` and the upload (`runtime_package.path` stays) and
still runs every `check_delta.py` step, for a live app `--republish-gate` before the app update; with them the
preview, `check_surface.py` on the updated manifest files,
the manifest updates, the republish, the app's link and the acceptance run (F18, D-102),
ending with the acceptance run, the amend item closed, then the fresh kit (`upload.md`, "The
app kit", D-44). A change of only `permission_codes`, `multi_tenant` or an `area` needs no
republish, no app's link and no acceptance run (the role screens read the saved draft and publish copies neither `area` nor
`multi_tenant`, `app.md` §6.8, and a page publish copies no `area` either, `app-page.md` §9, D-110): the item is closed
after the app or page update. A change of `offline` needs the
republish, since the Portal reads the published value, but no rebuild (`app.md` §6.8, D-95). A live
`multi_tenant: true` is always resent, since an absent key counts as `false` (`app.md` §6.2, §8.5, D-96).

**For an app not live yet**: no republish gate, republish or acceptance run; the item is closed after the
preview approval (F19 step 7).

**When step 0 corrected `runtime_package.path`** (the user chose the kit's folder id), that amend's app
manifest update also repoints it, after that folder's landing check against the size the restored LLD-4
records, run at step 0 when the user picks the kit's folder id, before `--start` (F16, D-52), as a package
fix does (D-50):

- a pass → the repoint is one of the amend's changes;
- a fail → the corrected path is a new `v<N>/`: after the preview approval `npm run verify`, then every
  built file (P17) into a new `v<N>/` with its upload and landing check (its new kit comes last, after the
  republish, D-81), the Change-log line naming that target, no fresh kit for the old folder (F16, D-52).

**A refresh that changed the build** (D-51): an amend whose step-0 refresh changed the content of, or added, a
file the build reads (under `<src>`, `index.html`, `vite.config.js`) or changed `package.json`'s `scripts`,
`sideEffects`, `dependencies` or `devDependencies` in the merge is a full amend whatever its other changes,
since a scaffold change is a code change. A refresh whose replacements are all byte-identical changed
nothing.

## Apps built before the permission rules

For an app built before D-100 (no `src/pivotly/access.js` in the restored source), the step-0 refresh changes
its behaviour: New opens its form for everyone who can see the page unless the design gates it, Save and Delete
follow the record action and the domain's data access, Edit and Delete need read access, and a refused write
shows the one permission message (F20). Before the refresh is taken in, F19 raises one `decision`, in exactly
these words:

This change also brings the app onto the current permission rules: opening a form and saving it are now checked separately, so some people may see buttons they could not use before, shown disabled with a permission message.

The decision lists each page's forms with F40's choice for each modal or inline form (gated or open) and the
roles whose buttons change. The design set records the answers as a delta (`surface.json` `forms[]`, the
`route` actions, the roles' form codes, F17, F40), and the app's own code that writes a record is updated to
call `writeErrorText` or `isForbidden` from `src/pivotly/access.js`, which `verify` otherwise fails (F20,
D-100).

## The package fix

The short amend (D-23) for a saved app whose build is right but whose package is wrong. It qualifies only for:
repointing `path` (to the folder of LLD-4's latest "Uploaded files" line, or the kit's folder chosen at step
0, after its landing check, never an older `v<N>/`, F16, D-52), an `entry_file` correction (a published
`entry_file` that is not exactly `index.html`, P14, §2.2), the same verified build (every built file, P17 point 10) into a new `v<N>/` (stored
content that cannot be read, a missing, renamed or empty entry file, §2.2), or a `runtime_services.data`
correction (F17, F29). Its steps, in order:

- Step 0's check, as "Restore first, then ask for the changes" says.
- `check_delta.py --start <docset>`.
- The "anything else?" batching.
- `check_delta.py --close-batch <docset>`: the delta check fails without it.
- The amend item added: `issues.py add --class amend --source amend --title "<the change>"`.
- LLD-4's dated "Change log" line, always written (the delta check fails without it when LLD-4 has no new
  value): the date, "package fix", the cause, what changes, the target `v<N>/` folder by name or "path
  stays", the item's id; with the new `runtime_package.path` or data list when known (else the id after the
  landing check, F16; a repoint to an existing `v<N>/` written only after its landing check against the size
  recorded for it, D-52); and `manifests/app.json` updated. When LLD-4 already holds the right values (a wrong saved value, a data list it
  records as `[]`) or the id comes later, this line is the design-document change the delta check needs (D-33).
- `issues.py gate` passing (F10).
- `check_delta.py <docset> --no-code-change "package fix: <what>"`.
- The fix plan (the cause, read from the real answer as `troubleshooting.md` says; what changes; which `v<N>/`
  folder) and its yes in place of the preview approval, then `check_delta.py --preview-approved <docset>`.
- Any new `v<N>/` with its upload and landing check (its new kit comes last, after the republish, F16,
  D-81). When Step 8 moves the target (a duplicate name at its create, or a landing check that fails with a
  wrong file landed), one dated follow-up line in the Change log for each move,
  `<date> · <OI-…> · target moved to v<N+1>/: <why>`, never an edit of the line; a full amend's line likewise
  (F16).
- `check_delta.py --republish-gate <docset>` for a live app.
- The app update and the republish (F17, F18).
- The app's link (`publish.md`, "The app's link", F18, D-102).
- The acceptance run.
- `issues.py close <id> --resolution "…"` on the amend item.
- The kit, the last upload: the new `v<N>/`'s kit, or, when no new `v<N>/` was uploaded, the fresh kit in the
  live folder (`upload.md`, "The app kit", D-44); and fresh copies (F22, as `publish.md`, "The copies kept for
  the user" says).

For an app not live yet: no republish gate, republish or acceptance run (Step 10 does them later); the item
is closed after the fix plan's yes, then the app update, the fresh kit and the copies. A code or baked-value
fix (a rebuild with this app's slug, the `</head>` repair) is never a package fix: it is the full amend.
Nothing in this section applies to an app without a design set or source: only "An app without a design set
or source" below covers it.

## The live-app sequence

A live app keeps serving the old build until the app is republished, but every domain, data view, picklist
and page published during the amend reaches that old build at once (F19). So each published step must work
with both builds:

1. Compatible changes first: additions (new attributes, views, picklist values, pages), updated and published
   in the F14 order.
2. The new build in a new `v<N>/`, the page manifests as updates, `--republish-gate` (before the app
   manifest is updated), the app update, the republish, the app's link (`publish.md`, "The app's link",
   F18, D-102) and the acceptance run.
3. Removals and renames of what the old build uses, only after that, as a further pass in the F14 order with
   its removal rule (mind existing data), followed by the acceptance run again. An amend with no removals or
   renames has no such pass, and its first acceptance run is the last.

A change the old build cannot take in between (a retyped attribute, a changed view parameter) is named with
what breaks until the republish, and runs only on the user's yes.

Republish rules: each save checked as `publish.md`, "Check before every card", says (F17); updates resend the
complete stored manifest (F17, `app.md` §8.5); pages before the app, each save and publish with its own yes,
or all of them in one F38 run after its confirmation (F18, F38); each verified with resolve, each answer
classified with `publish.md`, "Publish and resolve answers" (F18). An app not live yet is never published by
an amend: its publish comes at Step 10 (F18, F19). Then fresh F22 copies (`publish.md`, "The
copies kept for the user") and F39's closing summary (`publish.md`, "Still to do", D-70).

## Restoring the design set and source

The working folder (F24) must hold this app's design set (with `pivotly-open-issues.md`) and, once Step 5 has
started, its source; never rewrite the documents or the source from memory (F19 step 0, D-42). Restore in
this order:

1. The working folder's own copies, when current: LLD-4's latest "Uploaded files" line names the live
   `runtime_package.path` (D-81).
2. Else the kit in the live `runtime_package.path` folder (its listing shows `<app_slug>-kit.zip`), restored
   as `upload.md`, "The app kit" says (D-42, D-43).
3. Else, for a saved `plain_html` app, live or not: `update-without-source.md` straight away (D-92).
4. Else the two questions in "When no kit is found" below.
5. Else (the user has none of these) `update-without-source.md`.

Each kit, the folder's or the user's, is restored as `upload.md`, "The app kit" says (D-42, D-43). A kit whose
verify fails is never unpacked: say what failed. A `v<N>/` later than the live one holds no kit, since the kit
is uploaded only after the saves: it is left as it is (D-81).

When verify's only problem is `folder_id mismatch` (a kit in the live folder whose saved `runtime_package.path` was changed outside the skill), show the kit's folder id and the live `runtime_package.path` and ask which is right: the kit's (a wrong saved value, D-23) → run `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <the kit's folder id>`, then the build-date question and `unpack` as `upload.md`, "The app kit" says; the live one → that kit is out of date: go on in the restore order.

When the user picks the kit's folder id, the saved `runtime_package.path` is corrected in this amend as one of
its changes: a manifests-only amend repoints it after the landing check on that folder, as a package fix does;
a full amend's new `v<N>/` replaces it (D-50; see "Rejoining the pipeline" above).

After `unpack`, `<dir>/design/` is `<docset>` and `<dir>/<app_slug>/` (as `unpack` prints it) the
`<app folder>`; run `npm ci` there before a build (F13, D-103; a kit without a `package-lock.json`: `npm install` once, then `npm ci`). After any kit is restored:

- A kit that `kit.py verify` reports as `RECORD KIT OK` means an app without a design set or source:
  `update-without-source.md` instead (D-91).
- Close (`issues.py close`) an `amend` item still open in its tracker whose LLD-4 "Change log" line names the
  live `runtime_package.path` folder, or says "path stays", before `--start` (D-43). When the user chose the
  kit's folder id, also close the item whose line names that kit's folder: its work joins this amend (D-50).
- An `amend` item logged during a port (source `port-log`) is never closed by these rules: it starts the next
  amend; after `--start` the amend's own tracking item names the logged items' ids, and they close with it
  when the amend ends (F43, D-90).

Copies that aren't scaffold-shaped are ported first as their own cycle (Step 1b, the full design gate and
Steps 5–10, F43); this amend then starts from the ported, accepted app with `--start`.

Once the source is restored (a kit or the user's copies), and before the build that checks it is current, refresh the `<app folder>` as a source `.zip` is refreshed (`frontend.md`, "The four build modes"; the files that stay as shipped are those in "Copying the scaffold: customized vs as shipped"): each shipped file replaced with the current scaffold's, each named and asked about first where it differs by a hand change; each customized file it lacks added as F21 lists them (`src/pivotly/pageFields.json` filled from LLD-1, D-49) and each file that stays as shipped which it lacks added; `package.json` merged (D-29), after the package-set decision when its dependencies differ from the current scaffold's (D-103); then `npm install`, or `npm ci` when the app keeps its versions or nothing differs (F21, F13).

**Checking they are current**, only for an app already saved (F19 step 0):

- LLD-4's `runtime_package.path` must equal the folder id the kit passed verify with: the saved app's, or the
  kit's when the user chose it.
- The source must build with the values LLD-2 records: `npm run verify` as `frontend.md`, "Baking and
  `verify`" gives it.

Either failing → the copies are out of date: say so and ask for the latest. But a failure from a check the
restored `verify` lacked before the refresh is fixed in this amend, not taken as out-of-date copies (D-50).

Only for an app already saved, compare the restored copies (LLD-4's manifests and `manifests/*.json`) with the live app read through `manage-app` / `manage-app-page`: every field of the manifests (`runtime_package.path` has its own check), the app and each page matched by slug (slugs never change); a page on one side only differs too. When anything differs, tell the user that the app was changed outside the skill and show each change: the item, the field, the copies' value and the live value. The changes join this amend's batch beside what the user asks for, with the live value as the target; nothing is written before `--start` (D-48). When the user chose the kit's folder id, show each other difference and ask, for each, whether it is unsaved work of the amend that uploaded the kit (the kit's value is the target) or a change made outside the skill (the live value is the target); either way it joins this amend's batch, and the amend's kind follows from all its changes (D-48); the corrected path is one of them (D-23). A live value that breaks a rule (an `entry_file` other than `index.html`, P14; a `runtime_services.data` other than the layout's shell reads, F17, F29) is shown as a package-fix cause (D-23), never taken in. A live `offline: true` the design's offline level does not record is neither taken in nor reset silently: it is F44 point 2's question (`offline.md`, D-95), and the answer sets the level and the manifest together; a live `multi_tenant: true` is always kept (F17, D-96).

Before the first save in a build mode there is no saved record to compare with: the presence check is all,
and no copies means starting again from Step 1; in index.html mode F26 applies (D-40).

### When no kit is found

For a saved app that is not `plain_html` and has no kit restored, two questions (D-92). First, through the
host's choice control (F37), in exactly these words: "What do you have for this app?"

| Answer | What it does |
|---|---|
| 'The app kit, or the design set and source' (recommended) | A kit is verified and unpacked as above; loose copies are checked as current above. |
| 'The source code only' | No design set: F28 path 2 writes the design set from the source and the live manifests and passes the design gate first; a source that isn't scaffold-shaped is ported (F43), with D-90's question. |
| 'Both: the kit and a newer source' | The kit restored as above, then the newer source replaces its source, file by file: each file that differs from the kit's is listed, and the user says whether those changes are live already: live already → changes made outside the skill (D-48): the design documents and LLD-4 updated from the live app, named in the Change log; not live → unreleased work that ships with this amend: the design documents updated in its delta, then built and republished with it, or only saved with it when the app is not live yet (F19). |
| 'None of these' | `update-without-source.md` (F28). |

Then, for any answer but the last, the request in its own message, as `intake.md`, "Requesting the file" says
(F4, D-87), naming only the ways this host can take the files: a `.zip` in the chat; a linked local folder
holding a `.zip` or the files as they are (the host's folder access asked for when it can reach the user's
computer, F24); the Pivotly route when the chat refuses the attachment. A kit given this way that verifies as
`RECORD KIT OK` → `update-without-source.md` (D-91).

## An app without a design set or source

A `plain_html` app with no design set yet (F28 path 2 writes one), or one whose copies can't be restored, follows F28: a change that needs no new file is made there with the same calls, without markers, and only a change to the app's behaviour takes one of its four paths; read `update-without-source.md` then (F28, D-35, D-36).

## Packages at an amend

D-103 (F19).

**The package-set decision.** At the step-0 refresh, when the app's `dependencies` or `devDependencies` differ
from the current scaffold's, one `decision` comes before `package.json` is merged, with its two answers in
exactly these words:

| Answer | What it does |
|---|---|
| "Move to the new package set" | The scaffold's `dependencies`, `devDependencies` and `engines` win (D-29) and its `package-lock.json` replaces the app's; then `npm install`, which keeps those vetted pins and resolves only the app's own additions. The amend is a full amend: rebuild, `verify`, retest the app's pages. |
| "Keep this app's versions" | Its `dependencies`, `devDependencies`, `engines` and `package-lock.json` kept, then `npm ci`; the refreshed shipped files work on the earlier set too. |

The answer is recorded in LLD-2 §8a. With no difference there is no question: `npm ci`.

**The "update packages" amend**, run when the user chooses it after `verify`'s audit fails (`frontend.md`,
"Packages and security checks"), or asks for it:

1. `npm update --before=<the date 7 days ago>`, within the app's ranges.
2. Each version change named in LLD-2 §8a.
3. Rebuild, then `verify`.
4. A full amend into a new `v<N>/`.

A new major is never taken this way: it comes with a scaffold change.
