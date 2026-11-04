# Porting a source that isn't scaffold-shaped (Step 1b, Steps 5 and 7 of a port)

## When a source is ported

A source `.zip` is scaffold-shaped when it holds all of `src/pivotly/bridge.js`, `src/pivotly/preview.js`,
`src/pivotly/surface.json`, `scripts/verify.mjs` and `scripts/check_surface.py`; it is then refreshed, as
`frontend.md`, "The four build modes" says (F21, D-27). A source that lacks any of them is ported (F43, D-66),
for a new app or in an amend: F28 path 2 (`update-without-source.md`), or a source restored at F19 step 0
(`amend.md`). Its warning and choice come at intake (see "The warning and the choice" below); the rest runs
right after intake, as Step 1b, before Step 2 (F43).

## The warning and the choice

Given at intake, right after the source is read at field 2 and before the storage and folder steps (F4, F43);
in an amend, right after the source is read at F19 step 0. Say, in exactly these words:

Moving this app onto the plugin's structure rewires how it connects to Pivotly, loads data and stores things in the browser, while keeping its screens and logic. The risk is in behaviour nobody wrote down: a rule hidden in the code, a default, a date or number format, an offline or retry behaviour. That's why I'll first study the code, ask you about what it can't tell me, and build a check list from the current app before changing anything. For an app that's already live, the ported version is live only while the final checks run, and if one fails the old version is put back at once.

Then one choice through the host's choice control (F37):

| Option | What follows (F43 point 1) |
|---|---|
| 'Port' (recommended) | the study, at Step 1b |
| 'Change and build it yourself' | the user edits and builds the code; this skill checks, uploads and publishes the file: F28 path 1, or, for a new app, field 2 answered again with index.html mode, F26's Step 1 checks running on the file it builds |
| 'Rebuild with it as a reference' | generate mode: the source's logic read and listed for the user to confirm, as F28 path 4 does; for an app already saved, keeping the live manifests' slugs, pages, claims, data sources and actions, as F28 path 3 does |

Inside an amend (F19 step 0) the port is its own cycle, before the change: Step 1b, the full design gate,
Steps 5–10; the amend then starts from the ported, accepted app (F43).

## The study and the Source Analysis

Read every file of the source, dependencies' code excepted. Secret files (`.env*`, `.npmrc`, keys) are named
but never read, quoted or copied; `node_modules`, `.git` and `dist` are skipped. For an app already saved,
also read its live app and page manifests and the items they name (F7, F43 point 2).

Then, before any question, write `00_SOURCE_ANALYSIS.md` in `<docset>` from
`skeletons/SOURCE_ANALYSIS-skeleton.md`; it comes first in the design set (F10). Its sections (F43 point 2):

| Section | What it holds |
|---|---|
| 1. The source and its stack | each library's source and scaffold versions, same major or not; the library-version decision |
| 2. Start-up and the Portal connection | the handshake, the token, the API base, the headers, each against P1–P5 |
| 3. Platform calls | every call, matched to the manifests and each item's published state, with the scaffold helper replacing it |
| 4. Browser storage | every key, database and store, its purpose and what happens to it; offline features with F44's defaults |
| 5. Screens and navigation | each screen, how it is reached, its live page, its layout and look |
| 6. Logic inventory | validation, calculations, defaults, formats, time zones, sorting, empty and error states, retries, idempotency, each with its check |
| 7. Rule deviations | every deviation from P1–P16 and the `verify` rules, classed **replace** (plumbing the scaffold provides), **keep word for word** (the file kept, the rule it is excused from named) or **feature choice** (behaviour the user decides) |
| 8. Feature choices | one block per feature choice, with its **Answer:** line |
| 9. What the user told us | what they can prepare, the **Received:** line, the questions' table, the listed changes, the items logged for after the port |
| 10. Port plan | every file classed **plumbing** (replaced by the scaffold), **edge** (rewritten onto the scaffold's helpers, keeping its exported names and signatures where it can) or **pure** (kept word for word), in the order of work; the `ported.json` rows |
| 11. Check list | the baseline and the rows; "After the port" filled at Steps 7–10 |
| 12. Change log | each change to the analysis, and why |

Each finding is marked read from the code, seen in the running app, or not determined; nothing undetermined
is assumed (F43 point 2).

## What the user can prepare

Shown once, in one message, all optional, each lowering the risk (F43 point 3): what the app is for and who
uses it; the README, developer notes and the git history; known quirks and what must not change; test
accounts or roles and sample records; screenshots or a screen recording of the main flows; requirement or
design documents (a Claude Design handoff included); the environment it runs against and whether it is in
use. What arrives is read and recorded on the analysis's §9 **Received:** line.

## The source-version question

For an app already saved, this comes first (F43 point 4, D-90): one choice through the host's choice control
(F37), in exactly these words: Is this source what's live now, or does it include changes that aren't live yet?

| Answer | What it does |
|---|---|
| 'What's live' (recommended) | pure parity with the live app |
| 'It includes changes' | the user lists them; each is a listed change (see "The check list" below) |
| 'Not sure' | each difference the baseline shows becomes a `decision` before the design gate |

## The questions

Then only what the code cannot answer, one block per item (F37, F43 point 4): whether each unusual behaviour
found is intended; the behaviours users rely on most; known bugs (kept or fixed, each a `decision`); browser
data that must survive the switch (unsent work, settings); who uses the app and with which roles (F40).

Each answer is recorded where F43 point 4 says (D-88):

| Answer | Recorded in `00_SOURCE_ANALYSIS.md` |
|---|---|
| a question (the source-version one included) | its own row of §9's table: the question, the answer, its effect, the date |
| a feature choice | its block's **Answer:** line in §8 |
| what the user prepared | §9's **Received:** line |
| a part with nothing to record | "none", never the skeleton's placeholder |

Angle brackets an answer quotes go in a code span. `check_docset.py <docset> --port` (and `kit.py pack`, which
uses its checks) fails while §8 or §9 still holds a skeleton placeholder, a `<…>` outside a code span, naming
each one; the other sections are not checked, since §11's "After the port" is filled at Steps 7–10 (F43 point
6, D-88).

## The library-version stop

A library whose major version differs from the scaffold's (React, Mantine, Vite or another library both use)
is its own stop (F43 point 4). Say what each answer means, then wait for the user's decision:

- **Adapt the source to the scaffold's version:** risks its look and behaviour.
- **Move to the source's version:** changes what the scaffold's own files run on, so the build and `verify`'s render walk must pass on it.

## Feature choices

Each feature choice is one block (F37, F43 point 4): **Found:** what the code does and where; **Default:**
keep; **Other option:** align with the scaffold; the answer on the block's **Answer:** line in §8 (D-88).
Offline features take F44 point 7's blocks and defaults instead, and `offline.md` is read then (F44):

| Found in the source | Default (F44 point 7) |
|---|---|
| its own app-shell cache | replaced: the Portal keeps the shell |
| its own service worker or Cache API | removed, not a choice |
| a stored token | removed, not a choice; the port's first run deletes that stored copy, touching only that key |
| a data cache | kept as offline reading when it meets F44 points 3 and 4, else adapted to them |
| a write queue | kept as offline edits when it meets F44 points 3 and 5, else adapted |
| a database or key not named with the app's prefix | renamed, with a one-time move of the old data on the first run |

The move and the stored-token deletion are one new file, `src/port/migrate.js`, removed with its `ported.json`
entry at the first amend after the old data is gone; unsent edits in the source's queue are a check-list row:
sent before the switch, or carried over by the move (F44 point 7).

## The check list

Built before any change, from a baseline (F43 point 5):

- an app already saved: the live app (screenshots, its calls and their results on real data), by the user or through a browser tool signed in to the Portal (F3);
- a new app: the source as it runs (the user's own build, their screenshots or recording, or a local run on sample data).

Its row kinds: scenarios per screen; one check per logic item, with its expected result; call parity (the
same endpoints, parameters and payloads); storage parity (the same keys read and written, old data still
read); visual parity (each screen beside its baseline); each feature choice's check; each listed change (from
"The source-version question" or "Changes asked for during the run") as an "expected to differ" row, its
expected result as the user described it (D-90). The scenarios also go into the Scenario Walkthrough, and the
rows into the Testing Strategy's "Port parity" (F10). A listed change keeps its "expected to differ" row in
the acceptance run too (F43 point 8).

## Changes asked for during the run

For an app already saved (F43 point 10, D-90); for a new app, a change goes into the design as F19 says,
listed with its own "expected to differ" row.

1. First say which a request is: a **port defect** (it restores how the live app, or the source, behaved: fixed in the run, never logged) or **something new**.
2. For something new, say, in exactly these words: Adding this to the port's release means one release instead of two, but the port is then never checked on its own against the live app. The preview runs on sample data, so anything the port breaks with real data (permissions, data access, real records) shows up mixed with your change, and if any check fails, everything is rolled back together, the working parts included. Logging it for after the port means two releases, but each is checked on its own, and a failure points to one cause.
3. Then one choice through the host's choice control (F37): 'Log it for after the port' (recommended) and 'Add it to this release', with the free-text answer (for example 'log all the rest').

| Answer | When | What follows |
|---|---|---|
| 'Add it to this release' | before the design set is approved | the change joins the port as a listed change (see "The check list" above) |
| 'Add it to this release' | after the approval and before the upload | first say that the design set is reopened, then list it the same way and run the design gate and the preview approval again |
| — | once the upload has started | only 'Log it for after the port' is offered |
| 'Log it for after the port' | any time | `python3 <skill>/scripts/issues.py add --file <docset>/pivotly-open-issues.md --class amend --source port-log --title "<the change>"`, run from the working folder; it prints the new id, which the analysis's §9 lists |

Once the port's acceptance run passes, the logged items start the next amend (F19); the tracker travels in
the kit, so a later session starts from them (D-90).

## Approval

The analysis, the answers, the plan and the check list are part of the design set, delivered with it and
approved at the design gate (F11, F43 point 6; `design-gate.md`, "The delivery gate"). From the working
folder, `python3 <skill>/scripts/check_docset.py <docset> --port` requires `00_SOURCE_ANALYSIS.md`, lists it
first among the files to deliver, and fails on a placeholder left in its §8 or §9 (see "The questions"
above). An undetermined finding that matters is a `decision` (F43 point 6).

## The port at Step 5

After the approval (F43 point 7):

1. Copy the scaffold as `<app folder>` (F13; `frontend.md`, "Copying the scaffold: customized vs as shipped").
2. Bring the source in by the plan: its plumbing dropped for the scaffold's (bridge, config, API helpers); its edges rewritten onto the helpers, keeping their exports; its pure files copied word for word.
3. Its layout as `src/shell/Shell.jsx` (F29).
4. `surface.json`, the `preview.js` samples, `pageFields.json` and the page registry written from the analysis and the live manifests (F13).
5. Its other dependencies merged as a source `.zip`'s are (F21, D-29), under the library-version decision.

## `ported.json`

Each file kept word for word whose code breaks a `verify` rule is listed in `src/pivotly/ported.json`, and so
is F44 point 7's `src/port/migrate.js`, with `storage` waived and a `why` naming F44 point 7: the only listed
file not kept word for word (F43 point 7, D-98):

```json
{ "files": [{ "path": "<file kept word for word>", "sha256": "<its SHA-256>", "waive": ["<rule id>"], "why": "<the analysis row it answers>" }] }
```

- `verify` excuses only five rule ids, only for problems naming that file, and prints each as a warning: `data-layer`, `ui`, `storage` (direct use, and an IndexedDB name not made by `appDbName` only for F44's one-time move; never clearing all storage, P12), `fetch` and `request-path`.
- Never waivable: history routing (P13), F44's service-worker, Cache API and database-listing rules, and every other rule (the bridge, the baked values, the document tokens, the page registry …).
- `verify` fails when a kept file's SHA-256 no longer matches: rewrite the file onto the helpers, or have its waivers re-approved as a `decision`.
- A kept file that calls `fetch` directly bypasses the bridge, so the sample-data preview can make live calls: the analysis names it and the preview is checked for it.

## The library-version decision

The decision is recorded in LLD-2, so every later refresh of the source (F19 step 0) honours it instead of
asking again (F43 point 7).

## Proving it

At Step 7, in `<app folder>`: `VERIFY_REQUIRE_BROWSER=1 npm run verify` with the baked values LLD-2 records
(`baked-values.md`), which reads `ported.json`; `python3 scripts/check_surface.py src/pivotly/surface.json
manifests/app.json manifests/<page_slug>.json …` (F27); the preview with the visual check (F34); then every
check-list row that can run now, run and recorded with what was observed: nothing recorded unobserved (F18,
F43 point 8). Only rows that can run on the preview's sample data run here; rows that need real data or the
deployed Portal (call and storage parity on real records, F44 point 8's offline rows) run in the acceptance
run. An "expected to differ" row passes when the change behaves as the user described it (D-90). A failing
row is a defect, fixed before the upload or kept by the user's `decision`.

- **An app already saved:** keep the live app and page manifests (LLD-4's change log) and the old `v<N>/` folder's id; upload the port into a new `v<N>/` (F16); save the manifests the port needs, repoint and republish (F17, F18); then run the acceptance run on it. If a row fails, repoint back to the old folder, restore the kept manifests and republish, then fix and try again (D-23). The app is live on the port only during that run, as the warning says.
- **A new app:** saved and published as at Step 9.

## After the port

The app is scaffold-shaped: later changes are amends as usual (F19). `00_SOURCE_ANALYSIS.md` stays in the
design set and the kit, and a `ported.json` entry stays until its file is rewritten onto the helpers (F43
point 9).
