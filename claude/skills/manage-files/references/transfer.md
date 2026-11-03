# File transfer with `operation_files`

Read before any upload or download, and when a transfer operation is refused or fails. Sources: the Files reference (`§`, not shipped), the tool supplement `files.tool.md` (ids S, G, T, A) and this skill's policies (P1–P11).

## 1. When to use it

- **Every upload** goes through the transfer flow (P2):
  - a file on the user's machine → section 3;
  - **content already in the conversation** (text the user typed, content you produced): first write it, exactly as given, to a file in the workspace, named as it should be named in Pivotly; say where you wrote it; then upload that file (section 3).
  - The tool has no other upload: no operation takes file content as an argument (G2).
- **Every download** → section 4 (`request_download`, G3).
- **Otherwise the Portal link** (section 7): when transfer is refused, when the client lacks what section 2 needs, or when the file is over the limit (section 8).

## 2. What the client needs

- Code execution with network access to the MCP server's public host: each link comes with a `curl` command the client runs (S3). Codex needs `network_access` enabled for its sandbox.
- **Without it:** don't request a link. Give the Portal link instead (P8, section 7). A ticket already issued simply expires.

## 3. Upload

1. **Content from the conversation:** written to a workspace file first (P2).
2. **Folder and location (P1, strict):**
   - call `get_item` on `parentFolderId` just before `request_upload`, even when a listing has just shown the folder;
   - send its `storageLocation` as `storage_location`, unchanged. The platform doesn't compare the two (§10.3 `folder_id`), and a wrong pair saves the file where the folder's own listing never shows it (§10.4);
   - `data: null`, a `recordType` other than `folder`, or a refused read → stop and say why;
   - the user named another location → say which location the folder is in, and ask: that location, or a folder in theirs;
   - top level (`root`): no folder to read; use the location the user named, or ask, offering every slug from `list_storage_locations` (`searchedText` first when the user named part of it; otherwise `pageSize: 100`, `sortModel: [{"field":"slug","sort":"asc"}]`, `page` + 1 until the slugs equal `data.totalCount`, §10.22). Never pick one yourself. A refused list (403) → ask for the slug.
3. **Measure** the file with the client's shell: its exact size in bytes and its SHA-256. The name comes from the user or the file.
4. **A taken name (P11):** names are compared ignoring case (§10.3). If `check_conflicts` reports the name, or a `notSynced: true` entry (a provider file Pivotly hasn't synced yet, §10.15), offer: **keep both** (`conflict_action: "keep_both"`; saved as `<name> (n)<ext>`), **another name**, or **waiting** for the sync. Never offer to replace (A2). `check_conflicts` is advisory: a free name can still clash at the save.
5. **Call `request_upload`** with `parentFolderId`, `storage_location`, `filename`, `size_bytes`, `sha256`, and as needed `content_type`, `file_category` (`content` when omitted, A1), `conflict_action` (`keep_both` only, A2), `tags`, `namespace`. It checks that transfer is on, the folder, its location and the user's write access (T3); it moves no bytes (P3).
   - Refused (`FILE_TRANSFER_NOT_ENABLED`) → section 7.
   - `NO_WRITE_ACCESS` → the user can't create files in that folder. Offer another folder, or asking an administrator for access. Not the Portal link: the Portal applies the same access (T3).
   - Any other error → section 6; no card.
6. **One review card** (SKILL.md, Review card, upload row): folder and its location, file name, size, SHA-256, conflict action, file category, tags, namespace, and that approving runs the upload command and saves the file into the folder. No content field (P3, P7). ⚠️ → Review card (render, then wait).
7. **On yes, run the returned `curl` once** (S1), replacing only the `<local file path>` placeholder, quoted as the returned `next` says. Start it before `expires_at`; a running upload isn't cut off at that time. If `expires_at` passed during the review, call `request_upload` again with the same values; a new card only if something changed. **On no,** nothing runs; the link expires by itself.
8. **The command answers `201`** with state `staged` and `commit_by` → call `commit_upload` with the `ticket_id` before `commit_by`. No second approval: the card covered the save (P3).
9. **Follow progress** (section 5). On `completed`, report the saved name from `result` (§10.3 `data.savedAs`, and `data.renamedFrom` after `keep_both`; the new id isn't returned, so find it with `folder_contents` if needed). On `failed`, report the error (section 6).

`request_upload` returns `ticket_id`, `upload_url`, `method` (`PUT`), `headers`, `size_bytes`, `expires_at`, `curl`, `next` (`files.tool.md` section 4). Never show the user the command, a header value or a token, and never repeat them (P7).

## 4. Download

1. **The file, its folder and its location (P10, strict):** take all three from one item row of the file (§6.1): its row in a `folder_contents` listing (§10.4) or `get_item` on it (§10.2):
   - `fileId` = its `id`;
   - `parentFolderId` = its `folderId`, or `root` when that is `null`;
   - `storage_location` = its `storageLocation`.

   Never from the user's wording, a file name or a guess. `data: null`, a `recordType` other than `file`, or a refused read → stop and say why. The same row gives name, size and `status`: not a `saved` file in `fsl-local` → it can't be downloaded here (`NOT_DOWNLOADABLE`, S6); give the Portal link instead (section 7).
2. **Settle the local destination folder** with the user (P4).
3. **Call `request_download`** with the three values (T2).
   - Refused → section 7; its link opens the file's folder (G4).
   - `FILE_FOLDER_MISMATCH` → the file isn't where that row said (e.g. it was moved). Say so, read it again with `get_item`, and call once more with its values (T2, S4).
4. **Run the returned `curl` once**, in the destination folder, before `expires_at` (S2). It saves the file as `save_as`; its name in Pivotly is `filename`.
5. **Compare the saved file's SHA-256 with `sha256`.** Report `save_as` and `filename`.

`request_download` returns `ticket_id`, `download_url`, `method` (`GET`), `headers`, `filename`, `content_type`, `size_bytes`, `sha256`, `expires_at`, `save_as`, `curl`, `next`.

## 5. Progress and retrying

- **`upload_status`** with `ticket_id` returns `state`, `filename`, `content_type`, `size_bytes`; while waiting `expires_at` or `commit_by`; while running `received_bytes` or `sent_bytes`; when finished `result` (the Portal's status and body) or `error` (`files.tool.md` section 4). It makes no Portal call.
- **Poll** while the state is `committing`, with a short wait between calls, showing `sent_bytes` against `size_bytes`. Stop at `completed` or `failed` (P5).
- **Retry only as S4 allows (P6):**
  - call `commit_upload` again only after `NOT_STAGED` once the command has answered `201`; when `upload_status` shows `staged` again with the error `PORTAL_TOKEN_REFUSED`, before `commit_by`; or when the call itself failed before answering (a repeat while `committing` changes nothing);
  - **never run a link's command twice**;
  - after `TICKET_USED`, `TICKET_EXPIRED`, `INSTANCE_MISMATCH`, a `failed` state or any error from the command → request a new link;
  - after `FILE_FOLDER_MISMATCH` → section 4 step 3; after `NO_WRITE_ACCESS` → never retry the same folder.
- Never retry silently: say what failed and what happens next (P6).

## 6. Errors

A transfer refusal is an error result with `{ "error": "<code>", "message": "…" }` (G5). Show the message in plain words.

| Code | Meaning | Next |
|---|---|---|
| `FILE_TRANSFER_NOT_ENABLED` | Transfer is off on this server (G4) | Section 7 |
| `LOCATION_MISMATCH` (409) | The folder isn't in `storage_location` | P1: its own `storageLocation` |
| `NO_WRITE_ACCESS` (403) | The user can't create files in the folder (T3) | Section 3 step 5 |
| `FILE_FOLDER_MISMATCH` (409) | The file isn't in `parentFolderId` in `storage_location` (T2) | Section 4 step 3 |
| `NOT_DOWNLOADABLE` (400) | Only saved files in `fsl-local` (S6) | Section 7 |
| `FILE_TOO_LARGE` | Over the transfer limit; the message names it | Section 8, then section 7 |
| `NOT_STAGED` (409) | Committed before the upload finished | After `201`, `commit_upload` again (S4) |
| `TICKET_EXPIRED` (410), `TICKET_USED` (409), `INSTANCE_MISMATCH` (421) | The link is spent, late, or reached another server instance | New link (S4) |
| `TRANSFERS_BUSY`, `STAGING_FULL` (503) | The server is at capacity | Try again later |
| any other code | See its message | Explain; new link only as section 5 allows |

- **A refused Portal read** inside `request_upload` or `request_download` comes back raw: `upstream_status: <n>`, then the Portal's body (G5). Explain it (e.g. 403: the user may not read that folder or file).
- **A finished upload's `error`** (S5):
  - `PORTAL_REJECTED`: the Portal refused the save, and `result` holds its answer. A **409** there means the name is taken (§10.3): `File already exist in storage location folder`, `A file with this name is in the storage provider but has not synced to Pivotly yet. Choose Replace or Keep both to upload it.`, or `A file or folder with this name already exists in the storage provider. It may not have synced to Pivotly yet.` → the P11 choices (section 3 step 4), never Replace; for a folder of that name at the provider, only another name helps. A **403** → access changed since the check (T3).
  - `PORTAL_UNAVAILABLE`: the Portal didn't answer: say so; a new upload needs a new link.
- **The command's HTTP status** on an error is the code's status above; report it, never run the command again.

## 7. When transfer isn't available

- **Refused (`FILE_TRANSFER_NOT_ENABLED`)** (G4, `files.tool.md` section 5; P8):
  - say that file transfer isn't enabled on this server;
  - give the answer's `portal_files_url` as the place to upload or download the file by hand;
  - without one, name the folder and its storage location, and tell the user to open them in the Portal's Files screen.
- **The client lacks what section 2 needs:** give the same link, built from `pivotly_server_info`'s `portal_url`: `<portal_url>/files?storageLocation=<s>&folderId=<f>&viewMode=grid`, each value URL-encoded; the folder is the upload's target folder (P1), or the file's folder and location (P10). Without `portal_url`, as above.
- **Never guess a host.** After an upload by hand, offer to find the new file with `folder_contents` (P8).
- `NO_WRITE_ACCESS` is not this case (section 3).

## 8. Limits

- **Size:** at most the server's `MCP_FILE_TRANSFER_MAX_BYTES`, default and ceiling 52,428,800 bytes (50 MiB): this server's own cap, below the Portal's upload limit of 209,715,200 bytes (S6, §7.13). Give the limit as the tool reports it: `FILE_TOO_LARGE` names it (P9). A larger file goes to the Portal (section 7).
- **Downloads:** only saved files in `fsl-local` (`NOT_DOWNLOADABLE`, S6).
- **Windows** (server settings, S6): start an upload or download link before its `expires_at`; call `commit_upload` before `commit_by`.
