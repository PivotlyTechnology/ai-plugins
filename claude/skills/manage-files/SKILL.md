---
name: manage-files
description: Browse and organise Pivotly files and folders through the MCP tool operation_files - list a folder, find folders or files by name, get a file's details, path or breadcrumb, rename files and folders, create folders, move items, check upload name conflicts, list derived files and a file's ingest batches, manage folder access grants, check storage locations and their connections, and upload or download files of any size through single-use transfer links. The tool deletes nothing, takes no file content as an argument and never puts a file's bytes in the conversation. Use it whenever someone works with Pivotly files or folders, even without naming Pivotly, e.g. what's in the Finance folder, find the Q3 report, upload this CSV, save this text as a file, download the invoice, rename the file, make a folder for 2026, move these into Archive, who has access to this folder, is my upload done, is the Google Drive connection still working.
category: core
---

```skill
category: core
```

# Pivotly files and folders (`operation_files`)

Written from the Pivotly Files API reference (`files`, revision 2026-10-15-r5), its tool supplement `files.tool.md` (rule ids S, G, T, A) and the `operation_files` tool listing. The reference and the supplement are internal and **not shipped**; `§` numbers and rule ids below are citations only. Policies of this skill carry P ids.

**Read `references/transfer.md` before any upload or download, and when a transfer operation is refused or fails.**

## Safety / confirmation policy

- **Writes take effect at once.** The files surface has no draft or publish stage (§8, §9: none for this type) and this tool has no undo. Never promise a review step after the call.
- **Ten write steps, each its own gate:** the upload (one card after `request_upload`, P3), `update_file`, `create_folder`, `rename_folder`, `move_item`, `move_items`, `grant_acl`, `update_acl`, `delete_acl`. Each is ⚠️: build the final args, render the Review card, wait for one yes, make exactly one call. A yes covers that one step only. "Rename it and move it" is two cards and two yeses; never chain writes on one approval.
- **`delete_acl` is ⚠️⚠️** (the grant is removed permanently, §10.26). After the card's button, ask a **second, separate** confirmation in chat that names the folder, the grant id, the role and the grant's `permissionLevel` (as `list_acl` returned it). Call only after that second yes.
- **P1 · Folder and storage location: read the folder first (strict),** before every `create_folder` and `request_upload`: call `get_item` on the target folder just before the call, even when a listing has just shown it, and send its `storageLocation` unchanged as `storage_location`. The platform doesn't compare the two (§10.5, §10.12): a wrong pair is saved where the folder's own listing never shows it (§10.9). `data: null`, a non-folder or a refused read → stop, no card. `root` has no record: use the location the user named, or ask, offering slugs from `list_storage_locations`. Never pick a location yourself.
- **P10 · Download: know the file, its folder and its storage location first (strict),** before every `request_download`: all three from one item row of the file (a `folder_contents` row or `get_item`), never from wording or a guess (§6.1, `files.tool.md` T2). Details in `references/transfer.md`, section 4.
- **P7 · Privacy:** never read a file's bytes into the conversation to upload it, never send file content as a tool argument, and never show the user a token, a header value or a transfer command, or repeat them.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable.**
- **Never invent ids, slugs, paths or names.** Ids and slugs come from a tool result in this conversation or from the user; file and folder names come from the user. Missing value → ask before the card, never put a placeholder in it.
- **Never retry a failed write unchanged** (P6). Report the error, propose a change, show a new card, wait for a new yes.
- **Say it plainly when it matters:** this tool deletes nothing (no file delete, folder purge or bulk delete), and it moves file bytes only through transfer links, never through the conversation.
- **Not offered by this tool** (say so if asked; don't work around it): ingest runs (saving a batch, staging, direct load, batch load, §10.4, §10.6–§10.8), storage-location writes (§10.30, §10.31), listing provider connections (§10.32), a ZIP of several files (§10.17), deletes (§10.15, §10.16, §10.18), and browsing a connected Google Drive, OneDrive or SharePoint directly (§10.35–§10.44).
- Reads need no confirmation.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile). Don't mention it.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_upload_invoices_2026_09_csv`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `folderId` / `folder_id` / `parentFolderId` = `root` | Top level (§7) |
| storage `fsl-local` | Platform storage (§10.5) |
| any other storage slug | External provider · `<slug>` (§10.5) |
| `conflict_action: "keep_both"` | If the name exists · keep both, numbered `<base> (n)<ext>` (§7) |
| `conflict_action` omitted | If the name exists · stop with an error (409, §10.5) |
| `file_category` value | Category · the value as is (`content`, `import`, …; §7 gives no meanings) |
| `tags` | Tags · values joined with `, ` |
| `namespace` (with `root`) | Folder path · creates missing folders (§6.1) |
| `size_bytes` | Size · in KB or MB, exact bytes in All settings |
| `sha256` | Checksum · first 12 hex digits, all 64 in All settings |
| `permission_level` / `permissionLevel` `no_access` | No access · explicit deny (§6.3) |
| `read` / `edit` / `write` / `admin` | Read · Edit (includes read) · Write (includes read, edit) · Admin (every level) (§6.3) |
| `update_file` `logical_name` | New name · sent name + current extension (§10.11) |

**Icon per write** (Tabler outline, never `-filled`): upload (`request_upload`) → `ti-upload`; `update_file`, `rename_folder` → `ti-pencil`; `create_folder` → `ti-folder-plus`; `move_item`, `move_items` → `ti-arrows-move`; `grant_acl`, `update_acl` → `ti-shield-lock`; `delete_acl` → `ti-shield-x`.

**Summary column headers:** "Setting" | "Value" for every write except `move_items`, which uses "Item" | "Details".

**Card per write** (title · subtitle · visible rows · warning · proceed button):
| Operation | Title | Subtitle | Visible rows | Warning line | Proceed |
|---|---|---|---|---|---|
| upload (after `request_upload`, P3) | `filename` | Upload file · into {folder name or Top level} | Folder · Storage location · File name · Size · Checksum (SHA-256) · If the name exists · Category · Tags · Namespace | Approving runs the upload command and saves the file into the folder; this tool cannot delete it afterwards | Upload file ↗ |
| `update_file` | current `logicalName` | Rename file · {folderPath or Top level} | Current name · New name (with extension) · Folder | External storage only: the provider copy is renamed too | Rename file ↗ |
| `create_folder` | `logical_name` | New folder · in {parent name or Top level} | Name · Parent · Storage · Label (if any) | — | Create folder ↗ |
| `rename_folder` | current folder name | Rename folder · {folderPath or Top level} | Current name · New name · Parent | External storage only: the provider folder is renamed too | Rename folder ↗ |
| `move_item` | item name | Move {file/folder} · {from} → {to} | Item · From · To · Storage | External storage only: the provider item moves first | Move item ↗ |
| `move_items` | {n} items → {target name} | Move items · one by one, no rollback | one row per item: name \| file/folder · from folder | Platform records only; provider copies are not moved | Move items ↗ |
| `grant_acl` | folder name | New access grant · applies to everything beneath unless a nearer grant decides | Folder · Role (code/name if known) · Access level | `no_access` or `admin`: say what it means in one line | Grant access ↗ |
| `update_acl` | folder name | Change access grant · {aclId} | Role · Level before → after · Info | Omitted `info` replaces the stored info with `{}` | Change grant ↗ |
| `delete_acl` | folder name | Remove access grant · permanent | Grant id · Role · `permissionLevel` | Permanent; cannot be restored or updated afterwards | Remove grant permanently ↗ |

The upload card shows no content field (P3, P7): the JSON panel holds the `request_upload` args only, never a file's bytes, and never the returned command, headers or link. Settings line (muted): tags, namespace, label or `info` when sent. All settings: groups **Target** (folder, storage location, ids in `<code>`), **Content** (name, size in bytes, SHA-256, type, category), **Options** (conflict action, tags, namespace, label, info). Markdown preview: one key | value table of every `args` key; `items` as its own table (`id` | `name` | `type`). JSON: the exact `{ "operation", "args" }`.

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per setting). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
```html
<style>
.rc-panel{border:0.5px solid var(--border);border-radius:12px;padding:10px 14px;margin-top:8px;font-size:13px}
.rc-panel summary{cursor:pointer}
.rc-group{font-size:12px;color:var(--text-muted);margin:14px 0 6px;padding-bottom:4px;border-bottom:0.5px solid var(--border)}
.rc-kv{display:grid;grid-template-columns:minmax(120px,1fr) 2fr;gap:6px 16px}
.rc-kv .k{color:var(--text-secondary)}
.rc-md{border-collapse:collapse;width:100%;margin-top:10px;font-size:12px}
.rc-md th,.rc-md td{border:0.5px solid var(--border);padding:5px 8px;text-align:left;vertical-align:top}
.rc-md th{background:var(--surface-1);font-weight:500}
.rc-panel code{font-family:var(--font-mono);font-size:12px}
.rc-json{font-family:var(--font-mono);font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;margin:10px 0 0;padding:10px 12px;background:var(--surface-1);border-radius:var(--radius)}
.rc-json .jk{color:var(--text-accent)}.rc-json .js{color:var(--text-success)}.rc-json .jn{color:var(--text-warning)}.rc-json .jb{color:var(--text-danger)}.rc-json .jp{color:var(--text-muted)}
</style>
<h2 class="sr-only">Review card for {operation} {target}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-{icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Value}</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Target}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per move item:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>args key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args, pretty-printed, 2-space indent, < and & escaped}</pre></details>
<script>
document.querySelectorAll('.rc-json').forEach(function(el){
  var e=el.textContent.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  el.innerHTML=e.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],]/g,function(m,s,c,l){
    if(s)return c?'<span class="jk">'+s+'</span><span class="jp">'+c+'</span>':'<span class="js">'+s+'</span>';
    if(l)return '<span class="jb">'+m+'</span>';
    if(/^[{}\[\],]$/.test(m))return '<span class="jp">'+m+'</span>';
    return '<span class="jn">'+m+'</span>';
  });
});
</script>
```
Example visible part for an upload: header `ti-upload` · "invoices-2026-09.csv" · "Upload file · into 2026"; header row "Setting" | "Value"; rows Folder → "Finance/2026", Storage location → "Platform storage", File name → "invoices-2026-09.csv", Size → "48 KB", Checksum (SHA-256) → "3f8a1c…", If the name exists → "Keep both, numbered", Category → "import"; settings line "Tags · finance, q3"; warning "Approving runs the upload command and saves the file into the folder; this tool cannot delete it afterwards"; buttons "Upload file ↗" and "Request changes ↗".

For `delete_acl`, the button click is the first confirmation; ask the second in chat, with no button for it.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- One store of **items**: **files** (content plus metadata) and **folders**. A folder with no parent is at the top level, addressed as `root` (§1, §7).
- Every item belongs to one **storage location**, named by slug: `fsl-local` is the platform's own store; other slugs (prefix `fsl-`) mirror a folder at an external provider such as Google Drive or OneDrive, reached through a connection (§1, §6.5, §7).
- Items are found by UUID `id`; `logicalName` is the display name (files include the extension); `folderId` is the parent (`null` = top level) (§6.1).
- A file can have **derived files** (e.g. split pages) that point back to it (§6.1).
- **Folder access grants** give one role a level on one folder; the level reaches everything beneath until a nearer grant decides. Levels: `no_access` (0) < `read` (1) < `edit` (2) < `write` (3) < `admin` (4) (§6.3).
- **Ingest batches** record runs that load a file's records into a domain; this skill only reads them (§6.4).
- **File bytes travel only through single-use transfer links** that the client's shell runs, never through the conversation (`files.tool.md` G2, G3; P2, P7).
- No lifecycle: every write is live when the call returns.

## Prerequisites

- The Pivotly MCP server is connected and `operation_files` is listed. Sign-in is handled by the connection (`Authorization: Bearer <JWT>`, §3.1); never ask for, paste or show a token.
- The tenant comes from the MCP request's `x-tenant-id` header, forwarded only when it is a UUID; request headers are not tool inputs (tool listing). `get_item` returns `data: null` for an item of another tenant (§10.3).
- A signed-in user with no platform account gets 401 `Authenticated user was not found in IAM` with `meta.code` `USER_NOT_IN_IAM`: report "not provisioned", don't retry (§3.3).
- **Uploads and downloads** need a client that can run commands with network access to the MCP server's host (Codex: `network_access` on), and a server with file transfer enabled (`files.tool.md` S3, section 5). Without either: the Portal link (P8, `references/transfer.md` section 7).
- Permissions per operation are in Shared mechanics.

## Tool `operation_files`

Call: `operation_files` with `{ "operation": "<op>", "args": { … } }`. `operation` is required; `args` is optional (omitted = `{}`), and the tool rejects keys it does not list. Result: the raw API response, `upstream_status` then the body, except for the four transfer operations (below); many failures are HTTP 500 or bare bodies, so read `message` and `error_code` (tool listing). The listing has no output schema and no annotations: output shapes below come from the doc and the tool supplement, side effects from the doc's endpoint index (§10).

### `args` properties (exact names; which operation needs which is in the operation tables)
| Name | Type | Used by (! = required) |
|---|---|---|
| `folderId` | `root` or UUID | `folder_contents`!, `folder_breadcrumb`!; UUID only (`root` rejected): `rename_folder`!, `list_acl`!, `grant_acl`!, `update_acl`!, `delete_acl`! |
| `parentFolderId` | `root` or UUID | `list_ingest_batches`!, `update_file`!, `rename_folder`!, `check_conflicts`!, `request_upload`!; `request_download`! (`root` or 8-4-4-4-12 hex: the file's own `folderId`, P10) |
| `fileParentFolderId` | `root`, UUID or null | `list_derived`!; `move_item` (omit for folders) |
| `fileId` | UUID | `list_ingest_batches`!, `list_derived`!, `update_file`!, `request_download`! |
| `id` | UUID | `get_item`!, `get_path`!, `get_storage_location`! |
| `itemId` | UUID | `move_item`! |
| `targetFolderId` | UUID (`root` rejected) | `move_item`!, `move_items`! |
| `items` | array of `{ id (UUID), name, type: "file" \| "folder" }` | `move_items`! |
| `folder_id` | `root` or UUID | `create_folder`! (parent) |
| `storage_location` | string, min 1 | `create_folder`!, `request_upload`! (the folder's own location, P1); `request_download`! (the file's `storageLocation`, P10) |
| `storageLocation` | string | `folder_contents` (exact slug, `""` = all); `check_conflicts`! |
| `storageLocationSlug` | string, 1–100 | `validate_linked_folder`! |
| `slug` | string, 1–100 | `get_storage_location_by_slug`!, `check_storage_location_reauth`! |
| `filename` | string, min 1 | `request_upload`! (the file's name in Pivotly) |
| `size_bytes` | integer ≥ 1 | `request_upload`! (exact size in bytes) |
| `sha256` | 64 hex digits | `request_upload` (the bytes' SHA-256; recommended) |
| `content_type` | string, min 1 | `request_upload` (media type; from the extension when omitted) |
| `file_category` | `content` \| `attachment` \| `import` \| `export` \| `output` \| `log` | `request_upload` (`content` when omitted, `files.tool.md` A1; the doc has no default) |
| `conflict_action` | `keep_both` only | `request_upload` (omitted → 409 on a name collision; `files.tool.md` A2) |
| `tags` | string array, or a string holding one | `request_upload` |
| `namespace` | string | `request_upload` |
| `ticket_id` | string | `commit_upload`!, `upload_status`! (from `request_upload`) |
| `logical_name` | string, min 1 | `update_file`! (new name without extension), `create_folder`! |
| `newName` | string, min 1 | `rename_folder`! |
| `label` | string | `create_folder` |
| `info` | object | `create_folder` (its `storage_location` key is set by the server and not sent), `grant_acl`, `update_acl` |
| `aclId` | UUID | `update_acl`!, `delete_acl`! |
| `target_id` | UUID, must equal `folderId` (tool rule) | `grant_acl`!, `update_acl`! |
| `role_id` | UUID | `grant_acl`!, `update_acl`! |
| `permission_level` | `no_access` \| `read` \| `edit` \| `write` \| `admin` | `grant_acl`!, `update_acl`! |
| `fileNames` | string array | `check_conflicts`! |
| `searchKeyword` | string | `folder_contents` (name contains, case-insensitive; `%` `_` wildcards) |
| `search` | string | `list_derived` (name contains, not trimmed) |
| `searchedText` | string | `list_storage_locations` (name or slug contains) |
| `page` | integer | `folder_contents`, `list_ingest_batches`, `list_storage_locations` (0-based, default 0); `list_derived` (1-based, default 1) |
| `pageSize` | integer | `folder_contents` (1–200, default 50); `list_ingest_batches`, `list_derived`, `list_storage_locations` (1–100, default 25) |
| `paginationOff` | boolean or boolean word | `list_storage_locations` (true = every row) |
| `enabledOnly` | boolean or boolean word | `list_storage_locations` |
| `sortModel` | JSON string or `[{ field, sort: "asc" \| "desc" }]` | `list_ingest_batches`, `list_storage_locations` |
| `filterModel` | JSON string or `[{ field, operator, value? }]` | `list_ingest_batches` |
| `foldersOnly` | boolean or boolean word | `folder_contents` (true = folders only) |
| `fileTypeOnly` | boolean or boolean word | `folder_contents`: no effect, not sent; use `fileType` |
| `isGlobalSearch` | boolean or boolean word | `folder_contents` (true = search every folder and the top level) |
| `fileType` | `all` \| `folder` \| `file` \| `pdf` \| `excel` \| `word` \| `image` \| `video` \| `audio` \| `archive` | `folder_contents` |
| `modifiedAt` | string | `folder_contents` (absent, `""`, `all` = no date filter; e.g. `custom` turns the range on) |
| `modifiedStartDate`, `modifiedEndDate` | string (ISO 8601 date) | `folder_contents` (inclusive days, server time zone; unparseable switches the filter off) |
| `excludedItemIds` | UUID array, or a string holding one | `folder_contents` |

Boolean words: `true` `1` `yes` `on` `y` `enabled` / `false` `0` `no` `off` `n` `disabled`, any case (§7).

### Read operations (no confirmation)
| Operation | § | Does | Key output |
|---|---|---|---|
| `folder_contents` | 10.9 | Files and sub-folders directly in `folderId` (`root` = top level); filters combine with AND | `data[]` item rows, folders first, then by name; folder rows add `hasSubFolders`. No total: a page shorter than `pageSize` is the last |
| `get_item` | 10.3 | One file or folder by `id` | `data` item row, or `null` (unknown, deleted or other tenant) |
| `get_path` | 10.22 | Slash path of an item | `data` e.g. `/Finance/2026/Q3/Q3-report.pdf` |
| `folder_breadcrumb` | 10.21 | Folder chain, top level first | `data[]` of `{ id, logical_name, folder_id, depth }` (snake_case); `[]` for `root` or an unknown id |
| `list_derived` | 10.10 | Files derived from `fileId`, newest first | `data.data[]` item rows; `data.pagination` `{ page, pageSize, total, totalPages }` |
| `check_conflicts` | 10.20 | Which `fileNames` already exist as **files** in `parentFolderId` + `storageLocation` (case-insensitive) | `data.conflictingFiles[]` of `{ logicalName }` |
| `list_ingest_batches` | 10.1 | Ingest batches of `fileId`, newest first | `data[]` batch rows (`status`, `recordCountTotal`, `recordCountSuccess`, `recordCountError`, `domain`, `system`, `ingestMode`, `ingestPath`); envelope `pagination` `{ page, page_size, total_records }` |
| `list_acl` | 10.23 | Grants placed directly on `folderId` (inherited ones are not listed) | `data[]` rows: `id` (the `aclId`), `roleId`, `roleCode`, `roleName`, `permissionLevel`, `targetId`, `info`, `version` |
| `list_storage_locations` | 10.27 | Storage locations with a linked folder, plus `fsl-local` | `data.rows[]` records, `data.totalCount` |
| `get_storage_location` | 10.28 | One location by `id` | `data` record |
| `get_storage_location_by_slug` | 10.29 | One location by full stored slug (e.g. `fsl-finance-drive`) | `data` record |
| `validate_linked_folder` | 10.33 | Is the location's linked folder still found at the provider? | `data.isValid`; `fsl-local` always `true`; only `google_drive` and `onedrive` are checked, others answer `false` |
| `check_storage_location_reauth` | 10.34 | Does the connection's sign-in still renew? | `data.valid`, `data.reauthentication_required` (opposite). **An empty body means "could not be determined"**, not success |

Item row keys worth reading (§6.1): `id`, `logicalName`, `recordType` (`file` \| `folder`), `folderId`, `folderName`, `folderPath`, `storageLocation`, `size`, `mimeType`, `fileCategory`, `status`, `tags`, `derivedFileCount`, `externalId`, `modifiedAt`, `modifiedByIdentity`. Storage location record (§6.5): `id`, `name`, `slug`, `enabled`, `cfgData.provider`, `cfgData.connection_slug`, `cfgData.linked_folder_id`. Ingest `status` values (§7): `landing`, `pending`, `staging`, `staged`, `loading`, `complete`, `quarantine`, `error`, `cancelled`.

Read notes:
- `folder_contents` never lists derived files; folders the caller may not list are left out silently; with `isGlobalSearch` it can return files whose folder the caller cannot open (§10.9). To find a folder by name: `folderId: "root"`, `isGlobalSearch: true`, `searchKeyword`, `fileType: "folder"`.
- `list_derived` and `list_ingest_batches` need the source file's real folder (`folderId` of the item, or `root` when it is `null`) as `fileParentFolderId` / `parentFolderId`: it is the permission target only (§10.1, §10.10).
- `check_conflicts` differs from the save's own check, which is exact, case-sensitive and also matches folders (§10.20, §10.5).
- `list_ingest_batches` `sortModel` / `filterModel` fields are the camelCase row names (`status`, `createdAt`, …); the tool refuses an invalid model or an operator without the value it needs, which the server would silently ignore; an empty value applies nothing (tool listing, §5.2). A value that does not suit its field fails with 500 `Failed to fetch ingest batches` (§10.1).
- `list_storage_locations` `sortModel`: only the first entry applies; fields are the 19 record keys (`name`, `slug`, `createdAt`, …); default `[{"field":"name","sort":"asc"}]` (§10.27).

Example: `{ "operation": "folder_contents", "args": { "folderId": "root", "isGlobalSearch": true, "searchKeyword": "Q3", "fileType": "file" } }` → `data[0].logicalName` `"Q3-report.pdf"`, `data[0].folderPath` `"Finance/2026/Q3"`.

### Transfer operations (refused while file transfer isn't enabled on the server)

Upload and download move file bytes through single-use links the client's shell runs; the bytes never enter the conversation (`files.tool.md` G2, G3). Each of the four is always listed; when the server hasn't enabled file transfer, it is refused (`FILE_TRANSFER_NOT_ENABLED`) with a link to the Portal's Files screen when the server knows it (`files.tool.md` section 5, G4). The tool has no other upload operation (G2). Steps, results, errors and the Portal fallback: **`references/transfer.md`**.

| Operation | Does | Required args | Result |
|---|---|---|---|
| `request_upload` | Checks the folder, its location and the user's write access, then returns a single-use upload link and command. Moves no bytes (T3) | `parentFolderId`, `storage_location`, `filename`, `size_bytes` (+ `sha256` and the optional upload fields) | `ticket_id`, `expires_at`, the command and its `next` text |
| `commit_upload` ⚠️ (covered by the upload card) | Starts saving a staged upload into the folder (§10.5) and answers at once | `ticket_id` | `{ ticket, next }` |
| `upload_status` | Progress and outcome of an upload; no Portal call | `ticket_id` | `state`, `sent_bytes` / `received_bytes`, `result` or `error` |
| `request_download` | Reads the file, checks it is in the given folder and location (T2), stages it, returns a single-use download link and command | `fileId`, `parentFolderId`, `storage_location` (P10) | `ticket_id`, `filename`, `size_bytes`, `sha256`, `save_as`, `expires_at`, the command |

Transfer errors are `{ "error": "<code>", "message": … }` (G5); see `references/transfer.md`, section 6.

### Write operations (⚠️ each: Review card, one yes, one call)
| Operation | § | Does | Required args | Success |
|---|---|---|---|---|
| upload | 10.5 | `request_upload` → card → the command → `commit_upload` (P3) | see Transfer operations | `upload_status` `completed`; `result` holds the Portal's answer (`data.savedAs`, `data.renamedFrom` after `keep_both`). **No id is returned** |
| `update_file` | 10.11 | Renames a file. Send the name **without** extension; the current extension is appended (`summary.csv` on a `.csv` file becomes `summary.csv.csv`). The tool refuses, before any call, a name that is blank after trimming, contains `< > : " / \ \| ? *` or is over 255 characters | `fileId`, `parentFolderId` (the file's real folder or `root`), `logical_name` | `data: {}`, `File updated successfully` |
| `create_folder` | 10.12 | Creates a folder under `folder_id` in a storage location (external: at the provider first) | `logical_name`, `storage_location`, `folder_id` | `data: {}`, `Folder created successfully`. **No id is returned** |
| `rename_folder` | 10.14 | Renames a folder (external: the provider folder too) | `folderId`, `newName`, `parentFolderId` (its real parent or `root`) | `data.data` folder as stored, `Folder renamed successfully` |
| `move_item` | 10.13 | Moves one file or folder into `targetFolderId`, same storage location only (external: provider move first) | `itemId`, `targetFolderId`; `fileParentFolderId` = the file's real folder (or `root`) for files, omitted for folders | `data.data` item as stored, `data.meta.action` `move`, `Item moved successfully` |
| `move_items` | 10.19 | Moves a list one by one, platform records only (no provider move, no name pre-check) | `items`, `targetFolderId` | Bare body: 200 `All items moved successfully` + `moved[]`; 207 `moved[]` + `failed[]`; 422 `None of the selected items could be moved` + `failed[]` (`{ id, name, type, reason }`) |
| `grant_acl` | 10.24 | Creates one grant: a role and a level on the folder | `folderId`, `target_id` (= `folderId`), `role_id`, `permission_level`; optional `info` | `data` saved grant (snake_case: `id`, `role_id`, `permission_level`, `target_id`, `version`), `Folder ACL grant created successfully` |
| `update_acl` | 10.25 | Replaces a grant's target, role, level and `info` | `folderId`, `aclId`, `target_id` (= `folderId`), `role_id`, `permission_level` (all resent even if unchanged); send `info` again to keep it | `data` saved grant, `version` +1, `Folder ACL grant updated successfully` |
| `delete_acl` ⚠️⚠️ | 10.26 | Permanently removes one grant | `folderId`, `aclId` | `data: {}`, `Folder ACL grant deleted successfully` |

Write errors → next action:
| Error (status, text) | Operation | Next action |
|---|---|---|
| 409 `File name already exists.` / `Folder name already exists.` (also renaming to the same name) | `update_file` / `rename_folder` | Ask for another name |
| 500 `Failed to create folder - Folder name already exists in storage location folder.` | `create_folder` | A duplicate is a 500, not 409: ask for another name |
| 409 `Item (file/folder) name already exists in the target directory.` | `move_item` | Rename first (separate card) or pick another target |
| 404 `Item or target folder not found` / `Target folder not found` / `File not found` | moves, renames | Re-read with `get_item`; ids may be stale |
| 500 `<an internal function name> error:` | `move_item`, `rename_folder` | Target not a folder, other storage location, folder into its own descendant, or a database failure: check with `get_item` before proposing a fix |
| 404 `Storage location not found` | `create_folder` | Use a slug from `list_storage_locations` |
| 500 `Failed to … external file system …` | external writes | Run `validate_linked_folder` and `check_storage_location_reauth`; report |
| 500 `duplicate key value violates unique constraint …`, `error_code` `23505` | `grant_acl`, `update_acl` | That role already has a grant on the item: offer `update_acl` instead |
| 500 `Role not found` / `Target resource not found` / `ACL grant not found and allow_insert is false` | ACL writes | Ask for the right role id; re-list grants |
| 500 `Tenant isolation violation: role tenant does not match target tenant` | ACL writes | Pick a role of the folder's tenant |
| 404 `Folder not found` / `Folder or ACL grant not found` | ACL ops | Re-list with `list_acl` |

Upload errors (transfer codes, and the save's own answer in `result`): `references/transfer.md`, section 6.

## Shared mechanics

- **Envelope** (§4.1, §4.2): success `{ data, meta, status, error: false, message? }`; error `{ data: null, meta: { traceId }, status, error: true, message, details?, error_code? }`. Quote `traceId` when reporting. Validation 400s carry `details[]` of `{ field, message, code }` (`invalid_type`, `invalid_value`, `invalid_format`, `invalid_union`, `too_small`, `too_big`, `custom`, §4.4): fix the named field. Many handler failures are a bare `{ "message": … }`; permission denials are a bare `{ "error": … }` (§4.2).
- **Mixed naming, kept as the doc has it** (§6): read rows are camelCase (`logicalName`, `permissionLevel`, `roleId`, `targetId`); stored records from writes are snake_case (`logical_name`, `permission_level`, `role_id`, `target_id`); `folder_breadcrumb` elements are snake_case. Request args mix too: `storage_location` (create, upload, download) vs `storageLocation` (contents, conflicts). To change a grant, map the `list_acl` row: `roleId` → `role_id`, `targetId` → `target_id`, `permissionLevel` → `permission_level`.
- **Paging**: `folder_contents` 0-based, no total; `list_derived` 1-based with totals in `data.pagination`; `list_ingest_batches` 0-based with envelope `pagination` (`page_size`, `total_records`); `list_storage_locations` 0-based with `data.totalCount`, or `paginationOff: true` (§5.1).
- **Folder ids next to item ids are permission targets** (§3.4): always send the item's real parent (its `folderId`, or `root` when that is `null`). `update_file` and `rename_folder` also check the new name inside that folder.
- **Permissions** (§3.4, §7). A folder id → the caller's nearest grant must reach the level; `root` or no folder → the claim alone decides; a platform admin passes everything:
  | Level / claim | Operations |
  |---|---|
  | `read` grant (or claim `folder/list` / `folder/view` at `root`) | `folder_contents`, `list_derived`, `list_ingest_batches`, `get_item` (claim and grant) |
  | `edit` grant (or `folder/change` at `root`) | `update_file`, `rename_folder` |
  | `write` grant (or `folder/create` at `root`) | the upload (checked by `request_upload` and again by the save, T3), `create_folder`, `move_item` (on source and target) |
  | `read` grant (or `folder/download` at `root`), on the file's own folder | `request_download` (§10.2) |
  | `admin` grant | `list_acl`; `grant_acl` / `update_acl` / `delete_acl` also allowed with claim `acl/create` / `acl/change` / `acl/delete` |
  | claim only | `move_items` (`folder/create`), `check_conflicts`, `folder_breadcrumb`, `get_path` (`folder/view`), all storage-location reads (`file-storage-location/view`) |
- **403 bodies** (§4.2): `Authorization failed. You don't have access to perform this action.` = missing claim; `… perform action on this resource.` = folder grant missing or too low; `You do not have access to this folder` = `get_item` in-handler check. Report which; don't retry.
- **500 `Failed to check authorization via …`** usually means a non-UUID `x-tenant-id` (§3.6). Report it.

## Workflows

**Browse or find.** `folder_contents` with `folderId: "root"` (or a folder `id`); drill down with each folder row's `id`. Find by name: add `isGlobalSearch: true` and `searchKeyword`. Show names, folder paths and sizes, not raw rows. Details: `get_item`; full path: `get_path`; breadcrumb: `folder_breadcrumb`.

**Upload a file or content.** Follow `references/transfer.md` (sections 1–3): every upload goes through the transfer flow, content already in the conversation included, written to a workspace file first (P2); P1 for the folder, then the P3 order with one ⚠️ card → Review card (render, then wait).

**Download a file.** Follow `references/transfer.md` (section 4): P10 for the file, its folder and its location, then the P4 order.

**Create a folder.**
1. P1: `get_item` on the parent (`folder_id`) just before the call, and use its `storageLocation`; at the top level (`root`), the location the user named, or ask, offering slugs from `list_storage_locations`.
2. Get the name from the user.
3. ⚠️ → Review card (render, then wait).
4. On yes: `create_folder` once; the id is not returned, so list the parent to show the new folder.

**Rename a file.** `get_item` → current `logicalName`, `folderId`, `recordType` (`file`). Take the new name without its extension. ⚠️ → Review card (render, then wait), showing the stored result (new name + current extension). On yes: `update_file` with `parentFolderId` = `folderId` or `root`.

**Rename a folder.** `get_item` on the folder → `folderId` (its parent). ⚠️ → Review card (render, then wait). On yes: `rename_folder` with `folderId` = the folder's `id`, `newName`, `parentFolderId` = its parent or `root`.

**Move one item.** `get_item` on the item and the target: the target must be a folder (`recordType` `folder`), in the same `storageLocation`, not `root` (the top level is not a valid target), and not the item itself or one of its sub-folders. ⚠️ → Review card (render, then wait). On yes: `move_item` (`fileParentFolderId` = the file's `folderId` or `root`; omit it for a folder). Report the new `folder_id` from `data.data`.

**Move several items.** Same checks for each item. Items in an external location: use one `move_item` per item instead (each its own card), because `move_items` moves platform records only. ⚠️ → Review card (render, then wait) listing every item. On yes: `move_items` once; report `moved` and each `failed` reason. Earlier moves stay even when later items fail.

**Folder access.** Read: `list_acl` (needs `admin` on the folder or platform admin); show role name, level, and that inherited grants are not listed.
- Grant: the role id must come from the user or an existing `list_acl` row (no tool here lists roles). ⚠️ → Review card (render, then wait). On yes: `grant_acl` with `target_id` = `folderId`. Then `list_acl` to show the result.
- Change: from the `list_acl` row take `id` (→ `aclId`), `roleId`, `targetId`, `info`; change only what was asked. ⚠️ → Review card (render, then wait). On yes: `update_acl`.
- Remove: from the `list_acl` row take `id`, `roleName`/`roleCode`, `permissionLevel`. ⚠️⚠️ → Review card (render, then wait); after the click, ask in chat: "Remove grant {id} ({role}, {permissionLevel}) from folder {name}? This cannot be undone." Only on that second yes: `delete_acl`. Then `list_acl` to confirm it is gone.

**Check storage and connections.** `list_storage_locations` (or `get_storage_location_by_slug`) → for each slug of interest `validate_linked_folder` (`storageLocationSlug`) and `check_storage_location_reauth` (`slug`). Report: linked folder found or not; sign-in renews, needs re-authorization, or could not be determined (empty body). `isValid: false` for a SharePoint location does not mean the folder is gone (§10.33).

**Did my file ingest finish?** `get_item` on the file → `folderId`. `list_ingest_batches` with `fileId` and `parentFolderId` (`folderId` or `root`); read the newest batch's `status` and counts. Starting or retrying a run is not offered.

## User phrasing → call

| User says | Call |
|---|---|
| what's in the Finance folder / show my files | `folder_contents` (`folderId` from a prior listing, or `root`) |
| find the Q3 report / where is invoices.csv | `folder_contents` `isGlobalSearch: true`, `searchKeyword` |
| find the Archive folder | same, plus `fileType: "folder"` |
| only PDFs / images in this folder | `folder_contents` `fileType: "pdf"` / `"image"` |
| changed this week | `folder_contents` `modifiedAt: "custom"`, `modifiedStartDate`, `modifiedEndDate` |
| details / size / who changed it | `get_item` |
| full path of this file | `get_path` |
| upload this CSV / upload the big video from my laptop | Upload workflow (`references/transfer.md`): P1 → `request_upload` → card → command → `commit_upload` |
| save this text as a file / save what you wrote as notes.md | P2: write it to a workspace file first, then the upload workflow |
| download the invoice / get me a copy of this file | Download workflow (`references/transfer.md`): P10 → `request_download` → command |
| is my upload done / how far is it | `upload_status` with the `ticket_id` (P5) |
| the upload failed / the link expired | `upload_status`, then `references/transfer.md` sections 5–6 (P6) |
| would this name clash? | `check_conflicts` |
| rename the file | `update_file` (name without extension) |
| rename the folder | `rename_folder` |
| make a folder for 2026 | `create_folder` (P1) |
| move this into Archive / move these into Archive | `move_item` / `move_items` |
| split pages / derived files of this PDF | `list_derived` |
| who has access to this folder | `list_acl` |
| give a role edit access | `grant_acl` `permission_level: "edit"` |
| change that role to read only / remove that access | `update_acl` / `delete_acl` (⚠️⚠️) |
| which storage locations do we have | `list_storage_locations` |
| is the Google Drive connection still working | `check_storage_location_reauth`, `validate_linked_folder` |
| did my file ingest finish | `list_ingest_batches` |
| delete this file / zip these files / show me what's inside the file | Not offered by this tool; say so |

## Pitfalls

- **The platform doesn't check a folder against the storage location** sent with it (§10.5, §10.12): a wrong pair is saved, and the item then doesn't show in the folder's own location (§10.9). Hence P1.
- **A download names the file's own folder and storage location,** and the server refuses any other (`FILE_FOLDER_MISMATCH`, `files.tool.md` T2). Hence P10.
- **A transfer link works once,** and must be started before `expires_at` (`files.tool.md` S4). Never run its command twice (P6).
- No create returns an id (the upload's save, `create_folder`): list the folder to find the new item (§10.5, §10.12).
- `update_file` appends the current extension; never include it in `logical_name` (§10.11).
- Duplicate folder names on `create_folder` fail with 500, not 409 (§10.12).
- `move_item` and `move_items` cannot move to the top level (`targetFolderId` must be a folder UUID) or across storage locations (§10.13, §10.19).
- Moves and renames on external locations change the provider first; if the platform update then fails, the provider copy stays changed (§10.11, §10.13, §10.14). Report such a failure clearly.
- `get_item` returns `data: null` rather than 404 for unknown or other-tenant ids (§10.3); `get_path` renders a deleted parent as `undefined` (§10.22).
- `update_acl` without `info` replaces the stored `info` with `{}` (§10.25). `list_acl` shows only grants placed on that folder, not inherited access (§10.23).
- `check_storage_location_reauth` can answer 200 with an empty body: "not determined", never "fine". It always does so for the built-in `fsl-local` record, whose stored provider is `local` (§10.34).
- `folder_contents` has no total; `fileTypeOnly` does nothing (§10.9).
- Tool rules that differ from the platform (tool listing): `conflict_action` only `keep_both`; `file_category` defaults to `content` (the platform requires it); `target_id` must equal `folderId`; `request_download`'s `parentFolderId` must be `root` or 8-4-4-4-12 hexadecimal; invalid `sortModel`, `filterModel` and `excludedItemIds` are refused before any call instead of being ignored.
- Not documented by the tool listing: an output schema and side-effect annotations. Shapes here come from the doc and the tool supplement; read the actual result before chaining.

Policies used here: P1 and P10 (Safety), P2–P6 and P8–P9 (in `references/transfer.md`), P7 (Safety).
