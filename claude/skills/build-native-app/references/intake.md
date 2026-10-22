# Intake (Step 1)

## The five fields and their order

Exactly five fields, in this order, one per turn; never add, merge or replace one (F4):

| # | Field | Notes |
|---|---|---|
| 1 | Name and one-line purpose | gives the `app-…` slug; name only → ask the purpose; purpose only → propose a name |
| 2 | Build mode | the only choice question, and always asked, even when a file came with the request |
| 3 | Pages | per page: name and purpose (→ `apg-…` slug), route `path` (default `/{slug-without-prefix}`), menu `label`, `show_in_menu` (detail pages false), `display_order` (10, 20, 30 …) |
| 4 | Data | the domains, views, picklists and file sets the app uses, and the targets of its actions (workflows, scripts, prompts, process actions); derive the page ↔ data links and present them for confirmation |
| 5 | Other details | anything else the design needs |

Nothing about pages, data or scope is asked before field 2, since field 1 comes first and field 2 is the next
question (F4). Before leaving intake, confirm all five fields were captured in order (F4).

## The build modes

| Mode | What it is | What it skips |
|---|---|---|
| generate | describe, then build from the scaffold | nothing |
| Claude Design handoff | build in the scaffold, honoring the look through Mantine and the theme bridge | nothing |
| source `.zip` | a project laid out like the scaffold, such as an app this skill built | nothing, once refreshed (`frontend.md`, "The four build modes") |
| `index.html` used as is | no edits, no baked values | the design documents (the intake record instead), Step 2, the preview and the build; keeps intake, gap analysis, manifests, upload, save and publish |

(F21, F26.) In an upload mode, request the file right after field 2, confirm it arrived, read it, and derive
pages and data from it for confirmation instead of asking. If it does not arrive or cannot be read, say so and
ask for it again, or offer to answer field 2 again (generate needs no file; fields 3 and 4 are then asked). If its
contents contradict the chosen mode (a compiled `index.html` chosen as a handoff or a source `.zip`; a design
export chosen as a source `.zip` or as `index.html` used as is; a buildable project chosen as a handoff; a project
not laid out like the scaffold chosen as a source `.zip`), say what the file holds and which mode fits it, and ask
field 2 again before going on (F4, F21).

## One field per turn, three tiers

Pick the highest tier the host offers; each asks only the current field, so one field per turn holds in all
three (F4):

1. **A form:** one form per field, with an input for each part of it (field 3: a row per page).
2. **No form:** the open fields as plain questions, and field 2 through the host's constrained-choice tool.
3. **Neither:** every field in prose, field 2 as a numbered list of the four modes.

Say which tier and why a higher one was skipped; a missing capability never stops intake (F4).

## Derived, never asked

- `app_type` (always `native`) and `package_type` (`react_vite` for a generated or source build, `plain_html` for
  an uploaded `index.html`); `entry_file` `index.html`; `system` `core` by default (F1, F6).
- Permissions: `<page_slug>.view` as each page's required claim, and each action's claim on that action (F4,
  F17).
- The runtime package: its `path` is set after the upload (F6, F16).

## The slug rule

App and page slugs match `^[a-z][a-z0-9_-]{0,99}$`: the platform's pattern (`app.md` §6.1, `app-page.md` §6.1)
held to 100 characters; a slug must also be unused by any other config item of any type, disabled or deleted ones
included (`app.md` §6.1), so the app's own slugs differ from each other too (P16).

- **When:** each slug is checked when it is proposed (the app slug at field 1, or the file's when it replaces it;
  page slugs at field 3), before the folder step, whose ownership tag uses it (F4, F5).
- **How:** read the app slug through `manage-app` and each page slug through `manage-app-page`. A slug found,
  disabled or not, is taken: ask for another (P16).
- **A 403 on those reads** (body `…perform this action.`) is a blocker as in `folders.md`, "Permissions and a refused files call": a Pivotly administrator grants it, and the read is repeated once the user says it is
  granted. Name the claim `app.view` for the app slug and `app_page.view` for a page slug, not the page's own
  `<page_slug>.view` (`app.md` §3, `app-page.md` §3, P16).
- **A 404 does not prove a slug free:** each read sees only its own type (`app.md` §8.2, `app-page.md` §8.2); a
  slug held by another type or a deleted item is refused only at save (500 `22023` or `23505`, `app.md` §8.5,
  `app-page.md` §8.5). Replacing it then is a design change that needs a rebuild (F19); in index.html mode,
  before the app is saved, it is the record edit below (a new file only when the file sends or calls the old
  slug: an app slug sent as baked text rather than the injected `appSlug`, §6.2, or a page slug the file calls,
  P16, D-40).
- Any other slug rule is `manage-app`'s or `manage-app-page`'s (F2, D-08).

## The intake record, the file's size and the slug it sends (index.html mode)

- **The record:** at Step 1 write `00_INTAKE_RECORD.md` in the working folder from
  `skeletons/INTAKE_RECORD-skeleton.md` and keep it current to Step 10. It holds what the design documents hold in
  the other modes: the app and its pages, the file's size and SHA-256, the storage choice and any warning
  accepted, the base and `v<N>/` folder ids, the tenant the file sends, each item's status and the user's
  confirmations, the Phase-0 plan, the manifests, open items and the acceptance results (F26, D-25).
- **The file's size,** measured when the file is read, with its SHA-256 into the record: above 52,428,800 bytes no
  upload path takes it (`files.md` §4.8, §10.5): stop before the folder step and ask for a smaller file, or offer
  generate mode (field 2 again); above 5,242,880 bytes, say the upload at Step 8 will be the manual step (F16,
  F26).
- **The slug it sends** as `X-App-Slug`, read where legible and settled with the declared slug before the folder
  step: one taken from the injected `appSlug` is always this app's (§6.2); a baked slug other than the declared
  one, or none, leaves only platform-context permissions, so no role of this app counts (§3.1, §14.2). Settle it:
  a file built for the declared slug, or, for a new app, the file's slug as the app slug, checked as "The slug rule"
  above says, so the base folder's tag holds the slug chosen (F26, D-25).
- **A corrected file** offered later (at any point before the app is saved, for example at Step 3, Step 6 or while
  Step 9 waits on a declined fix's decision) replaces the old one only after this same reading: size and SHA-256
  into the record; above 52,428,800 bytes, ask for a smaller one; above 5,242,880, the manual step; the slug it
  sends checked against the record's app slug. Then the Step 3 checks run on it, the record and the Phase-0 plan
  are updated, and an old file already uploaded is followed by the corrected one in the next `v<N>/` (F16, F26).

Until the app is first saved (Step 9), the skill never changes `index.html`, and no change restarts at Step 1 (F26, D-40). A change the file must reflect (what a page shows or does, the calls it makes, the slug or tenant it sends) needs a new file from the user, read as a corrected file above. A metadata-only change (names, descriptions, labels, menu order and visibility, route paths, claims, declared data sources, and the app slug when the file takes it from the injected `appSlug`) is an edit of the record's "1. App" and "4. Items the file uses": check a changed slug as "The slug rule" says, rerun the Step 3 checks on what changed and update the Phase-0 plan; a page already saved takes the edit as an update with its complete manifest, on its own card (`app-page.md` §8.6); since a saved page's slug cannot change, a rename saves a new page under the new slug and then soft-deletes the old one through `manage-app-page` (`app-page.md` §8.7), each on its own card. An app slug changed after the folder step leaves the base and `v<N>/` folders with the old slug's tag (set only at creation, `files.md` §10.14): the record's "2. Storage and folders" names that slug as this app's on its "Folder tag" line, and the ownership check counts it so (D-43). An edit the file does not support (a page it does not render, a data source it does not call) is flagged by those checks as a mismatch: it needs a new file, or it is undone. Once the app is saved, a change follows `amend.md` (F19, F28).

## The storage location and base folder

Asked after the five fields and confirmed before Step 4, by the rules in `folders.md` (read it then): the storage
location choice, the folder picker, `create_folder`, ownership and permissions (F5, D-32). The chosen folder's id
is the base; the `v<N>/` folder is added at upload (F5, F6).

## The local working directory

Use the host's writable working directory when there is one; otherwise ask for an absolute local path, never
guess one. It is separate from the Pivotly storage folder (F24). Settle it before the first local write:

- in an upload mode, right after field 2, before the file is saved (in index.html mode, before the intake record
  is written);
- in generate mode, after field 5.

The path question is not an intake field and takes its own turn (F24).
