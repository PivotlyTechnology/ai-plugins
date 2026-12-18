# Intake (Step 1)

Read at Step 1, and in index.html mode for any change made before the app is first saved.

## The five fields

Exactly five fields, in this order, one per turn; never add, merge or replace one (F4). Field 2, the build
mode, is the only choice question and is always asked, even when a file came with the request; nothing about
pages, data or scope is asked before it, since field 1 comes first (F4).

| # | Field | What it holds |
|---|---|---|
| 1 | Name and purpose | the app's name and one-line purpose (→ `app-…` slug, checked as "The slug rule" says). Name only → ask the purpose; purpose only → propose a name (F4) |
| 2 | Build mode | one of the four modes of "Build modes" below (F4, F21) |
| 3 | Pages | per page: name and purpose (→ `apg-…` slug), route `path` (default `/{slug-without-prefix}`), menu `label`, `show_in_menu` (false for a detail page), `display_order` (10, 20, 30 …), each asked with its default (F4) |
| 4 | Data | the domains, views, picklists and file sets the app uses, and the targets of its actions (workflows, scripts, prompts, process actions); the page ↔ data links are derived and presented for confirmation (F4) |
| 5 | Other details | any other details the user gives (F4) |

In an upload mode, pages and data are derived from the file and presented for confirmation instead of asked
(F4, F37). Before leaving intake, confirm all five fields were captured in order (F4).

## Build modes

| Mode | File | What it skips |
|---|---|---|
| generate | none | nothing (F21) |
| Claude Design handoff | the handoff | nothing: built in the scaffold with the handoff's look and layout (F21, F32) |
| source `.zip` | the project | nothing once it is scaffold-shaped (F21) |
| `index.html` used as is | the built file | Step 4's documents (the intake record replaces them, F26), Step 5's preview and Step 7's build; Step 2 does not apply, since the file is fixed (F21) |

A source `.zip` is scaffold-shaped when it has all five of `src/pivotly/bridge.js`, `src/pivotly/preview.js`, `src/pivotly/surface.json`, `scripts/verify.mjs` and `scripts/check_surface.py` (F43): it is refreshed as F21 says. Any other source gets F43's warning and choice right after it is read, before the storage and folder steps, given as `port.md`, "The warning and the choice" says (read it then, F4, F43); it is then ported at Step 1b. 'Change and build it yourself' there means field 2 answered again with index.html mode for a new app, the Step 1 checks of this file running on the file the user builds (F26, F43).

A file whose contents contradict the chosen mode (a compiled `index.html` chosen as a handoff or a source
`.zip`; a design export chosen as a source `.zip` or as `index.html`; a buildable project chosen as a handoff,
F21): say what the file holds and which mode fits it, and ask field 2 again before going on (F4). A source
`.zip` that isn't scaffold-shaped is no contradiction: it is ported (F43). A file that does not arrive or
cannot be read: see "Requesting the file" below.

## Requesting the file

In an upload mode, request the file right after field 2, in its own message; the request is not an intake
field (F4, D-87). The file request is never a form or a choice control: those send text only.

1. Name only the ways this host can take a file, each checked as F23 says: attached to the next chat message;
   its local path, or the file placed in the working folder, when the host can reach the user's computer
   (F24); the Pivotly route below, when the host has a shell that runs the transfer's command and reaches the
   server (F4).
2. Text with no file (a file name, "attached") is a file that did not arrive (F4).
3. Confirm it arrived, read it, and derive pages and data from it, presented for confirmation through the
   host's choice control (F4, F37, D-67).
4. Not arrived or unreadable: say so and ask again, naming the same ways (F4).
5. The Pivotly route, when the chat refused the attachment or it is too large for it (D-75, D-87): the user
   uploads the file in the Portal's Files screen into any folder they can reach and gives its name; find it
   by name through `manage-files` (the user confirms the row when several match); for a row `saved` in
   `fsl-local`, download it with `request_download` into a new, empty folder inside the working folder,
   compare its SHA-256 with the one returned, and read it there. The download's steps and outcomes are those
   of `upload.md`, "The app kit". Say that the file stays in that Pivotly folder, visible to whoever can open
   it, until the user removes it (F4).
6. Without such a shell, for a row not `saved` in `fsl-local`, or when the route fails: ask for the file again,
   or offer to answer field 2 again (generate needs no file; fields 3 and 4 are then asked) (F4, D-75).

## A Claude Design handoff

At Step 1 unpack the handoff and list every file; read each in full before its pages are derived (F32). The
README's screens table is a summary, never the page list (F32). The pages come from the design's navigation
(menu items → menu pages; screens opened from inside another → detail pages, F31), and menus that differ by role
become each page's view claim per role (F32); the pages are presented for confirmation through the host's choice control: 'Confirm' (recommended), 'One at a time'
when open items come with it, else 'Change something', and the free-text answer for changes by item ('3: other
option') or row ('row 2: path /board') (F37, D-67). Conflicts between its files are listed one block per item
(**Found:**, **Default:** the design source's version, **Other option:**) (F32, F37).

## One field per turn: the three tiers

Each tier asks only the current field (F4):

| Tier | When | How |
|---|---|---|
| 1 | the host offers a form | one form per field, an input per part (field 3: a row per page); a widget that can send the filled-in answers back as one message counts as a form (D-69) |
| 2 | no form | the current field as a plain question; field 2 through the constrained-choice control |
| 3 | neither | the current field in prose; field 2 as a numbered list of the four modes |

Say which tier and why a higher one was skipped, naming what was checked; a tool listed but not yet loaded
counts as available (F23, D-69). A missing capability never stops intake (F4).

## Existing items found at field 4

Active items found while field 4 is asked may be shown, never a disabled one (F7, D-78), only with the line
that the reuse choice comes right after intake; nothing is asked about them here (F4, F8, D-67).

## Derived, never asked

| Value | How it is set |
|---|---|
| `app_type` | by `manage-app`'s manifest rules (F2, F4) |
| permissions | `<page_slug>.view` as each page's required claim, and each action's claim on that action (F4, F17) |
| runtime package | set at upload and save (F4, F6) |

The page parts of field 3 are asked, not derived (F4).

## The slug rule

App and page slugs match `^[a-z][a-z0-9_-]{0,99}$`: the platform's pattern (`app.md` §6.1, `app-page.md`
§6.1) held to 100 characters (P16). Intake rejects a slug that breaks these rules and asks for another. It is
never left to a build, which index.html mode does not have (P16).

1. **When.** Each slug as it is proposed: the app slug at field 1 (or the file's, when it replaces it, F26),
   page slugs at field 3; before the folder step, whose ownership tag uses it (F4, F5).
2. **The reads.** The app slug through `manage-app`, each page slug through `manage-app-page`. A slug found,
   disabled, deleted or not, is taken: ask for another (P16; `app.md` §6.1, §8.4; `app-page.md` §6.1).
3. **What a 404 does not prove.** Each read sees only its own type (`app.md` §8.1, `app-page.md` §8.2), and an
   app page deleted through `app-page.md` §8.7 reads as 404 yet keeps its slug. Such a slug is refused only at
   save: 400 `22023` or 409 `23505` with `Slug "<slug>" already exists…`, or for a deleted page's slug 409
   `23505` `duplicate key value violates unique constraint "<name>"` (`app.md` §8.4, `app-page.md` §8.5,
   §8.7; P16, D-107). In index.html mode before the app is saved, it is replaced by the record edit in "The
   intake record, the file's size and the slug it sends (index.html mode)" below, with a new file only when the
   file sends or calls the old slug (an app slug sent as baked text rather than the injected `appSlug`, §6.1,
   or a page slug the file calls) (P16, D-40).
4. **A 403 on these reads** is a blocker as in `folders.md`, "Permissions and a refused files call": a Pivotly
   administrator grants access, and the read is repeated once the user says it is granted. On the app slug,
   403 `ACCESS_DENIED` `You don't have access to this item.` means a restricted app the caller may not view;
   one the caller may not view that is not restricted reads as 404 `NOT_FOUND` (`app.md` §3.3, §8.1; P16). On
   a page slug, 403 `ACCESS_DENIED` `You don't have access to this item.` means a restricted page the caller
   may not view; one not restricted reads as 404 (`app-page.md` §3.3, §8.2).
5. Every other slug rule is `manage-app`'s or `manage-app-page`'s (F2, D-08).

## The intake record, the file's size and the slug it sends (index.html mode)

**The record.** At Step 1 write `00_INTAKE_RECORD.md` in the working folder from
`skeletons/INTAKE_RECORD-skeleton.md` and keep it current to Step 10 (F26, D-25). Its "1. App" also holds the
app's Functional Area, chosen after the Step 3 checks as `functional-area.md` says (F42); its "Version folder"
line gives `runtime_package.path` (F6).

**Size and SHA-256**, measured when the file is read, go on its "The file" line. Above 52,428,800 bytes the
skill does not upload it: stop before the folder step and ask for a smaller file, or offer generate mode
(field 2 again). The limit is F16's, the MCP server's transfer limit, kept for the manual step too, although
the Portal itself takes up to 209,715,200 bytes (`files.md` §7.13, D-97; F16, F26).

**The slug it sends** as `X-App-Slug` is read where legible when the file is read and settled with the
declared slug, then checked as "The slug rule" says, before the folder step (F26, D-25):

| Found | Meaning |
|---|---|
| taken from the injected `appSlug` | always this app's (§6.1) |
| no `X-App-Slug`, or a slug no app has | only platform-context permissions count (§3.3) |
| another app's slug, baked | that app's roles count instead (§3.3) |

In the last two rows no permission code held through a role of this app counts (§3.3): flag it and settle it
there, with a file built for the declared slug, or for a new app the file's slug as the app slug, so the base
folder's `info.native_app` tag, set when `create_folder` makes it (`files.md` §10.7), holds the slug chosen
(F5, D-08). The file is never edited (F21, F28).

**A corrected file**, offered at any point before the app is saved (for example at Step 3, Step 6 or while
Step 9 waits on a declined fix's decision), replaces the old one only after this same reading (size and
SHA-256 into the record on a new line; above 52,428,800 bytes, ask for a smaller one; the slug it sends
checked against the record's app slug) and the Step 3 checks run on it (`selection-and-gaps.md`, "Index.html
mode: remediation and mismatch checks"); then the record and the Phase-0 plan are updated, and when the old
file was already uploaded the corrected one goes into the next `v<N>/` (F16, F26).

Until the app is first saved (Step 9), the skill never changes `index.html`, and no change restarts at Step 1 (F26, D-40). A change the file must reflect (what a page shows or does, the calls it makes, the slug or tenant it sends) needs a new file from the user, read as a corrected file above. A metadata-only change (names, descriptions, labels, menu order and visibility, route paths, claims, declared data sources, and the app slug when the file takes it from the injected `appSlug`) is an edit of the record's "1. App" and "4. Items the file uses": check a changed slug as "The slug rule" says, rerun the Step 3 checks on what changed and update the Phase-0 plan; a page already saved takes the edit as an update with its complete manifest, on its own card (`app-page.md` §8.6); since a saved page's slug cannot change, a rename saves a new page under the new slug and then deletes the old one through `manage-app-page`, permanently (`app-page.md` §8.7: no undo, and its slug can never be used again), each on its own card. An app slug changed after the folder step leaves the base and `v<N>/` folders with the old slug's tag (set only at creation, `files.md` §10.9): the record's "2. Storage and folders" names that slug as this app's on its "Folder tag" line, and the ownership check counts it so (D-43). An edit the file does not support (a page it does not render, a data source it does not call) is flagged by those checks as a mismatch: it needs a new file, or it is undone. Once the app is saved, a change follows `amend.md` (F19, F28).

Each card above is the owning skill's Review card (F3, D-105).

## Storage location and base folder

Asked after the five fields and confirmed before Step 4: for a new app always asked, never assumed (F5,
D-205). While no storage location is enabled, both are recorded as "waiting for the administrator" and chosen
once one is, at the latest before the upload (F5, D-136, D-168). The choice follows `folders.md` (read it
then, F5); its rules are not restated here (D-32).

## The local working directory

Use the host's writable working directory; otherwise ask for an absolute local path, never guessed (F24).
Settle it before the first local write: in an upload mode right after field 2, before the file is saved (in
index.html mode, before the intake record is written); in generate mode after field 5. The path question is
not an intake field and takes its own turn; it is separate from the Pivotly storage folder (F24).

## What scripts and workflows read (index.html mode)

In index.html mode, what each script or workflow the file calls reads (its settings, secrets and connections, never a value) goes on its line in the record's "4. Items the file uses", as `selection-and-gaps.md`, "Settings, secrets and connections" says (F7).

## Security checks (index.html mode)

Right after the file is measured, save it in the working folder if it is not there yet (an attachment written there, a local path outside it copied in; F27) and run `python3 <skill>/scripts/check_html.py <file>` from the working folder (D-103; exit 0: nothing found; 1: findings, one per line; 2: a bad call, a path outside the working folder, or a file that cannot be read).
It reports scripts, stylesheets (a CSS `@import` or `url()`) and modules loaded
from another site, addresses set at run time to another site, and `javascript:` or `vbscript:` links in the
markup. Flag each finding with why: what loads from another site runs or loads on the Portal's origin and can
change without a new upload; a `javascript:` or `vbscript:` link runs code with the Portal's rights (F26).
Record the user's decision on the record's "Security checks" line; the file is never changed, so only a
corrected file fixes a finding. Tell the user once that raw-HTML use is not checked, because a built file
cannot be checked for it, and record that line too (F26, D-103).

## A schedule-only workflow the file calls (index.html mode)

A call the file makes to a schedule-only workflow (F7) is flagged as a problem, like a call to a disabled
item: A page never runs a schedule-only workflow: this call starts no run (§10.17): the fix is a separate workflow with a `manual` trigger, the original kept for its schedules, that the file calls instead (a corrected file before the app is saved, an amend after, F19). The user's decision is recorded as D-31 says (F26, D-121, D-122).
