# Porting a source that isn't scaffold-shaped

## When a source is ported

A port applies when the build mode is source `.zip`, for a new app or an amend (F28 path 2, or a source restored at F19 step 0), and the source lacks any of these five files (F43, D-66):

- `src/pivotly/bridge.js`
- `src/pivotly/preview.js`
- `src/pivotly/surface.json`
- `scripts/verify.mjs`
- `scripts/check_surface.py`

A source holding all five is scaffold-shaped: it is refreshed as `frontend.md`, "The four build modes", says, never ported (F21, D-27). A source that isn't scaffold-shaped is no mode contradiction: field 2 stays source `.zip` (F4). The warning and the choice come at intake (see "The warning and the choice" below); the rest runs right after intake as Step 1b, before Step 2 (F43).

## The warning and the choice

Given at intake, right after the source is read at field 2 and before the storage and folder steps (F4, F43); in an amend, right after the source is read at F19 step 0. Say, in exactly these words:

Moving this app onto the plugin's structure rewires how it connects to Pivotly, loads data and stores things in the browser, while keeping its screens and logic. The risk is in behaviour nobody wrote down: a rule hidden in the code, a default, a date or number format, an offline or retry behaviour. That's why I'll first study the code, ask you about what it can't tell me, and build a check list from the current app before changing anything. For an app that's already live, the ported version is live only while the final checks run, and if one fails the old version is put back at once.

Then one choice through the host's choice control (F37), the warning shown in full first, never only inside the control, the recommended answer first; without a control, the **Next** block in text:

| Answer | What follows |
|---|---|
| 'Port' (recommended) | Step 1b below, then the full design gate and Steps 5–10 |
| 'Change and build it yourself' | the user edits and builds the code; this skill checks, uploads and publishes the file: F28 path 1 (`update-without-source.md`), or, for a new app, field 2 answered again with index.html mode, F26's Step 1 checks running on the file it builds |
| 'Rebuild with it as a reference' | generate mode: the source's logic read and listed for the user to confirm, as F28 path 4 does; for an app already saved, keeping the live manifests' slugs, pages, claims, data sources and actions, as F28 path 3 does |

## Inside an amend

When the source arrives at F19 step 0 (copies that aren't scaffold-shaped, or F28 path 2), the port is its own cycle before the change: Step 1b, the full design gate, Steps 5–10. The amend then starts from the ported, accepted app with `check_delta.py --start` (F19, F43).

## The study and `00_SOURCE_ANALYSIS.md`

Read every file of the source, dependencies' code excepted. Secret files (`.env*`, `.npmrc`, keys) are named but never read, quoted or copied (the env files are written from LLD-2 instead, P17); `node_modules`, `.git` and `dist` are skipped. For an app already saved, also read its live app and page manifests and the items they name (F7, F43). Then, before any question, write `00_SOURCE_ANALYSIS.md` in `<docset>` from `skeletons/SOURCE_ANALYSIS-skeleton.md`; it comes first in the design set (F10):

| Analysis § | Content |
|---|---|
| 1 | the stack and its versions beside the scaffold's |
| 2 | the start-up flow: the Portal handshake, the token, the API base, the headers |
| 3 | every platform call, matched to the manifests and to each item's published state |
| 4 | every browser storage key, database and store, with its purpose (offline features too) |
| 5 | the screens, how each is reached, its layout and look |
| 6 | the logic inventory: validation, calculations, defaults, formats, time zones, sorting, empty and error states, retries, idempotency |
| 7 | every deviation from P1–P17 and the `verify` rules, classed **replace** (plumbing the scaffold provides), **keep word for word** (the file kept, the rule it is excused from named) or **feature choice** (behaviour the user decides) |
| 8 | the feature-choice blocks (below) |
| 9 | what the user prepared and every answer (below) |
| 10 | the port plan: every file classed **plumbing** (replaced by the scaffold), **edge** (rewritten onto the scaffold's helpers, keeping its exported names and signatures where it can) or **pure** (kept word for word), in the order of work, with the `ported.json` rows |
| 11 | the check list (below) |
| 12 | the change log |

Each finding is marked read from the code, seen in the running app, or not determined; nothing undetermined is assumed (F43).

## What the user can prepare

Once, in one message, all optional, each lowering the risk (F43 point 3): what the app is for and who uses it; the README, developer notes and the git history; known quirks and what must not change; test accounts or roles and sample records; screenshots or a screen recording of the main flows; requirement or design documents (a Claude Design handoff included); the environment it runs against and whether it is in use. What arrives is read and recorded on the analysis's §9 **Received:** line.

## The questions

For an app already saved, first one choice through the host's choice control (F37), in exactly these words:

Is this source what's live now, or does it include changes that aren't live yet?

| Answer | What it does (D-90) |
|---|---|
| 'What's live' (recommended) | pure parity with the live app |
| 'It includes changes' | the user lists them, each a listed change with its "expected to differ" row (see "The check list" below) |
| 'Not sure' | each difference the baseline shows becomes a `decision` before the design gate |

Then only what the code cannot answer, one block per item (F37, F43 point 4):

1. whether each unusual behaviour found is intended;
2. the behaviours users rely on most;
3. known bugs: kept or fixed, each a `decision`;
4. browser data that must survive the switch (unsent work, settings);
5. who uses the app and with which roles (F40);
6. for an app already saved whose source reads `/values` for its picklists, F19's picklist `decision`, its text and its two answers as `amend.md`, "Apps built before the permission rules", gives them (the calls go through the helpers either way; a new app's port uses resolve and is not asked, D-304).

Each answer is recorded in the analysis (D-88): a question as its own row of the analysis's §9 table (the question, the answer, its effect, the date); a feature choice on its block's **Answer:** line in the analysis's §8; what the user prepared on the analysis's §9 **Received:** line. A part with nothing to record says "none", never the skeleton's placeholder; angle brackets an answer quotes go in a code span. `check_docset.py <docset> --port` and `kit.py pack` (which uses its checks) fail while the analysis's §8 or §9 still holds a skeleton placeholder, a `<…>` outside a code span, naming each one; the other sections are not checked, since the analysis's §11 "After the port" column is filled at Steps 7–10 (D-88).

## The library-version stop

A library whose major version differs from the scaffold's (React, Mantine, Vite or another library both use) is its own stop (F43 point 4). Say what each answer means, then wait for the user's decision, recorded on the analysis's §1 "Library versions" line:

- **Adapt the source to the scaffold's version:** risks the source's look and behaviour.
- **Move to the source's version:** changes what the scaffold's own files run on, so the build and `verify`'s render walk must pass on it.

## Feature choices

Each behaviour that departs from the scaffold's rules on purpose is one block in the analysis's §8 (F37, F43): **Found:** (what the code does and where), **Default:** keep, **Other option:** align with the scaffold, then **Answer:**. Offline features take F44 point 7's blocks and defaults; read `offline.md` then (F44):

| Found | Default |
|---|---|
| its own app-shell cache | replaced (the Portal keeps the shell) |
| its own service worker or Cache API | removed, not a choice |
| a stored token | removed, not a choice; the port's first run deletes that stored copy, touching only that key |
| a data cache | kept as offline reading when it meets F44 points 3 and 4, else adapted to them |
| a write queue | kept as offline edits when it meets F44 points 3 and 5, else adapted |
| a database or key not named with the app's prefix | renamed, with a one-time move of the old data on the first run |

Unsent edits in the source's queue are a check-list row: sent before the switch, or carried over by the move (F44 point 7). Offline features found also raise offline itself: the level chosen is a `decision` recorded in LLD-2 (F44 point 2).

## The check list

Built before any change, from a baseline (F43 point 5):

- **An app already saved:** the live app (screenshots, its calls and their results on real data, by the user or through a browser tool signed in to the Portal, F3).
- **A new app:** the source as it runs (the user's own build, their screenshots or recording, or a local run on sample data).

Its rows: scenarios per screen; one check per logic item, with its expected result; call parity (the same endpoints, parameters and payloads); storage parity (the same keys read and written, old data still read); visual parity (each screen beside its baseline); each feature choice's check; each listed change (from the source-version question or from "Changes asked for during the run" below) as an "expected to differ" row, its expected result as the user described it, in the check list and the acceptance run (D-90). The scenarios also go into the Scenario Walkthrough, and the rows into the Testing Strategy's "Port parity" (F10).

## Changes asked for during the run

For an app already saved (D-90). For a new app, a change goes into the design as F19 says, listed with its own "expected to differ" row.

1. First say which a request is: a port defect (it restores how the live app, or the source, behaved: fixed in the run, never logged) or something new.
2. For something new, say, in exactly these words:

Adding this to the port's release means one release instead of two, but the port is then never checked on its own against the live app. The preview runs on sample data, so anything the port breaks with real data (permissions, data access, real records) shows up mixed with your change, and if any check fails, everything is rolled back together, the working parts included. Logging it for after the port means two releases, but each is checked on its own, and a failure points to one cause.

3. Then, with that text said in its own message the user sees before the choice control asks (the control carrying only the options, D-110), one choice through the host's choice control (F37): 'Log it for after the port' (recommended) and 'Add it to this release', with the free-text answer (for example 'log all the rest').
4. 'Add it to this release', by timing:
   - before the design set is approved: the change joins the port as a listed change, with its "expected to differ" row;
   - after the approval and before the upload: first say that the design set is reopened, then list it the same way and run the design gate and the preview approval again;
   - once the upload has started: only 'Log it for after the port' is offered.
5. 'Log it for after the port': run this, and list its id in the analysis's §9:

`python3 <skill>/scripts/issues.py add --file <docset>/pivotly-open-issues.md --class amend --source port-log --title "<the change>"`

6. Once the port's acceptance run passes, the logged items start the next amend (F19); the tracker travels in the kit, so a later session starts from them. A `port-log` item is never closed by F19 step 0's closing rules: after `--start`, the amend's own tracking item names the logged items' ids, and they close when that amend ends (F19, D-90).

## Approval

The analysis, the answers, the plan and the check list are part of the design set, delivered with it (`python3 <skill>/scripts/check_docset.py <docset> --port`, which requires `00_SOURCE_ANALYSIS.md` and lists it first, F11) and approved at the design gate (`design-gate.md`, "The delivery gate"); an undetermined finding that matters is a `decision` (F43 point 6).

## The port at Step 5

After the approval (F43 point 7):

1. Copy the scaffold as `<app folder>` (F13), as `frontend.md`, "Copying the scaffold: customized vs as shipped", says.
2. Bring the source in by the plan: its plumbing dropped for the scaffold's (bridge, config, API helpers); its edges rewritten onto the helpers, keeping their exported names and signatures where it can; its pure files copied word for word.
3. Its layout as `src/shell/Shell.jsx`, with the components it uses under `src/shell/` (F29).
4. `src/pivotly/surface.json`, the `src/pivotly/preview.js` samples, `src/pivotly/pageFields.json` and the page registry (`src/pages/index.js`) written from the analysis and the live manifests.
5. Its `package.json` merged with the scaffold's as F21 merges a source `.zip`'s (D-29), the library-version decision taking the place of F19's package-set question (D-103):
   - the scaffold's `scripts` and `sideEffects` always win;
   - **Adapt the source to the scaffold's version:** the scaffold's `dependencies`, `devDependencies`, `engines` and `package-lock.json` win too;
   - **Move to the source's version:** the source's versions of the libraries that differ stay, with its `package-lock.json` (a source without one runs `npm install` once and keeps the lockfile it writes);
   - the source's other dependencies are kept either way; name every difference, and ask before changing or dropping any entry of the source's.
6. Only then `npm install` in `<app folder>`, never before the merge (F13, F21); then settle the known issues in its packages (`frontend.md`, "Known issues in packages", F15, D-394). The answer settles the port only: a later refresh asks F19's package-set `decision` with that answer shown as context (see "The library-version decision later" below).

## `src/pivotly/ported.json`

Each file kept word for word whose code breaks a `verify` rule, and F44 point 7's `src/port/migrate.js`, is listed (F43 point 7):

```json
{ "files": [{ "path": "<the kept file, under src/>", "sha256": "<64 hex characters>", "waive": ["fetch"], "why": "<the analysis's §7 row it answers>" }] }
```

- `path` is relative to `<app folder>`; `sha256` is the kept file's, as approved in the analysis; `waive` lists at least one rule id; `why` gives the reason the analysis records.
- `verify` excuses only these five rule ids, only for problems naming that file, and prints each as a warning: `data-layer`, `ui`, `storage` (direct use, and an IndexedDB name not made by `appDbName` only for F44's one-time move; never a key outside the app's prefix, P12, D-128), `fetch` (only for a call to the Pivotly API base: the entry's `why` names the call; a kept file that calls another host is rewritten, D-128), `request-path`.
- Never waived: clearing all storage and writing or removing a key outside the app's prefix (P12, D-128), history routing (P13), F44's service-worker, Cache API and database-listing rules, and the security rules (`html-sink`, `code-eval`, `url-scheme`, `remote-code`, D-103): a kept file that breaks one is rewritten during the port, and the analysis names it. Every other rule (the bridge, the baked values, the document tokens, the page registry …) applies to a kept file too.
- `verify` fails when a kept file's SHA-256 no longer matches: rewrite it onto the helpers (its entry dropped), or re-approve its waivers as a `decision` and record the new SHA-256.
- A kept file that calls `fetch` directly bypasses the bridge, so the sample-data preview can make live calls: the analysis names it and the preview is checked for it.
- `src/port/migrate.js` (the one-time move and the stored-token deletion) has `storage` waived and a `why` naming F44 point 7; it is the only waived file not kept word for word, and it is removed, with its entry, at the first amend after the old data is gone (F44 point 7).

## The library-version decision later

The library-version decision is recorded in LLD-2 and settles the port only (F43 point 7, D-103). A later refresh (F19 step 0) whose `dependencies` or `devDependencies` differ from the current scaffold's asks F19's package-set `decision` (`amend.md`, "Packages at an amend"), showing the recorded library-version answer as context; it is never applied silently.

The lockfile the port keeps (F43 point 7, D-103):

- **Adapt the source to the scaffold's version:** the scaffold's `package-lock.json`.
- **Move to the source's version:** the source's; a source without one runs `npm install` once and keeps the lockfile it writes.

## Proving it

At Step 7, then Steps 8–10 (F43 point 8):

1. `verify` run as `frontend.md`, "Baking and `verify`", gives it, with `VERIFY_REQUIRE_BROWSER=1` after writing the env files from LLD-2 (P17); then `check_surface.py`, run from the app folder (F27).
2. The preview with the visual check (F34).
3. Every check-list row that can run now, run and recorded in the analysis's §11 "After the port" column with what was observed: nothing recorded unobserved (F18); an "expected to differ" row passes when the change behaves as the user described it (D-90). A failing row is a defect, fixed before the upload or kept by the user's `decision`. Only rows that can run on the preview's sample data run here; rows that need real data or the deployed Portal (call and storage parity on real records, F44 point 8's offline rows) run in the acceptance run.
4. **An app already saved:** keep the live app and page manifests (LLD-4's change log) and the old `v<N>/` folder's id; upload the port into a new `v<N>/` (F16); save the manifests the port needs, repoint and republish (F17, F18); then run the acceptance run on it. If a row fails, repoint back to the old folder, restore the kept manifests and republish, then fix and try again (D-23). The app is live on the port only during that run, as the warning says.
5. **A new app:** saved and published as at Step 9.

## After the port

The app is scaffold-shaped: later changes are amends as usual (F19). `00_SOURCE_ANALYSIS.md` stays in the design set and the kit, and a `ported.json` entry stays until its file is rewritten onto the helpers (F43 point 9).

A kept file that breaks a security rule (`html-sink`, `code-eval`, `url-scheme`, `remote-code`) has been rewritten during the port, never waived, and is named in the analysis (D-103). At a later refresh the app's own `package-lock.json` is kept, unless F19's package-set decision (asked when its dependencies differ from the scaffold's) moves it to the new set (`amend.md`, "Packages at an amend"; F19, F21, D-103).

## A source call outside the runtime surface

The study lists every call and storage write the runtime does not allow (a route `endpoints.md` lists under "Must not call", another host, a Portal storage key) as a row of the analysis's §7 (a Portal storage key also as a §4 row, "dropped"), with a fixed default (F43 point 11, D-128):

| Found | Port default |
|---|---|
| A file-details read used only for logging (`GET /v3/files/{id}`, §13) | replaced: log the `fileId` and `downloadUrl` the app already has |
| A Portal storage key written or removed (§3.7: `persist:root`, a key starting `oidc.`, `login-trigger`, `logout-trigger`, `portal:signed-out`, `oauth-result`, or a Portal page's display-setting key), or another app's key | removed; a write of `logout-trigger` becomes a Sign out control only as the design gate's `decision`, through `signOutOfPortal()`, which clears the Portal's sign-in in every tab of this browser but does not end the identity-provider session (P12) |
| A call to a host other than the API base | moved server-side as F7 "Outside systems" says (D-117); data from a public outside system on demand or scheduled, the design gate's `decision` per feature (F7 "Public reference data", D-131) |
| Reading roles, the users of a role or a user group's members | the design gate's `decision` (F7 "People pickers and team directories", D-130, D-241): the members of the user group that holds the role, read in the app through `listUserGroupMembers` (the default), or dropping the feature; the source's own reads replaced; the administrator puts the `app` role on that user group with the people who held it directly, takes `role.list` / `user_role.list` off the `app` role and puts `group.list` / `user_group.list` on the services role (D-303) (ADMIN_SETUP and the Still-to-do list, closed as a `confirm` row of the completion checklist) |
| Removing a record attachment | `removeAttachment` (F20, D-129) |

A `fetch` waiver's `why` names a call to the Pivotly API; a kept file that calls another host is rewritten. A key outside the app's prefix is never waived (P12, D-128).

Port notes (F43 point 11, D-128):

- A report the source only downloads as a PDF stays a download-only view (a feature choice, default keep; F30).
- Report parameters the source computes in the browser stay in a kept pure file, recorded in the Technical Design's Exceptions, and the check list runs each report on the largest real record (a too-large run fails with `EXE.CONTEXT_SIZE_EXCEEDED`; the limit is 50 MB by default, a deployment setting, `report.md` §6.9, §7).
- A read of a whole domain is judged per read in the analysis (rows now and expected growth): small reference data is kept with `// pivotly-datalayer-exception:` naming each domain the file reads whole and its size (the pragma excuses every whole-domain read in its file, so a read that isn't small reference data sits in another file); anything else is paged or moved to a data view.
- An API base the source picks from the hostname is plumbing, replaced by the env files and `src/pivotly/environments.json` (P17, D-114, D-115).
