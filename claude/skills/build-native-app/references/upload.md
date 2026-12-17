# Upload: the file, the `v<N>/` folder and the app kit

Read at Step 8, for F28 path 1 (a replacement file's upload), at F19 step 0 (restoring the app kit) and for F28
paths 3–4 (downloading the live `index.html`). Folder rules and permissions are in `folders.md` (D-32).

**No storage location enabled.** While no storage location is enabled, the upload stops before any files call,
as F5 says (`folders.md`, D-136, D-165).

**Every built file (P17, D-114).** Every built file goes into the same `v<N>/` under its own name: `dist/index.html`
first, then each `dist/index.<environment>.html`, each with everything below (measured, uploaded and
landing-checked as for `index.html`). `runtime_package.entry_file` stays `index.html`, the home build (P14).
LLD-4 (or the intake record) records each file with its environment, size and SHA-256. An incomplete environment is
not built and not uploaded. In index.html mode another environment's file comes from the user and goes beside the
first as `index.<environment>.html`.

## The limit and approvals

- **The file measured** (F16): `dist/index.html`; in index.html mode the user's file, as measured when it was
  supplied (Step 1, a corrected file, or a replacement file under `update-without-source.md` path 1; F26, F28).
- **The limit**, for any upload and on both paths (the transfer upload and the manual step): 52,428,800 bytes, the
  MCP server's transfer limit, kept for the manual step too by choice although the Portal itself takes up to
  209,715,200 bytes (`files.md` §7.13, §10.3; D-01, D-97, K-12). A server whose transfer limit is lower names it in
  `FILE_TOO_LARGE` (D-75).
- **Above 52,428,800 bytes**, stop before any files call: the build must shrink, or in index.html mode the user must
  supply a smaller file.
- **Approvals** (F3): listings, conflict checks and reads need no approval; creating `v<N>/` has its own card and its
  own yes, and the uploads go under the upload plan's one yes (below, D-291).

## The upload plan

Once `v<N>/` exists and before its first upload (F16, D-291), show every file this build or amend uploads into it, in
one table: #, file, when (now; the kit after the Step 9 saves and publishes; the checklist at the end, F45 point 3),
size and SHA-256 (for the kit and the checklist: "when packed" / "when written"):

- the build modes: `index.html`, each `index.<environment>.html` (P17), `<app_slug>-kit.zip` and
  `<app_slug>-checklist-r<R>.md`;
- index.html mode: the user's file, the record kit and the checklist;
- an amend that uploads no new build (manifests only, a repoint): only its fresh kit and the checklist.

It ends with exactly this note: "**One yes for all uploads:** I upload the built files now, and the app kit and the completion checklist as soon as each is ready, into this same folder, without asking again. I check that each file landed. If an upload is refused or fails, I stop and ask you."

Its options (F37) are "Confirm, upload all" and "Change something"; a file taken out of the plan is said in the
table (the kit: "Don't store the kit", recorded as "The app kit" says). On the yes, in exactly these words:
"The user's yes to the upload plan is the yes for each upload it lists, with the values shown: its `request_upload`, the command `manage-files` builds, its `commit_upload` and their retries. This replaces `manage-files`' upload card for those uploads only: the run shows one progress table instead. Anything not in the plan, or changed from it, needs its own yes, on its own card."

- **The progress table** lists each upload as it ends: #, file, size, SHA-256, result (landed, its landing check
  passed; manual step; not stored; failed).
- **Errors:** the outcomes below keep their own questions and cards (a stop on an error is not covered by the plan);
  the plan goes on after the user's answer.
- **A stop or an end** before the plan is done names, in its message, each planned file not uploaded yet and why (F39).
- The kit packed again after a corrected manifest is the plan's kit.
- **Uploads outside the plan** (the checklist at a D-136 stop before the plan, after "Wait and check" or a completion
  check, F45 point 3; a re-upload) each get `manage-files`' upload card, loaded from `manage-files` and rendered as its
  render procedure says, the same way every time, its Markdown fallback included (F3, D-293).

## The `v<N>/` folder

1. Always a new `v<N>/` under the app's base folder, never at storage root (K-07).
2. Read the base folder's complete listing: every page, until one comes back with fewer items than the page size
   (`files.md` §10.4: 50 per page unless asked, at most 200, folders first and then by name, no total).
3. Run the ownership check on that listing (`folders.md`, "Ownership"; D-08).
4. N is one more than the highest `v<N>` name among all its items (1 when there is none); the conflict check sees
   files only, never folders (`files.md` §10.15).
5. Create `v<N>/` by `folders.md`'s `create_folder` rules (read it at this step, F5, F16): its own card with the
   ownership tag, its id read back from a fresh complete listing of the base by its exact name (a new folder it does not show is the
   F5 blocker: it takes the base's grant, so the claim `folder/list` is missing). A duplicate for a
   `v<N>` the listing did not show means a folder the user cannot see holds it: say so and offer the next N on a
   fresh card.
6. Never send `conflict_action` (C-11).

## The transfer upload

Read `manage-files`' `references/transfer.md` before an upload or a download; its steps, Review card and retries are followed, not restated here, and where its next step for an outcome differs from the outcomes below, the outcomes below decide.

- **When** (F23, D-69): whenever the tool lists `request_upload` and the host has a shell that can run its command and
  reach the server (after outcome (e) below, never again in that conversation). It is never offered as a choice.
  Without that shell, the manual step, with no `request_upload` (`transfer.md`, section 2).
- **The args** (D-75): `filename` exactly `index.html` whatever the local file is called (D-01), `size_bytes` and
  `sha256` as measured, no `file_category`, no tags. Read `v<N>/` with `get_item` just before `request_upload` and
  send its own `storageLocation` (`manage-files`' P1).
- **The Review card**, for an upload outside the plan, is `manage-files`' upload card (F3): its JSON panel holds the complete args (the `request_upload` args), the target `v<N>/` folder in
  its visible part, the file's size and SHA-256, and the command as `manage-files` builds it (the verifier file's path
  included, the link's secret never shown), never the file's content, the verifier's value, a token,
  or a header outside that command (D-07, D-110, D-111). One yes
  covers its command, `commit_upload` and the commit's retries, and the re-request of a link that expired before its
  command ran (F3).
- **The command** runs once, in the shell that holds the working folder, never on a copy moved elsewhere. That shell
  also writes the link's one-time verifier file, never printed, as the live tool's `request_upload` asks
  (`link_challenge`, as `transfer.md` section 3 step 4 and `manage-files`' `references/link-verifier.md` say; the live
  tool decides where they differ, F16, D-109, D-110, D-111).
- **The commit:** `commit_upload` only after the command answers `201` (state `staged`), before `commit_by`; then
  `upload_status` polled while `committing`, until `completed` or `failed`. The commit's retries are those
  `transfer.md` section 5 allows (after `NOT_STAGED` once the command answered `201`; after `staged` again with
  `PORTAL_TOKEN_REFUSED`, before `commit_by`; when the commit call itself failed before answering): no new card, and
  not upload repeats.
- **No id is returned:** the landing check finds the file (see "Landing check" below).
- **A no on the card:** nothing runs; ask through the host's choice control (F37) whether to change something (then a
  fresh card) or "Upload by hand" (the manual step, into the same `v<N>/`); for the app kit, "Don't store the kit" is
  a third answer (see "The app kit" below).
- Each outcome is said to the user in plain words.

## Outcomes

F16's outcomes (a)–(f) and the other refusals:

| Outcome | What the skill does |
|---|---|
| (a) `FILE_TRANSFER_NOT_ENABLED`, or `FILE_TOO_LARGE` (name the limit its message gives) | The manual step, into the same `v<N>/`. |
| (b) A 403 in any of its forms: on the `get_item` read, an `upstream_status: 403` on `request_upload`'s read of the folder, `NO_WRITE_ACCESS`, a `PORTAL_REJECTED` 403; told apart by its body as `folders.md` says | The F5 blocker (`folders.md`, "Permissions and a refused files call"), never the manual step. |
| A `VERIFIER_INVALID` 403 from the command (not (b): the verifier file was missing or not this link's, `transfer.md`, section 6) | Never the F5 blocker: nothing more runs for that link; its verifier folder is deleted, a new verifier is made in a new folder and a new `request_upload` gets its own card, since the command changed (`manage-files`' `references/link-verifier.md` rule 7), D-110, D-111. A second `VERIFIER_INVALID` for the same file → the choice (see "The choice after a failed transfer" below, D-111). |
| (c) `TRANSFERS_BUSY` or `STAGING_FULL` (the server is at capacity) | The choice (see "The choice after a failed transfer" below). |
| (d) A link whose `expires_at` passed before its command ran (a link lasts only minutes, so after the card's yes this is the usual path, not a fault, D-109) | Requested again with the same values and a new verifier, no question; a new card only when something other than `ticket_id` and `upload_url` changed (`transfer.md`, section 3 step 8, D-110). |
| (e) A command with no HTTP status (curl 6, 7, 28 or 35, `transfer.md`, section 5) | The manual step, into the same `v<N>/`, and no further link is requested in this conversation: every later upload takes the manual step and every later download the Portal link. |
| (f) A link that ended without `completed`, outside the commit's retries (an HTTP error from the command other than `VERIFIER_INVALID`, `commit_by` passed, `upload_status` `failed`, a `PORTAL_REJECTED` 409) | First list `v<N>/` and run the landing check: a pass means it landed (record it, nothing uploaded again); an `index.html` that fails it → the wrong-file case (`v<N+1>/`); no `index.html` → "nothing landed" → the choice. |
| `LOCATION_MISMATCH` | `get_item` again and one more request with its `storageLocation`. |
| Any other refusal of `request_upload` | Shown in plain words, no card, no retry; ask the user. |

## The choice after a failed transfer

The host's choice control (F37, D-67) with exactly two answers:

- "Try a new link": a new `request_upload` with its own card; a link's command never runs twice.
- "Upload by hand": the manual step, into the same `v<N>/`.

## The manual step

A bold **Action required** with numbered steps, ending with F37's **Next** block, then wait (F16):

1. Where the file is: `dist/index.html` or the user's file, by its local path when the user's computer holds the
   working folder, otherwise delivered as a download.
2. The Portal folder link to `v<N>/`, as `folders.md`, "The Portal folder link" builds it (D-42), which opens it in
   the Portal's Files screen.
3. The storage location, and the folder as its full breadcrumb from the location's top level down to `v<N>/`
   (`files.md` §10.16).
4. Upload it there, named exactly `index.html` (D-01, K-12).
5. Say when it is done.

## Landing check

List the folder (`files.md` §10.4): exactly one `index.html`, its size equal to the file measured, no
`index (1).html`, the right folder (F16); each `index.<environment>.html` checked the same way under its own name
(P17).

**On a pass, and only then:** record the `v<N>/` folder's id and the file's size in LLD-4's "Uploaded files" (in
index.html mode, or for an app without a design set or source, the intake record's "Version folder" line, D-41), and
the id as `runtime_package.path` in `manifests/app.json` once that file exists (F6, F17, D-04), on a first upload and
on an amend's upload. The app kit and F22's copies wait for this.

**A repoint with no upload of its own** (D-23, D-52): the same check on the existing folder against the size recorded
for it. Equal → it passes; a differing size, or none recorded → no repoint: the file (the current verified build, or
the user's file) goes into a new `v<N>/` with its own upload and landing check. The only repoint target is the folder
of LLD-4's latest "Uploaded files" line (or the kit's folder chosen at an amend's step 0), or the intake record's last
"Version folder" line; never an older `v<N>/`, even with a matching size, and never a folder whose content cannot be
read or whose entry file is missing (F16).

When it fails, say what is wrong.

| Case | What happens |
|---|---|
| Nothing landed | For a transfer, the choice above ("Try a new link" or "Upload by hand"); for the manual step, its steps again; either way into the same `v<N>/`. |
| A wrong file landed (wrong, partial or renamed; a 409 whose `index.html` fails the check) | Leave that folder as it is and use `v<N+1>/` (its own card), uploaded the same way. |
| A 403 (any form in (b), on creating `v<N>/` or on the upload) | Never "nothing landed" and never a reason to switch paths: the F5 blocker. One repeat of the refused call once the user says the grant is in place (for the upload, a new `request_upload` with its own card), which is not a retry. A 403 from the command is not one of them: `VERIFIER_INVALID` as below, any other is outcome (f) (D-113); a `VERIFIER_INVALID` 403 from the command is not this either: its verifier folder is deleted, a new verifier is made in a new folder and a new `request_upload` gets its own card, since the command changed (`manage-files`' `references/link-verifier.md` rule 7); a second one for the same file → the choice (D-110, D-111). |

- Never `keep_both`, even when `manage-files` offers it after a 409: it saves `index (1).html`, which is never served
  (C-11, §2.2 step 5); never overwrite.
- Never continue to the manifests before a landing check passes.
- Never repeat an upload unchanged: "Try a new link" is a new upload on the user's answer, and a `commit_upload`
  repeat that `transfer.md` allows is not an upload repeat.
- The permission a 403 here names: `folders.md`, "Permissions and a refused files call" names it (D-32); it is not
  restated here.
- Never report an upload that did not happen (K-12).

## The app kit

Build modes only (D-06, D-42). The kit is always the last of the build's files (only the completion checklist follows, F45, D-148; D-81): after the Step 9 saves and their publishes
(for a saved app not yet published, after its last save; in an amend, after its republish), with LLD-4 and
`manifests/app.json` holding the saved `runtime_package.path`. From the working folder, run exactly (F27):

`python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>`

It writes `<app_slug>-kit.zip`, holding the 11-document design set with the tracker (and a port's `00_SOURCE_ANALYSIS.md`; never a snapshot; `verify` and `unpack` also accept a legacy kit's 03, 05 and 06, D-229), the source with its `manifests/` (never `node_modules/`, `dist/`, `.git/` or a file that may hold a secret, D-43) and `kit-manifest.json` (F16 lists the rest).

- **Never overwrites:** `pack` refuses (exit 1) when `<app_slug>-kit.zip` already exists in the working folder (an
  earlier kit). First rename that one locally (for example `<app_slug>-kit.v<N>.zip` after the folder it was packed
  for, with the date added when that name is taken), never delete it, then pack again.
- **Exit 1** is also an incomplete design set: complete it (F11), then pack again. **Exit 2** is a bad call (F27).
- **Its size**, which `pack` prints: above 52,428,800 bytes the kit is not uploaded (F16, D-01, D-97). Skip its upload
  (no `request_upload`, no manual step), say why, record "not stored" as that kit's LLD-4 line, and stress that the
  user's copy (F22) is then the only one.
- **Otherwise** it is uploaded as `index.html` is (D-75): the transfer upload into that `v<N>/`, `filename` exactly
  `<app_slug>-kit.zip`, `size_bytes` and `sha256` as `pack` printed them, under the upload plan's yes (D-291), with the same outcomes,
  except that a kit whose landing check fails after a `PORTAL_REJECTED` 409 (another kit already in the folder) is
  never a new `v<N+1>/`: the kit was packed for this `v<N>/`, so it is the removal step below, the folder listed
  again, then a new link with its own card.
- **The folder's listing** is read just before the upload: it decides the removal step and, on a replacement, gives
  the old kit's `id`.

**The removal step**, for a kit packed again whose folder still holds an old kit (the skill never deletes): first a
bold **Action required** with exactly these numbered steps, ending with F37's **Next** block:

1. Open the folder with this link: (the Portal folder link to that `v<N>/`, `folders.md`, "The Portal folder link")
2. In the Files screen, remove the old `<app_slug>-kit.zip` (only that file).
3. Tell me when it is done.

Then list the folder again, and upload only once it holds no `<app_slug>-kit.zip`.

**The kit's manual step**, when the transfer is replaced: a bold **Action required** with exactly these numbered
steps (renumbered when step 3 is left out), ending with F37's **Next** block:

1. The file: its local path and size in bytes, or the download delivered with the message.
2. Open the folder with this link: (the Portal folder link to that `v<N>/`)
3. Only when an old kit is still there: In the Files screen, remove the old `<app_slug>-kit.zip` (only that file).
4. Upload the file there, named exactly `<app_slug>-kit.zip`.
5. Tell me when it is done.

**The kit's landing check:** list the folder: exactly one `<app_slug>-kit.zip`, its size equal to the local file's,
no `(n)` copy. On a replacement, its `id` must differ from the old kit's, taken from the listing that showed it
before the removal step; the same `id` is the wrong-file case. An upload's listing has no checksum (`files.md` §6.1).
On a pass, add a line to LLD-4's "App kit": the date, the folder, the kit's name, size, SHA-256 and file `id`. The
latest line is the current kit.

**`kit.py`'s messages**, quoted as it prints them (D-97):

| Message | Meaning |
|---|---|
| `KIT WRITTEN — <path>`, then `size:` and `sha256:` lines | `pack` wrote the kit |
| `RECORD KIT WRITTEN — <path>`, then `size:` and `sha256:` lines | `pack-record` wrote a record kit |
| `KIT OK — <path>` / `RECORD KIT OK — <path>` | `verify` passed |
| `KIT RESTORED — <path>` / `RECORD KIT RESTORED — <path>` | `unpack` restored it |
| `KIT CHECK FAILED — <path>: do NOT restore or use this kit.` | `verify` or `unpack` found problems, each listed (exit 1) |
| `DOCSET INCOMPLETE — the kit was not written. …` | the design set is incomplete (exit 1) |
| `FAIL: …` | any other refusal (exit 1 or 2) |
| `kit.py <command>: error: argument …` | argparse's own bad-argument message (exit 2) |

When it fails, say what is wrong.

| Case | What happens |
|---|---|
| Nothing landed | The choice after a failed transfer, or the manual step's steps again, into the same `v<N>/` (a 403 in one of F16 (b)'s forms is never this case but the F5 blocker; a `VERIFIER_INVALID` 403 means a new verifier and a new link, and a second one for the same file the choice, as F16 says, D-111, D-112, D-113). |
| A wrong file, a size that differs or a `(n)` copy | The user removes every wrong `<app_slug>-kit` file and every `(n)` copy in the Files screen (on a replacement, the old kit too), so the folder holds no kit; then the kit is uploaded again. |
| Not stored ("Don't store the kit", or too large) | Record "not stored" as that kit's LLD-4 line, say that a later change then needs the user's copies (F19 step 0), and go on (F16). For a kit packed again and not stored: the older kit left in the folder is now out of date; say so. |

The kit is never served: only the exact `entry_file` is (§2.2). `v<N>/` now holds the source and the design
documents, so access to it is kept to the app's maintainers; app users need none to open the app (§2.2 steps 5 and 7). The
kit is also given to the user (F22).

### The record kit

For index.html mode and an app without a design set or source (F28), which have nothing to pack (D-91):

- **When:** once the acceptance run has written its results to the intake record (D-37; when the session ends before
  the run, after the last publish), with the record's last "Version folder" line naming the saved
  `runtime_package.path`.
- **The command**, from the working folder (F27), exactly:

  `python3 <skill>/scripts/kit.py pack-record 00_INTAKE_RECORD.md --slug <app_slug> --folder-id <v<N>/ folder id>`

- **What it holds:** `<app_slug>-kit.zip` with the intake record, the working folder's `manifests/` and
  `kit-manifest.json` (`"kind": "record"`). It refuses (exit 1) a record that does not name that folder id.
- **Like the app kit:** uploaded, landing-checked, replaced (the earlier local kit renamed first, the user's removal
  step for an old one in the folder) and restored exactly as the app kit, "not stored" included. Once restored, its
  `<dir>/00_INTAKE_RECORD.md` and `<dir>/manifests/` are moved to the working folder's root (never over newer files),
  where `pack-record` reads them (F28).
- **Its line** goes in the intake record's "2. Storage and folders" ("Record kit": the date, the folder, the kit's
  size and SHA-256), not LLD-4.
- **A fresh one** after every update that adds a "9. Changes" line, after its republish and verify (for a saved app
  that is not live yet, after its save), for the live (or, not live yet, the saved) `runtime_package.path`. A
  publish-only fix packs nothing (D-28).
- **Replaced by the full kit** once the app takes F28 path 2, 3 or 4.
- **At F19 step 0** a record kit (`RECORD KIT OK`) sends the update to F28.

### A kit packed again

As F16 says (D-44): in the build modes, every amend that uploads no new `v<N>/` (manifests only, a repoint, an
`entry_file` or `runtime_services.data` fix, F19) ends, after its last save and publish and before F22's copies, with
a fresh `pack` whose `--folder-id` is the live `runtime_package.path` (the one just saved), the earlier local kit
renamed first. The kit in that folder is replaced as above: the folder listed first, the user's removal step when an
old kit is there, then the upload; then the kit's landing check and a new LLD-4 kit line. The new kit is the copy
handed over (F22). A publish-only fix packs nothing (D-28).

### Restoring the kit at F19 step 0

In the restore order, right after the working folder's own copies when they are current (D-81). The live
`runtime_package.path` folder's listing (`files.md` §10.4) shows the kit's row.

1. **The row shows it `saved` in `fsl-local`:** download it with `request_download` (D-75) into a new, empty folder
   inside the working folder, chosen by the skill, not asked (this overrides `transfer.md`, section 4 step 2), never
   over a file already there. The file id, its folder and its storage location come from that row; the command runs
   once inside that folder; the saved file (its `save_as` name) is then `<kit.zip>`, and its SHA-256 is compared with
   the one returned.

   | Outcome | What happens |
   |---|---|
   | A 403 (on the read or on `request_download`) | The F5 blocker, never the Portal link. |
   | `FILE_FOLDER_MISMATCH` | Read it again with `get_item`, one more call (`transfer.md` section 4 step 3). |
   | A SHA-256 mismatch, capacity (`TRANSFERS_BUSY` / `STAGING_FULL`) or a failed command that reached the server (an HTTP status) | That file is not used: one new `request_download` into another new folder, else the Portal link. |
   | A command with no HTTP status (curl 6, 7, 28 or 35, `transfer.md`, section 5) | The Portal link straight away, never a second link, and no further link in this conversation (F16 (e)). |
   | `FILE_TOO_LARGE` | The Portal link straight away, since the limit does not change between calls (F19 step 0). |

2. **A row not `saved` in `fsl-local`** (no call), a refused transfer (`FILE_TRANSFER_NOT_ENABLED`), or no shell that can run the command and reach
   the server: the user downloads it through the Portal folder link to the live `runtime_package.path` folder
   (`folders.md`, "The Portal folder link") and hands it over.
3. Then run exactly:

   `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>`

4. Only on exit 0 with `KIT OK` (a `RECORD KIT OK` goes to F28 first, as "The record kit" says): show the kit's build
   date (`built_at`, which verify prints) and ask whether the user has later copies of the design set and source
   (then those are used instead, D-43). Otherwise (the user has no later copies), in the same step, run exactly:

   `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>`

   with `<dir>` an empty or new folder inside the working folder. `<dir>/design/` is then `<docset>` and
   `<dir>/<app_slug>/`, as `unpack` prints it, the `<app folder>` (F19).
5. A kit whose verify fails is never unpacked: say what failed. When the only problem it lists is exactly
   `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>`, the kit is not wrong by
   itself: F19 step 0 shows both ids and asks which is right, then verifies again with the kit's folder id when that
   is the right one (`amend.md`, "Restoring the design set and source", which holds the steps; not restated here).
6. The close of a stale `amend` item and the comparison with the live manifests then follow F19 step 0, as `amend.md`
   says (not restated here; D-06, D-42).

The same download, its row checked first and run inside a new empty folder with these outcomes, fetches the live
`index.html` for F28 paths 3 and 4 (D-75).

## An amend's upload

Always a new `v<N>/`, with a new kit there (D-42): the old folder is never written over, and the live app keeps
serving it until the republish (§2.2). Only the Portal's stored copy of the entry route, used when the API does not
answer within 6000 ms, can still show the old build for a while (§3.7). The rest of the sequence is in `amend.md`
(F19).
