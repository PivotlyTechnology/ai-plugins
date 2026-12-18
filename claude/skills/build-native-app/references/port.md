# Porting a source that isn't scaffold-shaped

Read at Step 1b (a source `.zip` that isn't scaffold-shaped, for a new app or an amend), and at Steps 5 and 7 of a
port.

## When a source is ported

A source `.zip` is scaffold-shaped when it has all of `src/pivotly/bridge.js`, `src/pivotly/preview.js`,
`src/pivotly/surface.json`, `scripts/verify.mjs` and `scripts/check_surface.py`; it is then refreshed as F21 says
(D-27). A source lacking any of them is ported (F43, D-66), for:

- a new app in source mode;
- an amend: F28 path 2 (source code from the user for an app without a design set or source), or a source restored
  at F19 step 0 whose copies aren't scaffold-shaped.

The port runs right after intake as Step 1b, before Step 2 (F43). Its warning and choice come earlier, at intake.

## The warning and the choice

Given at intake right after the source is read at field 2, before the storage and folder steps (F4); in an amend,
right after the source is read at F19 step 0 (F43 point 1). Say, in exactly these words:

"Moving this app onto the plugin's structure rewires how it connects to Pivotly, loads data and stores things in the browser, while keeping its screens and logic. The risk is in behaviour nobody wrote down: a rule hidden in the code, a default, a date or number format, an offline or retry behaviour. That's why I'll first study the code, ask you about what it can't tell me, and build a check list from the current app before changing anything. For an app that's already live, the ported version is live only while the final checks run, and if one fails the old version is put back at once."

Then one choice through the host's choice control (F37):

| Option | What happens |
|---|---|
| 'Port' (recommended) | Step 1b, as this file says |
| 'Change and build it yourself' | the user edits and builds the code; this skill checks, uploads and publishes the file: F28 path 1, or, for a new app, field 2 answered again with index.html mode, F26's Step 1 checks running on the file it builds |
| 'Rebuild with it as a reference' | generate mode: the source's logic read and listed for the user to confirm, as F28 path 4 does; for an app already saved, keeping the live manifests' slugs, pages, claims, data sources and actions, as F28 path 3 does |

## A port inside an amend

Inside an amend (F19 step 0) the port is its own cycle: Step 1b, the full design gate, Steps 5–10. The amend then
starts from the ported, accepted app with `--start` (F43, F19). A full design gate run for a saved app asks no
optional-documents question (F10).

## The study and `00_SOURCE_ANALYSIS.md`

Read every file of the source, dependencies' code excepted; for an app already saved, also its live app and page
manifests and the items they name (F43 point 2). Secret files (`.env*`, `.npmrc`, keys) are named but never read,
quoted or copied; `node_modules`, `.git` and `dist` are skipped.

Before any question, write `00_SOURCE_ANALYSIS.md` in `<docset>` from `skeletons/SOURCE_ANALYSIS-skeleton.md`. It
comes first in the design set; the count stays 11 documents besides it (F10).

| Section | Content |
|---|---|
| 1 | the stack and its versions beside the scaffold's; the library-version decision |
| 2 | the start-up flow: the Portal handshake, the token, the API base, the headers |
| 3 | every platform call, matched to the manifests and to each item's published state, with its scaffold helper |
| 4 | every browser storage key, database and store, with its purpose and what happens to it |
| 5 | the screens, how each is reached, its layout and look |
| 6 | the logic inventory: validation, calculations, defaults, formats, time zones, sorting, empty and error states, retries, idempotency |
| 7 | every deviation from P1–P17 and the `verify` rules, classified |
| 8 | the feature choices, one block each, with its **Answer:** line |
| 9 | what the user prepared and every answer |
| 10 | the port plan, every file classified, in the order of work, and the `ported.json` rows |
| 11 | the check list and its baseline |

Every finding is marked **read from the code**, **seen in the running app** or **not determined**; nothing
undetermined is assumed, and an undetermined finding that matters is a `decision` (F43 points 2 and 6).

- Deviation classes: **replace** (plumbing the scaffold provides), **keep word for word** (the file kept, the rule it
  is excused from named), **feature choice** (behaviour the user decides).
- File classes: **plumbing** (replaced by the scaffold), **edge** (rewritten onto the scaffold's helpers, keeping its
  exported names and signatures where it can), **pure** (kept word for word).

## What the user can prepare

Shown once, in one message, all optional, each lowering the risk (F43 point 3): what the app is for and who uses
it; the README, developer notes and the git history; known quirks and what must not change; test accounts or roles
and sample records; screenshots or a screen recording of the main flows; requirement or design documents (a Claude
Design handoff included); the environment it runs against and whether it is in use. What arrives is read and
recorded on §9's **Received:** line of the analysis.

## The questions

For an app already saved, first one choice through the host's choice control (F37), in exactly these words (D-90):

"Is this source what's live now, or does it include changes that aren't live yet?"

| Answer | What it does |
|---|---|
| 'What's live' (recommended) | pure parity with the live app |
| 'It includes changes' | the user lists them, each a listed change with its "expected to differ" row (see "The check list" below) |
| 'Not sure' | each difference the baseline shows becomes a `decision` before the design gate |

Then only what the code cannot answer, one block per item (F37): whether each unusual behaviour found is intended;
the behaviours users rely on most; known bugs (kept or fixed, each a `decision`); browser data that must survive the
switch (unsent work, settings); who uses the app and with which roles (F40). For an app already saved whose source
reads `/values` for its picklists, F19's picklist `decision`, its text and its two answers as F19 gives them
(`amend.md`); a new app's port uses resolve and is not asked (D-304).

Each answer is recorded in the analysis (F43 point 4, D-88):

- a question: its own row of §9's table (the question, the answer, its effect, the date);
- a feature choice: its block's **Answer:** line in section 8 of the analysis;
- what the user prepared: §9's **Received:** line;
- a part with nothing to record: "none", never the skeleton's placeholder; angle brackets an answer quotes go in a
  code span.

`check_docset.py --port` and `kit.py pack` fail while section 8 or 9 of the analysis still holds a skeleton placeholder (a `<…>` outside a
code span), naming each one; the other sections are not checked, since §11's "After the port" is filled at Steps 7–10
(F43 point 6, D-88).

## The library-version stop

A library whose major version differs from the scaffold's (React, Mantine, Vite or another library both use) is its
own stop (F43 point 4). Say what each answer means, then wait for the user's decision:

- **Adapt the source to the scaffold's version:** risks the source's look and behaviour.
- **Move to the source's version:** changes what the scaffold's own files run on, so the build and `verify`'s render
  walk must pass on it.

## Feature choices

Each feature choice is one block (F37): **Found:**, **Default:** keep, **Other option:** align with the scaffold. Offline
features take F44 point 7's blocks and defaults: read `offline.md` then (F44).

## The check list

Built before any change, from a baseline (F43 point 5):

- an app already saved: the live app (screenshots, its calls and their results on real data, by the user or through a
  browser tool signed in to the Portal, F3);
- a new app: the source as it runs (the user's own build, their screenshots or recording, or a local run on sample
  data).

| Row kind | What it checks |
|---|---|
| scenario | each screen's scenarios |
| logic | one check per logic item, with its expected result |
| call parity | the same endpoints, parameters and payloads |
| storage parity | the same keys read and written, old data still read |
| visual parity | each screen beside its baseline |
| feature choice | each feature choice's check |
| expected to differ | each listed change (from the source-version question or "Changes asked for during the run" below), its expected result as the user described it (D-90) |

The scenarios also go into the Scenario Walkthrough, and the rows into the Testing Strategy's "Port parity" (F10).
Listed changes are "expected to differ" rows in the check list and in the acceptance run.

## Changes asked for during the run

For an app already saved (for a new app, a change goes into the design as F19 says, listed with its own "expected to
differ" row). F43 point 10, D-90:

1. Say first which a request is: a **port defect** (it restores how the live app, or the source, behaved: fixed in
   the run, never logged) or **something new**.
2. For something new, say, in exactly these words, in its own message the user sees before the choice control asks
   (D-110):

   "Adding this to the port's release means one release instead of two, but the port is then never checked on its own against the live app. The preview runs on sample data, so anything the port breaks with real data (permissions, data access, real records) shows up mixed with your change, and if any check fails, everything is rolled back together, the working parts included. Logging it for after the port means two releases, but each is checked on its own, and a failure points to one cause."

3. Then the choice control, carrying only the options: 'Log it for after the port' (recommended) and 'Add it to this
   release', with the free-text answer (for example 'log all the rest').
4. 'Add it to this release', by timing: before the design set is approved, the change joins the port as a listed
   change; after the approval and before the upload, first say that the design set is reopened, then list it the same
   way and run the design gate and the preview approval again; once the upload has started, only 'Log it for after
   the port' is offered.
5. 'Log it for after the port': run, as F27 says,
   `python3 <skill>/scripts/issues.py add --file <docset>/pivotly-open-issues.md --class amend --source port-log --title "<the change>"`,
   and the analysis's §9 lists its id.
6. Once the port's acceptance run passes, the logged items start the next amend (F19); the tracker travels in the
   kit, so a later session starts from them.

## Approval

The analysis, the answers, the plan and the check list are part of the design set, delivered with it
(`check_docset.py <docset> --port`, so `00_SOURCE_ANALYSIS.md` is required and delivered first) and approved at the
design gate (F43 point 6, F11).

## The port at Step 5

After the approval (F43 point 7):

1. Copy the scaffold as `<app folder>` and install, as `frontend.md`, "Copying the scaffold: customized vs as
   shipped" says (F13).
2. Bring the source in by the plan: plumbing dropped for the scaffold's (bridge, config, API helpers); edges
   rewritten onto the helpers, keeping their exports; pure files copied word for word.
3. The source's layout as `src/shell/Shell.jsx` (F29).
4. `surface.json`, the `preview.js` samples, `pageFields.json` and the page registry written from the analysis and
   the live manifests.
5. Dependencies merged with the scaffold's under the version decision (D-29, D-103):

   | | `scripts`, `sideEffects` | `dependencies`, `devDependencies`, `engines` | `package-lock.json` |
   |---|---|---|---|
   | adapt the source to the scaffold's version | the scaffold's | the scaffold's | the scaffold's |
   | move to the source's version | the scaffold's | the source's versions of the libraries that differ | the source's (one without it runs `npm install` once and keeps the lockfile it writes) |

   The source's other dependencies are kept either way; name every difference, and ask before changing or dropping
   any entry of the source's. Then `npm install`, never before the merge (F13).

## `src/pivotly/ported.json`

Each file kept word for word whose code breaks a `verify` rule, and F44 point 7's `src/port/migrate.js`, is listed
(F43 point 7):

`{ "files": [{ "path", "sha256", "waive": [rule ids], "why" }] }`

| Waivable rule id | Covers |
|---|---|
| `data-layer` | the data-layer checks |
| `ui` | the UI checks |
| `storage` | direct storage use, and an IndexedDB name not made by `appDbName` only for F44's one-time move |
| `fetch` | only a call to the Pivotly API base: the entry's `why` names the call; a kept file calling another host is rewritten (D-128) |
| `request-path` | a request path outside `/v3/` |

- A waiver counts only for problems naming that file, and `verify` prints each as a warning.
- Never waived: clearing all storage, a key outside the app's prefix (P12, D-128), history routing (P13), F44's
  service-worker, Cache API and database-listing rules, and every other rule (the bridge, the baked values, the
  document tokens, the page registry …).
- `verify` fails when a kept file's SHA-256 no longer matches: rewrite it onto the helpers, or re-approve its waivers
  as a `decision`.
- A kept file that calls `fetch` directly bypasses the bridge, so the sample-data preview can make live calls: the
  analysis names it and the preview is checked for it.

## The library-version decision

Recorded in LLD-2, it settles the port only (F43 point 7, D-103). The lockfile the port keeps: the scaffold's after
adapting the source to the scaffold's version, the source's after moving to the source's version. A later refresh
(F19 step 0) whose `dependencies` or `devDependencies` differ from the scaffold's asks F19's package-set `decision`
with that answer shown as context, never applied silently.

## Proving it

At Step 7 and after (F43 point 8):

1. `verify` run as `frontend.md`, "Baking and `verify`", gives it, with `VERIFY_REQUIRE_BROWSER=1` and the baked
   values LLD-2 records; `check_surface.py`; the preview with the visual check (F34).
2. Every check-list row that can run now, run and recorded with what was observed (nothing recorded unobserved,
   F18); an "expected to differ" row passes when the change behaves as the user described it (D-90). A failing row
   is a defect, fixed before the upload or kept by the user's `decision`. Rows that need real data or the deployed
   Portal (call and storage parity on real records, the offline rows) run in the acceptance run.
3. **An app already saved:** keep the live app and page manifests (LLD-4's change log) and the old `v<N>/` folder's
   id; upload the port into a new `v<N>/` (F16); save the manifests the port needs, repoint and republish (F17, F18);
   run the acceptance run on it. If a row fails, repoint back to the old folder, restore the kept manifests and
   republish, then fix and try again (D-23). The app is live on the port only during that run.
4. **A new app:** saved and published at Step 9.

## After the port

- The app is scaffold-shaped: later changes are amends (F19); `00_SOURCE_ANALYSIS.md` stays in the design set and
  the kit, and a `ported.json` entry stays until its file is rewritten onto the helpers (F43 point 9).
- A kept file that breaks a security rule (`html-sink`, `code-eval`, `url-scheme`, `remote-code`) is rewritten during
  the port, never waived, and named in the analysis (D-103).
- At a later refresh the app's own `package-lock.json` is kept, unless F19's package-set decision (asked when its
  dependencies differ from the scaffold's) moves it to the new set (F19, F21, D-103).

## A source call outside the runtime surface

The study lists every call and storage write the runtime does not allow (a route `endpoints.md` lists under "Must not
call", another host, a Portal storage key) as a row of the analysis's §7, a Portal key also as a §4 row, "dropped"
(F43 point 11, D-128). Defaults:

| Found | Port default |
|---|---|
| A file-details read used only for logging (`GET /v3/files/{id}`, §13) | replaced: log the `fileId` and `downloadUrl` the app already has |
| A Portal storage key written or removed (§3.7: `persist:root`, a key starting `oidc.`, `login-trigger`, `logout-trigger`, `portal:signed-out`, `oauth-result`, or a Portal page's display-setting key), or another app's key | removed; a write of `logout-trigger` becomes a Sign out control only as the design gate's `decision`, through `signOutOfPortal()`, which clears the Portal's sign-in in every tab of this browser but does not end the identity-provider session (P12) |
| A call to a host other than the API base | moved server-side as F7 says for outside systems (D-117); data from a public outside system on demand or scheduled, the design gate's `decision` per feature (F7, Public reference data, D-131) |
| Reading roles, the users of a role or a user group's members | the design gate's `decision` (F7, People pickers and team directories, D-130, D-241): the members of the user group that holds the role, read through `listUserGroupMembers` (the default), or dropping the feature; the source's own reads replaced; the administrator puts the `app` role on that user group, takes `role.list` / `user_role.list` off the `app` role and puts `group.list` / `user_group.list` on the services role (D-303), in ADMIN_SETUP and the Still-to-do list, closed as a `confirm` row |
| Removing a record attachment | `removeAttachment` (F20, D-129) |

A `fetch` waiver's `why` names a call to the Pivotly API; a kept file calling another host is rewritten. The
storage-key rule is never waived (P12).

## Port notes

- A report the source only downloads as a PDF stays a download-only view (a feature choice, default keep; F30).
- Report parameters the source computes in the browser stay in a kept pure file, recorded in the Technical Design's
  Exceptions, and the check list runs each report on the largest real record (a too-large run fails with
  `EXE.CONTEXT_SIZE_EXCEEDED`; the limit is a deployment setting, `report.md` §6.9, §7; F43).
- A whole-domain read is judged per read (rows now and expected growth): small reference data is kept with
  `// pivotly-datalayer-exception:` naming each domain the file reads whole and its size (the pragma covers its whole
  file, so a read that isn't small reference data sits in another file); anything else is paged or moved to a data
  view.
- An API base the source picks from the hostname is plumbing, replaced by the env files and
  `src/pivotly/environments.json` (P17, D-128).
