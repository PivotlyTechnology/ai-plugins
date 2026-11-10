---
name: build-native-app
description: Designs, builds, uploads, publishes, amends and fixes Pivotly native apps, each an app manifest with its app pages plus one built index.html over published config items, made from a description, a Claude Design handoff, a source .zip or a ready-made index.html, with every config item the app needs brought to a published state through that item's own skill. Form and extended apps are not native and belong to manage-app / manage-app-page. Use it whenever someone wants a native app or one of its app pages designed, built, changed, uploaded, published, amended or fixed, even without naming Pivotly, e.g. "build a native app", "make a Pivotly app that tracks orders", "add a page to app X", "update the live app", "the app shows Unknown error", "the app says Access denied".
category: core
---

```skill
category: core
```

# Build native app

## What this skill does

A native app is a manifest plus one built `index.html` over published config items (F1): `app_type` is always `native`; `package_type` is `react_vite` for a generated or source build and `plain_html` for an uploaded `index.html`; `entry_file` is `index.html`; `system` defaults to `core` (F1). Form and extended apps go to `manage-app` / `manage-app-page` (F1).

This skill designs, builds, uploads and publishes a native app, and amends it later. It decides what to send and when; it never writes a config item itself: every write goes through that item's own skill, whose arguments are not restated here (F2). It authors no config-item internals (F1).

Host-neutral (F23): name capabilities (deliver files, ask a constrained-choice question, reach a local folder) rather than one host's tool names, which may appear as examples only. Whether the host has a capability is checked, never assumed (D-69):
A capability counts as available when a tool for it is loaded or listed to be loaded (a deferred tool): load it before deciding. A fallback is used only when no listed tool offers the capability, or its call fails; the message then names the capability that was looked for and why the fallback was used.
This holds for every capability the skill relies on: the widget (the folder picker, F5; the Review card, F3), the constrained-choice control (F37), a form (F4), receiving a file (a chat attachment or a local path, F4, D-87), file delivery (F11), the pptx build (F12), a browser (F18) and the file transfer (a shell that runs its command and reaches the server, F16, F19, F28).

## Safety and gates

- **One approval per write** (F3, K-04): each write is one call with its own yes, on the owning skill's Review card. Before the first write through a skill, load it (`manage-files` for folders and uploads; `manage-app` / `manage-app-page` for saves and publishes; in Phase 0 the item's own `manage-*` skill: `manage-event-rule` for an event rule, `manage-workflow` for a workflow, `manage-prompt` for a prompt, `manage-connection` to read a connection; `manage-report` for reports) and follow its Review card render procedure for every write through it (D-07):
  Every write is shown on the owning skill's Review card, rendered as that skill's render procedure says; Markdown is the fallback only when the card cannot be rendered, and a write is never shown as a JSON block in chat.
  The card carries what this skill adds: the complete args in its JSON panel (complete `cfg_data`; an upload's `request_upload` args with the file's size and SHA-256, never its content, F16) and, in its visible part, the notes the call needs (a folder's ownership tag `info.native_app` and the heads-up on a top-level create, F5; the target `v<N>/` folder, F16).
- **Separate stops:** the design gate (F11), the preview gate (F13) and every save, publish and upload (F18) are separate stops. Never advance a stage unasked: saving never publishes, and publishing the app does not publish its pages (`app.md` §9.1, F18).
- **Never chain calls on one yes** (F3): a yes, the card's button or a reply, covers that one call. The transfer upload is one write: its one yes covers its command, `commit_upload` and the commit's retries, and a re-request of a link that expired before its command ran (F16); that card never shows the file's content, the command, a header or a token (F3). "Save all" means walking the items one by one, announcing each (F3); the only exception is a "Save and publish all" run (see "Running a plan: one at a time or all" below).
- **No approval** for local work (design documents, source, builds, previews) or reads (F3).
- **Unknown values** are asked before the card. On a no, nothing is sent: ask what to change; a corrected call gets a fresh card and its own yes (F3).
- **A rejected write is never retried automatically:** show every error the tool returned with a proposed fix, correct the call and show a fresh card with a new yes (F17, D-03); a "Save and publish all" run's one retry is the only exception (F38).
- **Every message that waits for the user** (each stop, intake field, question and open item, F37, D-65) ends with F37's **Next** block: **Reply:** what to answer, the recommended option first; **Then:** what happens next. It never adds a second question.
- **Constrained choice** (F37, D-67): a stop with a few fixed answers is asked through the host's constrained-choice control when it has one: its options are the **Reply:** line's answers in its words, the recommended one first and marked as recommended, each with a one-line description; a single fixed answer gets its other case as a second option ('approve' → 'Approve' and 'Change something'); the host's free-text answer covers anything else; the question ends with the **Then:** line, with the **Reply:** line left out of the message. Everything the choice depends on is shown in full first, in a message the user sees (on a host that shows only a summary of the text written between tool calls, through its message-to-user capability), never only inside the control. Without such a control the **Next** block is written in text. Never through the control: a Review card, the folder picker, or an open answer such as field 1 or a field with nothing derived to confirm. A field presented for confirmation is asked through it, with 'Confirm', 'One at a time' when open items come with it, else 'Change something'.
- **A list of items with defaults** is one block per item, never one paragraph: a bold, numbered title, then **Found:**, **Default:** and, only when there is a real alternative, **Other option:**, each on its own line (F37).

A declined call is never skipped: it blocks every step that needs it until it is made, the design no longer needs it, or (in index.html mode) the user accepts that a call the file makes while running fails (F26, D-31). A no that drops or changes something the approved design needs is a design change (F19; in index.html mode before the app is first saved, `references/intake.md`, D-40).

### Running a plan: one at a time or all

F38 (D-68). Phase 0 (F14) and Step 9 (F17, F18) each start, once their plan is shown, with one choice through the host's choice control (F37): "One at a time" (recommended), each call with its own Review card and yes as F3 says, or "Save and publish all", every call in the plan run after one confirmation. At Step 9 the plan lists the saves of the pages, then the app, and, for "Save and publish all" only, their publishes, pages before the app; with "One at a time", Step 9's saves and Step 10's publishes stay separate stops.

1. **Confirmation.** "Save and publish all" is confirmed in its own turn, which shows the whole plan (order, type, slug, action; the arguments are those of the approved design documents) and ends with exactly this note: "**Before I run them all:** each item goes live when it is published, and an update to an existing item changes it for everything that already uses it. Nothing is rolled back: if a call fails, the items before it stay saved or published. I stop at any error I can't resolve and ask you how to go on." Its options: "Confirm, save and publish all" and "Back" (back to the choice).
2. **The run.** In that run, in exactly these words: "The user's confirmation of the plan is the yes for each call it lists, with its exact arguments. This replaces the owning skill's one-yes-per-call rule and its Review card for those calls only: the run shows one progress table instead. Anything not in the plan, or changed from it, needs its own yes, on its own card." The calls still go through the owning skills (their payload rules and `validate_schema` before each save; their cards are not rendered), and each call's result is read as its owning skill says before the next call runs (a domain publish's outcome is in its publication record); a failure there is an error.
3. **Progress table** instead of the cards: each call as it finishes, sent in batches rather than one message per call, with #, type, slug, action and result (saved; published, with its publication id; failed; fixed and retried once).
4. **Errors.** An error with exactly one correct fix that does not change the approved design (a value format the reference names, a missing value the design documents give) is fixed: the fix logged in the tracker, the documents updated where they hold that value, and that one call retried once with the fixed arguments, which the confirmation covers. Any other error, a failed retry, a permission refusal (F5, F18) or a slug refused as taken (P16) stops the run: show the error, every item already saved or published and the proposed fixes, and wait for the user's choice (a fix that changes the design goes through F19 first). Once it is resolved, ask again: "Continue all" (from the failed call, confirmed again with the note) or "One at a time".
5. **Resuming** (after a stop on an error, or after the session was interrupted or compacted): first read each plan item's live state through its owning skill, mark what is already saved or published, show the remaining plan and ask the choice again ("Continue all", confirmed with the note, or "One at a time"); a finished call is never run again.
6. **Scope.** In index.html mode the same choice applies to the Phase-0 fixes the user accepted (F26) and to Step 9; an amend that reaches Phase 0 or Step 9 gets it too.
7. **After a run at Step 9**, F18's checks follow (the resolves, then the acceptance run as F18 says), and a manifest corrected during the run is still followed by the kit packed again (F16, D-44) before F22's copies.

## Hand-offs

| Skill | What goes there |
|---|---|
| `manage-domain` | Domains: read at the gap analysis, created, updated and published in Phase 0 (F2, F7, F14) |
| `manage-data-view` | Data views, likewise (F2, F7, F14) |
| `manage-picklist` | Picklists, likewise; it also resolves each dynamic picklist once its source is published (F14) |
| `manage-script` | Scripts (code, publish, schedules, F14 step 4a); the Python inside a script is `write-script`'s (F2) |
| `manage-report` | The reports the pages preview or download (F30) |
| `manage-workflow` | Workflows read, created, updated and published, never run (F2, F7, F14) |
| `manage-prompt` | Prompts read and created, never invoked (F2, F7, F14) |
| `manage-app` / `manage-app-page` | The app and page manifests: read, saved, published and resolved; their manifest rules live there, never restated (F2, F17, F18) |
| `manage-files` | Every files call: storage locations, folder listing, item reads, breadcrumb, create folder, conflicts, upload, download (the folders' ownership tag stays with this skill's rules in `folders.md`, D-08) |
| `transact-core-data` | Only the record checks of the acceptance run, as reads (F18); the preview's sample data stays in `preview.js` and is never written as records (F13) |
| `manage-event-rule` | Event rules created and published in Phase 0 (F14 step 4a) |
| `manage-connection` | Read only: the connections a script uses (F7) |
| `manage-functional-area` | Areas listed, created and published at Step 3 (F42) |
| `admin-roles-permissions`, `admin-data-access-control` | Read only, and the Portal steps for the administrator file (F39, F40); `list_my_claims` also as F42's permission hint |
| This skill | Intake, the design set, the scaffold source, the build and `verify`, the folder and upload decisions, the manifests' content and order, the kit and the acceptance run (F2) |
| No skill | Role and claim grants: a Pivotly administrator; processes and file sets: existing ones only, each confirmed by the user, never authored or published here (F2, F7) |

## Pipeline

**Step 1 · Intake** (F4, F5, F24). Five fields, one field per turn, field 2 (the build mode) always asked; in an upload mode the file, requested in its own message, never through a form, and brought in from a Pivotly folder when the chat refuses it (F4, D-87); the local working directory, settled before the first local write (F24); the storage location and the folder, for a new app (F5). Stop: each answer. → read `references/intake.md`, `references/folders.md`

**Step 1b · Port** (F43). Only for a source `.zip` that isn't scaffold-shaped (its risk warning and choice already given at intake, F4, or in an amend at F19 step 0): the study (`00_SOURCE_ANALYSIS.md`); what the user can prepare; the questions, the library-version decision and the feature choices; the check list from the baseline. Stops: the library-version decision; each question and feature choice. → read `references/port.md` (and `references/offline.md` when the source has offline features, F44)

**Step 2 · Capability selection** (F9). Aggregations to a published data view, constrained choices to a picklist, new entities to a domain; exceptions only under TD § Exceptions. This step has no stop. → read `references/selection-and-gaps.md`

**Step 3 · Definitions and gaps** (F7, F8, F42). Read definitions (active items only); gap analysis; what each script reads (settings, secrets, connections, F7); reuse matching (F8); the app's Functional Area (F42); in the build modes a domain with `multi_tenant: true` is raised as a `decision` and the one tenant this build serves is asked (F7, P3). Stops: the reuse summary ('apply all', 'all new' or 'one at a time'), then each candidate when one at a time; the Functional Area choice, and each area save and publish (F42). → read `references/selection-and-gaps.md`, `references/functional-area.md` (and `references/baked-values.md` for a multi-tenant domain; `references/offline.md` when offline comes up, F44)

**Step 4 · Design gate** (F10–F12, F32, F33, F40, F44, P3). The 14-document design set, with who uses the app, the roles and the data access per role (F40), with the API base read from `pivotly_server_info` (or asked) and recorded with its source in LLD-2 (P1), and for a multi-tenant domain the one tenant LLD-2 records (P3; `baked-values.md`, "The tenant"); the offline level when offline comes up (F44); in handoff mode the "Handoff files" table and the design fidelity map in the Technical Design's §4, with `check_handoff.py` passing with `--pending` before delivery and without it at the review (F32, F33); close-out (F10); consistency check; delivery; the design decisions, a review and the set presented again (F11); approval. Stops: the API base when it must be asked (P1); receipt; the design decisions and, in handoff mode, the differences from the design (one at a time or apply all); approval of the reviewed set, presented again. → read `references/design-gate.md`, `references/baked-values.md` (and `references/runtime-contract.md` for LLD-2, `references/endpoints.md` for LLD-3; `references/offline.md` when offline comes up, F44)

**Step 5 · Frontend and preview** (F13, F20, F29, F30, F31, F34, F35, F36). Frontend from the scaffold (pages and data layer, F20; reports, F30), with the layout its build mode gives (F29), detail pages (F31), the design's look (F35) and lazy selects (F36); in handoff mode the visual check (F34); interactive preview on sample data (F13). Stop: preview approval (5a). → read `references/frontend.md`, `references/baked-values.md`, `references/data-layer.md`, `references/endpoints.md`, `references/runtime-contract.md` (and `references/port.md` in a port)

**Step 6 · Phase 0** (F14, F38). Missing, unpublished or to-be-extended items (F14), in dependency order, through their skills, with the schedules and event rules LLD-1 records (F14 step 4a). Stops: F38's choice (one at a time, or create and publish all with its confirmation); with one at a time, each save and each publish, one approval per call (F3); a stop on an error. → read `references/selection-and-gaps.md`

**Step 7 · Build and verify** (F15, F33). Final build with the baked values; `npm run verify`; `check_surface.py`; in handoff mode `check_handoff.py` with `--surface` and `--design` (F33); a non-zero exit from `verify` or `check_surface.py` blocks the upload (F15). This step has no stop. → read `references/frontend.md`, `references/baked-values.md`, `references/runtime-contract.md` (and `references/port.md` in a port)

**Step 8 · Upload** (F16). Upload the file (`dist/index.html`, or in index.html mode the user's file) into a new `v<N>/` folder (F16): through `manage-files`' transfer upload, or the manual step when the transfer is refused or not possible (D-75), up to 52,428,800 bytes, above that stop before any files call (in index.html mode already caught when the file was supplied, F26); landing check; on a pass, record the `v<N>/` folder's id in LLD-4 (or the intake record); the app kit comes later, after the Step 9 saves and publishes (F16, D-81). Stops, one approval per call (F3): the `v<N>/` folder creation, the upload (or the manual step), "Try a new link" or "Upload by hand" after a failed transfer. → read `references/upload.md`, `references/folders.md` (and `references/port.md` in a port)

**Step 9 · Manifests** (F6, F17, F38). Compose, check (`validate_schema` on `config-item_app` / `config-item_app-page` when the live tool lists it, else a self-check, and either way this skill's own rules, F17), save pages then the app, with `runtime_package.path` the `v<N>/` folder's id (F6); with "Save and publish all" (F38) also publish them, pages before the app. Stops: F38's choice; with one at a time, each save, one approval per call (F3); with all, its confirmation and a stop on an error. → read `references/publish.md` (and `references/port.md` in a port)

**Step 10 · Publish, kit, acceptance** (F18, F25, F38, F39). Publish pages then the app (already done by a "Save and publish all" run, F38); in the build modes, then the app kit, the last upload: pack, upload into the live `v<N>/`, its landing check (F16, D-81); in index.html mode the record kit, after the acceptance run (F16, D-91); hand over the F22 copies; verify with resolve; acceptance run (index.html mode: the intake record's pages and actions, then the record again, D-37); F39's closing summary of what is still to do, and the wait for it when the user chooses; offer the write-back (F25). Stops, one approval per call (F3): each publish (none after a "Save and publish all" run); the kit's removal step when an old kit is there, the kit's upload (or its manual step); the closing summary's choice ("Wait and check" or "Finish now"). → read `references/publish.md`, `references/troubleshooting.md` (and `references/port.md` in a port)

**Index.html mode** (F4, F7, F9, F14, F17, F21, F26, P16, D-25, D-31, D-40). It skips Step 4's documents, Step 5's preview and Step 7's build (the file is used as is, so there is no preview approval) and writes the intake record instead, from Step 1 (F26); Step 2 does not apply: the file is fixed, so F9 is neither applied nor waived, and what the file calls is checked at Step 3 (F21, F26). It keeps Steps 1 and 3 (at Step 1 the file is measured and the app slug it sends is settled before the folder step, F4, F26; at Step 3 a multi-tenant domain is a check on what the file sends, never a tenant to bake, F7), runs Step 6 straight after Step 3 as the F26 fixes, and keeps Steps 8–10 (Step 10's acceptance run checks the intake record's pages and actions, and the record is given again with its results, F18, F22, D-37). A corrected file replaces the old one only after it is read again as at Step 1 and the Step 3 checks run on it (F26). Until the app is first saved, the file is never changed and no change restarts at Step 1: a change the file must reflect needs a new file from the user, read as that corrected file; a metadata-only change is an edit of the intake record's "1. App" and "4. Items the file uses", with the slug check rerun on a changed slug (P16), the Step 3 checks on what changed and the Phase-0 plan updated; an edit the file does not support is flagged by those checks as a mismatch: a new file, or the edit undone (D-40). Phase 0 gates Step 9 (F14, F21): Step 9 composes the manifests from the intake record (F17) and starts only when no intake-record item is `[to-confirm]`, every Phase-0 plan line is checked, each declined fix has the user's decision and no page's or the app's data source is still missing or unpublished (F14, F26, D-25, D-31). Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the step under way) and follows `amend.md` (F19; during a port of an app already saved, a request is first sorted and offered as F43 point 10 says, `port.md`), except in index.html mode before the app is first saved, where it follows F26 (`intake.md`, D-40); once the app is saved, F19 and F28 apply.

## Amending

Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the step under way), as a delta (except in index.html mode before the app is first saved: then the file is never changed, and a new file or an edit of the intake record is made as `references/intake.md` says, F26, D-40); there is no fast path.

- Every troubleshooting fix that changes the app runs as an amend (F19, K-06): a package fix as the short amend (D-23), one of exactly these four kinds: repointing `path`, an `entry_file` correction, the same verified build into a new `v<N>/`, or a `runtime_services.data` correction. Publishing an unchanged item is a publish-only fix, not an amend (D-28).
- For a saved app, read it first through `manage-app` and hand off anything not native (`app_type` other than `native`, F1, F19).
- First restore the design set (and, once Step 5 has started, the source) if they are not in the working folder, or not current (F19 step 0; for a saved app, before asking what to change, and current only when LLD-4's latest "Uploaded files" line names the live `runtime_package.path`): the kit in the live app's folder, else the user's copies (D-42), never rewritten from memory.
- When the live app differs from the restored copies (it was changed outside the skill), each change is shown to the user and joins the amend's batch, through its design phase, with the live value as the target, never taken in directly (F19, D-48).
- An app without them (built from a supplied `index.html` with no design set yet, or its copies lost) follows `references/update-without-source.md` instead: a change that needs no new file is made there with the same calls, without markers, and only a change to its behaviour takes one of its four paths (F28, D-35, D-36).

In order, each step named by its command (F19): restore and compare, `check_delta.py --start`, gather changes until the end signal, `--close-batch`, the delta with `<docset> --src <src>` (or `--no-code-change`), the preview and `--preview-approved`, the build and a new `v<N>/` when the amend needs them; for a live app `--republish-gate` passes before the app manifest is updated and republished, then the acceptance run; the tracking item closed, and the fresh kit last (F16, D-44). → read `references/amend.md`

## Files in this skill

- `scaffold/`: the app template copied as `<app folder>` at Step 5 (bridge, API helpers, layout, stock components, `scripts/verify.mjs`, `scripts/check_surface.py`; F13, F15).
- `skeletons/`: every template: the design-set documents (Technical Design, Scenario Walkthrough, Functional Design, Functional Walkthrough, LLD-0 Keystone, LLD-1 to LLD-4, Implementation Checklist, App Maintainer Guide, Testing Strategy), the intake record (`INTAKE_RECORD-skeleton.md`), the Source Analysis (`SOURCE_ANALYSIS-skeleton.md`), the Still-to-do message (`STILL_TO_DO-skeleton.md`), the administrator file (`ADMIN_SETUP-skeleton.md`), the deck templates (`presentation-skeletons.md`) and the issue taxonomy (`issue-taxonomy.md`).
- `scripts/`: `check_docset.py` the design-set files to deliver (with `--port`, the Source Analysis too, F43); `issues.py` the tracker; `check_delta.py` the amend markers and the delta check; `kit.py` packing, verifying and unpacking the app kit; `check_handoff.py` the handoff files and the design fidelity map; and, shipped in `scaffold/scripts/` and run from `<app folder>`, `check_surface.py` the manifests against `surface.json`.

Every Python script runs with `python3`; the `scripts/` ones run from the local working directory, called by full path, and every path they take must be inside it (exit 2 otherwise: move the file or change folder, never work around the check, F27). `<skill>` is this skill's folder (the one holding `SKILL.md`), `<docset>` the folder holding the design set and `pivotly-open-issues.md`, `<app folder>` the scaffold copy (`kit.py`'s `--src`, never `<src>`), `<src>` is `<app folder>/src` (F27).

| Runs from | Command (F27) |
|---|---|
| `<app folder>` | `VERIFY_REQUIRE_BROWSER=1 npm run verify` with the baked values LLD-2 records; the full command, with its tenant variables, is in `frontend.md`, "Baking and `verify`" (F15) |
| `<app folder>` | `python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …` (F15) |
| working folder | `python3 <skill>/scripts/check_docset.py <docset>` (with `--port` in a port, F43) |
| working folder | `python3 <skill>/scripts/issues.py <command> …` (with `--file <docset>/pivotly-open-issues.md` when `<docset>` is not the working folder) |
| working folder | In F19's order: `python3 <skill>/scripts/check_delta.py --start <docset>`; `python3 <skill>/scripts/check_delta.py --close-batch <docset>`; `python3 <skill>/scripts/check_delta.py <docset> --src <src>` or `python3 <skill>/scripts/check_delta.py <docset> --no-code-change "<reason>"`; `python3 <skill>/scripts/check_delta.py --preview-approved <docset>`; `python3 <skill>/scripts/check_delta.py --republish-gate <docset>` (F19) |
| working folder | `python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>` (F16, D-42) |
| working folder | `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>`; `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>` (F19, D-42) |
| working folder | In index.html mode: `python3 <skill>/scripts/kit.py pack-record 00_INTAKE_RECORD.md --slug <app_slug> --folder-id <v<N>/ folder id>` (the record kit, D-91) |
| working folder | In handoff mode: `python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder>` (`--pending` before delivery; at Step 7 with `--surface <app folder>/src/pivotly/surface.json --design <app folder>/src/pivotly/design.json`, F33) |

## User phrasing → step

| User says | Go to |
|---|---|
| "build a native app", "make a Pivotly app that tracks orders" | Step 1 → `references/intake.md` (F4) |
| "upload my index.html as an app", "build from this .zip" | Step 1 → `references/intake.md`, the build mode still asked as field 2 (F4) |
| "here's a corrected file", or any other change, while an index.html-mode app is not saved yet | Index.html mode, before the app is saved → `references/intake.md`, "The intake record, the file's size and the slug it sends (index.html mode)" (F26, D-40) |
| "update the app built from my index.html", "I lost the source", "here's a corrected file" for an app already saved | Amending → `references/update-without-source.md` (F28, D-31) |
| "show the sales report on a page", "let users download the report as PDF" | before Step 4 has first run: Steps 3–5 → `references/selection-and-gaps.md`, `references/design-gate.md`, `references/data-layer.md`, "Reports"; once Step 4 has started or the app is saved: Amending → `references/amend.md` (F19, F30) |
| "add a page to app X", "update the live app", "change this field" | before Step 4 has first run: into the step under way; once Step 4 has started or the app is saved: Amending → `references/amend.md` (F19) |
| "the app shows Access denied", "the app doesn't open", "the app shows Unknown error" | `references/troubleshooting.md`, and a fix that changes the app → Amending → `references/amend.md` (F19) |
| "here's my app's source", "continue my app from its code", "port this project" | Step 1b → `references/port.md` when it isn't scaffold-shaped, else the source `.zip` refresh in `references/frontend.md` (F21, F43) |
| "make it work offline", "users have no signal", "keep edits made offline" | `references/offline.md` (F44); once Step 4 has started or the app is saved: Amending → `references/amend.md` (F19) |
| "save everything at once", "publish them all" | `SKILL.md`, "Running a plan: one at a time or all" (F38) |
| "publish the app", "is it live?" | Step 10 → `references/publish.md` (F18) |
| "what's still to do?", "I've granted the roles" | Step 10 → `references/publish.md`, "Still to do" (F39) |

## Pitfalls

1. **Injected `apiBaseUrl` unusable:** it is the fixed literal `/api/v3`, with no host, and does not resolve in the `blob:` frame; requests use the baked API base (§2.1, §6.1, P1).
2. **A folder path in `runtime_package.path`:** it is the `v<N>/` folder's UUID; a value that is not a UUID fails the entry route with 500, another folder's id with 404 `Entry file not found` (§2.2, P14).
3. **Relative URLs in the frame:** the app document's address is a `blob:` URL, so relative and root-relative URLs do not resolve; ship one self-contained file (§2.3, P14).
4. **Blocked dialogs:** `alert`, `confirm`, `prompt` and `print` are blocked in the frame (no `allow-modals`); use in-app dialogs (§6.3).
5. **Publish not cascading to pages:** publishing a native app does not publish its pages; publish each page, then the app (`app.md` §9.1, F18).
6. **A published app staying served after disable:** `enabled: false` leaves the published record serving; nothing takes it offline except deleting its authoring item (§2.2).
7. **The entry file read live:** the Portal looks it up in the folder on every load; the Portal's stored copy is served only when the network fails or the API takes over 6000 ms (§3.7), and a file replaced under the same name is served at once (§2.2), so a new file always goes into a new `v<N>/` (P14).
8. **Slugs over 100 characters:** an app slug over 100 characters can never be opened, and such a page slug can be saved but never read by slug, published or resolved; app and page slugs match `^[a-z][a-z0-9_-]{0,99}$` (P16, §2.2).
9. **Repeating a start call:** a start call is not idempotent (§10 intro table); never repeat one to retry: read its job or run instead (P6).
10. **Unpublished items treated as usable:** only active items count, each published (a script also not blank; a prompt, which has no publication step, once it exists); unpublished counts as missing, and a disabled item is ignored (F7).
