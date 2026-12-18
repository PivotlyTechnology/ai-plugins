# Intake (Step 1)

## The five fields and their order

Exactly five fields, in this order, one per turn; never add, merge or replace one (F4):

| # | Field | What it holds |
|---|---|---|
| 1 | Name and one-line purpose | Gives the `app-…` slug, checked as "The slug rule" says. Name only → ask the purpose; purpose only → propose a name. |
| 2 | Build mode | The only choice question, and always asked, even when a file came with the request. Since field 1 comes first, nothing about pages, data or scope is asked before it. |
| 3 | Pages | Per page: name and purpose (→ `apg-…` slug), route `path` (default `/{slug-without-prefix}`), menu `label`, `show_in_menu` (detail pages false), `display_order` (10, 20, 30 …), each asked with its default. |
| 4 | Data | The domains, views, picklists and file sets the app uses, and the targets of its actions (workflows, scripts, prompts, process actions); the page ↔ data links are derived and presented for confirmation. |
| 5 | Other details | Whatever else the app needs recorded (F4). |

In an upload mode, once the file is read, its pages and data are derived from it and presented for confirmation instead of asked, through the host's choice control as F37 says (D-67). Before leaving intake, confirm all five fields were captured in order (F4).

## The build modes and what each skips

The mode is the user's answer to field 2; the file's contents only check it (F21).

| Mode | What it skips |
|---|---|
| generate | Nothing: built from the scaffold; needs no file (F21). |
| Claude Design handoff | Nothing: built in the scaffold with the handoff's look and layout; its files are read as "A Claude Design handoff" says (F21, F32). |
| source `.zip`, scaffold-shaped | Nothing once refreshed. It is scaffold-shaped when it has all five of `src/pivotly/bridge.js`, `src/pivotly/preview.js`, `src/pivotly/surface.json`, `scripts/verify.mjs` and `scripts/check_surface.py` (F21, F43). |
| source `.zip`, any other | Nothing once ported. F43's warning and choice come right after it is read, given as `port.md`, "The warning and the choice" says (read it then), before the storage and folder steps (F4, F43); the port itself runs at Step 1b. 'Change and build it yourself' means answering field 2 again with index.html mode for a new app, F26's Step 1 checks running on the file it builds (F4). |
| `index.html` used as is | No edits and no baked values. Skips the design documents (the intake record replaces them, F26), the preview (Step 5) and the build (Step 7); Step 2 does not apply, since the file is fixed: F9 is neither applied nor waived. It keeps intake, gap analysis, manifests, upload, save and publish; Phase 0 gates Step 9 (F14, F21). |

- **Contents that contradict the mode:** a compiled `index.html` chosen as a handoff or a source `.zip`; a design export chosen as a source `.zip` or as `index.html` used as is; a buildable project chosen as a handoff. Say what the file holds and which mode fits it, and ask field 2 again before going on. A source `.zip` that isn't scaffold-shaped is no contradiction: it is ported (F4, F21, F43).
- **A file that does not arrive or cannot be read:** say so and ask for it again, naming the same ways ("Requesting the file", F4).

## Requesting the file

In an upload mode the file is requested right after field 2, in its own message (D-87). The request is not an intake field (F4). The file request is never a form or a choice control: those send text only.

1. **Name only the ways this host can take a file**, each checked as F23 says: attached to the next chat message; its local path, or the file placed in the working folder, when the host can reach the user's computer (F24); and the Pivotly route below when the host has a shell that runs the transfer's command and reaches the server.
2. **Text with no file** (a file name, "attached") is a file that did not arrive.
3. **Confirm it arrived, read it**, and derive pages and data from it for confirmation (F4, F37).
4. **Not arrived or unreadable:** say so and ask for it again, naming the same ways.
5. **The Pivotly route**, offered when the chat refused the attachment (or the file is too large for it), D-75:
   - the user uploads the file in the Portal's Files screen into any folder they can reach and gives its name;
   - the skill finds it through `manage-files` (a search by name; the user confirms the row when several match);
   - for a row `saved` in `fsl-local`, the skill downloads it with `request_download` into a new, empty folder inside the working folder, compares its SHA-256 with the one returned and reads it there; the download's steps and outcomes are those in `upload.md`, "The app kit";
   - say that the file stays in that Pivotly folder, visible to whoever can open it, until the user removes it.
6. **Without such a shell, or when that route fails:** ask for the file again, or offer to answer field 2 again (generate needs no file; fields 3 and 4 are then asked) (F4, D-87).

In index.html mode the file is measured, checked with `check_html.py` (D-103) and the slug it sends is read at this point too ("The intake record, the file's size and the slug it sends (index.html mode)").

## A Claude Design handoff

1. At Step 1, unpack the handoff and list every file (F32).
2. Read every file in full before any page is derived: a large file in chunks, every screenshot viewed, nothing sampled; each is recorded later in the Technical Design's §4.1 "Handoff files" table (F32).
3. Take the pages from the design's navigation: each menu item a menu page, a screen opened from inside another a detail page, and menus that differ by role each page's view claim per role. The README's screens table is a summary, never the page list (F32).
4. Present the pages for confirmation through the host's choice control as F37 says: 'Confirm' (recommended: accept what is shown and every default), 'One at a time' when open items come with it, else 'Change something', and the free-text answer for changes by item ('3: other option') or by table row ('row 2: path /board') (D-67). The table and the item blocks are shown in full first, never only inside the control (F37).
5. List the conflicts between its files (a screen the README lists and the design lacks) one block per item: a bold, numbered title, then **Found:**, **Default:** (the design source's version) and, only when there is a real alternative, **Other option:**, each on its own line; the build does not stop for them (F32, F37).

## One field per turn and the three tiers

The tier follows what the host offers; each asks only the current field, so one field per turn holds in all three (F4):

| Tier | When | How |
|---|---|---|
| 1 | The host has a form | One form per field, an input for each part of it (field 3: a row per page). A widget that can send the filled-in answers back as one message counts as a form (D-69). |
| 2 | No form | The current field as a plain question; field 2 through the host's constrained-choice tool. |
| 3 | Neither | The current field in prose; field 2 as a numbered list of the four modes. |

Say which tier is used and why a higher one was skipped, naming what was checked; a tool listed but not yet loaded counts as available (F23, D-69). A capability counts as available when a tool for it is loaded or listed to be loaded (a deferred tool): load it before deciding. A fallback is used only when no listed tool offers the capability, or its call fails; the message then names the capability that was looked for and why the fallback was used. A missing capability never stops intake (F4). Each field ends with F37's **Next** block; field 1 is always an open question, never asked through the choice control, as are fields 3 to 5 when nothing was derived to confirm (F37).

## Existing items found while field 4 is asked

Existing items read while field 4 is asked may be shown in that turn: active ones only, a disabled item never (F7, D-78). Show them only with the line that the reuse choice comes right after intake; nothing about them is asked there (F4, F8, D-67).

## What is derived, never asked

Only these three (F4):

- `app_type` (always `native`, F1);
- the permissions: `<page_slug>.view` as each page's required claim, and each action's claim on that action (F17);
- the runtime package (F6).

Route `path`, menu `label`, `show_in_menu` and `display_order` are not derived: they are parts of field 3, asked per page with their defaults.

## The slug rule

- **Pattern and length:** app and page slugs match `^[a-z][a-z0-9_-]{0,99}$`: the platform's pattern (`app.md` §6.1, `app-page.md` §6.1) held to 100 characters, stricter than the 128 that can be saved. A longer app slug can never be opened; a longer page slug can be saved but its page can never be read by slug, published or resolved (P16).
- **Unused:** a slug must be unused by any other config item of any type, disabled or deleted ones included (`app.md` §6.1, §8.4; `app-page.md` §6.1), so the app's own slugs differ from each other too (P16).
- **When:** each slug is checked when it is proposed (the app slug at field 1, or the file's when it replaces it, F26; page slugs at field 3), before anything is derived from it and before the folder step, whose ownership tag `info.native_app` is set at creation with it (`files.md` §10.7, F4, F5). The same check runs for a page an amend adds (F19) and for a slug an intake-record edit changes (F26).
- Intake rejects a slug that breaks these rules and asks for another. It is never left to a build, which index.html mode does not have.
- **The reads:** the app slug through `manage-app`, each page slug through `manage-app-page`. A slug found, disabled, deleted or not, is taken: ask for another (P16).
- **What a 404 does not prove:** each read sees only its own type (`app.md` §8.1, `app-page.md` §8.2), so a 404 does not prove a slug free. A read returns that type's disabled items, while an app page deleted through `app-page.md` §8.7 reads as 404 yet keeps its slug taken (D-107). A slug held by another type, deleted or not, or by a deleted app page, is refused only at save: 400 `22023` or 409 `23505` with the message `Slug "<slug>" already exists…`, or, for a deleted page's slug, 409 `23505` `duplicate key value violates unique constraint "<name>"` (`app.md` §8.4, `app-page.md` §8.5, §8.7). Replacing it then is, in the build modes, a design change through F19 that needs a rebuild; in index.html mode, before the app is saved, it is the record edit in "The intake record, the file's size and the slug it sends (index.html mode)", with a new file only when the file sends or calls the old slug: an app slug sent as baked text rather than the injected `appSlug` (§6.1), or a page slug the file calls (P16, D-40).
- **A 403 on those reads** (body `…perform this action.`) is a blocker as in `folders.md`, "Permissions and a refused files call": a Pivotly administrator grants it, and the read is repeated once the user says it is granted (P16). On a page slug, 403 `ACCESS_DENIED` `You don't have access to this item.` means a restricted page the caller may not view, and a page the caller may not view that is not restricted reads as 404 (`app-page.md` §3.3, §8.2); on the app slug, the same 403 means a restricted app the caller may not view, and an app the caller may not view that is not restricted reads as 404 `NOT_FOUND` (`app.md` §3.3, §8.1).
- **Other slug rules** are `manage-app`'s and `manage-app-page`'s (F2, D-08).

## The intake record, the file's size and the slug it sends (index.html mode)

- **The record:** at Step 1, write `00_INTAKE_RECORD.md` in the working folder from `skeletons/INTAKE_RECORD-skeleton.md` and keep it current to Step 10 (F26, D-25). It holds what the design documents hold in the other modes: the app and its pages, the file's size and SHA-256, the storage choice and any warning accepted, the base and `v<N>/` folder ids, the tenant the file sends, each item's status and the user's confirmations, the Phase-0 plan, the manifests, open items and the acceptance results. Its "1. App" also holds the app's Functional Area, chosen after the Step 3 checks as `functional-area.md` says (F42). The tenant it sends is a check, never a baked value (`baked-values.md`, "The tenant", D-32).
- **Size and SHA-256:** measured when the file is read (right after field 2, before the folder step) and written in the record. Above 52,428,800 bytes the skill does not upload it: stop before the folder step and ask for a smaller file, or offer generate mode (field 2 again, F4). The limit is F16's: the MCP server's transfer limit, kept for the manual step too, although the Portal itself takes up to 209,715,200 bytes (`files.md` §7.13, D-97; F16, F26).
- **Other environments (P17, D-114):** nothing is built: the supplied file serves the environment whose API base it calls; another environment's file comes from the user, measured and checked as the first one was, and is uploaded beside it as `index.<environment>.html` (`upload.md`).
- **Security checks (D-103):** right after the file is measured, save it in the working folder if it is not there yet (an attachment written there, a local path outside it copied in; F27), then run `python3 <skill>/scripts/check_html.py <file>` from it (exit 0: nothing found; 1: findings, one per line; 2: a bad call, a path outside the working folder or a file that cannot be read). Flag each finding with why: a script, stylesheet (a CSS `@import` or `url()`) or module loaded from another site runs or loads on the Portal's origin and can change without a new upload; a `javascript:` or `vbscript:` link in the markup runs code with the Portal's rights. Record the user's decision for each, or "none", in the record's "Security checks" line. The file is never changed, so only a corrected file fixes a finding. Tell the user once that raw-HTML use is not checked, because a built file cannot be checked for it, and record that line too (F26).
- **A schedule-only workflow the file calls (F7, D-121, D-122):** found with the Step 3 checks (`selection-and-gaps.md`) and flagged as a problem, like a call to a disabled item, in these words:
  A page never runs a schedule-only workflow: this call starts no run (§10.17): the fix is a separate workflow with a `manual` trigger, the original kept for its schedules, that the file calls instead (a corrected file before the app is saved, an amend after, F19).
  The user's decision is recorded as D-31 says (F26).
- **The slug it sends (`X-App-Slug`):** read where legible when the file is read, settled with the declared slug then, and checked before the folder step (F26, D-25):

| The file sends | Result |
|---|---|
| The injected `appSlug` | Always this app's slug (§6.1). |
| The declared slug, baked | This app's slug: nothing to settle (F26). |
| Another app's baked slug, a slug no app has, or no `X-App-Slug` | No `X-App-Slug` at all, or a slug no app has, leaves only platform-context permissions, and a baked slug of another app makes that app's roles count instead: either way no permission code held through a role of this app counts (§3.3). Flag it and settle it: a file built for the declared slug, or, for a new app, the file's slug as the app slug, checked as "The slug rule" says before the folder step, so the base folder's `info.native_app` tag holds the slug chosen (F5, D-08). |

The file is never edited (F21, F28).

- **A corrected file**, offered at any point before the app is saved (for example at Step 3, Step 6 or while Step 9 waits on a declined fix's decision), replaces the old one only after this same reading: its size and SHA-256 into the record; `check_html.py` run on it, its findings on a "Security checks" line of its own; above 52,428,800 bytes, ask for a smaller one; the slug it sends checked against the record's app slug (the one settled at Step 1, which the base folder's tag holds, or one changed since). Then the Step 3 checks run on it, and the record (the file, the tenant it sends, the items it calls, the open items) and the Phase-0 plan are updated. When the old file was already uploaded, the corrected one goes into the next `v<N>/` with its own landing check (F16, F26).

Until the app is first saved (Step 9), the skill never changes `index.html`, and no change restarts at Step 1 (F26, D-40). A change the file must reflect (what a page shows or does, the calls it makes, the slug or tenant it sends) needs a new file from the user, read as a corrected file above. A metadata-only change (names, descriptions, labels, menu order and visibility, route paths, claims, declared data sources, and the app slug when the file takes it from the injected `appSlug`) is an edit of the record's "1. App" and "4. Items the file uses": check a changed slug as "The slug rule" says, rerun the Step 3 checks on what changed and update the Phase-0 plan; a page already saved takes the edit as an update with its complete manifest, on its own card (`app-page.md` §8.6); since a saved page's slug cannot change, a rename saves a new page under the new slug and then deletes the old one through `manage-app-page`, permanently (`app-page.md` §8.7: no undo, and its slug can never be used again), each on its own card. An app slug changed after the folder step leaves the base and `v<N>/` folders with the old slug's tag (set only at creation, `files.md` §10.9): the record's "2. Storage and folders" names that slug as this app's on its "Folder tag" line, and the ownership check counts it so (D-43). An edit the file does not support (a page it does not render, a data source it does not call) is flagged by those checks as a mismatch: it needs a new file, or it is undone. Once the app is saved, a change follows `amend.md` (F19, F28).

## The storage location and the base folder

Asked after the five fields and confirmed before Step 4 (for a new app always asked, never assumed, F5, D-205; while no storage location is enabled, both recorded as waiting for the administrator and chosen once one is, at the latest before the upload, F5, D-136, D-168), by the rules in `folders.md` (read it then, F5). Just before they are chosen or recorded as waiting, the one line saying where the work happens is given as `baked-values.md`, "Environments" point 4 says (P17, D-183). For a new app they are always asked; a saved app keeps its live `runtime_package.file_storage_location_slug` and is never asked again (F5). The folder rules are written only in `folders.md` (D-32). In index.html mode the choice, any warning accepted and the folder ids go in the record's "2. Storage and folders" (F26).

## The local working directory

Use the host's writable working directory when there is one; otherwise ask for an absolute local path, never a guessed one (F24). Settle it before the first local write:

| Mode | When |
|---|---|
| An upload mode | Right after field 2, before the file is saved. |
| index.html mode | Also before the intake record is written. |
| generate | After field 5. |

The path question is not an intake field and takes its own turn; the directory is separate from the Pivotly storage folder (F24).

## What each script or workflow the file calls reads (index.html mode)

In index.html mode, what each script or workflow the file calls reads (its settings, secrets and connections, never a value) goes on its line in the record's "4. Items the file uses", found and recorded as `selection-and-gaps.md`, "Settings, secrets and connections" says (F7).
