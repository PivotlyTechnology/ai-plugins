---
name: manage-files
description: Browse and organise Pivotly files and folders through the MCP tool operation_files - list or search a folder, get a file's details, path or breadcrumb, rename files and folders, create folders, move items, check upload name conflicts, list derived files, manage folder access grants, check storage locations and their connections, and upload or download files, large ones included, through single-use transfer links. The tool deletes no files or folders, takes no file content as an argument and never puts a file's bytes in the conversation. Use it whenever someone works with Pivotly files or folders, even without naming Pivotly, e.g. what's in the Finance folder, find the Q3 report, upload this CSV, save this text as a file, download the invoice, rename the file, make a folder for 2026, move these into Archive, who has access to this folder, is my upload done, is the Google Drive connection still working.
category: core
---

```skill
category: core
```

# Pivotly files and folders (`operation_files`)

Written from the Pivotly Files API reference (`files`, revision 2026-11-03), its tool supplement `files.tool.md` (rule ids S, G, T, A) and the `operation_files` tool listing. The reference and the supplement are internal and **not shipped**; `§` numbers and rule ids below are citations only. Policies of this skill carry P ids.

**Read `references/transfer.md` before any upload or download, and when a transfer operation is refused or fails.**

## Safety / confirmation policy

- **Writes take effect at once.** The files surface has no draft or publish stage (§8, §9: none for this type) and this tool has no undo. Never promise a review step after the call.
- **Nine write steps, each its own gate:** the upload (one card after `request_upload`, P3), `rename_file`, `create_folder`, `rename_folder`, `move_item`, `move_items`, `grant_acl`, `update_acl`, `delete_acl`. Each is ⚠️: build the final args, render the Review card, wait for one yes, make exactly one call. A yes covers that one step only. "Rename it and move it" is two cards and two yeses; never chain writes on one approval.
- **`delete_acl` is ⚠️⚠️** (the grant is removed permanently, §10.21). After the card's button, ask a **second, separate** confirmation in chat that names the folder, the grant id, the role and the grant's `permissionLevel` (as `list_acl` returned it). Call only after that second yes.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `grant_acl`, `update_acl` and `delete_acl` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **P1 · Folder and storage location: read the folder first (strict),** before every `create_folder` and `request_upload`:
  - call `get_item` on the target folder (`folder_id` for `create_folder`, `parentFolderId` for `request_upload`) just before the call, even when a listing has just shown it, and send its `storageLocation` unchanged as `storage_location`. The platform doesn't compare the two (§10.3 `folder_id`, §10.7): a wrong pair is saved, and the item is then missing when the folder is listed in its own location (§10.4 `storageLocation` matches exactly);
  - `data: null`, a `recordType` other than `folder`, or a refused read → stop and say why. No card, no write;
  - the user named a different location → say which location the folder is in, and ask: that location, or a folder in theirs;
  - top level (`root`): there is no folder to read, so use the location the user named. If none was named, ask, offering the slugs from `list_storage_locations`, collected as Shared mechanics → Paging says. Never pick one yourself. A refused list (403) → ask for the slug instead.
- **P10 · Download: know the file, its folder and its storage location first (strict),** before every `request_download`: all three from one item row of the file (a `folder_contents` row or `get_item`), never from wording or a guess (§6.1, `files.tool.md` T2). Details in `references/transfer.md`, section 4.
- **P11 · Never offer to replace an existing file**, even when the Portal's message says "Choose Replace or Keep both": the tool deletes nothing (`files.tool.md` A2). A taken name → keep both, another name, or waiting for the sync (Pitfalls).
- **P7 · Privacy:** never read a file's bytes into the conversation to upload it, never send file content as a tool argument, and never show the user a token, a header value or a transfer command, or repeat them.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable.**
- **Never invent ids, slugs, paths or names.** Ids and slugs come from a tool result in this conversation or from the user; file and folder names come from the user. Missing value → ask before the card, never put a placeholder in it.
- **Never retry a failed write unchanged** (P6). Report the error, propose a change, show a new card, wait for a new yes.
- **Say it plainly when it matters:** this tool deletes no files or folders (no file delete, folder purge or bulk delete), and it moves file bytes only through transfer links, never through the conversation.
- **Not offered by this tool** (say so if asked; don't work around it): deleting files or folders (§10.10, §10.11, §10.13), a ZIP of several files (§10.12), storage-location writes (§10.25, §10.26), listing provider connections (§10.27), browsing a connected Google Drive, OneDrive or SharePoint directly (§10.30–§10.39), a file's ingest batches and ingest runs, and listing roles (§13).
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
| `folderId` / `folder_id` / `parentFolderId` = `root` | Top level (§7.12) |
| storage `fsl-local` | Built-in storage (§7.8) |
| any other storage slug | External provider · `<slug>` (§6.5, §7.7) |
| `conflict_action: "keep_both"` | If the name exists · keep both, numbered `<name> (n)<ext>` (§10.3, P11) |
| `conflict_action` omitted | If the name exists · stop with an error (409, §10.3) |
| `file_category` value | Category · the value as is (`content`, `import`, …; §7.5 gives no meanings) |
| `tags` | Tags · values joined with `, ` |
| `namespace` (with `root`) | Folder path · creates or reuses the folders it names (§10.3) |
| `size_bytes` | Size · in KB or MB, exact bytes in All settings |
| `sha256` | Checksum · first 12 hex digits, all 64 in All settings |
| `permission_level` / `permissionLevel` `no_access` | No access · explicit denial, overrides inheritance (§7.2) |
| `read` / `edit` / `write` / `admin` | Read (list, view, download) · Edit (also rename) · Write (also upload, create folders, move) · Admin (also manage grants) (§7.2) |
| `rename_file` `logical_name` | New name · sent name + current extension (§10.6) |

**Icon per write** (Tabler outline, never `-filled`): upload (`request_upload`) → `ti-upload`; `rename_file`, `rename_folder` → `ti-pencil`; `create_folder` → `ti-folder-plus`; `move_item`, `move_items` → `ti-arrows-move`; `grant_acl`, `update_acl` → `ti-shield-lock`; `delete_acl` → `ti-shield-x`.

**Summary column headers:** "Setting" | "Value" for every write except `move_items`, which uses "Item" | "Details".

**Card per write** (title · subtitle · visible rows · warning · proceed button):
| Operation | Title | Subtitle | Visible rows | Warning line | Proceed |
|---|---|---|---|---|---|
| upload (after `request_upload`, P3) | `filename` | Upload file · into {folder name or Top level} | Folder · Storage location · File name · Size · Checksum (SHA-256) · If the name exists · Category · Tags · Namespace | Approving runs the upload command and saves the file into the folder; this tool cannot delete it afterwards | Upload file ↗ |
| `rename_file` | current `logicalName` | Rename file · {folderPath or Top level} | Current name · New name (with extension) · Folder | Provider-linked location: the provider copy is renamed too (§10.6) | Rename file ↗ |
| `create_folder` | `logical_name` | New folder · in {parent name or Top level} | Name · Parent · Storage · Label (if any) | — | Create folder ↗ |
| `rename_folder` | current folder name | Rename folder · {folderPath or Top level} | Current name · New name · Parent | Provider-linked location: the provider folder is renamed first (§10.9) | Rename folder ↗ |
| `move_item` | item name | Move {file/folder} · {from} → {to} | Item · From · To · Storage | Provider-linked location: the provider item moves first (§10.8) | Move item ↗ |
| `move_items` | {n} items → {target name} | Move items · each item on its own | one row per item: name \| file/folder · from folder | Built-in, Google Drive and OneDrive locations only; provider copies move too (§10.14) | Move items ↗ |
| `grant_acl` | folder name | New access grant · applies to everything beneath unless a nearer grant decides (§3.7) | Folder · Role (code/name if known) · Access level | `no_access` or `admin`: say what it means in one line | Grant access ↗ |
| `update_acl` | folder name | Change access grant · {aclId} | Role · Level before → after · Info | Omitted `info` replaces the stored info with `{}` (§10.20) | Change grant ↗ |
| `delete_acl` | folder name | Remove access grant · permanent | Grant id · Role · `permissionLevel` | Permanent; removing a `no_access` grant can widen access (§10.21) | Remove grant permanently ↗ |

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
Example visible part for an upload: header `ti-upload` · "invoices-2026-09.csv" · "Upload file · into 2026"; header row "Setting" | "Value"; rows Folder → "Finance/2026", Storage location → "Built-in storage", File name → "invoices-2026-09.csv", Size → "48 KB", Checksum (SHA-256) → "3f8a1c…", If the name exists → "Keep both, numbered", Category → "import"; settings line "Tags · finance, q3"; warning "Approving runs the upload command and saves the file into the folder; this tool cannot delete it afterwards"; buttons "Upload file ↗" and "Request changes ↗".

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

- One store of **items**: **files** (content plus metadata) and **folders**. A folder with no parent is at the top level, addressed as `root` (§1, §7.12).
- Every item belongs to one **storage location**, named by slug: `fsl-local` is the built-in location; other slugs (prefix `fsl-`) are linked to a folder at a provider such as Google Drive or OneDrive, reached through a connection (§6.5, §7.7, §7.8).
- Items are found by UUID `id`; `logicalName` is the display name (files include the extension); `folderId` is the containing folder (`null` = top level) (§6.1).
- A file can have **derived files** that point back to it through `parentFileId`; the folder listing never shows them (§6.1, §10.5).
- **Folder access grants** give one role a level on one folder; the nearest folder up the chain that holds a grant for the caller decides. Levels: `no_access` (0) < `read` (1) < `edit` (2) < `write` (3) < `admin` (4) (§3.7, §7.2).
- **File bytes travel only through single-use transfer links** that the client's shell runs, never through the conversation (`files.tool.md` G2, G3; P2, P7).
- No lifecycle: every write is live when the call returns.

## Prerequisites

- The Pivotly MCP server is connected and `operation_files` is listed. Sign-in is handled by the connection (`Authorization: Bearer <JWT>`, §3.2); never ask for, paste or show a token.
- The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs (tool listing). `get_item` returns `data: null` for an item outside that tenant context (§10.2).
- A signed-in user with no platform account gets 401 `Authenticated user was not found in IAM` with `meta.code` `USER_NOT_IN_IAM`: report "not provisioned", don't retry (§3.3, §3.10).
- **Uploads and downloads** need a client that can run commands with network access to the MCP server's host (Codex: `network_access` on), and a server with file transfer enabled (`files.tool.md` S3, section 5). The command runs in the client's shell: in a sandbox client (Claude.ai and Claude Desktop chats, Cowork) that is the client's sandbox, not the user's computer (P2). Without either, or once a command couldn't reach the server (P12): the Portal link (P8, `references/transfer.md` section 7).
- Permissions per operation are in Shared mechanics.

## Tool `operation_files`

Call: `operation_files` with `{ "operation": "<op>", "args": { … } }`. `operation` is required; `args` is optional (omitted = `{}`), and the tool rejects keys it does not list. Result: the raw API response, `upstream_status` then the body, except for the four transfer operations (below); many failures are HTTP 500 or bare bodies, so read `message` and `error_code` (tool listing). The listing has no output schema and no annotations: output shapes below come from the doc and the tool supplement, side effects from the doc's endpoint sections (§10).

### `args` properties (exact names; which operation needs which is in the operation tables)
| Name | Type | Used by (! = required) |
|---|---|---|
| `id` | UUID | `get_item`!, `get_path`!, `get_storage_location`! |
| `fileId` | UUID | `list_derived`!, `rename_file`!, `request_download`! |
| `folderId` | `root` or UUID | `folder_contents`!, `folder_breadcrumb`!; UUID only: `rename_folder`!, `list_acl`!, `grant_acl`!, `update_acl`!, `delete_acl`! |
| `parentFolderId` | `root` or UUID | `check_conflicts`!, `request_upload`! (target folder); `request_download`! (the file's own folder: its `folderId`, or `root` when that is `null`, P10) |
| `aclId` | UUID | `update_acl`!, `delete_acl`! (the `id` of a `list_acl` row) |
| `slug` | string, 1–100 | `get_storage_location_by_slug`!, `check_storage_location_reauth`! (full slug, e.g. `fsl-local`) |
| `storageLocationSlug` | string, 1–100 | `validate_linked_folder`! |
| `page` | integer ≥ 0 | `folder_contents`, `list_storage_locations` (from 0, default 0); `list_derived` (from 1, default 1) |
| `pageSize` | integer 1–200 | `folder_contents` (1–200, default 50); `list_derived`, `list_storage_locations` (1–100, default 25) |
| `sortBy` | `name` \| `modifiedAt` \| `size` \| `modifiedBy` \| `storageLocation` | `folder_contents` (default `name`; folders always first) |
| `sortDir` | `asc` \| `desc` | `folder_contents` (default `asc`) |
| `storageLocation` | string | `folder_contents` (exact slug, `""` = all); `check_conflicts`! (slug of the destination folder) |
| `searchKeyword` | string | `folder_contents` (trimmed; name contains, ignoring case; `%` `_` act as wildcards) |
| `foldersOnly` | boolean or boolean word | `folder_contents` (true = folders only) |
| `fileTypeOnly` | boolean or boolean word | `folder_contents`: no effect, not sent; use `fileType` |
| `isGlobalSearch` | boolean or boolean word | `folder_contents` (true = search every folder; `folderId` then decides only the access check) |
| `fileType` | `all` \| `folder` \| `file` \| `pdf` \| `word` \| `excel` \| `presentation` \| `text` \| `code` \| `image` \| `video` \| `audio` \| `archive` | `folder_contents` (default `all`; matched on media type or extension, §7.9) |
| `modifiedAt` | string | `folder_contents` (absent, `""`, `all` = no date filter; any other value, e.g. `custom`, turns it on) |
| `modifiedStartDate`, `modifiedEndDate` | string (`YYYY-MM-DD` is reliable) | `folder_contents` (whole days, server time zone; missing = today; unreadable start = filter off) |
| `excludedItemIds` | UUID array, or a string holding one | `folder_contents` |
| `includeCapabilities` | boolean or boolean word | `folder_contents` (adds `capabilities` to rows and `meta.folderCapabilities`; send a UUID `folderId` in lower case) |
| `search` | string | `list_derived` (name contains, ignoring case; not trimmed) |
| `logical_name` | string, min 1 | `rename_file`! (new name **without** extension), `create_folder`! |
| `newName` | string, min 1 | `rename_folder`! (stored as sent) |
| `storage_location` | string, min 1 | `create_folder`!, `request_upload`! (the folder's own location, P1); `request_download`! (the file's `storageLocation`, P10) |
| `folder_id` | `root` or UUID | `create_folder`! (parent) |
| `label` | string | `create_folder` (`""` is stored as `null`) |
| `info` | object | `create_folder`, `grant_acl`, `update_acl` (omitted on `update_acl` = `{}`, clears it) |
| `itemId` | UUID | `move_item`! |
| `targetFolderId` | UUID (`root` not accepted) | `move_item`!, `move_items`! |
| `items` | array of `{ id (UUID), name, type: "file" \| "folder" }` | `move_items`! (`name` and `type` are only echoed in failures; `[]` → 422) |
| `fileNames` | string array | `check_conflicts`! |
| `target_id` | UUID, must equal `folderId` (tool rule) | `grant_acl`!, `update_acl`! |
| `role_id` | UUID | `grant_acl`!, `update_acl`! |
| `permission_level` | `no_access` \| `read` \| `edit` \| `write` \| `admin` | `grant_acl`!, `update_acl`! |
| `sortModel` | JSON string or `[{ field, sort: "asc" \| "desc" }]` | `list_storage_locations` (only the first entry orders; default `[{"field":"name","sort":"asc"}]`) |
| `searchedText` | string | `list_storage_locations` (name or slug contains, ignoring case) |
| `enabledOnly` | boolean or boolean word | `list_storage_locations` (default false) |
| `ticket_id` | string | `commit_upload`!, `upload_status`! (from `request_upload`) |
| `filename` | string | `request_upload`! (the file's name in Pivotly) |
| `size_bytes` | integer ≥ 1 | `request_upload`! (exact size in bytes; at most the transfer limit) |
| `sha256` | 64 hex digits | `request_upload` (the bytes' SHA-256; the upload is refused if they differ) |
| `content_type` | string | `request_upload` (media type; from the extension when omitted) |
| `file_category` | `content` \| `attachment` \| `import` \| `export` \| `output` \| `log` | `request_upload` (`content` when omitted, `files.tool.md` A1) |
| `conflict_action` | `keep_both` only | `request_upload` (omitted → a name conflict is refused; `files.tool.md` A2) |
| `tags` | string array, or a string holding one | `request_upload` |
| `namespace` | string | `request_upload` |

Boolean words: `true` `1` `yes` `on` `y` `enabled` / `false` `0` `no` `off` `n` `disabled`, any case (§7.11).

### Read operations (no confirmation)
| Operation | § | Does | Key output |
|---|---|---|---|
| `folder_contents` | 10.4 | Files and sub-folders directly in `folderId` (`root` = top level); filters combine with AND | `data[]` item rows; folders first, then `sortBy` (ties by name, then `id`: paging is stable); folder rows add `hasSubFolders`. No total: a page shorter than `pageSize` is the last |
| `get_item` | 10.2 | One file or folder by `id` | `data` item row, or `null` (unknown, deleted or outside the tenant context) |
| `get_path` | 10.17 | Slash path of an item | `data` e.g. `/Finance/2026/budget.xlsx` |
| `folder_breadcrumb` | 10.16 | Folder chain, top level first | `data[]` of `{ id, logical_name, folder_id, depth }` (snake_case); `[]` for `root` or an unknown id |
| `list_derived` | 10.5 | Files derived from `fileId`, newest first | `data.data[]` item rows; `data.pagination` `{ page, pageSize, total, totalPages }` |
| `check_conflicts` | 10.15 | Which `fileNames` are taken in `parentFolderId` + `storageLocation`, ignoring case (advisory, P11) | `data.conflictingFiles[]` of `{ logicalName, notSynced? }` |
| `list_acl` | 10.18 | Grants placed directly on `folderId` (inherited ones are not listed) | `data[]` rows: `id` (the `aclId`), `roleId`, `roleCode`, `roleName`, `permissionLevel`, `targetId`, `info`, `version`, … |
| `list_storage_locations` | 10.22 | `fsl-local` and the locations with a linked folder | `data.rows[]` records, `data.totalCount` |
| `get_storage_location` | 10.23 | One location by `id` | `data` record |
| `get_storage_location_by_slug` | 10.24 | One location by full slug (e.g. `fsl-finance-drive`) | `data` record |
| `validate_linked_folder` | 10.28 | Is the location's linked folder still found at the provider? | `data.isValid`; `fsl-local` always `true`; only `google_drive` and `onedrive` are checked, other providers answer `false` |
| `check_storage_location_reauth` | 10.29 | Does the connection's sign-in still renew? | `data.valid`, `data.reauthentication_required` (opposite). **An empty body means "could not be checked"**, not success |

Item row keys worth reading (§6.1): `id`, `logicalName`, `recordType` (`file` \| `folder`), `folderId`, `folderName`, `folderPath`, `storageLocation`, `size`, `mimeType`, `fileCategory`, `status`, `tags`, `derivedFileCount`, `externalId`, `modifiedAt`, `modifiedByIdentity`. With `includeCapabilities`: `capabilities` (`canRename`, `canMove`, `canDelete`, plus `canManagePermissions` on folders or `canDownload` on files) and `meta.folderCapabilities` (`canList`, `canUpload`, `canCreateFolder`, `canDownload`) (§6.2). Storage location record (§6.5): `id`, `name`, `slug`, `enabled`, `isDeleted`, `cfgData.provider`, `cfgData.connection_slug`, `cfgData.linked_folder_id`, `area`, `aclRequired`.

Read notes:
- `folder_contents` never lists derived files, and leaves out sub-folders the caller can't list (claim `folder`/`list` and grant `read`, both needed) without saying so; files are always listed. With `isGlobalSearch`, only `folderId` is access-checked, so files from any folder can come back (§10.4, §3.7). To find a folder by name: `folderId: "root"`, `isGlobalSearch: true`, `searchKeyword`, `fileType: "folder"`.
- Capability flags each need both the claim and the grant, so a caller admitted by a grant alone sees every flag `false`; an upper-case UUID `folderId` makes every `meta.folderCapabilities` flag `false` (§6.2, §10.4).
- `check_conflicts` is advisory and reads names as P11 says (Pitfalls).
- `list_storage_locations` `sortModel`: only the first entry applies; fields are the 21 record keys (`name`, `slug`, `createdAt`, …) (§5.4, §7.10). Soft-deleted locations are listed too, with `isDeleted: true` (§6.5).

Example: `{ "operation": "folder_contents", "args": { "folderId": "root", "isGlobalSearch": true, "searchKeyword": "Q3", "fileType": "file" } }` → `data[0].logicalName` `"q3-report.pdf"`, `data[0].folderPath` `"Finance"`.

### Transfer operations (refused while file transfer isn't enabled on the server)

Upload and download move file bytes through single-use links the client's shell runs; the bytes never enter the conversation (`files.tool.md` G2, G3). Each of the four is always listed; when the server hasn't enabled file transfer, it is refused (`FILE_TRANSFER_NOT_ENABLED`) with a link to the Portal's Files screen when the server knows it (`files.tool.md` section 5, G4). The tool has no other upload operation (G2). Steps, results, errors and the Portal fallback: **`references/transfer.md`**.

| Operation | Does | Required args | Result |
|---|---|---|---|
| `request_upload` | Checks the folder, its location and the user's write access, then returns a single-use upload link and command. Moves no bytes (T3) | `parentFolderId`, `storage_location`, `filename`, `size_bytes` (+ `sha256` and the optional upload fields) | `ticket_id`, `expires_at`, the command and its `next` text |
| `commit_upload` ⚠️ (covered by the upload card) | Starts saving a staged upload into the folder (§10.3) and answers at once | `ticket_id` | `{ ticket, next }` |
| `upload_status` | Progress and outcome of an upload; no Portal call | `ticket_id` | `state`, `sent_bytes` / `received_bytes`, `result` or `error` |
| `request_download` | Reads the file, checks it is in the given folder and location (T2), stages it, returns a single-use download link and command | `fileId`, `parentFolderId`, `storage_location` (P10) | `ticket_id`, `filename`, `size_bytes`, `sha256`, `save_as`, `expires_at`, the command |

Transfer errors are `{ "error": "<code>", "message": … }` (G5); see `references/transfer.md`, section 6.

### Write operations (⚠️ each: Review card, one yes, one call)
| Operation | § | Does | Required args | Success |
|---|---|---|---|---|
| upload | 10.3 | `request_upload` → card → the command → `commit_upload` (P3) | see Transfer operations | `upload_status` `completed`; `result` holds the Portal's answer (`data.savedAs`, `data.renamedFrom` after `keep_both`). **No id is returned** |
| `rename_file` | 10.6 | Renames a file. Send the name **without** extension; the current extension is appended (`report.pdf` sent for `report.pdf` becomes `report.pdf.pdf`). The tool refuses, before any call, a name that is blank after trimming, contains `< > : " / \ \| ? *` or is over 255 characters | `fileId`, `logical_name` | `data: {}`, `File updated successfully` |
| `create_folder` | 10.7 | Creates a folder under `folder_id` in a storage location (provider-linked: at the provider first) | `logical_name`, `storage_location`, `folder_id` | `data: {}`, `Folder created successfully`. **No id is returned** |
| `rename_folder` | 10.9 | Renames a folder (provider-linked: the provider folder first) | `folderId`, `newName` | `data.data` folder as stored, `Folder renamed successfully` |
| `move_item` | 10.8 | Moves one file or folder into `targetFolderId`, same storage location only (provider-linked: the provider move first) | `itemId`, `targetFolderId` | `data.data` item as stored, `data.meta.action` `move`, `Item moved successfully` |
| `move_items` | 10.14 | Moves a list, each item on its own; built-in, Google Drive and OneDrive locations only, provider copies moved too | `items`, `targetFolderId` | Bare body: 200 `All items moved successfully` + `moved[]`; 207 `moved[]` + `failed[]`; 422 `None of the selected items could be moved` + `failed[]` (`{ id, name, type, reason }`) |
| `grant_acl` | 10.19 | Creates one grant: a role and a level on the folder | `folderId`, `target_id` (= `folderId`), `role_id`, `permission_level`; optional `info` | `data` saved grant (snake_case: `id`, `role_id`, `permission_level`, `target_id`, `version`), `Folder ACL grant created successfully` |
| `update_acl` | 10.20 | Replaces a grant's target, role, level and `info` | `folderId`, `aclId`, `target_id` (= `folderId`), `role_id`, `permission_level` (all resent even if unchanged); send `info` again to keep it | `data` saved grant, `version` +1, `Folder ACL grant updated successfully` |
| `delete_acl` ⚠️⚠️ | 10.21 | Permanently removes one grant | `folderId`, `aclId` | `data: {}`, `Folder ACL grant deleted successfully` |

Write errors → next action:
| Error (status, text) | Operation | Next action |
|---|---|---|
| 409 `An item named "<name>" already exists in this folder.` | `rename_file`, `rename_folder` | Ask for another name (P11). A change of letter case only is allowed for `rename_file` |
| 409 `An item named "<name>" already exists in this folder in the storage provider but hasn't synced to Pivotly yet.` | `rename_file`, `rename_folder` | Another name, or wait for the sync (P11) |
| 500 `{"message":"Failed to create folder - An item named \"<logical_name>\" already exists in this folder."}` (or `… in the storage provider but hasn't synced to Pivotly yet.`) | `create_folder` | A taken name is a 500, not 409: ask for another name (P11) |
| 409 `An item named "<name>" already exists in the target folder.` (or `… in the storage provider but hasn't synced to Pivotly yet.`) | `move_item` | Rename first (separate card) or pick another target |
| 404 `Item or target folder not found` / `Target folder not found` / `File not found` | moves, renames | Re-read with `get_item`; ids may be stale |
| 403 `You do not have access to this folder` | `rename_file`, `move_item`, `move_items` (destination), `get_item`, `list_derived` | The user lacks the grant on the folder that governs the item (claim and grant both needed, §3.7); report, don't retry |
| 500 `<internal function name> error:` | `move_item`, `rename_folder` | Target not a folder, another storage location, a folder into itself or its sub-folder, an item deleted meanwhile, or the same exact name: check with `get_item` before proposing a fix. A provider move may already have happened (§10.8) |
| 404 `{"message":"Storage location not found"}` | `create_folder` | Use a slug from `list_storage_locations` |
| 500 `{"message":"Failed to create folder - Failed to Create folder into external file system:  <reason>"}`; `failed[].reason` `Failed to Move item in external file system: …` | provider-linked writes | Run `validate_linked_folder` and `check_storage_location_reauth`; report |
| 404 `<internal function name> func - OAuth tokens are missing not found` | renames and moves on Google Drive or OneDrive | The connection has no stored sign-in: run `check_storage_location_reauth`; report |
| 403 `ACCESS_DENIED` `acl.manage is required` (on removal `acl.manage (and resource ACL manage for a restricted item) is required`) | ACL writes | The user lacks the `acl`/`manage` claim; report, don't retry |
| 409 `duplicate key value violates unique constraint "<internal index name>"`, `error_code` `23505` | `grant_acl`, `update_acl` | That role already has a grant on the folder: offer `update_acl` instead |
| 500 `Role not found` / `Target resource not found` / `ACL grant not found and allow_insert is false` | ACL writes | Ask for the right role id; re-list grants |
| 500 `Tenant isolation violation: role tenant does not match target tenant` | ACL writes | Pick a role of the folder's tenant |
| 404 `Folder not found` / `Folder or ACL grant not found` | ACL operations | Re-list with `list_acl` |

Upload errors (transfer codes, and the save's own answer in `result`): `references/transfer.md`, section 6.

## Shared mechanics

- **Envelope** (§4.1, §4.2): success `{ data, meta, status, error: false, message? }`; error `{ data: null, meta: { traceId? }, status, error: true, message, details?, error_code? }`. Quote `traceId` when reporting. Validation 400s carry `details[]` of `{ field, message, code }` (§4.6): fix the named field. Many handler failures are a bare `{ "message": … }`; permission denials are a bare `{ "error": … }` (§4.3). The HTTP status is authoritative when `status` in the body differs (§4.2).
- **Mixed naming, kept as the doc has it** (§6): read rows are camelCase (`logicalName`, `permissionLevel`, `roleId`, `targetId`); stored records from writes are snake_case (`logical_name`, `permission_level`, `role_id`, `target_id`); `folder_breadcrumb` elements are snake_case. Request args mix too: `storage_location` (create, upload, download) vs `storageLocation` (contents, conflicts). To change a grant, map the `list_acl` row: `roleId` → `role_id`, `targetId` → `target_id`, `permissionLevel` → `permission_level`.
- **Paging** (§5.1): `folder_contents` from 0, no total; `list_derived` from 1 with totals in `data.pagination`; `list_storage_locations` from 0 with `data.totalCount`. **Every storage-location slug (P1):** if the user named part of the location, call `list_storage_locations` with `searchedText` first; otherwise call it with `pageSize: 100` and `sortModel: [{"field":"slug","sort":"asc"}]` (the slug is unique, so pages don't overlap) and repeat with `page` + 1 until the slugs collected equal `data.totalCount` (§10.22).
- **Permissions** (§3.6–§3.8, §7.1, §7.2). A **target-folder** check: the grant on the named folder decides, and at `root` the claim alone. An **item** check: the claim **and** a grant on the folder that governs the item (a folder itself, a file's containing folder). The platform-wide wildcard claim passes everything:
  | Operation | Claim | Folder check |
  |---|---|---|
  | `folder_contents` | `folder`/`list` | target, `read` on `folderId` |
  | `get_item` | `folder`/`view` | item, `read` |
  | `list_derived` | `folder`/`view` | item, `read` on the file's folder |
  | `rename_file` | `folder`/`change` | item, `edit` on the file's folder |
  | `rename_folder` | `folder`/`change` | target, `edit` on `folderId` |
  | `create_folder` | `folder`/`create` | target, `write` on `folder_id` |
  | `move_item` | `folder`/`create` | target, `write` on `targetFolderId`; then item, `write` on the moved folder itself or the moved file's folder |
  | `move_items` | `folder`/`create` | item, `write` on `targetFolderId` (refuses the call); then each item, reported per item |
  | the upload | `folder`/`create` | target, `write` on `parentFolderId`: checked by `request_upload` and again by the save (T3) |
  | `request_download` | `folder`/`download` | item, `read` on the file's folder |
  | `check_conflicts`, `folder_breadcrumb`, `get_path` | `folder`/`view` | none |
  | `list_acl` | `folder`/`list` | target, `admin` on `folderId` |
  | `grant_acl` / `update_acl` / `delete_acl` | `acl`/`create` / `change` / `delete`, or both `folder`/`create` / `change` / `delete` and an `admin` grant | then `acl`/`manage` in platform context |
  | `list_storage_locations` | `file-storage-location`/`list` | none |
  | other storage-location reads | `file-storage-location`/`view` | none |
- **403 bodies** (§3.6, §3.7): `Authorization failed. You don't have access to perform this action.` = claim missing (on the ACL operations, every denial); `… perform action on this resource.` = folder grant missing, `no_access` or too low; `You do not have access to this folder` = item check failed. Report which; don't retry.
- **500 `Failed to check authorization via <internal function name>`** usually means a non-UUID `x-tenant-id` (§3.5, §3.6). Report it.

## Workflows

**Browse or find.** `folder_contents` with `folderId: "root"` (or a folder `id`); drill down with each folder row's `id`. Find by name: add `isGlobalSearch: true` and `searchKeyword`. Sort with `sortBy` / `sortDir`. Show names, folder paths and sizes, not raw rows. Details: `get_item`; full path: `get_path`; breadcrumb: `folder_breadcrumb`. What the user may do in a folder: `includeCapabilities: true`, then read `meta.folderCapabilities`.

**Upload a file or content.** Follow `references/transfer.md` (sections 1–3): every upload goes through the transfer flow, content already in the conversation included, written to a workspace file first, and in a sandbox client the file the user attached, or a request to attach it (P2); P1 for the folder, then the P3 order with one ⚠️ card → Review card (render, then wait). A taken name or a `notSynced` file: P11.

**Download a file.** Follow `references/transfer.md` (section 4): P10 for the file, its folder and its location, then the P4 order; in a sandbox client it ends with the file shared in the chat (P4).

**Create a folder.**
1. P1: `get_item` on the parent (`folder_id`) just before the call, and use its `storageLocation`; at the top level (`root`), the location the user named, or ask, offering every slug from `list_storage_locations` (Shared mechanics → Paging).
2. Get the name from the user.
3. ⚠️ → Review card (render, then wait).
4. On yes: `create_folder` once; the id is not returned, so list the parent to show the new folder. A taken name → P11.

**Rename a file.** `get_item` → current `logicalName`, `folderId`, `recordType` (`file`). Take the new name without its extension. ⚠️ → Review card (render, then wait), showing the stored result (new name + current extension). On yes: `rename_file` with `fileId` and `logical_name`.

**Rename a folder.** `get_item` on the folder → its name and parent. ⚠️ → Review card (render, then wait). On yes: `rename_folder` with `folderId` = the folder's `id` and `newName`.

**Move one item.** `get_item` on the item and the target: the target must be a folder (`recordType` `folder`), in the same `storageLocation`, not `root` (the top level is not a valid target), and not the item itself or one of its sub-folders. ⚠️ → Review card (render, then wait). On yes: `move_item` with `itemId` and `targetFolderId`. Report the new `folder_id` from `data.data`.

**Move several items.** Same checks for each item; every item must be in the built-in, a Google Drive or a OneDrive location (§10.14). ⚠️ → Review card (render, then wait) listing every item. On yes: `move_items` once; report `moved` and each `failed` reason. Items that moved stay moved when others fail.

**Folder access.** Read: `list_acl` (needs `admin` on the folder, §3.8); show role name, level, and that inherited grants are not listed.
- Grant: the role id must come from the user or an existing `list_acl` row (no tool here lists roles). ⚠️ → Review card (render, then wait). On yes: `grant_acl` with `target_id` = `folderId` and `confirm_irreversible: true`. Then `list_acl` to show the result.
- Change: from the `list_acl` row take `id` (→ `aclId`), `roleId`, `targetId`, `info`; change only what was asked. ⚠️ → Review card (render, then wait). On yes: `update_acl` with `confirm_irreversible: true`.
- Remove: from the `list_acl` row take `id`, `roleName`/`roleCode`, `permissionLevel`. ⚠️⚠️ → Review card (render, then wait); after the click, ask in chat: "Remove grant {id} ({role}, {permissionLevel}) from folder {name}? This cannot be undone." Only on that second yes: `delete_acl` with `confirm_irreversible: true`. Then `list_acl` to confirm it is gone.

**Check storage and connections.** `list_storage_locations` (or `get_storage_location_by_slug`) → for each slug of interest `validate_linked_folder` (`storageLocationSlug`) and `check_storage_location_reauth` (`slug`). Report: linked folder found or not; sign-in renews, needs re-authorization, or could not be checked (empty body). `isValid: false` for a SharePoint location does not mean the folder is gone (§10.28). `reauthentication_required: true` can also be a passing provider or network failure: a second call tells the two apart (§10.29).

## User phrasing → call

| User says | Call |
|---|---|
| what's in the Finance folder / show my files | `folder_contents` (`folderId` from a prior listing, or `root`) |
| find the Q3 report / where is invoices.csv | `folder_contents` `isGlobalSearch: true`, `searchKeyword` |
| find the Archive folder | same, plus `fileType: "folder"` |
| only PDFs / images / text files in this folder | `folder_contents` `fileType: "pdf"` / `"image"` / `"text"` |
| biggest files first / newest first | `folder_contents` `sortBy: "size"` / `"modifiedAt"`, `sortDir: "desc"` |
| changed this week | `folder_contents` `modifiedAt: "custom"`, `modifiedStartDate`, `modifiedEndDate` |
| can I upload here / what can I do in this folder | `folder_contents` `includeCapabilities: true` → `meta.folderCapabilities` |
| details / size / who changed it | `get_item` |
| full path of this file | `get_path` |
| upload this CSV / upload the big video from my laptop | Upload workflow (`references/transfer.md`): P1 → `request_upload` → card → command → `commit_upload` |
| upload the file I attached / put this attachment in Finance | Upload workflow; in a sandbox client find the attachment by its name in the client's upload locations (`/mnt/user-data/uploads` in Claude.ai and Claude Desktop chats; Cowork can use the session's own uploads folder) before asking the user to attach it again (P2). A file only on the user's computer there → ask them to attach it, never for a local path |
| save this text as a file / save what you wrote as notes.md | P2: write it to a workspace file first, then the upload workflow |
| download the invoice / get me a copy of this file / give me the file | Download workflow (`references/transfer.md`): P10 → `request_download` → command; in a sandbox client into `/mnt/user-data/outputs`, then shared with `present_files` where it exists; give the file's name in Pivotly, and keep the copy's `pivotly-<file id>.<ext>` name (P4) |
| is my upload done / how far is it | `upload_status` with the `ticket_id` (P5) |
| the upload failed / the link expired | `upload_status`, then `references/transfer.md` sections 5–6 (P6); a command with no HTTP status → P12 |
| would this name clash? / it says the name exists but I can't see the file | `check_conflicts`; a `notSynced` entry → P11 |
| rename the file | `rename_file` (name without extension) |
| rename the folder | `rename_folder` |
| make a folder for 2026 | `create_folder` (P1) |
| move this into Archive / move these into Archive | `move_item` / `move_items` |
| split pages / derived files of this PDF | `list_derived` |
| who has access to this folder | `list_acl` |
| give a role edit access | `grant_acl` `permission_level: "edit"` |
| change that role to read only / remove that access | `update_acl` / `delete_acl` (⚠️⚠️) |
| which storage locations do we have | `list_storage_locations` (paged as Shared mechanics says) |
| is the Google Drive connection still working | `check_storage_location_reauth`, `validate_linked_folder` |
| delete this file / zip these files / did my file ingest finish / show me what's inside the file | Not offered by this tool; say so |

## Pitfalls

- **The platform doesn't check a folder against the storage location** sent with it (§10.3, §10.7): a wrong pair is saved, and the item then doesn't show in the folder's own location (§10.4). Hence P1.
- **A download names the file's own folder and storage location,** and the server refuses any other (`FILE_FOLDER_MISMATCH`, `files.tool.md` T2). Hence P10.
- **A link works once,** and must be started before `expires_at` (`files.tool.md` S4). Never run its command twice (P6).
- **Names are compared ignoring case, and a provider file may not have synced yet** (P11). An upload, a new folder, a rename or a move is refused when an item in the same folder and storage location has that name in any letter case (§10.3, §10.6–§10.9, §10.14); on a provider-linked location the provider folder is checked too. `check_conflicts` is advisory (§10.15): a name it reports free can still clash at upload, so always handle a conflict in the upload's result. A `notSynced: true` entry is a file at the provider that Pivotly hasn't synced yet: `folder_contents` doesn't list it, and the tool can't rename, move or delete it. Offer keep both (`conflict_action: "keep_both"`, saved under a numbered name), another name, or waiting for the sync; for a folder of that name at the provider, only another name helps (§10.3). **Never offer to replace.**
- **In a sandbox client the shell isn't the user's computer** (P2): an attached file is in `/mnt/user-data/uploads` in Claude.ai and Claude Desktop chats, but other sandbox clients (Cowork) can keep it in the session's own uploads folder, so find it by its name in the client's upload locations before asking the user to attach it again. Downloads go to `/mnt/user-data/outputs` and then to the user through the client's file-sharing tool (`present_files` where it exists). Hence never ask for a local path or folder there (P2, P4).
- **A downloaded copy is named `pivotly-<file id>.<ext>`** (`save_as`) by design, so that no Pivotly name goes into a command (P4): tell the user the file's name in Pivotly (`filename`), and don't rename the copy in a shell command.
- **A command that can't reach the server** (curl exit 6, 7, 28 or 35, no HTTP status) means no direct transfer in this conversation: the Portal link with the reason, never a new link (P12, P8).
- No create returns an id (the upload's save, `create_folder`): list the folder to find the new item (§10.3, §10.7).
- `rename_file` appends the current extension; never include it in `logical_name` (§10.6).
- A taken name on `create_folder` fails with 500, not 409 (§10.7).
- `move_item` and `move_items` cannot move to the top level (`targetFolderId` must be a folder UUID) or across storage locations (§10.8, §10.14).
- Renames and moves on provider-linked locations change the provider first; if the platform save then fails, the provider copy stays changed (§10.6, §10.8, §10.9). Report such a failure clearly.
- `get_item` returns `data: null` rather than 404 for unknown, deleted or other-tenant ids (§10.2). Uploads and new folders have no tenant, and `get_item` returns them only when the request carries none (§10.3, §10.7); the folder listing is not tenant-scoped, so a listed item can still read as `null` (§10.2). `get_path` renders a deleted folder in the chain as `undefined` (§10.17).
- `update_acl` without `info` replaces the stored `info` with `{}` (§10.20). `list_acl` shows only grants placed on that folder, not inherited access (§10.18). Removing a `no_access` grant can widen access (§10.21).
- `check_storage_location_reauth` can answer 200 with an empty body: "could not be checked", never "fine". It always does so for the built-in `fsl-local`, whose stored provider is `local` (§10.29).
- `folder_contents` has no total; `fileTypeOnly` does nothing (§10.4).
- Tool rules that differ from the platform (tool listing): `conflict_action` only `keep_both` (A2); `file_category` defaults to `content` (A1); `target_id` must equal `folderId`; `request_download`'s `parentFolderId` must be `root` or a UUID; an invalid `sortModel` or `excludedItemIds` is refused before any call; `fileTypeOnly` is not sent.
- Not documented by the tool listing: an output schema and side-effect annotations. Shapes here come from the doc and the tool supplement; read the actual result before chaining.

Policies used here: P1, P7, P10 and P11 (Safety, Pitfalls); P2, P4, P8 and P12 (Prerequisites, Workflows, Pitfalls); P3, P5, P6 and P9 (in `references/transfer.md`, which applies P1–P12).
