# Intake (Step 1)

Step 1 asks the five intake fields, then settles the local working directory, the storage location and the
base folder. In index.html mode it also writes the intake record, and every change made before the app is
first saved is handled here (F26, D-40).

## The five fields and their order

Exactly five fields, in this order, one per turn; never add, merge or replace one (F4):

| # | Field | What it captures (F4) |
|---|---|---|
| 1 | Name and one-line purpose | the app's name and purpose (→ `app-…` slug); name only → ask the purpose; purpose only → propose a name |
| 2 | Build mode | the one choice question: generate, Claude Design handoff, source `.zip`, or `index.html` used as is |
| 3 | Pages | per page: name and purpose (→ `apg-…` slug), route `path` (default `/{slug-without-prefix}`), menu `label`, `show_in_menu` (false for a detail page), `display_order` (10, 20, 30 …) |
| 4 | Data | the domains, views, picklists and file sets the app uses, and the targets of its actions (workflows, scripts, prompts, process actions); the page ↔ data links are derived and presented for confirmation |
| 5 | Other details | anything else the app needs recorded |

Field 2, build mode, is the only choice question and is always asked. Field 1 comes first, so in F4's words:
build mode is the only choice question; nothing about pages, data or scope is asked before it, and it is
always asked, even when a file came with the request. Before leaving intake, confirm all five fields were
captured in order (F4). Every config-item write and every files call goes through its owning skill: this
skill decides what to send and when, never the tools' arguments (F2, D-08).

## Build modes, what each skips, and a file that doesn't fit

| Mode (field 2) | What it skips (F21) |
|---|---|
| generate | nothing; built from the scaffold; needs no file |
| Claude Design handoff | nothing; built in the scaffold with the handoff's look and layout, every file read first (F32) |
| source `.zip` | nothing. A scaffold project (it has `src/pivotly/bridge.js`, `src/pivotly/preview.js`, `src/pivotly/surface.json`, `scripts/verify.mjs` and `scripts/check_surface.py`) is refreshed (`frontend.md`, "The four build modes"). Any other gets F43's warning and choice right after it is read, before the storage and folder steps, and is ported at Step 1b (`port.md`, F43) |
| `index.html` used as is | the 14 design documents (the intake record instead, F26), Step 2 (the file is fixed, so F9 is neither applied nor waived), Step 5's preview and Step 7's build; it keeps intake, Step 3, Phase 0, manifests, upload, save and publish; the file is never edited and nothing is baked |

F43's choice, given through the host's choice control as `port.md`, "The warning and the choice" says:
'Port' (recommended: Step 1b); 'Change and build it yourself' (for a new app, field 2 answered again with
index.html mode, F26's Step 1 checks running on the file the user builds); 'Rebuild with it as a reference'
(generate mode) (F4, F43).

In an upload mode (every mode but generate) the file is requested right after field 2, as "Requesting the
file" below says. Once it is read, pages and data are derived from it and presented for confirmation instead
of asking fields 3 and 4, that confirmation asked through the host's choice control as F37 says (F4, D-67).
The mode is the user's answer; the file's contents only check it (F21):

| The file | Then (F4, F21) |
|---|---|
| contradicts the mode: a compiled `index.html` chosen as a handoff or a source `.zip`; a design export chosen as a source `.zip` or as `index.html` used as is; a buildable project chosen as a handoff | say what the file holds and which mode fits it, and ask field 2 again before going on |
| a source `.zip` that isn't scaffold-shaped | no contradiction: it is ported (F43) |
| does not arrive, or cannot be read | say so and ask for it again, naming the same ways ("Requesting the file" below) |
| in index.html mode, read | measured, and the app slug it sends settled, before the folder step ("The intake record, the file's size and the slug it sends (index.html mode)" below, F26) |

## Requesting the file

F4's rule, in full (D-87):

1. Request the file right after field 2, in its own message. The request is not an intake field. The file request is never a form or a choice control: those send text only.
2. Name only the ways this host can take a file, each checked as F23 says (a tool listed but not yet loaded
   counts as available: load it before deciding):

   | Way | Named when |
   |---|---|
   | attached to the next chat message | the host receives chat attachments |
   | its local path, or the file placed in the working folder | the host can reach the user's computer (F24) |
   | the Pivotly route (item 4) | the host has a shell that runs the transfer's command and reaches the server |

3. Text with no file (a file name, "attached") is a file that did not arrive. Confirm it arrived, then read
   it. If it does not arrive or cannot be read, say so and ask for it again, naming the same ways.
4. **The Pivotly route**, offered when the chat refused the attachment (or the file is too large for it):
   the user uploads the file in the Portal's Files screen into any folder they can reach and gives its name;
   the skill finds it through `manage-files` (a search by name, the user confirming the row when several
   match); for a row `saved` in `fsl-local` it downloads it with `request_download` into a new, empty folder
   inside the working folder, compares its SHA-256 with the one returned, and reads it there (D-75). The
   download's steps and outcomes are `upload.md`'s, "The app kit", not restated here. Say that the file stays
   in that Pivotly folder, visible to whoever can open it, until the user removes it.
5. Without such a shell, or when that route fails, ask for the file again or offer to answer field 2 again
   (generate needs no file; fields 3 and 4 are then asked) (D-75, D-87).

## A Claude Design handoff at Step 1

1. Unpack the handoff and list every file in it (F32).
2. Read every file in full before any page is derived: a large file in chunks, every screenshot viewed,
   nothing sampled (F32).
3. Take the pages from the design's navigation: each menu item a menu page, a screen opened from inside
   another a detail page, menus that differ by role each page's view claim per role. The README's screens
   table is a summary, never the page list (F32).
4. List the conflicts between its files (a screen the README lists that the design lacks) one block per item:
   a numbered bold title, then **Found:**, **Default:** (the design source's version) and, only with a real
   alternative, **Other option:**, each on its own line (F32, F37).
5. Show the page table and the item blocks in full, then ask through the host's choice control as F37 says:
   'Confirm' (recommended: accept what is shown and every default), 'One at a time' when open items come with
   it, else 'Change something', and the free-text answer for changes by item ('3: other option') or by row
   ('row 2: path /board'), ending with the **Then:** line (D-67).

Pages and data derived from a source `.zip` or an `index.html` are confirmed the same way (F4, F37).

## One field per turn: the three tiers

Each tier asks only the current field, so one field per turn holds in all three (F4):

| Tier | The host offers | How the current field is asked |
|---|---|---|
| 1 | a form (a widget that can send the filled-in answers back as one message counts as one, D-69) | one form per field, an input for each part of it; field 3 a row per page |
| 2 | no form | the current field as a plain question; field 2 through the host's constrained-choice control |
| 3 | neither | the current field in prose; field 2 as a numbered list of the four modes |

- Say which tier is used and why a higher one was skipped, naming what was checked; a tool listed but not yet
  loaded counts as available (F23, D-69). A missing capability never stops intake (F4).
- Every field ends with the **Next** block. Field 1 always, and fields 3 to 5 when nothing was derived to
  confirm, are open answers, never asked through the choice control (F37).

## Existing items found while field 4 is asked

Items read while field 4 is asked may be shown in that turn: active ones only, a disabled item is never shown
(F7, D-78). Show them only with the line that the reuse choice comes right after intake; nothing about them is
asked there (F4, F8, D-67). The choice itself is `selection-and-gaps.md`, "Reuse matching". Index.html mode
has no reuse choice: the file's slugs are fixed (F8).

## Derived, never asked

| Value | Derived as |
|---|---|
| `app_type` | never asked (F4) |
| permissions | `<page_slug>.view` as each page's required claim; each action's claim on that action (F4, F17) |
| the runtime package | from the upload: `path` is the `v<N>/` folder's id, never a folder path or the base's id; `entry_file` is `index.html` (F6) |
| slugs | `app-…` from field 1, `apg-…` from each page's name, each checked as "The slug rule" says (F4) |

## The slug rule

Check each slug as P16 says when it is proposed: the app slug at field 1 (or the file's, when it replaces
it, F26), page slugs at field 3; always before the folder step, since the app slug becomes the `info.native_app`
tag the folder create sets (`files.md` §10.7; F4, F5).

| Rule | Detail (P16) |
|---|---|
| Pattern | `^[a-z][a-z0-9_-]{0,99}$`: the platform's pattern (`app.md` §6.1, `app-page.md` §6.7) held to 100 characters, deliberately stricter than the 128 that can be saved: a longer app slug can never be opened, and a longer page slug can be saved but its page can never be read by slug, published or resolved |
| Unused | by any other config item of any type, disabled or deleted ones included (`app.md` §6.1, §8.4; `app-page.md` §6.7), so the app's own slugs differ from each other too |

1. Read the app slug through `manage-app` and each page slug through `manage-app-page`. A slug found,
   disabled, deleted or not, is taken: ask for another. Intake rejects a slug that breaks these rules and asks
   for another (P16).
2. A 404 does not prove a slug free: each read sees only its own type, its disabled and deleted items included
   (`app.md` §8.1, `app-page.md` §8.2). A slug held by another type, deleted or not, is refused only at save,
   with 400 `22023` or 409 `23505` and the message `Slug "<slug>" already exists…` (`app.md` §8.4,
   `app-page.md` §8.5).
3. A slug refused at save: in the build modes, replacing it is a design change (F19) that needs a rebuild;
   in index.html mode before the app is saved, it is replaced by the record edit in "The intake record, the
   file's size and the slug it sends (index.html mode)" below, with a new file only when the file sends or
   calls the old slug (an app slug sent as baked text rather than the injected `appSlug`, §6.1, or a page
   slug the file calls) (P16, D-40).
4. A 403 on these reads (body `…perform this action.`) is a blocker as in `folders.md`, "Permissions and a
   refused files call": a Pivotly administrator grants it, and the read is repeated once the user says it is
   granted. Name the claim `app.view` for the app slug and `app_page.view` for a page slug, never the page's
   own `<page_slug>.view` (`app.md` §3, `app-page.md` §3, P16).

Any other slug rule is `manage-app`'s or `manage-app-page`'s (F2, D-08).

## The intake record, the file's size and the slug it sends (index.html mode)

**The record.** At Step 1 write `00_INTAKE_RECORD.md` in the working folder from
`skeletons/INTAKE_RECORD-skeleton.md` and keep it current to Step 10 (F26, D-25): it holds what the design
documents hold in the other modes, the base and `v<N>/` folder ids included (F6). Its "1. App" also holds the
app's Functional Area, chosen after the Step 3 checks as `functional-area.md` says (F42).

**The file's size.** When the file is read, measure it in bytes and take its SHA-256; both go in the record.
Above 52,428,800 bytes the skill does not upload it: stop before the folder step and ask for a smaller file,
or offer generate mode (field 2 again) (F16, F26). The limit is F16's: the MCP server's transfer limit, kept
for the manual step too although the Portal itself takes up to 209,715,200 bytes (`files.md` §7.13, D-97).

**The slug it sends.** When the file is read, read the app slug it sends as `X-App-Slug` where legible, settle
it with the declared slug, and check it before the folder step (F26, D-25):

| The file sends | Meaning | Settle |
|---|---|---|
| the injected `appSlug` | always this app's (§6.1) | nothing |
| the declared slug, baked | this app's | nothing |
| another baked slug, or no `X-App-Slug` | only platform-context permissions, so no role of this app counts (§3.3, §14, "Headers") | flag it: a file built for the declared slug, or, for a new app, the file's slug as the app slug, checked as "The slug rule" says; the base folder's `info.native_app` tag then holds the slug chosen (F5) |

The file is never edited (F21, F28).

**A corrected file**, offered at any point before the app is saved (for example at Step 3, Step 6 or while
Step 9 waits on a declined fix's decision), replaces the old one only after this same reading (F26):

1. Its size and SHA-256 go into the record; above 52,428,800 bytes, ask for a smaller one (F16).
2. The slug it sends is checked against the record's app slug.
3. The Step 3 checks run on it (`selection-and-gaps.md`, "Index.html mode: remediation and mismatch checks").
4. The record (the file, the tenant it sends, the items it calls, the open items) and the Phase-0 plan are
   updated.
5. When the old file was already uploaded, the corrected one goes into the next `v<N>/` with its own landing
   check (F16).

Until the app is first saved (Step 9), the skill never changes `index.html`, and no change restarts at Step 1 (F26, D-40). A change the file must reflect (what a page shows or does, the calls it makes, the slug or tenant it sends) needs a new file from the user, read as a corrected file above. A metadata-only change (names, descriptions, labels, menu order and visibility, route paths, claims, declared data sources, and the app slug when the file takes it from the injected `appSlug`) is an edit of the record's "1. App" and "4. Items the file uses": check a changed slug as "The slug rule" says, rerun the Step 3 checks on what changed and update the Phase-0 plan; a page already saved takes the edit as an update with its complete manifest, on its own card (`app-page.md` §8.6); since a saved page's slug cannot change, a rename saves a new page under the new slug and then soft-deletes the old one through `manage-app-page` (`app-page.md` §8.7), each on its own card. An app slug changed after the folder step leaves the base and `v<N>/` folders with the old slug's tag (set only at creation, `files.md` §10.9): the record's "2. Storage and folders" names that slug as this app's on its "Folder tag" line, and the ownership check counts it so (D-43). An edit the file does not support (a page it does not render, a data source it does not call) is flagged by those checks as a mismatch: it needs a new file, or it is undone. Once the app is saved, a change follows `amend.md` (F19, F28).

## The storage location and base folder

Asked after the five fields and confirmed before Step 4, by the rules in `folders.md` (read it then): the
storage location, then the base folder, as `folders.md`, "Choosing the base folder" says (F5). The folder
rules live only there (D-32).

## The local working directory

Use the host's writable working directory when there is one; otherwise ask for an absolute local path, never
guessed. Settle it before the first local write (F24):

| Mode | Settled |
|---|---|
| an upload mode | right after field 2, before the file is saved |
| index.html mode | as for an upload mode, and before the intake record is written (F26) |
| generate | after field 5 |

The path question is not an intake field and takes its own turn. It is separate from the Pivotly storage
folder (F24).

## A script's settings, secrets and connections

In index.html mode, what each script the file calls reads (its settings, secrets and connections, never a
value) goes on that script's line in the record's "4. Items the file uses", as `selection-and-gaps.md`,
"Settings, secrets and connections" says (F7).
