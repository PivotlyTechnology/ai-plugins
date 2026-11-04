# Upload: the file, the `v<N>/` folder and the kits

Read at Step 8, at F19 step 0 (restoring the app kit) and for F28 paths 3–4 (downloading the live `index.html`).

## The limit and approvals

| Point | Rule |
|---|---|
| Limit | 52,428,800 bytes for any upload: the MCP server's transfer limit, which F16 keeps for the manual step too, although the Portal itself takes up to 209,715,200 bytes (`files.md` §7.13, §10.3; D-01, D-97); a lower server transfer limit is named by `FILE_TOO_LARGE` (D-75). |
| File measured | `dist/index.html`, or in index.html mode the user's file as measured when it was supplied (Step 1, a corrected file, or a replacement file under `update-without-source.md` path 1; F16, F26, F28). |
| Paths | The transfer upload, or the manual step (see "The manual step" below); the limit holds on both (F16). |
| Above the limit | Stop before any files call: the build must shrink, or in index.html mode the user must supply a smaller file (F16, D-01, D-97, K-12). |
| Approvals | Reads (listings, `get_item`, the conflict check) need none; creating `v<N>/` and each upload are writes, each with its own card and yes (F3). |

## The `v<N>/` folder

1. Always a new `v<N>/` under the app's base folder, never at storage root (K-07, F16).
2. Read the base folder's complete listing: every page, until one comes back with fewer items than the page size (`files.md` §10.4: 50 per page unless asked, at most 200, no total). N is one more than the highest `v<N>` name among all its items, 1 when there is none; the conflict check sees files only, never folders, so it never chooses N (`files.md` §10.15, F16).
3. Run the ownership check on that listing, as `folders.md`, "Ownership" says (D-08).
4. Create `v<N>/` by `folders.md`, "`create_folder`" (read it at this step; F5, F16). A duplicate refusal for a `v<N>` the listing did not show means a folder the user cannot see holds the name: say so and offer the next N on a fresh card (F16).
5. Never send `conflict_action` (C-11).

## The transfer upload

Read `manage-files`' `references/transfer.md` before an upload or a download; its steps, Review card and retries are followed, not restated here, and where its next step for an outcome differs from the outcomes below, the outcomes below decide.

| Point | Rule (F16, D-75) |
|---|---|
| Arguments | `filename` exactly `index.html` whatever the local file is called (D-01); `size_bytes` and `sha256` as measured; no `file_category`, no tags. |
| Folder | `v<N>/` read with `get_item` just before `request_upload`, and its own `storageLocation` sent (`manage-files` P1). |
| Card | `manage-files`' upload card (F3): the `request_upload` args, the target `v<N>/` folder in its visible part, the file's size and SHA-256; never its content, the command, a header or a token (D-07). |
| Command | Run once, in the shell that holds the working folder; never on a copy moved elsewhere. |
| No id | The upload returns none: the landing check finds the file. |
| When | Whenever the tool lists `request_upload` and the host has a shell that can run its command; never offered as a choice. Without that shell, the manual step, with no `request_upload` (F23, D-69, `transfer.md` section 2). |
| One yes | Covers its command, `commit_upload` and its retries (F3). |
| Commit | `commit_upload` only after the command answers `201` (state `staged`), before `commit_by`; then `upload_status` polled while `committing`, until `completed` or `failed`. The commit's retries are those `transfer.md` section 5 allows (after `NOT_STAGED` once the command answered `201`; after `staged` again with `PORTAL_TOKEN_REFUSED`, before `commit_by`; when the commit call itself failed before answering): no new card, and not upload repeats. |
| A no on the card | Nothing runs. Ask through the host's choice control (F37): "change something" (a fresh card) or "Upload by hand" (the manual step, same `v<N>/`); for the kit also "Don't store the kit". |

Each outcome is said to the user in plain words.

## Outcomes

| Outcome | What the skill does (F16, D-75) |
|---|---|
| (a) `FILE_TRANSFER_NOT_ENABLED` (transfer is off on the server), or `FILE_TOO_LARGE` (name the limit its message gives) | The manual step into the same `v<N>/`. |
| (b) A 403 in any of its forms: on the `get_item` read, an `upstream_status: 403` on `request_upload`'s read of the folder, `NO_WRITE_ACCESS`, a `PORTAL_REJECTED` 403 (told apart by its body as `folders.md` says) | The F5 blocker (`folders.md`, "Permissions and a refused files call"); never the manual step. |
| (c) `TRANSFERS_BUSY` or `STAGING_FULL` (the server is at capacity) | The choice below. |
| (d) A link whose `expires_at` passed before its command ran | Requested again with the same values, no question; a new card only when something changed (`transfer.md`, section 3 step 6). |
| (e) A command that cannot connect to the server (no answer: a name, proxy or connection failure) | The manual step into the same `v<N>/`. |
| (f) A link that ended without `completed`, outside the commit's retries (an HTTP error from the command, `commit_by` passed, `upload_status` `failed`, a `PORTAL_REJECTED` 409) | First list `v<N>/` and run the landing check: a pass means it landed (record it, nothing uploaded again); an `index.html` that fails it → the wrong-file case (`v<N+1>/`); no `index.html` → "nothing landed" → the choice. |
| (g) `LOCATION_MISMATCH` | `get_item` again and one more request with its `storageLocation`. |
| Any other refusal of `request_upload` | Shown in plain words; no card, no retry; ask the user. |

**The choice:** the host's choice control with exactly "Try a new link" (a new `request_upload` with its own card; a link's command never runs twice) and "Upload by hand" (the manual step, into the same `v<N>/`) (F37, D-67).

## The manual step

A bold **Action required** with numbered steps, then wait (F16, D-01, K-12):

1. Where the file is: `dist/index.html` or the user's file, by its local path when the user's computer holds the working folder, or delivered as a download.
2. The Portal folder link to `v<N>/`, as `folders.md`, "The Portal folder link" builds it (D-42).
3. The storage location, and the folder as its full breadcrumb from the location's top level down to `v<N>/` (`files.md` §10.16), in the Portal's Files screen.
4. Upload it there, named exactly `index.html`.
5. Say when it is done.

Every **Action required** in this file ends with F37's **Next** block.

## The landing check

List `v<N>/`: exactly one `index.html`, its size equal to the file measured, no `index (1).html`, the right folder (F16). A listing has no checksum (`files.md` §6.1).

- **On a pass, and only then:** record the `v<N>/` folder's id and the file's size in LLD-4's "Uploaded files" (in index.html mode, or for an app without a design set or source, the intake record's "Version folder" line, D-41), and the id as `runtime_package.path` (in `manifests/app.json` once it exists), on a first upload and on an amend's upload (F6, D-04). The app kit and F22's copies wait for this (F16).
- **A repoint with no upload of its own:** the same check on the existing folder against the size recorded for it; a differing size, or none recorded → no repoint: the file goes into a new `v<N>/` with its own upload and landing check (D-23, D-52).
- **The only repoint target** is the folder of the latest "Uploaded files" line (or the kit's folder chosen at an amend's step 0), or the intake record's last "Version folder" line; never an older `v<N>/`, even with a matching size, nor a folder whose content cannot be read or whose entry file is missing (F16, D-52). A new file never goes over an old one: the entry route reads the file in the `runtime_package.path` folder on every load (§2.2 check 4), and the Portal keeps a copy of the entry HTML from earlier visits for offline use (§3.7), so each version stays whole in its own `v<N>/` (F16).

When it fails, say what is wrong.

| Case | What follows (F16) |
|---|---|
| Nothing landed | The choice in "Outcomes", or for the manual step its steps again; either way into the same `v<N>/`. |
| A wrong file landed (wrong, partial or renamed; an upload answered 409 whose `index.html` fails the check) | Leave that folder as it is; `v<N+1>/` (its own card), uploaded the same way. |
| A 403 | Never "nothing landed": the F5 blocker. One repeat of the refused call once the user says the grant is in place (for the upload, a new `request_upload` with its own card) is not a retry. |

Never:

- `keep_both`, even when `manage-files` offers it after a 409: it saves `index (1).html`, never served (C-11, §2.2);
- continue to the manifests before a landing check passes (F16, F17);
- repeat an upload unchanged ("Try a new link" is a new upload on the user's answer; a `commit_upload` repeat that `transfer.md` allows is not an upload repeat);
- restate the permission a 403 here names: only `folders.md`, "Permissions and a refused files call" names it (D-32);
- report an upload that did not happen (K-12).

## The app kit

Build modes only (D-06, D-42). The kit is always the last upload: after the Step 9 saves and their publishes (for a saved app not yet published, after its last save; in an amend, after its republish), with LLD-4 holding the saved `runtime_package.path` (D-81). Run exactly, from the working folder (F27):

`python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>`

The kit holds the design set with the tracker, the source with its `manifests/` (never `node_modules/`, `dist/`, `.git/` or a possible secret, D-43) and `kit-manifest.json` (F16 lists the rest).

| `pack` answer | What follows (F16, F27) |
|---|---|
| Exit 1: an earlier `<app_slug>-kit.zip` in the working folder (`pack` never overwrites) | Rename that one locally (for example `<app_slug>-kit.v<N>.zip` after the folder it was packed for, with the date added when that name is taken), never delete it; then pack again. |
| Exit 1: an incomplete design set | Complete it (F11), then pack again. |
| Exit 2 | A bad call (F27). |
| The kit's size, as `pack` prints it, above 52,428,800 bytes | It is not uploaded (F16, D-01, D-97): skip its upload (no `request_upload`, no manual step), say why, record "not stored" as that kit's LLD-4 line, and stress that the user's copy (F22) is then the only one. |

**Upload.** Otherwise the kit is uploaded as `index.html` is (D-75): the transfer upload, `filename` exactly `<app_slug>-kit.zip`, `size_bytes` and `sha256` as `pack` printed them, its own card, the same outcomes, except that a kit whose landing check fails after a `PORTAL_REJECTED` 409 (another kit already in the folder) is never a new `v<N+1>/`: the kit was packed for this `v<N>/`, so it is the removal step below, the folder listed again, then a new link with its own card. Read the folder's listing just before the upload: it decides the removal step and gives the old kit's `id`.

**Removal step**, for a kit packed again whose folder still holds an old kit: a bold **Action required** with exactly these numbered steps:

1. "Open the folder with this link:" and the Portal folder link to that `v<N>/`.
2. "In the Files screen, remove the old `<app_slug>-kit.zip` (only that file)."
3. "Tell me when it is done."

Then list the folder again; upload only once it holds no `<app_slug>-kit.zip` (F16).

**The kit's manual step**, when the transfer is replaced: a bold **Action required** with exactly these numbered steps (renumbered when step 3 is left out):

1. The file: its local path and size in bytes, or the download delivered with the message.
2. "Open the folder with this link:" and the Portal folder link to that `v<N>/`.
3. Only when an old kit is still there: "In the Files screen, remove the old `<app_slug>-kit.zip` (only that file)."
4. "Upload the file there, named exactly `<app_slug>-kit.zip`."
5. "Tell me when it is done."

**The kit's landing check:** exactly one `<app_slug>-kit.zip`, its size equal to the local file's, no `(n)` copy; on a replacement, an `id` different from the old kit's, taken from the listing that showed it before the removal step (the same `id` is the wrong-file case); an upload's listing has no checksum (`files.md` §6.1). On a pass, a new line in LLD-4's "App kit": the date, the folder, the kit's name, size, SHA-256 and file `id`; the latest line is the current kit (F16).

`kit.py`'s messages, quoted as it prints them (D-97):

| Message | Meaning |
|---|---|
| `KIT WRITTEN — <path>` (`RECORD KIT WRITTEN — <path>` for a record kit), then `size: <n> bytes` and `sha256: <hash>` | packed; these two values go into the upload |
| `KIT OK — <path>` / `RECORD KIT OK — <path>`, then the kind, slug, folder id and `built_at` | verify passed |
| `KIT RESTORED — <path>` / `RECORD KIT RESTORED — <path>`, then that every hash matches and where each part was written | unpack done; use the folders as it prints them |
| `KIT CHECK FAILED — <path>: do NOT restore or use this kit.` and one line per problem | verify failed |
| `DOCSET INCOMPLETE — the kit was not written. …` and one line per gap | incomplete design set (F11) |
| `FAIL: …` (for example `FAIL: <path> already exists — a kit is never overwritten: move or rename it, then pack again.`) | say what it names; exit 2 is a bad call (F27) |

When it fails, say what is wrong.

| Case | What follows (F16) |
|---|---|
| Nothing landed | The choice after a failed transfer, or the manual step's steps again, into the same `v<N>/` (a 403 is the F5 blocker). |
| A wrong file, a size that differs, or a `(n)` copy | The user removes every wrong `<app_slug>-kit` file and every `(n)` copy (on a replacement, the old kit too), so the folder holds no kit; then the kit is uploaded again. |
| A kit not stored ("Don't store the kit", or above the limit) | "not stored" as that kit's LLD-4 line; a later change then needs the user's copies (F19 step 0). A kit packed again and not stored: say that the older kit left in the folder is now out of date. |

The kit is never served: only the exact `entry_file` is (§2.2). `v<N>/` now holds the source and design documents, so access to it is kept to the app's maintainers. The kit is also given to the user (F22).

### The record kit

Index.html mode, and an app without a design set or source (F28), have no design set or source to pack: they get a record kit instead (D-91). Once the acceptance run has written its results to the intake record (D-37; when the session ends before the run, after the last publish), with the record's last "Version folder" line naming the saved `runtime_package.path`, run exactly `python3 <skill>/scripts/kit.py pack-record 00_INTAKE_RECORD.md --slug <app_slug> --folder-id <v<N>/ folder id>` from the working folder (F27). It writes `<app_slug>-kit.zip` holding the intake record, the working folder's `manifests/` and `kit-manifest.json` (`"kind": "record"`), and refuses (exit 1) a record that does not name that folder id. It is uploaded, landing-checked, replaced (the earlier local kit renamed first, the user's removal step for an old one in the folder) and restored exactly as the app kit, its "not stored" case included; its line goes in the record's "2. Storage and folders" ("Record kit": the date, the folder, the kit's size and SHA-256), not LLD-4. Every update that adds a line to the record's "9. Changes" ends, after its republish and verify, with a fresh record kit for the live `runtime_package.path`; a publish-only fix packs nothing (D-28). Once the app takes F28 path 2, 3 or 4, its full kit replaces the record kit (F16).

Its refusal prints `FAIL: 00_INTAKE_RECORD.md does not name the folder id <id> — record its "Version folder" line in "2. Storage and folders" first, then pack again (F16, D-91).` At F19 step 0, a kit whose verify prints `RECORD KIT OK` sends the update to F28 (`update-without-source.md`).

### A kit packed again

In the build modes, every amend that uploads no new `v<N>/` (manifests only, a repoint, an `entry_file` or `runtime_services.data` fix) ends, after its last save and publish and before F22's copies, with a fresh `pack` whose `--folder-id` is the live `runtime_package.path` (the one just saved), the earlier local kit renamed first (F16, D-44). The kit in that folder is replaced as in "The app kit": the folder listed first, the user's removal step when an old kit is there, then the upload; then the kit's landing check and a new LLD-4 kit line. The new kit is the copy handed over (F22). A publish-only fix packs nothing (D-28).

### Restoring a kit at F19 step 0

In the restore order, right after the working folder's own copies when they are current (D-81). The same download takes the live `index.html` for F28 paths 3–4.

1. When the folder listing's row for the kit shows it `saved` in `fsl-local`: `request_download` (D-75) into a new, empty folder inside the working folder, chosen by the skill (never over a file already there), with the file id, its folder and its storage location from that row; the command run once inside that folder. The saved file (its `save_as` name) is then `<kit.zip>`; compare its SHA-256 with the one returned.
2. A 403 → the F5 blocker (`folders.md`, "Permissions and a refused files call"), never the Portal link. `FILE_FOLDER_MISMATCH` → read again, one more call (`transfer.md` section 4 step 3). A SHA-256 mismatch, capacity (`TRANSFERS_BUSY`, `STAGING_FULL`) or a failed command → that file is not used: one new `request_download` into another new folder, else the Portal link. `FILE_TOO_LARGE` → the Portal link straight away, since the limit does not change between calls (F19 step 0).
3. A row not `saved` in `fsl-local` (no call), a refused transfer, or no shell that can run the command and reach the server → the user downloads it through the Portal folder link to the live `runtime_package.path` folder and hands it over (F19, D-42).
4. Then exactly `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>`. Only on exit 0 with `KIT OK` (a `RECORD KIT OK` goes to F28 first, as "The record kit" above says), show the kit's build date (`built_at`, which verify prints) and ask whether the user has later copies of the design set and source (then those are used instead, D-43); otherwise exactly `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>` (an empty or new folder inside the working folder, F27).
5. A kit whose verify fails is never unpacked: say what failed. When the only problem it lists is exactly `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>`, the kit is not wrong by itself: F19 step 0 shows both ids and asks which is right, then verifies again with the kit's folder id when that is the right one (`amend.md`, "Restoring the design set and source", holds the steps; not restated here).

The close of a stale `amend` item and the comparison with the live manifests then follow F19 step 0, as `amend.md` says (not restated here) (D-06, D-42).

## An amend's upload

Always a new `v<N>/`, with a new kit there, the last upload (D-42, D-81); the rest of the sequence is in `amend.md` (F19).
