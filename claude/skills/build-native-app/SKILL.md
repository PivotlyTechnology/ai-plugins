---
name: build-native-app
description: Designs, builds, uploads, publishes, amends and fixes Pivotly native apps, each an app manifest with its app pages plus one built index.html, made from a description, a Claude Design handoff, a source .zip or a ready-made index.html, with every config item the app needs brought to a published state through that item's own skill. Form and extended apps are not native and belong to manage-app / manage-app-page. Use it whenever someone wants a native app or one of its app pages built, changed, uploaded, published, amended or fixed, even without naming Pivotly, e.g. "build a native app", "make a Pivotly app that tracks orders", "add a page to app X", "update the live app", "upload my index.html as an app", "I lost the app's source", "the app shows Unknown error", "the app says Access denied".
category: core
---

```skill
category: core
```

## What this skill does

A native app is a manifest plus one built `index.html` over published config items: `app_type` is always `native`; `package_type` is `react_vite` for a generated or source build and `plain_html` for an uploaded `index.html`; `entry_file` is `index.html`; `system` defaults to `core` (F1). This skill designs the app, builds it, uploads its file, saves and publishes its manifests, and amends it later (F1, F19). It never writes a config item itself: every config-item write goes through that item's skill (see "Hand-offs" below), and it authors no config-item internals (F1, F2). Form and extended apps are not native: they belong to `manage-app` / `manage-app-page` (F1).

**Host-neutral (F23).** The skill names capabilities (deliver files, ask a constrained-choice question, reach a local folder), never one host's tool names; a host's tool names appear as examples only. Whether the host has a capability is checked, never assumed (D-69): "A capability counts as available when a tool for it is loaded or listed to be loaded (a deferred tool): load it before deciding. A fallback is used only when no listed tool offers the capability, or its call fails; the message then names the capability that was looked for and why the fallback was used." This holds for every capability the skill relies on (F23, D-69):

| Capability | What it serves |
|---|---|
| Widget | the folder picker (F5); the Review card (F3) |
| Constrained-choice control | fixed-answer stops (F37) |
| Form | the intake fields (F4) |
| Receiving a file | a chat attachment or a local path (F4, D-87) |
| File delivery | the design set and other files handed to the user (F11) |
| pptx build | decks 03 and 06 (F12) |
| Browser | the acceptance run (F18) |
| File transfer | a shell that runs its command and reaches the server (F16, F19, F28) |

## Safety and gates

- **One approval per write (F3, D-07, K-04).** Each write is one call with its own yes, on the owning skill's Review card. Before the first write that goes through a skill, load that skill (`manage-files` for folders and uploads, `manage-app` / `manage-app-page` for saves and publishes, the item's own `manage-*` skill in Phase 0 (`manage-event-rule` for an event rule, `manage-workflow` for a workflow, `manage-prompt` for a prompt, `manage-connection` to read a connection), `manage-report` for reports) and render every card for it as its render procedure says: "Every write is shown on the owning skill's Review card, rendered as that skill's render procedure says; Markdown is the fallback only when the card cannot be rendered, and a write is never shown as a JSON block in chat." The card's JSON panel holds the complete args (complete `cfg_data`; for an upload, `request_upload`'s args with the file's size and SHA-256, never its content, F16); its visible part carries this skill's notes for that call (the folder's ownership tag `info.native_app` and the heads-up on a top-level create, F5; the target `v<N>/` folder, F16).
- **Separate stops (F3, F10, F11, F13).** The design gate, the preview gate and every save, publish and upload are each their own stop. Never advance a stage unasked: saving never publishes, and publishing the app does not publish its pages (`app.md` §9.1, F18).
- **Never chain calls on one yes (F3).** A yes covers that one call; "save all" means walking the items one by one, announcing each. The transfer upload is one write: its one yes covers its command, `commit_upload` and its retries, and a re-request of a link that expired unused (F16, D-75); that card never shows the file's content, the command, a header or a token (F3). The only exception is a confirmed "Save and publish all" run (F38, see "Running a plan: one at a time or all" below).
- **No approval needed (F3, F16)** for local work (design documents, source, builds, previews) or for reads (listings, conflict checks).
- **Around the card (F3).** Unknown values are asked before the card. On a no, nothing is sent: ask what to change; a corrected call gets a fresh card and its own yes.
- **Rejected writes (F17, D-03).** A rejected write is never retried automatically: show every error with a proposed fix and a fresh card.
- **Every waiting message ends with Next (F37, D-65).** Its **Next** block has two lines: **Reply:** what to answer, the recommended option first; **Then:** what happens next. It never adds a second question (F4, F37).
- **Fixed answers through the choice control (F37, D-67).** A stop with a few fixed answers is asked through the host's constrained-choice control when it has one: the options in the **Reply:** line's words, the recommended one first and marked as recommended; a single answer given its other case ('approve' → 'Approve' and 'Change something'); the free-text answer for anything else; the **Then:** line in the question; everything the choice depends on shown in full first, in a message the user sees (on a host that shows only a summary of the text written between tool calls, through its message-to-user capability), never only inside the control. Never through it: a Review card, the folder picker, or an open answer (field 1, or a field with nothing derived to confirm). A field presented for confirmation is asked through it, with 'Confirm', 'One at a time' when open items come with it, else 'Change something'.
- **Lists with defaults (F37).** One block per item, never one paragraph: a bold title, then **Found:**, **Default:** and, when there is one, **Other option:**, each on its own line.
- **Declined calls and design changes.** A declined call is never skipped: it blocks every step that needs it until it is made, the design no longer needs it, or (in index.html mode) the user accepts that a call the file makes while running fails (F26, D-31). A no that drops or changes something the approved design needs is a design change (F19; in index.html mode before the app is first saved, `references/intake.md`, D-40).

### Running a plan: one at a time or all

Phase 0 (F14) and Step 9 (F17, F18) each start, once their plan is shown, with one choice through the host's choice control (F37, F38): "One at a time" (recommended), each call with its own Review card and yes as F3 says, or "Save and publish all", every call in the plan run after one confirmation. At Step 9 the plan lists the saves of the pages, then the app, and, for "Save and publish all" only, their publishes, pages before the app; with "One at a time", Step 9's saves and Step 10's publishes stay separate stops (F38, D-68).

- **Confirmation (F38).** "Save and publish all" is confirmed in its own turn, which shows the whole plan (order, type, slug, action; the arguments are those of the approved design documents) and ends with exactly this note: "**Before I run them all:** each item goes live when it is published, and an update to an existing item changes it for everything that already uses it. Nothing is rolled back: if a call fails, the items before it stay saved or published. I stop at any error I can't resolve and ask you how to go on." Its options are "Confirm, save and publish all" and "Back" (back to the choice).
- **What it replaces (F38).** "The user's confirmation of the plan is the yes for each call it lists, with its exact arguments. This replaces the owning skill's one-yes-per-call rule and its Review card for those calls only: the run shows one progress table instead. Anything not in the plan, or changed from it, needs its own yes, on its own card."
- **Progress table (F38, D-68).** Each call is listed as it finishes, sent in batches rather than one message per call, with #, type, slug, action and result (saved; published, with its publication id; failed; fixed and retried once).
- **Still through the owning skills (F38).** Their payload rules and `validate_schema` before each save apply; their Review cards are not rendered in the run. Each call's result is read as its owning skill says before the next call runs (a domain publish's outcome is in its publication record); a failure there is an error.
- **One retry (F38).** An error with exactly one correct fix that does not change the approved design (a value format the reference names, a missing value the design documents give) is fixed: the fix logged in the tracker, the documents updated where they hold that value, and that one call retried once with the fixed arguments, which the confirmation covers.
- **What stops the run (F38).** Any other error, a failed retry, a permission refusal (F5, F18) or a slug refused as taken (P16): show the error, every item already saved or published, and the proposed fixes, and wait for the user's choice (a fix that changes the design goes through F19 first). Once it is resolved, ask again: "Continue all" (from the failed call, confirmed again with the note) or "One at a time".
- **Resuming (F38).** A run resumed after a stop on an error, or after the session was interrupted or compacted, first reads each plan item's live state through its owning skill, marks what is already saved or published, shows the remaining plan and asks the choice again ("Continue all", confirmed with the note, or "One at a time"); a finished call is never run again.
- **index.html mode and amends (F38, F26).** The same choice applies to the Phase-0 fixes the user accepted and to Step 9; an amend that reaches Phase 0 or Step 9 gets it too.
- **After a run at Step 9 (F38, F18).** F18's checks follow (the resolves, then the acceptance run), and a manifest corrected during the run is still followed by the kit packed again (F16, D-44) before F22's copies.

## Hand-offs

| Skill | What goes there |
|---|---|
| `manage-domain` | domains: read at the gap analysis (F7), created, extended and published in Phase 0 (F2, F14) |
| `manage-data-view` | data views, read (F7), authored when none fits and published in Phase 0 (F2, F9, F14) |
| `manage-picklist` | picklists, read (F7), created and published (F2); each dynamic picklist is also resolved once its source is published (F14) |
| `manage-script` | scripts: read, given their code, published, scheduled (F7, F14 step 4a); the Python inside a script goes to `write-script` (F2) |
| `manage-report` | the reports the pages preview or download (F30) |
| `manage-workflow` | workflows read, created, updated and published, never run (F2, F7, F14) |
| `manage-prompt` | prompts read and created, never invoked (F2, F7, F14) |
| `manage-app` | the app manifest: its slug check, save, publish and resolve; the manifest rules live there (F2, F18, P16) |
| `manage-app-page` | each page manifest: its slug check, save, publish and resolve; the manifest rules live there (F2, F18, P16) |
| `manage-files` | every files call (storage locations, folder listing, item reads, breadcrumb, create folder, conflicts, upload, download); the folders' ownership tag stays with this skill's rules in `folders.md` (D-08) |
| `transact-core-data` | only the record checks of the acceptance run (F18); the preview's sample data stays in `preview.js` and is never written as records (F13) |
| `manage-event-rule` | event rules created and published in Phase 0 (F14 step 4a) |
| `manage-connection` | read only: the connections a script uses (F7) |
| `manage-functional-area` | areas listed, created and published at Step 3 (F42) |
| `manage-roles-permissions`, `manage-data-access-control` | read only, and the Portal steps for the administrator file (F39, F40); `list_my_claims` also as F42's permission hint |
| This skill keeps | what to send and when (F2): intake, the design set, the scaffold source, the build and preview, the folder and upload plan, the manifests' content, the acceptance run and the closing summary (F4, F10, F13, F16, F17, F18, F39) |
| No skill owns | role and claim grants (`app.resolve`, `app.access`, `app.view`, `<page_slug>.view`, action claims, `report.run`, the files permissions, the `read` grant on "Report Outputs"): a Pivotly administrator, never granted or worked around here (F2); processes (behind `pe_action`) and file sets: existing ones only, each confirmed by the user (F2, F7) |

## Pipeline

**Step 1 — Intake (F4, F5, F24).** Five fields, in order and one per turn (name and purpose, build mode, pages, data, other details); the build mode is one of generate, Claude Design handoff, source `.zip` or `index.html` used as is (F4, F21). In an upload mode, the file is requested in its own message, never through a form, and brought in from a Pivotly folder when the chat refuses it (F4, D-87). The local working directory is settled before the first local write (F24); then the storage location and the folder (F5). Stops for: each answer. → read `references/intake.md` and `references/folders.md`

**Step 1b — Port study (F43).** Only for a source `.zip` that isn't scaffold-shaped (its risk warning and choice already given at intake, F4, or in an amend at F19 step 0): the study (`00_SOURCE_ANALYSIS.md`); what the user can prepare; the questions, the library-version decision and the feature choices; the check list from the baseline (F43). Stops for: the library-version decision, and each question and feature choice. → read `references/port.md` (and `references/offline.md` when the source has offline features, F44)

**Step 2 — Capability selection (F9).** Aggregations, groupings, counts and charts become a published data view, constrained choices a picklist, new entities or stored fields a domain; a trivial exception only under TD § Exceptions (F9). Stops for: no stop. → read `references/selection-and-gaps.md`

**Step 3 — Definitions, gaps, reuse, area (F7, F8, F42).** Read the definitions; the gap analysis (only active items count; unpublished counts as missing, F7); what each script reads (settings, secrets, connections, F7); reuse matching (a similar name makes a candidate, never a decision, F8); the app's Functional Area (F42). Stops for: the reuse summary ('apply all', 'all new' or 'one at a time'), then each candidate when one at a time; the Functional Area choice, and each area save and publish (F42). → read `references/selection-and-gaps.md` and `references/functional-area.md` (and `references/baked-values.md` for a multi-tenant domain, P3; `references/offline.md` when offline comes up, F44)

**Step 4 — Design gate (F10–F12, F32, F33, F40, F44, P3).** The 14-document design set, written before any code (F10), with who uses the app, the roles and the data access per role (F40), the offline level (F44), the tenant when one is baked (P3, as `baked-values.md` says) and the API base read from `pivotly_server_info` (or asked) and recorded with its source in LLD-2 (P1); decks 03 and 06 (F12). In handoff mode, the "Handoff files" table and the design fidelity map in the Technical Design's §4, with `check_handoff.py` passing with `--pending` before delivery and without it at the review (F32, F33). Then close-out; consistency check; delivery; the design decisions, a review and the set presented again (F11); approval. Stops for: the API base when it must be asked (P1); receipt; the design decisions and, in handoff mode, the differences from the design (one at a time or apply all); approval of the reviewed set, presented again (F11). → read `references/design-gate.md` and `references/baked-values.md` (and `references/runtime-contract.md` for LLD-2, `references/endpoints.md` for LLD-3; `references/offline.md` when offline comes up, F44)

**Step 5 — Frontend and preview (F13, F20, F29, F30, F31, F34, F35, F36).** The frontend from the scaffold, with the layout its build mode gives (F29), detail pages (F31), the design's look (F35) and lazy selects (F36), each page over the data layer (F20) and any report preview or download (F30); in handoff mode the visual check (F34); an interactive preview on sample data (F13). Stops for: the preview approval (5a, F13). → read `references/frontend.md`, `references/baked-values.md`, `references/data-layer.md`, `references/endpoints.md` and `references/runtime-contract.md` (and `references/port.md` in a port)

**Step 6 — Phase 0 (F14).** The missing, unpublished or to-be-extended items (F14), in dependency order, through their skills, with the schedules and event rules LLD-1 records (F14 step 4a). Stops for: F38's choice (one at a time, or create and publish all with its confirmation); with one at a time, each save and each publish (F3, one approval per call); a stop on an error (F38). → read `references/selection-and-gaps.md`

**Step 7 — Build and verify (F15, F33).** The final build with the baked values; `npm run verify`; `check_surface.py`; in handoff mode `check_handoff.py` with `--surface` and `--design` (F15, F33). Stops for: no stop. → read `references/frontend.md`, `references/baked-values.md` and `references/runtime-contract.md` (and `references/port.md` in a port)

**Step 8 — Upload (F16).** Upload the file (`dist/index.html`, or in index.html mode the user's file) into a new `v<N>/` folder (F16): through `manage-files`' transfer upload, or the manual step when the transfer is refused or not possible (D-75), up to 52,428,800 bytes; above that, stop before any files call (in index.html mode already caught when the file was supplied, F26). Then the landing check; on a pass, record the `v<N>/` folder's id in LLD-4 (or the intake record). The app kit comes later, after the Step 9 saves and publishes (F16, D-81). Stops for: the `v<N>/` folder creation, the upload (or the manual step), and "Try a new link" or "Upload by hand" after a failed transfer (F3, one approval per call). → read `references/upload.md` and `references/folders.md` (and `references/port.md` in a port)

**Step 9 — Manifests (F6, F17).** Compose the manifests, with `runtime_package.path` set to the `v<N>/` folder's id (F6), check them, then save the pages and then the app (F17); with "Save and publish all" (F38) the run also publishes them, pages before the app. Stops for: F38's choice; with one at a time, each save (F3, one approval per call); with all, its confirmation and a stop on an error (F38). → read `references/publish.md` (and `references/port.md` in a port)

**Step 10 — Publish and accept (F18, F25, F39).** Publish the pages, then the app (already done by a "Save and publish all" run, F38). In the build modes, then the app kit, the last upload: pack, upload into the live `v<N>/`, its landing check (F16, D-81); in index.html mode the record kit, after the acceptance run (F16, D-91). Hand over the F22 copies; verify with resolve; the acceptance run (index.html mode: the intake record's pages and actions, then the record again, D-37) (F18); F39's closing summary of what is still to do, and the wait for it when the user chooses; offer the write-back (F25). Stops for: each publish (none after a "Save and publish all" run) (F3, one approval per call; F38); the kit's removal step when an old kit is there, the kit's upload (or its manual step); the closing summary's choice ("Wait and check" or "Finish now", F39). → read `references/publish.md` and `references/troubleshooting.md` (and `references/port.md` in a port)

**Index.html mode (F21, F26).** It skips Step 4's documents, Step 5's preview and Step 7's build: the file is used as is, so there is no preview approval, and the intake record is written instead, from Step 1 (F26). Step 2 does not apply: the file is fixed, so F9 is neither applied nor waived, and what the file calls is checked at Step 3 (F21, F26). Steps 1 and 3 stay: at Step 1 the file is measured and the app slug it sends is settled before the folder step (F4, F26); at Step 3 a multi-tenant domain is a check on what the file sends, never a tenant to bake (F7). Step 6 runs straight after Step 3 as the F26 fixes (F14), and Steps 8–10 stay; Step 10's acceptance run checks the intake record's pages and actions, and the record is given again with its results (F18, F22, D-37). A corrected file replaces the old one only after it is read again as at Step 1 and the Step 3 checks run on it (F26). Until the app is first saved, the file is never changed and no change restarts at Step 1: a change the file must reflect needs a new file from the user, read as that corrected file; a metadata-only change is an edit of the intake record's "1. App" and "4. Items the file uses", with the slug check rerun on a changed slug (P16), the Step 3 checks on what changed and the Phase-0 plan updated; an edit the file does not support is flagged by those checks as a mismatch, answered by a new file or by undoing the edit (D-40). Step 9 composes the manifests from the intake record (F17) and starts only when no intake-record item is `[to-confirm]`, every Phase-0 plan line is checked, each declined fix has the user's decision, and no page's or the app's data source is still missing or unpublished (F14, F26, D-25, D-31). → read `references/intake.md`, "The intake record, the file's size and the slug it sends (index.html mode)". Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the step under way) and follows `amend.md` (F19; during a port of an app already saved, a request is first sorted and offered as F43 point 10 says, `port.md`), except in index.html mode before the app is first saved, where it follows F26 (`intake.md`, D-40); once the app is saved, F19 and F28 apply.

## Amending

Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the step under way), as a delta (except in index.html mode before the app is first saved: then the file is never changed, and a new file or an edit of the intake record is made as `references/intake.md` says, F26, D-40); there is no fast path.

- **Troubleshooting fixes (F19, D-23, D-28).** Every troubleshooting fix that changes the app runs as an amend. A package fix is the short amend (D-23), of exactly these kinds: repointing `path`, an `entry_file` correction, the same verified build into a new `v<N>/`, or a `runtime_services.data` correction. Publishing an unchanged item is a publish-only fix, not an amend (D-28).
- **A saved app is read first (F19, K-06).** Read it through `manage-app`; hand off anything not native to `manage-app` / `manage-app-page` (F1).
- **Restore first (D-42).** If the design set and the source are not in the working folder, restore them first: the kit in the live app's folder, else the user's copies.
- **Changes made outside the skill (F19, D-48).** When the live app differs from the restored copies, each change is shown to the user and joins the amend's batch, through its design phase, with the live value as the target; it is never taken in directly.
- **No design set or source (F28, D-35, D-36).** An app without them (built from a supplied `index.html` with no design set yet, or whose copies are lost) follows `references/update-without-source.md` instead: a change that needs no new file is made there with the same calls, without markers, and only a change to its behaviour takes one of its four paths (D-36).

The amend's steps in order, the delta markers, the restore and each fix's kind are in the amend reference (F19). → read `references/amend.md`

## Files in this skill

- **`scaffold/`** — the React/Vite app every build mode that builds code starts from, copied into `<app folder>` (F13, F15); it ships `scaffold/scripts/check_surface.py` and the `verify` checks (F15).
- **`scripts/`** — run from the local working folder with `python3`, each by its full path (F27): `check_docset.py` lists the design-set files to deliver (with `--port`, the Source Analysis too, F43); `issues.py` keeps the tracker; `check_delta.py` keeps the amend markers and runs the delta check (F19); `kit.py` packs, verifies and unpacks the app kit (D-42); `check_handoff.py` checks the handoff files and the design fidelity map (F33). Shipped in `scaffold/scripts/` and run from `<app folder>`, `check_surface.py` checks the manifests against `surface.json` (F15).
- **`skeletons/`** — the templates for the design documents and decks, the intake record, the Source Analysis, the closing summary and the administrator file, and the tracker's issue taxonomy (F10, F12, F26, F39, F43).

Commands, as F27 gives them (`<skill>` is this skill's folder, `<docset>` the folder holding the design set and `pivotly-open-issues.md`, `<app folder>` the scaffold copy, `<src>` is `<app folder>/src`):

| Runs from | Command |
|---|---|
| `<app folder>` | `VERIFY_REQUIRE_BROWSER=1 npm run verify`, with the baked values LLD-2 records; the full command, with its tenant variables, is in `frontend.md`, "Baking and `verify`" (F15) |
| `<app folder>` | `python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …` (F15, F27) |
| working folder | `python3 <skill>/scripts/check_docset.py <docset>` (F27) |
| working folder | `python3 <skill>/scripts/issues.py <command> …`, with `--file <docset>/pivotly-open-issues.md` when `<docset>` is not the working folder (F27) |
| working folder | in F19's order: `python3 <skill>/scripts/check_delta.py --start <docset>`; `python3 <skill>/scripts/check_delta.py --close-batch <docset>`; `python3 <skill>/scripts/check_delta.py <docset> --src <src>` or `python3 <skill>/scripts/check_delta.py <docset> --no-code-change "<reason>"`; `python3 <skill>/scripts/check_delta.py --preview-approved <docset>`; `python3 <skill>/scripts/check_delta.py --republish-gate <docset>` (F19) |
| working folder | `python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>` (D-42) |
| working folder | `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>` (D-42) |
| working folder | `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>` (D-42) |
| working folder | index.html mode, the record kit (D-91): `python3 <skill>/scripts/kit.py pack-record 00_INTAKE_RECORD.md --slug <app_slug> --folder-id <v<N>/ folder id>` |
| working folder | handoff mode: `python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder>`, at Step 7 with `--surface <app folder>/src/pivotly/surface.json --design <app folder>/src/pivotly/design.json` (F33) |

## User phrasing → step

| User says | Go to |
|---|---|
| "build a native app", "make a Pivotly app that tracks orders", "turn this design into a Pivotly app", "upload my index.html as an app" | Step 1 → `references/intake.md` (F4, F21) |
| "here's a corrected file", or any other change, while an index.html-mode app is not saved yet | Index.html mode, before the app is saved → `references/intake.md`, "The intake record, the file's size and the slug it sends (index.html mode)" (F26, D-40) |
| "update the app built from my index.html", "I lost the source", "here's a corrected file" for an app already saved | Amending → `references/update-without-source.md` (F28, D-31) |
| "show the sales report on a page", "let users download the report as PDF" | before Step 4 has first run: Steps 3–5 → `references/selection-and-gaps.md`, `references/design-gate.md`, `references/data-layer.md`, "Reports"; once Step 4 has started or the app is saved: Amending → `references/amend.md` (F19, F30) |
| "here's my app's source", "continue my app from its code", "port this project" | Step 1b → `references/port.md` when it isn't scaffold-shaped, else the source `.zip` refresh in `references/frontend.md` (F21, F43) |
| "make it work offline", "users have no signal", "keep edits made offline" | `references/offline.md` (F44) |
| "add a page to app X", "change the orders page", "update the live app" | before Step 4 has first run: the step under way; once Step 4 has started or the app is saved: Amending → `references/amend.md` (F19) |
| "put the app in the sales functional area", "which area is this app in?" | before Step 4 has first run: Step 3 → `references/functional-area.md`; once Step 4 has started or the app is saved: Amending → `references/amend.md` (F19, F42) |
| "save all", "save and publish all", "continue all" | "Running a plan: one at a time or all" above (F3, F38) |
| "publish my app", "is the app live?" | Step 10 → `references/publish.md` (F18) |
| "I've granted the roles", "what's still to do?" | Step 10, the closing summary → `references/publish.md` (F39) |
| "the app shows Unknown error", "the app says Access denied" | `references/troubleshooting.md`; a fix that changes the app → Amending → `references/amend.md` (F19) |

## Pitfalls

1. **The injected `apiBaseUrl` is unusable:** it is always `/api/v3`, a relative path that fails in the app's `blob:` document; bake the absolute base from `pivotly_server_info` (§6.1, §2.1, §2.3, P1).
2. **A folder path in `runtime_package.path`:** it must be the `v<N>/` folder's UUID; a non-UUID fails the entry page with 500, another folder's id with 404 `Entry file not found` (§2.2, P14, F6).
3. **Relative URLs in the frame:** nothing resolves relative to a `blob:` URL, so every request is absolute and every resource inline, in one self-contained file (§2.3, §2.2).
4. **Blocked dialogs:** `alert`, `confirm`, `prompt` and `print` return without showing anything; confirm inside the app (§6.3, P9).
5. **Publish does not cascade to pages:** publishing the app does not publish its pages; publish the pages first (`app.md` §9.1, F18).
6. **A published app stays served after disable:** disabling or deleting the item does not deactivate its published record (§2.2).
7. **The entry file is read live:** the Portal looks it up in the folder on every load, sent `no-store`; only the Portal's stored copy, used when the API takes over 6 seconds, differs, so a new file always goes into a new `v<N>/` (§2.2, §3.7, P14).
8. **Slugs over 100 characters:** a longer app slug can never be opened, and a longer page slug can be saved but never read by slug, published or resolved (P16).
9. **Repeating a start call:** start calls are not idempotent (§10 intro table); read the job or run instead of retrying (P6).
10. **Unpublished items treated as usable:** unpublished counts as missing, and a disabled item is ignored (F7).
