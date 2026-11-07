# File transfer with `operation_files`

Read before any upload or download, and when a transfer operation is refused or fails. Sources: the Files reference (`§`, not shipped), the tool supplement `files.tool.md` (ids S, G, T, A) and this skill's policies (P1–P12).

## 1. When to use it

- **Every upload** goes through the transfer flow (P2):
  - a file on the user's machine, when the shell runs there (Claude Code, Codex) → section 3;
  - in a sandbox client (section 2): an attached file, or one only on the user's computer → section 3 step 1;
  - **content already in the conversation** (text the user typed, content you produced): first write it, exactly as given, to a file in the workspace, named as it should be named in Pivotly; say where you wrote it; then upload that file (section 3).
  - The tool has no other upload: no operation takes file content as an argument (G2).
- **Every download** → section 4 (`request_download`, G3).
- **Otherwise the Portal link** (section 7): when transfer is refused, when the client lacks what section 2 needs, after a command in this conversation couldn't reach the server (P12), or when the file is over the limit (section 8).

## 2. What the client needs

- Code execution with network access to the MCP server's public host: each link comes with a `curl` command the client runs (S3). Codex needs `network_access` enabled for its sandbox.
- **Where the command runs (P2):**
  - **a sandbox client**, one whose shell has `/mnt/user-data/` (Claude.ai and Claude Desktop chats, and Cowork): in the client's sandbox, not on the user's computer. Attachments: section 3 step 1; downloads go to `/mnt/user-data/outputs` (section 4). Never ask for a path or a folder on the user's computer;
  - **elsewhere** (Claude Code, Codex): on the user's machine.
- **Without it:** don't request a link. Give the Portal link instead (P8, section 7). A ticket already issued simply expires.

## 3. Upload

1. **The file (P2):**
   - content from the conversation: written to a workspace file first;
   - in a sandbox client, a file the user attached: in Claude.ai and Claude Desktop chats it is in `/mnt/user-data/uploads`; other sandbox clients (Cowork) can keep it in the session's own uploads folder. Find it by its name in the client's upload locations before asking the user to attach it again. Never ask for a path on the user's computer;
   - in a sandbox client, a file only on the user's computer: the sandbox can't read it; ask the user to attach it to the chat, then go on as above.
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
7. **On yes, run the returned `curl` once** (S1), replacing only the `<local file path>` placeholder, quoted as the returned `next` says. Start it before `expires_at`; a running upload isn't cut off at that time. If `expires_at` passed during the review, call `request_upload` again with the same values; a new card only if something changed. The command failed → classify it first (section 5, P12). **On no,** nothing runs; the link expires by itself.
8. **The command answers `201`** with state `staged` and `commit_by` → call `commit_upload` with the `ticket_id` before `commit_by`. No second approval: the card covered the save (P3).
9. **Follow progress** (section 5). On `completed`, report the saved name from `result` (§10.3 `data.savedAs`, and `data.renamedFrom` after `keep_both`; the new id isn't returned, so find it with `folder_contents` if needed). On `failed`, report the error (section 6).

`request_upload` returns `ticket_id`, `upload_url`, `method` (`PUT`), `headers`, `size_bytes`, `expires_at`, `curl`, `next` (`files.tool.md` section 4). Never show the user the command, a header value or a token, and never repeat them (P7).

## 4. Download

1. **The file, its folder and its location (P10, strict):** take all three from one item row of the file (§6.1): its row in a `folder_contents` listing (§10.4) or `get_item` on it (§10.2):
   - `fileId` = its `id`;
   - `parentFolderId` = its `folderId`, or `root` when that is `null`;
   - `storage_location` = its `storageLocation`.

   Never from the user's wording, a file name or a guess. `data: null`, a `recordType` other than `file`, or a refused read → stop and say why. The same row gives name, size and `status`: not a `saved` file in `fsl-local` → it can't be downloaded here (`NOT_DOWNLOADABLE`, S6); give the Portal link instead (section 7).
2. **Settle the destination (P4):** in a sandbox client, `/mnt/user-data/outputs`; don't ask for a folder on the user's computer. Otherwise (Claude Code, Codex), settle the local destination folder with the user.
3. **Call `request_download`** with the three values (T2).
   - Refused → section 7; its link opens the file's folder (G4).
   - `FILE_FOLDER_MISMATCH` → the file isn't where that row said (e.g. it was moved). Say so, read it again with `get_item`, and call once more with its values (T2, S4).
4. **Run the returned `curl` once**, in the destination folder, before `expires_at` (S2). The command failed → classify it first (section 5, P12).
5. **Compare the saved file's SHA-256 with `sha256`.** Tell the user the file's name in Pivotly (`filename`) and `save_as`, which is `pivotly-<file id>.<ext>` by design (no Pivotly name in a command); don't rename the copy in a shell command (P4).
6. **Hand the file over (P4):** in a sandbox client, after the SHA-256 check, share the saved file with the client's file-sharing tool (`present_files` where it exists), so that it appears in the chat as a download; never leave it only in the sandbox. Elsewhere, report `save_as` and the folder.

`request_download` returns `ticket_id`, `download_url`, `method` (`GET`), `headers`, `filename`, `content_type`, `size_bytes`, `sha256`, `expires_at`, `save_as`, `curl`, `next`.

## 5. Progress and retrying

- **`upload_status`** with `ticket_id` returns `state`, `filename`, `content_type`, `size_bytes`; while waiting `expires_at` or `commit_by`; while running `received_bytes` or `sent_bytes`; when finished `result` (the Portal's status and body) or `error` (`files.tool.md` section 4). It makes no Portal call.
- **Poll** while the state is `committing`, with a short wait between calls, showing `sent_bytes` against `size_bytes`. Stop at `completed` or `failed` (P5).
- **A failed upload or download command: did it reach the server? Classify it first (P12).**
  - **No HTTP status:** curl's exit code, also shown as `curl: (<n>)` at the start of its error line, is `6` (the host name couldn't be resolved), `7` (no connection to the host), `28` (the connection timed out) or `35` (the TLS connection failed). The client can't reach the server: stop, run nothing more, request no more links in this conversation, and give the Portal link with the reason (section 7). The unused link expires by itself.
  - **An HTTP status** (it reached the server): the rules below and section 6 (S4, S5, P6).
  - Never show the command or its URL while reporting either case (P7).
- **Retry only as S4 allows (P6):**
  - call `commit_upload` again only after `NOT_STAGED` once the command has answered `201`; when `upload_status` shows `staged` again with the error `PORTAL_TOKEN_REFUSED`, before `commit_by`; or when the call itself failed before answering (a repeat while `committing` changes nothing);
  - **never run a link's command twice**;
  - after `TICKET_USED`, `TICKET_EXPIRED`, `INSTANCE_MISMATCH`, a `failed` state or any error from a command that reached the server → request a new link. A command with no HTTP status → P12, never a new link (P6);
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
- **The command's HTTP status** on an error is the code's status above; report it, never run the command again. No HTTP status → section 5 (P12).

## 7. When transfer isn't available

- **Refused (`FILE_TRANSFER_NOT_ENABLED`)** (G4, `files.tool.md` section 5; P8):
  - say that file transfer isn't enabled on this server;
  - give the answer's `portal_files_url` as the place to upload or download the file by hand;
  - without one, name the folder and its storage location, and tell the user to open them in the Portal's Files screen.
- **The client lacks what section 2 needs, or a command couldn't reach the server (P12):** give the same link, built from `pivotly_server_info`'s `portal_url`: `<portal_url>/files?storageLocation=<s>&folderId=<f>&viewMode=grid`, each value URL-encoded; the folder is the upload's target folder (P1), or the file's folder and location (P10). Without `portal_url`, as above.
  - **Say why:** a direct transfer needs code execution with network access to the Pivotly MCP server, and this client doesn't have it (P8).
  - **An attached file can't be sent any other way:** the tool takes no file content (G2, P8).
- **Never guess a host.** After an upload by hand, offer to find the new file with `folder_contents` (P8).
- `NO_WRITE_ACCESS` is not this case (section 3).

## 8. Limits

- **Size:** at most the server's `MCP_FILE_TRANSFER_MAX_BYTES`, default and ceiling 52,428,800 bytes (50 MiB): this server's own cap, below the Portal's upload limit of 209,715,200 bytes (S6, §7.13). Give the limit as the tool reports it: `FILE_TOO_LARGE` names it (P9). A larger file goes to the Portal (section 7).
- **Downloads:** only saved files in `fsl-local` (`NOT_DOWNLOADABLE`, S6).
- **Windows** (server settings, S6): start an upload or download link before its `expires_at`; call `commit_upload` before `commit_by`.
