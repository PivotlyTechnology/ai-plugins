---
name: build-native-app
description: "Designs, builds, uploads, publishes and amends Pivotly native apps: an app manifest with its app pages plus one built index.html, made from a description, a Claude Design handoff, a source .zip or a ready-made index.html. Form and extended apps are not native: they belong to manage-app / manage-app-page. Use it whenever someone says build a native app, make a Pivotly app that tracks orders, add a page to app X, update the live app, publish my app, turn this design into a Pivotly app, upload my index.html as an app, I lost the app's source, the app says Access denied, or the app shows Unknown error."
category: core
---

```skill
category: core
```

# Build native apps

## What this skill does

A native app is a manifest (`app_type: native`) plus one built `index.html` over published config items (F1).
This skill designs it, builds it, uploads the file, saves and publishes the app and its pages, and amends it
later. It never writes a config item itself: every config-item write goes through its owning skill (F2).
Instructions name capabilities (deliver a file, ask a constrained-choice question, reach a local folder), not
one host's tool names (F23).

## Safety and gates

- **One approval per write**, through the owning skill's review card, which shows the complete args (D-07, F3,
  K-04). Never chain calls on one yes; unknown values are asked before the card (F3).
- **No approval for local work and reads:** design documents, source, builds, previews and reads need none
  (F3).
- **Separate stops:** the design gate (F11), the preview gate (F13) and every save, publish and upload (F3,
  F18). Never advance a stage unasked: saving never publishes, and publishing the app does not publish its pages
  (`app.md` §9.1, F18).
- **On a no, nothing is sent:** ask what to change. "Save all" means walking the items one by one, announcing
  each (F3).
- **A rejected write is never retried automatically:** show every error with a proposed fix and a fresh card
  (F17, D-03).
- A declined call is never skipped: it blocks every step that needs it until it is made, the design no longer needs it, or (in index.html mode) the user accepts that a call the file makes while running fails (F26, D-31). A no that drops or changes something the approved design needs is a design change (F19; in index.html mode before the app is first saved, `references/intake.md`, D-40).

## Hand-offs

| Goes to | What |
|---|---|
| `manage-domain` | creating, extending and publishing domains (F2) |
| `manage-data-view` | data views for aggregations, groupings, counts and charts (F2) |
| `manage-picklist` | picklists, and resolving each dynamic picklist once its source is published (F2, F14) |
| `manage-script` | scripts: create, enable, publish; `write-script` for the Python inside a script (F2) |
| `manage-app` / `manage-app-page` | the app and page manifests: save, update, publish, resolve; form and extended apps (F2) |
| `manage-files` | every files call (F2, D-08) |
| `transact-core-data` | only the record checks of the acceptance run, reads only (F18); the preview's sample data stays in `preview.js` and is never written as records (F13) |
| this skill | the design set, the frontend, the build, the upload flow, the folders' ownership tag (`references/folders.md`), the manifests' content |
| no skill | role and claim grants (a Pivotly administrator); workflows, prompts, processes and file sets: existing only, confirmed by the user (F2, F7) |

## Pipeline

1. **Intake:** five fields; the local working directory, settled before the first local write (F24); storage
   location; folder (F4, F5, F24). Stops for each answer. → read `references/intake.md`, `references/folders.md`
2. **Capability selection** (F9). No stop. → read `references/selection-and-gaps.md`
3. **Read definitions; gap analysis; reuse matching** (F7, F8). Stops for each reuse decision. → read
   `references/selection-and-gaps.md` (and `references/baked-values.md` for a multi-tenant domain)
4. **The 14-document design set,** with the API base read from `pivotly_server_info` (or asked) and recorded
   with its source in LLD-2 (P1), and the per-tenant-roles question asked once while LLD-2's baked values are
   written (P3); close-out; consistency check; delivery; approval (F10, F11, F12, P3). Stops for the API base
   when it must be asked (P1); the per-tenant-roles question, unless a multi-tenant domain already chose every
   call at Step 3 (P3); receipt, then approval. → read `references/design-gate.md`,
   `references/baked-values.md` (and `references/runtime-contract.md` for LLD-2, `references/endpoints.md` for
   LLD-3)
5. **Frontend from the scaffold; interactive preview on sample data** (F13, F20). Stops for the preview
   approval (5a). → read `references/frontend.md`, `references/baked-values.md`, `references/data-layer.md`,
   `references/endpoints.md`, `references/runtime-contract.md`
6. **Phase 0:** missing, unpublished or to-be-extended items (F14), in dependency order, through their skills.
   Stops for each save and each publish (F3). → read `references/selection-and-gaps.md`
7. **Final build with the baked values; `npm run verify`; `check_surface.py`** (F15). No stop. → read
   `references/frontend.md`, `references/baked-values.md`, `references/runtime-contract.md`
8. **Upload** the file (`dist/index.html`, or in index.html mode the user's file) into a new `v<N>/` folder
   (F16): inline at most 5,242,880 bytes, the manual step up to 52,428,800, above that stop before any files
   call (in index.html mode already caught when the file was supplied, F26); landing check; on a pass, record the
   `v<N>/` folder's id in LLD-4 (or the intake record); in the build modes, then pack the app kit and have the
   user upload it into the same `v<N>/`, with its landing check (F16, D-42). Stops for the `v<N>/` folder
   creation, the upload (or the manual step) and the kit's manual upload (F3). → read `references/upload.md`,
   `references/folders.md`
9. **Manifests:** compose, check, save pages then the app; then hand over the F22 copies (F6, F17, F22). Stops
   for each save; in the build modes, the kit's replacement after a rejected save (D-44) (F3). → read
   `references/publish.md`
10. **Publish pages then the app; verify with resolve; acceptance run** (index.html mode: the intake record's
    pages and actions, then the record again, D-37); offer the write-back (F18, F25). Stops for each publish
    (F3). → read `references/publish.md`, `references/troubleshooting.md`

**Index.html mode** (`references/intake.md`, `references/selection-and-gaps.md`) skips Step 4's documents, Step
5's preview and Step 7's build (the file is used as is, so there is no preview approval); it writes the intake
record instead, from Step 1 (F21, F26). Step 2 does not apply: the file is fixed, so F9 is neither applied nor
waived; what the file calls is checked at Step 3. It keeps Steps 1 and 3 (at Step 1 the file is measured and the
app slug it sends is settled before the folder step, F4, F26; at Step 3 a multi-tenant domain is a check on what
the file sends, never a tenant to bake, F7), runs Step 6 straight after Step 3 as the F26 fixes, and keeps Steps
8–10 (Step 10's acceptance run checks the intake record's pages and actions, and the record is given again with
its results). A corrected file replaces the old one only after it is read again as at Step 1 and the Step 3
checks run on it. Until the app is first saved, the file is never changed and no change restarts at Step 1: a
change the file must reflect needs a new file from the user, read as that corrected file; a metadata-only change
is an edit of the intake record's "1. App" and "4. Items the file uses", with the slug check rerun on a changed
slug (P16), the Step 3 checks on what changed and the Phase-0 plan updated; an edit the file does not support is
flagged by those checks as a mismatch: a new file, or the edit undone (D-40). Step 9 composes the manifests from
the intake record (F17) and starts only when no intake-record item is `[to-confirm]`, every Phase-0 plan line is
checked, each declined fix has the user's decision and no page's or the app's data source is still missing or
unpublished (F14, D-25, D-31). Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the step under way) and follows `amend.md` (F19), except in index.html mode before the app is first saved, where it follows F26 (`intake.md`, D-40); once the app is saved, F19 and F28 apply.

## Amending

Any change or bug report, at any stage, re-enters Step 4 first (before Step 4 has first run, it is taken into the step under way), as a delta (except in index.html mode before the app is first saved: then the file is never changed, and a new file or an edit of the intake record is made as `references/intake.md` says, F26, D-40); there is no fast path.

- Every troubleshooting fix that changes the app runs as an amend: a package fix is the short amend (D-23), in
  exactly its four kinds: repointing `path`, an `entry_file` correction, the same verified build into a new `v<N>/`, or a `runtime_services.data` correction. Publishing an unchanged item is a publish-only fix, not
  an amend (D-28).
- For a saved app, read it first and hand off anything not native (F19, K-06).
- First restore the design set and source if they are not in the working folder: the kit in the live app's
  folder, else the user's copies (D-42).
- When the live app differs from the restored copies (it was changed outside the skill), each change is shown
  to the user and joins the amend's batch, through its design phase, with the live value as the target, never
  taken in directly (F19, D-48).
- An app without them (built from a supplied `index.html` with no design set yet, or its copies lost) follows
  `references/update-without-source.md` instead: a change that needs no new file is made there with the same
  calls, without markers, and only a change to its behaviour takes one of its four paths (F28, D-35, D-36).

→ read `references/amend.md`

## Files in this skill

- `scaffold/`: the React + Vite + Mantine project every generated app is copied from (F13, F15). In
  `<app folder>`: `npm install`; `VERIFY_REQUIRE_BROWSER=1 npm run verify` with the baked values LLD-2 records
  (the full command, with its tenant variables, is in `references/frontend.md`, "Baking and `verify`");
  `python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …`.
- `skeletons/`: the 14 design documents, the intake record, the deck outlines and the issue taxonomy (F10).
- `scripts/`: run with `python3`, by full path, from the working folder that holds the docset and the app source
  (F27):
  - `check_docset.py`, the design-set files to deliver: `python3 <skill>/scripts/check_docset.py <docset>`
  - `issues.py`, the tracker: `python3 <skill>/scripts/issues.py <command> …` (with
    `--file <docset>/pivotly-open-issues.md` when `<docset>` is not the working folder)
  - `check_delta.py`, the amend markers and the delta check: `python3 <skill>/scripts/check_delta.py --start <docset>`,
    then in F19's order `python3 <skill>/scripts/check_delta.py --close-batch <docset>`;
    `python3 <skill>/scripts/check_delta.py <docset> --src <src>` or
    `python3 <skill>/scripts/check_delta.py <docset> --no-code-change "<reason>"`;
    `python3 <skill>/scripts/check_delta.py --preview-approved <docset>`;
    `python3 <skill>/scripts/check_delta.py --republish-gate <docset>`
  - `kit.py`, packing, verifying and unpacking the app kit (D-42):
    `python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>`;
    `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>`;
    `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>`
  - `check_surface.py` (in `scaffold/scripts/`), the manifests against `surface.json`: run in `<app folder>` as
    given under `scaffold/`.

## User phrasing → step

| User says | Go to |
|---|---|
| "build a native app", "make a Pivotly app that tracks orders" | Step 1 → `references/intake.md` |
| "turn this design into a Pivotly app", "here's my source zip" | Step 1, field 2 (build mode) → `references/intake.md`, `references/frontend.md` |
| "upload my index.html as an app" | Step 1, index.html mode → `references/intake.md` |
| "use the orders domain", "can we reuse this picklist?" | Step 3 → `references/selection-and-gaps.md` |
| "show me the design", "I approve the design" | Step 4 → `references/design-gate.md` |
| "let me try it first" | Step 5 → `references/frontend.md` |
| "upload it", "it's uploaded" | Step 8 → `references/upload.md` |
| "save the app", "publish my app" | Steps 9–10 → `references/publish.md` |
| "add a page to app X", "update the live app", "change the menu" | Amending → `references/amend.md` |
| "here's a corrected file", or any other change, while an index.html-mode app is not saved yet | Index.html mode, before the app is saved → `references/intake.md`, "The intake record, the file's size and the slug it sends (index.html mode)" (F26, D-40) |
| "update the app built from my index.html", "I lost the source", "here's a corrected file" for an app already saved | Amending → `references/update-without-source.md` (F28, D-31) |
| "the app shows Unknown error", "the app says Access denied", "it shows sample data" | `references/troubleshooting.md` |

## Pitfalls

1. The injected `apiBaseUrl` is `/api/v3` with no host: unusable; bake the absolute base (§2.2).
2. `runtime_package.path` is the `v<N>/` folder's UUID, never a folder path: anything else fails with 500 (§6.5, P14).
3. No relative URL resolves in the `blob:` frame: one self-contained file, absolute API URLs (§2.3).
4. `alert`, `confirm`, `prompt` and `print` are blocked in the frame (§6.4).
5. Publishing the app does not publish its pages: pages first (`app.md` §9.1, F18).
6. A published app stays served after it is disabled or deleted; only removing access stops users (§6.5).
7. The entry file is read live on every load: never replace it in place (§6.5).
8. A slug over 100 characters never opens (§3.7, P16).
9. Repeating a start call is a second run: no start has an idempotency key (§6.6).
10. An unpublished item is not usable: it counts as missing (F7).
