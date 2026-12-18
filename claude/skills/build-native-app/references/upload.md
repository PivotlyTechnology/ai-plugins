# Upload: the version folder, the built files and the app kit

Read at Step 8, for a replacement file's upload (F28 path 1), when restoring the app kit (F19 step 0) and when
downloading the live `index.html` (F28 paths 3–4). While no storage location is enabled, Step 8 stops before
any files call (F5, D-165); the folder rules stay in `folders.md`.

## Every built file into one `v<N>/`

Every built file goes into the same `v<N>/` under its own name: `dist/index.html` first, then each
`dist/index.<environment>.html` (P17, F16). Everything in this file applies to each of them. In index.html mode
the one file is the user's (F26).

## The upload plan

Once `v<N>/` exists and before its first upload, show one table of every file this build or amend uploads into it
(F16, D-291):

| # | File | When | Size | SHA-256 |
|---|---|---|---|---|
| 1 | `index.html`, then each `index.<environment>.html` (P17) | now | measured | measured |
| n | `<app_slug>-kit.zip` | after the Step 9 saves and publishes | when packed | when packed |
| n | `<app_slug>-checklist-r<R>.md` | at the end (F45 point 3) | when written | when written |

In index.html mode: the user's file, the record kit and the checklist. An amend that uploads no new build
(manifests only, a repoint): only its fresh kit and the checklist (F16). The table ends with this note:

**One yes for all uploads:** I upload the built files now, and the app kit and the completion checklist as soon as each is ready, into this same folder, without asking again. I check that each file landed. If an upload is refused or fails, I stop and ask you.

Its options, through the host's choice control (F37): "Confirm, upload all" (recommended) and "Change something".
A file taken out of the plan is said in the table (the kit: "Don't store the kit", recorded as in "The app kit"
below). On the yes:

The user's yes to the upload plan is the yes for each upload it lists, with the values shown: its `request_upload`, the command `manage-files` builds, its `commit_upload` and their retries. This replaces `manage-files`' upload card for those uploads only: the run shows one progress table instead. Anything not in the plan, or changed from it, needs its own yes, on its own card.

The progress table lists each upload as it ends: #, file, size, SHA-256, result (landed, its landing check passed;
manual step; not stored; failed). The outcomes below keep their own questions and cards (a stop on an error is not
covered by the plan); the plan goes on after the user's answer. A stop or an end before the plan is done names, in
its message, each planned file not uploaded yet and why (F39). A kit packed again after a corrected manifest is
the plan's kit. Uploads outside the plan (the checklist at a stop before the plan, after "Wait and check" or a
completion check, F45 point 3; a re-upload) each get `manage-files`' upload card (D-293).

## The size limit

The limit is 52,428,800 bytes for any upload, on both paths (the transfer upload and the manual step). It applies
to the file as measured: `dist/index.html`, or in index.html mode the user's file as measured when it was supplied
(Step 1, a corrected file, or a replacement file under `update-without-source.md` path 1; F26, F28). Above it,
stop before any files call: the build must shrink, or in index.html mode the user supplies a smaller file. It is
the MCP server's transfer limit, which the skill keeps for the manual step too, by choice, although the Portal
itself takes more (`files.md` §7.13, §10.3; D-01, D-97, K-12). A server whose transfer limit is lower names it in
`FILE_TOO_LARGE` (outcome (a) in "The transfer upload" below, D-75).

## Approvals

Listings, conflict checks and reads need no approval. Creating `v<N>/` is a write with its own card and yes (F3).
The uploads go under the upload plan (D-291); an upload outside it gets `manage-files`' upload card, whose one yes
covers its command, `commit_upload` and the commit's retries (F3).

## Choosing and creating `v<N>/`

1. Read the base folder's complete listing: every page, until one comes back short (`files.md` §10.4). N is one
   more than the highest `v<N>` name among all its items (1 when there is none); the conflict check sees files
   only, never folders (`files.md` §10.15). Never at storage root (K-07).
2. Run the ownership check on that listing as `folders.md` says (D-08).
3. Create `v<N>/` by `folders.md`'s `create_folder` rules (read it at this step, F5, F16). A duplicate for a
   `v<N>` the listing did not show means a folder the user cannot see holds that name: say so and offer the next
   N on a fresh card. Never send `conflict_action` (C-11).
4. A refused call here: `folders.md`, "Permissions and a refused files call".

## The transfer upload

Read `manage-files`' `references/transfer.md` before an upload or a download; its steps, Review card and retries are followed, not restated here, and where its next step for an outcome differs from the outcomes below, the outcomes below decide.

1. **When.** The transfer upload through `manage-files` (D-75) is used whenever the tool lists `request_upload`
   and the host has a shell that can run its command and reach the server (after outcome (e), never again in that
   conversation); it is never offered as a choice. Without that shell: the manual step, with no `request_upload`
   (F23, D-69, `transfer.md`, section 2).
2. **Values.** `filename` exactly `index.html` whatever the local file is called (D-01); `size_bytes` and
   `sha256` as measured; no `file_category`, no tags. Read `v<N>/` with `get_item` just before `request_upload`
   and send its own `storageLocation` (`manage-files`' rule P1).
3. **Verifier.** The shell that runs the command writes the link's one-time verifier file, never printed, as the
   live tool's `request_upload` asks (`link_challenge`, as `transfer.md` section 3 step 4 and `manage-files`'
   `references/link-verifier.md` say; the live tool decides where they differ, D-109, D-110, D-111).
4. **Card.** Outside the plan, `manage-files`' upload card (F3): the `request_upload` args, the target `v<N>/`
   folder in its visible part, the file's size and SHA-256, the command as `manage-files` builds it (the verifier
   file's path included, the link's secret never shown), never the file's content, the verifier's value, a token,
   or a header outside that command (D-07, D-110, D-111).
5. **Run.** The command runs once, in the shell that holds the working folder, never on a copy moved elsewhere.
   It returns no id: the landing check finds the file.
6. **Commit.** `commit_upload` only after the command answers `201`; then `upload_status` polled while
   `committing`, until `completed` or `failed`. The commit's retries are those `transfer.md` section 5 allows;
   they are not upload repeats.
7. **A no on the card.** Nothing runs; ask through the host's choice control (F37) "change something" (then a
   fresh card) or "Upload by hand" (the manual step); for the kit also "Don't store the kit".

Each outcome is said in plain words (F16):

| Outcome | What the skill does |
|---|---|
| (a) `FILE_TRANSFER_NOT_ENABLED`, or `FILE_TOO_LARGE` | the manual step into the same `v<N>/`; for `FILE_TOO_LARGE`, name the limit its message gives |
| (b) a 403 in any of its forms: on the `get_item` read, an `upstream_status: 403` on `request_upload`'s read of the folder, `NO_WRITE_ACCESS`, a `PORTAL_REJECTED` 403; told apart by its body as `folders.md` says | the F5 blocker (`folders.md`, "Permissions and a refused files call"), never the manual step |
| a `VERIFIER_INVALID` 403 from the command: the verifier file was missing or not this link's (`transfer.md`, section 6) | Never the F5 blocker: nothing more runs for that link; its verifier folder is deleted, a new verifier is made in a new folder and a new `request_upload` gets its own card, since the command changed (`manage-files`' `references/link-verifier.md` rule 7), D-110, D-111. A second `VERIFIER_INVALID` for the same file → the choice (D-111). |
| (c) `TRANSFERS_BUSY` or `STAGING_FULL` | the choice |
| (d) a link whose `expires_at` passed before its command ran (the usual path when the card's review outlasts the link, which lasts only minutes, D-109) | requested again with the same values and a new verifier, no question; a new card only when something other than `ticket_id` and `upload_url` changed (`transfer.md`, section 3 step 8, D-110) |
| (e) a command with no HTTP status (curl 6, 7, 28 or 35, `transfer.md`, section 5) | the manual step into the same `v<N>/`, and no further link is requested in this conversation: every later upload takes the manual step and every later download the Portal link |
| (f) a link that ended without `completed`, outside the commit's retries: an HTTP error from the command other than `VERIFIER_INVALID`, `commit_by` passed, `upload_status` `failed`, a `PORTAL_REJECTED` 409 | first list `v<N>/` and run the landing check: a pass means it landed (record it, nothing uploaded again); an `index.html` that fails it → the wrong-file case (`v<N+1>/`); no `index.html` → "nothing landed" → the choice |
| (g) `LOCATION_MISMATCH` | `get_item` again and one more request with its `storageLocation` |
| any other refusal of `request_upload` | shown in plain words, no card, no retry; ask the user |

**The choice** is the host's choice control with exactly "Try a new link" (a new `request_upload` with its own
card; a link's command never runs twice) and "Upload by hand" (the manual step), F37, D-67.

**The manual step** is a bold **Action required** with numbered steps, ending with F37's **Next** block, then a
wait (D-01, K-12):

1. Where the file is: `dist/index.html` or the user's file by its local path when the user's computer holds the
   working folder, otherwise delivered as a download.
2. The Portal folder link to `v<N>/`, as `folders.md`, "The Portal folder link" builds it (D-42), with the storage
   location and the folder as its full breadcrumb from the location's top level down to `v<N>/` (`files.md`
   §10.16).
3. In the Portal's Files screen, upload it there named exactly `index.html`.
4. Say when it is done.

Never `keep_both`, even when `manage-files` offers it after a 409: it saves `index (1).html`, which is never served
(C-11, §2.2 step 5); never overwrite.

## Landing check

After either path, list the folder: exactly one `index.html`, its size equal to the file measured, no
`index (1).html`, the right folder (F16). On a pass, and only then, record the `v<N>/` folder's id and the file's
size in LLD-4's "Uploaded files" (in index.html mode, or for an app without a design set or source, the intake
record's "Version folder" line, D-41), and the id as `runtime_package.path` in `manifests/app.json` (F6, F17, D-04),
on a first upload and on an amend's upload. `path` is that folder's id, never a folder path and never the base
folder's id (§2.2 step 5, §6.5).

**A repoint with no upload of its own** runs the same check on the existing folder against the size recorded for
it; a differing size, or none recorded → no repoint: the file goes into a new `v<N>/` with its own upload and
landing check (D-23, D-52). The only repoint target is the folder of LLD-4's latest "Uploaded files" line (or the
kit's folder chosen at an amend's step 0), or the intake record's last "Version folder" line; never an older
`v<N>/`, nor a folder whose content cannot be read or whose entry file is missing (F16, D-52).

When it fails, say what is wrong.

| Case | Then |
|---|---|
| Nothing landed (outcome (f) with no `index.html`, or a manual upload not done yet) | a transfer: the choice ("Try a new link" or "Upload by hand"); the manual step: its steps again; either way into the same `v<N>/` |
| A wrong file landed (wrong, partial or renamed; an upload answered 409 whose `index.html` fails) | leave that folder as it is; a new `v<N+1>/` (its own card), uploaded the same way |
| A 403 (any form in (b), on creating `v<N>/` or on the upload) | never "nothing landed" and never a reason to switch paths: the F5 blocker. A 403 from the command is not one of them: `VERIFIER_INVALID` as below, any other is outcome (f) (D-113). A `VERIFIER_INVALID` 403 from the command is not this either: its verifier folder is deleted, a new verifier is made in a new folder and a new `request_upload` gets its own card (`manage-files`' `references/link-verifier.md` rule 7); a second one for the same file → the choice. After the F5 blocker, one repeat of the refused call once the user says the grant is in place (for the upload, a new `request_upload` with its own card), which is not a retry |

- Never continue to the manifests before a landing check passes.
- Never repeat an upload unchanged: "Try a new link" is a new upload on the user's answer, and a `commit_upload`
  repeat that `transfer.md` allows is not an upload repeat.
- The permission a 403 here names: `folders.md`, "Permissions and a refused files call" (D-32).
- Never report an upload that did not happen (K-12).

## The app kit

Build modes only (F16, D-42, D-06). The kit is always the last of the build's files; only the completion checklist
follows (F45, D-148). It is packed after the Step 9 saves and their publishes (for a saved app not yet published,
after its last save; in an amend, after its republish), with LLD-4 and `manifests/app.json` holding the saved
`runtime_package.path` (D-81). Run exactly, from the working folder (F27):

`python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>`

It writes `<app_slug>-kit.zip` holding the design set with the tracker, the source with its `manifests/` (never
`node_modules/`, `dist/`, `.git/` or a possible secret, D-43) and `kit-manifest.json` (F16 lists the rest; the
script also packs the working folder's `manifests/`, and each `.env.<environment>` file, which holds no secret).

- `pack` never overwrites: it refuses (exit 1) when `<app_slug>-kit.zip` already exists in the working folder (an
  earlier kit). Rename that one locally first (for example `<app_slug>-kit.v<N>.zip` after the folder it was packed
  for, the date added when that name is taken), never delete it. Exit 1 is also an incomplete design set (complete
  it, F11); exit 2 a bad call (F27).
- `pack` prints the kit's size. Above 52,428,800 bytes it is not uploaded (F16, D-01, D-97): skip its upload (no
  `request_upload`, no manual step), say why, record "not stored" as that kit's LLD-4 line, and stress that the
  user's copy (F22) is then the only one.
- Otherwise it is uploaded as `index.html` is: the transfer upload, `filename` exactly `<app_slug>-kit.zip`,
  `size_bytes` and `sha256` as `pack` printed them, under the upload plan's yes (D-291), with the same outcomes,
  except that a kit whose landing check fails after a `PORTAL_REJECTED` 409 (another kit already in the folder) is
  never a new `v<N+1>/`: the kit was packed for this `v<N>/`, so it is the removal step below, the folder listed
  again, then a new link with its own card (D-75).
- The folder's listing is read just before the upload: it decides the removal step and gives the old kit's `id`.

**The removal step**, for a kit packed again whose folder still holds an old kit: a bold **Action required** with
exactly these steps, then F37's **Next** block and a wait; then list the folder again, and upload only once it holds
no `<app_slug>-kit.zip`.

1. Open the folder with this link: (the Portal folder link to that `v<N>/`, `folders.md`, "The Portal folder link")
2. In the Files screen, remove the old `<app_slug>-kit.zip` (only that file).
3. Tell me when it is done.

**The kit's manual step**, when the transfer is replaced: a bold **Action required** with exactly these steps
(renumbered when step 3 is left out), then the **Next** block and a wait:

1. The file: its local path and size in bytes, or the download delivered with the message.
2. Open the folder with this link: (the Portal folder link to that `v<N>/`)
3. Only when an old kit is still there: In the Files screen, remove the old `<app_slug>-kit.zip` (only that file).
4. Upload the file there, named exactly `<app_slug>-kit.zip`.
5. Tell me when it is done.

**The kit's landing check**: exactly one `<app_slug>-kit.zip`, its size equal to the local file's, no `(n)` copy;
on a replacement, an `id` different from the old kit's (taken from the listing that showed it before the removal
step); the same `id` is the wrong-file case. An upload's listing has no checksum (`files.md` §6.1). On a pass, add a
line to LLD-4's "App kit": the date, the folder, the kit's name, size, SHA-256 and file `id`; the latest line is the
current kit.

When it fails, say what is wrong.

- Nothing landed → the choice after a failed transfer, or the manual step's steps again, into the same `v<N>/`
  (a 403 in one of F16 (b)'s forms is never this case but the F5 blocker; a `VERIFIER_INVALID` 403 means a new verifier and a new link, and a second one for the same file the choice, as F16 says, D-111, D-112, D-113).
- A wrong file, a size that differs or a `(n)` copy → the user removes every wrong `<app_slug>-kit` file and every
  `(n)` copy (on a replacement, the old kit too), so the folder holds no kit; then the kit is uploaded again. The
  skill never deletes or overwrites.
- Not stored ("Don't store the kit" after a no on its card, or above the limit): record "not stored" as that kit's
  LLD-4 line, say a later change then needs the user's copies (F19 step 0), and go on. For a kit packed again and
  not stored, the older kit left in the folder is now out of date: say so.

`kit.py`'s messages are quoted as it prints them: `KIT WRITTEN — <path>` and, for a record kit,
`RECORD KIT WRITTEN — <path>`, each followed by `size:` and `sha256:`; `KIT OK — <path>` / `RECORD KIT OK — <path>`;
`KIT RESTORED — <path>` / `RECORD KIT RESTORED — <path>`; `KIT CHECK FAILED — <path>: do NOT restore or use this kit.`;
`DOCSET INCOMPLETE — the kit was not written. …`; `FAIL: …`; and for a bad argument argparse's own
`kit.py <command>: error: argument …`, exit 2 (D-97).

The kit is never served: only the exact `entry_file` is (§2.2 step 5, §6.5). `v<N>/` now holds the source and the
design documents, so access to it stays with the app's maintainers; app users need none to open the app (§2.2 steps 5 and 7). The kit is also given to the user (F22).

### The record kit

Index.html mode, and an app without a design set or source (F28), have nothing to pack: they get a record kit
instead (F16, D-91).

- **When:** once the acceptance run has written its results to the intake record (D-37), or after the last publish
  when the session ends first, with the record's last "Version folder" line naming the saved
  `runtime_package.path`.
- **Command**, exactly, from the working folder (F27):
  `python3 <skill>/scripts/kit.py pack-record 00_INTAKE_RECORD.md --slug <app_slug> --folder-id <v<N>/ folder id>`
- **Holds:** the intake record, the working folder's `manifests/` and `kit-manifest.json` (`"kind": "record"`).
- **Refuses** (exit 1) a record that does not name that folder id.
- Uploaded, landing-checked, replaced (the earlier local kit renamed first, the removal step for an old one in the
  folder) and restored exactly as the app kit, "not stored" included.
- Its line is the "Record kit" line in the intake record's "2. Storage and folders" (the date, the folder, the
  kit's size and SHA-256), not LLD-4.
- A fresh one after every update that adds a "9. Changes" line, after its republish and verify (for a saved app
  not live yet, after its save, F28), for the live (or, not live yet, the saved) `runtime_package.path`. A
  publish-only fix packs nothing (D-28).
- Replaced by the full kit once the app takes F28 path 2, 3 or 4.
- At F19 step 0, a record kit (`RECORD KIT OK`) sends the update to F28 (`update-without-source.md`).

### A kit packed again

In the build modes, every amend that uploads no new `v<N>/` (manifests only, a repoint, an `entry_file` or
`runtime_services.data` fix) ends, after its last save and publish and before F22's copies, with a fresh `pack`
whose `--folder-id` is the live `runtime_package.path` (the one just saved), the earlier local kit renamed first
(F16, D-44). The kit in that folder is replaced as above: the folder listed, the removal step when an old kit is
there, the upload, the kit's landing check and a new LLD-4 kit line. The new kit is the copy handed over (F22). A
publish-only fix packs nothing (D-28).

### Restoring the kit at F19 step 0

In the restore order right after the working folder's own copies when they are current (F19 step 0, D-81):

1. **Download** (D-75), when the folder listing's row for the kit shows it `saved` in `fsl-local`: `request_download`
   with the file id, its folder and its storage location from that row, into a new, empty folder inside the working
   folder, chosen by the skill, not asked (this overrides `transfer.md`, section 4 step 2), never over a file
   already there. The command runs once inside that folder; the saved file (its `save_as` name) is then
   `<kit.zip>`; its SHA-256 is compared with the one returned.

   | Answer | Then |
   |---|---|
   | a 403 | the F5 blocker, never the Portal link |
   | `FILE_FOLDER_MISMATCH` | read again, one more call (`transfer.md` section 4 step 3) |
   | a SHA-256 mismatch, capacity, or a failed command that reached the server (an HTTP status) | that file is not used: one new `request_download` into another new folder, else the Portal link |
   | a command with no HTTP status (curl 6, 7, 28 or 35, `transfer.md`, section 5) | the Portal link straight away, never a second link, and no further link in this conversation (F16 (e)) |
   | `FILE_TOO_LARGE` | the Portal link straight away, since the limit does not change between calls (F19 step 0) |

2. **By hand**: a row not `saved` in `fsl-local` (no call), a refused transfer, or no shell that can run the command
   and reach the server → the user downloads it through the Portal folder link to the live `runtime_package.path`
   folder and hands it over.
3. **Verify**, exactly: `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>`.
   Only on exit 0 with `KIT OK` (a `RECORD KIT OK` goes to F28 first, as "The record kit" above says): show the kit's build
   date (`built_at`, which verify prints) and ask whether the user has later copies of the design set and source
   (then those are used instead, D-43).
4. **Unpack**, when the user has no later copies, in the same step, exactly:
   `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>` (an empty or new folder inside the working folder).
5. **A failed verify**: the kit is never unpacked; say what failed. When the only problem it lists is exactly
   `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>`, the kit is not wrong by
   itself: F19 step 0 shows both ids and asks which is right, then verifies again with the kit's folder id when that
   is the right one (`amend.md`, "Restoring the design set and source", which holds the steps).
6. The close of a stale `amend` item and the comparison with the live manifests then follow F19 step 0, as
   `amend.md` says (D-06, D-42).

The live `index.html` for F28 paths 3–4 is downloaded the same way, from the live `runtime_package.path` folder's
listing, with the same answers (F28, D-75).

## An amend's upload

An amend that uploads a build always uses a new `v<N>/`, with a new kit there, packed last (F16, D-42). The rest of
the sequence is in `amend.md` (F19).
