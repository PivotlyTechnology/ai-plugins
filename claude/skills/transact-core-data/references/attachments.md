# Attachments: upload and download through transfer links

How `operation_core-data` moves an attachment's content. `§` = Core Data API reference (not shipped); `S`, `G`, `T` = the tool's file-transfer rules (`core-data.tool.md`); `P` = this skill's policies.

## 1. When to use it

- **Every upload** to a record goes through this flow: a file on the user's machine, a file attached to the chat, and content already in the conversation (P2). **Every download** of an attachment does too.
- The tool takes no file content as an argument; there is no other way (G2, P2, P7).
- Not possible here → the Portal directions (§7, P8).

## 2. What the client needs

- Code execution with network access to the MCP server's host (S3). Codex: turn on `network_access` for its sandbox.
- **Where the command runs** (P2):
  - **sandbox client** (its shell has `/mnt/user-data/`: Claude.ai and Claude Desktop chats, Cowork): the command runs in the sandbox, not on the user's computer;
  - **elsewhere** (Claude Code, Codex): on the user's machine.
- No code execution or no network → §7 (P8).

## 3. Upload

1. **The record (P1).** `read` it; take `coreRecordId` = the row's `id` and `domain` from that read. No row, or a refused read → stop and say why. Several rows → ask which, with an identifying attribute of each.
2. **The file (P2).**
   - User's machine (Claude Code, Codex): the file they name.
   - Sandbox client, file attached to the chat: find it by name in `/mnt/user-data/uploads` (Cowork: also the session's own uploads folder) before asking again. Never ask for a path on the user's computer.
   - Sandbox client, file only on the user's computer: ask them to attach it to the chat.
   - Content in the conversation: write it, exactly as given, to a workspace file named as it should be named in Pivotly; say where.
3. **Folder path (P11).** None unless the user asks; then `parent_folder` / `sub_folder` as named. The path is the `parent_folder` names, then the domain, then the `sub_folder` names; without either, a top-level folder named after the domain (§10.5).
4. **Measure** with the shell: exact size in bytes and SHA-256. Name from the user or the file. A character outside tab, U+0020–U+007E and U+0080–U+00FF in the name: say §10.7 can't serve it, suggest a plain name, use the user's choice (P13).
5. **Name check (P11).** `list_attachments` for the record, `filterModel` `[{"field":"logicalName","operator":"equals","value":"<name>"}]`. Listed → offer the P11 choices first.
6. **`request_attachment_upload`** with `domain`, `coreRecordId`, `filename`, `size_bytes`, `sha256`, and `content_type`, `tags`, `parent_folder`, `sub_folder` when known. It checks availability and the claim `attachment` / `create` and moves no bytes (T3); it does not check the record (T5).
   - `FILE_TRANSFER_NOT_ENABLED` → §7.
   - `NO_ATTACH_ACCESS` → say the user isn't allowed to attach files to records; offer to ask an administrator. Not the Portal directions: the Portal applies the same permission (T3, P3).
   - Other errors → §6; no card.
7. ⚠️ **One upload card** (P3): domain, the record (identifying attribute + `id`), file name, size, SHA-256, tags, folder path; it says approving runs the upload and attaches the file → Review card (render, then wait). On a no, nothing runs; the link expires by itself.
8. **On yes, run the returned `curl` once** (S1), replacing only `<local file path>`, quoted as `next` says. `expires_at` passed during the review → `request_attachment_upload` again with the same values; a new card only if something changed.
9. **On `201` (state `staged`), `commit_attachment_upload`** with the `ticket_id`, before `commit_by`. No second approval (P3).
10. **Progress (§5, P5),** then report the new file id (`result.body.data.fileId`) or the error (§6).

## 4. Download

1. **The record (P1)** as in §3 step 1. Then the file: its row in `list_attachments` for that record → `fileId` (never the row's `id`), name and size.
2. **Destination (P4):** sandbox client → `/mnt/user-data/outputs`, never a folder on the user's computer; elsewhere → settle the local folder with the user.
3. **`request_attachment_download`** with `domain`, `coreRecordId`, `fileId` (T2).
   - `FILE_TRANSFER_NOT_ENABLED` → §7.
   - `NOT_ATTACHED` → §5.
4. **Run the returned `curl` once,** in the destination, before `expires_at` (S2).
5. **Compare** the saved file's SHA-256 with `sha256`. Report `save_as` and the name in Pivotly (`filename`). The copy is always named `pivotly-<file id>.<ext>` by design: don't rename it in a shell command.
6. **Hand it over (P4):** sandbox client → share the saved file with the client's file-sharing tool (`present_files` where it exists), after the SHA-256 check, never leaving it only in the sandbox; elsewhere → report `save_as` and the folder.

## 5. Progress and retrying

- **Polling (P5):** `attachment_upload_status` while `state` is `committing`, with a short wait between calls; show `sent_bytes` against `size_bytes`. Stop at `completed` or `failed`.
- **A failed command: classify it first (P12).**
  - **No HTTP status:** curl exit `6` (host not resolved), `7` (no connection), `28` (timed out), `35` (TLS failed), also shown as `curl: (<n>)`. The client can't reach the server: stop, run nothing more, request no more links in this conversation, and give the Portal directions with the reason (§7). The unused link expires.
  - **An HTTP status:** the rules below (S4, S5).
- **Call `commit_attachment_upload` again only** (S4, P6):
  - after `NOT_STAGED`, once the upload command answered `201`;
  - when `attachment_upload_status` shows `staged` again with `error` `PORTAL_TOKEN_REFUSED`, before `commit_by`;
  - when the call itself failed before answering.
- **Never run a link's command twice.** After `TICKET_USED`, `TICKET_EXPIRED`, `INSTANCE_MISMATCH` or an HTTP error from the command: a new `request_attachment_upload` / `request_attachment_download`.
- **After a `failed` upload, list the record's attachments first** (S4, P6): with `PORTAL_UNAVAILABLE` the save may have run; with `Create attachment error:` it did (P10). A listed file was saved: report it, don't upload again.
- **After `NOT_ATTACHED`** (P6): the file isn't on that record any more (for example removed). Say so, list the record's attachments again, offer the files there.
- **After `NO_ATTACH_ACCESS`:** never retry.
- Never retry silently: say what failed and what happens next (P6).

## 6. Errors

A refusal from the transfer comes back as `{ "error": "<code>", "message": "…" }` (S5, G5).

| `error` | Meaning → next step |
|---|---|
| `FILE_TRANSFER_NOT_ENABLED` | file transfer is off on this server → §7 |
| `NO_ATTACH_ACCESS` | no claim `attachment` / `create` → §3 step 6 |
| `NOT_ATTACHED` | `fileId` isn't exactly one attachment of that record → §5 |
| `NOT_DOWNLOADABLE` | the row isn't `saved` → report |
| `FILE_TOO_LARGE` | over the transfer limit → §8, then §7 |
| `TICKET_NOT_FOUND`, `TICKET_EXPIRED`, `TICKET_USED`, `INSTANCE_MISMATCH` | the link is unusable → request a new one (§5) |
| `NOT_STAGED` | the bytes aren't uploaded yet → run the command first |
| `SIZE_MISMATCH`, `HASH_MISMATCH` | the bytes don't match what was declared → measure again, new request |
| `FILENAME_INVALID`, `CONTENT_TYPE_INVALID` | fix the name or the media type, new request |
| `RATE_LIMITED`, `TRANSFERS_BUSY`, `STAGING_FULL` | the server is busy → try again later |

- **A refused Portal call** inside a transfer operation comes back as the raw API response, as for the other operations (G5): for example a 403 claim denial.
- **A finished upload** with `error` `PORTAL_REJECTED` has the §10.5 answer in `result`:
  - 500 `Create attachment error:` → the file and its attachment were saved anyway: say so, offer `delete_attachment` with a new ⚠️⚠️ card, never upload again (P10);
  - 500 `Failed to save file: duplicate key value violates unique constraint "…"` → the name is taken in that folder (§10.5): offer another name, or another folder path such as a `sub_folder` per record; never offer to replace the existing file (P11);
  - any other answer → report it.
- `PORTAL_UNAVAILABLE` → §5.

## 7. When transfer isn't available

- **Directions (P8):** open the Pivotly Portal's Data Explorer, open the domain, find the record (name its identifying attribute and its `id`), and choose **Attachments** in the record's row menu. That dialog uploads, lists, downloads and removes attachments. The Portal has no link to one record's attachments (G4).
- **`FILE_TRANSFER_NOT_ENABLED`:** say file transfer isn't enabled on this server; give the answer's `portal_data_explorer_url` with the directions; without one, the directions alone.
- **No code execution or network access, or a command that couldn't reach the server (P12):** the same directions, with `<portal_url>/data-explorer` built from `pivotly_server_info`'s `portal_url`; without `portal_url`, the directions alone. Say why: a direct transfer needs code execution with network access to the Pivotly MCP server, and this client doesn't have it. An attached file can't be sent any other way (G2).
- **Never guess a host.** After an upload by hand, offer to find the new file with `list_attachments`.

## 8. Limits

- **Size:** the transfer limit the tool reports, at most 52,428,800 bytes (50 MiB) (S6, P9). Larger → §7.
- **Downloads:** only rows with status `saved` (S6).
- **Start windows:** start a link before its `expires_at`; commit before `commit_by` (S6). A running transfer isn't cut off at `expires_at`.
