---
name: manage-files
description: "Browse and organise Pivotly files and folders through the MCP tool operation_files: list a folder, find folders by name, get a file's details or its path, upload a file (up to 10 MB), rename files and folders, create folders, move items, check upload name conflicts, list derived files and a file's ingest batches, manage folder access grants, and check storage locations and their connections. The tool deletes nothing and cannot read a file's content yet. Use it whenever someone works with Pivotly files or folders, even without naming Pivotly, e.g. what's in the Finance folder, find the Q3 report, upload this CSV, save this text as a file, rename the file, make a folder for 2026, move these into Archive, who has access to this folder, give a role edit access, is the Google Drive connection still working, did my file ingest finish."
category: core
---

```skill
category: core
```

# Pivotly files (folders, files, folder access, storage locations)

Everything here is drawn from the internal files API reference (`doc_revision` 2026-10-15-r5). That doc is **not shipped** with this skill; `§` numbers below are citations only.

## Safety / confirmation policy

These rules apply to every call. They are repeated at each ⚠️ step because they are easy to skip mid-task.

1. **Only the MCP tool.** Use `operation_files` and nothing else. Never call the REST API directly, never build URLs, and never ask for or pass tokens, hosts, keys or headers. `x-tenant-id` is a header of the MCP connection, **not a tool input**; request headers are never tool inputs.
2. **Reads need no confirmation:** `folder_contents`, `get_item`, `get_path`, `folder_breadcrumb`, `list_derived`, `check_conflicts`, `list_acl`, `list_ingest_batches`, and the five storage-location reads.
3. **Every write needs its own explicit yes, per call:** `upload_file`, `update_file`, `create_folder`, `rename_folder`, `move_item`, `move_items`, `grant_acl`, `update_acl`, `delete_acl`. One yes covers exactly one call. "Create the folder and upload the file into it" is two gates. Never chain a second write on a yes you got for the first.
4. **The tool deletes nothing.** It has no operation that deletes, purges or trashes a file or folder, and `upload_file` cannot replace an existing file (`conflict_action` is `keep_both` only). When the user wants something deleted, say plainly that this tool cannot delete files or folders and point them to the Portal UI (the file manager) to do it themselves. Do not imitate a deletion (for example by moving items into a "trash" folder) unless the user explicitly asks for that move.
5. **`delete_acl` is the one removal, and it removes a grant, not a file or folder.** It permanently removes one folder access grant. ⚠️⚠️ After the first yes, ask again, naming the folder, the grant `id`, its role and its `permissionLevel` (from `list_acl`). Only a second, separate yes sends the call.
6. **Folder access grants: `target_id` must equal `folderId`.** The tool refuses `grant_acl` / `update_acl` otherwise, before any call. Always send the same folder id in both.
7. **Ingest runs are not available.** Saving an ingest batch, staging records, direct loads and batch loads are held back pending platform review and are not offered. `list_ingest_batches` (read-only) is.
8. **Storage locations are read-only here.** Creating or updating a storage location is not offered. Note that `validate_linked_folder` can renew and store a connection's provider tokens while it checks (Pitfalls).
9. **Never invent** ids (`id`, `fileId`, `folderId`, `aclId`, `role_id`, …), storage-location slugs, folder paths or file names. Take them from the user or from a prior tool result. If one is missing, ask.
10. **Never retry a failed write unchanged.** Report the failure (`message`, `error_code`, upstream status) and propose a changed call. That proposal is a new gate.
11. **Writes take effect immediately.** There is no draft or review stage for files and folders. Verify a write by reading back (Workflows), not from the status alone.
12. **The tool can't read a file's content yet.** It has no operation that reads or downloads what is inside a file. When the user wants to open, read or download a file, say so plainly; `get_item` can still show its details (name, size, media type, folder). Uploads go through `upload_file`, the only way this tool stores a file.

**How a confirmation preview looks.** Every ⚠️ gate uses this format:

- First, say in plain words what will change: the operation, the item and folder by name, the storage location, and anything permanent (a grant removed, a provider copy renamed or moved).
- Then show the exact call in a fenced `json` block, pretty-printed: 2-space indent, one key per line, one array element per line. Show `operation` and `args` exactly as they will be sent. Never put JSON inline in a sentence or collapse it onto one line.
- **File content:** never paste `content_base64` into the preview. Replace it with a note of its length and the decoded size in bytes, and show every other key in full.
- **Bulk writes** (`move_items`): state the number of items, that each is moved one by one (some can fail while others succeed), and list them as a table, one row per item (`# | id | name | type`).
- **Resolve gaps before the gate.** Ask for any unknown folder, storage location, name or id first, then show the final payload. A preview never contains a `<placeholder>`. The approval asks one question: send *this* payload, yes or no.

## Mental model

- The files surface manages **items** of two kinds in one store: **files** (content plus metadata: name, size, media type, category, status, tags, free-form `info`) and **folders**. A file can have **derived files** that point back to it (for example split pages).
- A folder with no parent sits at the **top level**, which the tool addresses as `root` wherever a folder id may be `root`.
- Every item belongs to one **storage location**, named by its slug. The built-in local location is `fsl-local`. Other locations mirror a folder at an external provider (`google_drive`, `onedrive`, `sharepoint`, `box`, `azure_blob`, `dropbox`); stored slugs start with `fsl-`.
- **Access** has two parts: **claims** (for example `folder/list`, `folder/view`, `folder/create`, `folder/change`, `folder/download`, `acl/create`, `file-storage-location/view`) and **folder access grants** on folders, ranked `no_access` < `read` < `edit` < `write` < `admin`. A grant on a folder also covers its sub-folders unless a nearer grant says otherwise. Each operation below says which applies.
- **Folder access grants** give one role a permission level on one folder; they are read with `list_acl` and written with `grant_acl`, `update_acl`, `delete_acl`.
- **Ingest batches** record loading a file's rows into a domain; this tool only lists them.

## Prerequisites

- The Pivotly MCP server is connected and authorized. Clients see the tool as **`operation_files`** (no server prefix). If calls fail with 401 (`Missing bearer token`, `Token validation failed`, `Authenticated user was not found in IAM`), tell the user to reconnect or authorize the connector. Never ask for a token.
- The tenant comes from the MCP connection's `x-tenant-id` header, forwarded only when it is a UUID; a non-UUID value is refused before any call (`invalid_tenant_id`). `get_item` finds only records of that tenant (or, without one, records that have no tenant).
- The caller needs the claims and grants listed per operation. A denial is a bare `{"error":"Authorization failed. …"}` body (403) or `You do not have access to this folder`; report it, you cannot change it.

## Tool: `operation_files`

Input: `{ "operation": <enum>, "args": { … } }`. `operation` is required; `args` omitted = `{}`. There are no other top-level keys. Every object is strict: an unknown key is refused before any call. Results are the **raw API response**: `upstream_status: <HTTP status>`, then the body as received ("(empty body)" when empty). A result is an error when the status is not 2xx or the envelope says `"error": true`; a 207 is not an error.

| `operation` | REST (§) | Side effects |
|---|---|---|
| `folder_contents` | `GET /v3/files/folders/{folderId}/contents` (§10.9) | read-only |
| `get_item` | `GET /v3/files/{id}` (§10.3) | read-only |
| `get_path` | `GET /v3/files/{id}/path` (§10.22) | read-only |
| `folder_breadcrumb` | `GET /v3/files/folders/{folderId}/navigation` (§10.21) | read-only |
| `list_derived` | `GET /v3/files/{fileId}/derived-files` (§10.10) | read-only |
| `check_conflicts` | `POST /v3/files/check-file-conflicts` (§10.20) | read-only |
| `upload_file` | `POST /v3/files/save/parent-folder/{parentFolderId}` (§10.5) | ⚠️ stores a file |
| `update_file` | `PUT /v3/files/{fileId}/parent-folder/{parentFolderId}` (§10.11) | ⚠️ renames a file (and its provider copy) |
| `create_folder` | `POST /v3/files/folders` (§10.12) | ⚠️ creates a folder (also at the provider) |
| `rename_folder` | `PUT /v3/files/folders/{folderId}` (§10.14) | ⚠️ renames a folder (and its provider copy) |
| `move_item` | `POST /v3/files/move` (§10.13) | ⚠️ moves one item (and its provider copy) |
| `move_items` | `POST /v3/files/multiple-items-move` (§10.19) | ⚠️ moves several items (platform records only) |
| `list_acl` | `GET /v3/files/folders/{folderId}/acl` (§10.23) | read-only |
| `grant_acl` | `POST /v3/files/folders/{folderId}/acl` (§10.24) | ⚠️ creates a grant |
| `update_acl` | `PUT /v3/files/folders/{folderId}/acl/{aclId}` (§10.25) | ⚠️ replaces a grant |
| `delete_acl` | `DELETE /v3/files/folders/{folderId}/acl/{aclId}` (§10.26) | ⚠️⚠️ removes a grant permanently |
| `list_storage_locations` | `GET /v3/files/storage-location` (§10.27) | read-only |
| `get_storage_location` | `GET /v3/files/storage-location/{id}` (§10.28) | read-only |
| `get_storage_location_by_slug` | `GET /v3/files/storage-location/slug/{slug}` (§10.29) | read-only |
| `validate_linked_folder` | `GET /v3/files/storage-location/{storageLocationSlug}/validate-external-linked-folder` (§10.33) | read; may renew stored provider tokens |
| `check_storage_location_reauth` | `GET /v3/files/storage-location/{slug}/check-needs-reauthorization` (§10.34) | read; may renew stored provider tokens |
| `list_ingest_batches` | `GET /v3/files/{fileId}/ingest-batches/parent-folder/{parentFolderId}` (§10.1) | read-only |

The listing has no `annotations` and no `outputSchema`; side effects come from the doc and output shapes from the doc's REST responses. In the tables, `!` = required, `?` = optional, "root \| UUID" = the literal `root` (lower case) or a UUID.

### Browse and read

#### `folder_contents`

**Purpose:** list what is directly inside a folder (or the top level with `root`), with name search, type and date filters; or search everywhere with `isGlobalSearch`. Needs `folder/list` for `root`, or a `read` grant on the folder.

| `args` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `folderId` | root \| UUID | ! | — | the folder to list |
| `page` | integer ≥ 0 | ? | `0` | **zero-based** |
| `pageSize` | integer 1–200 | ? | `50` | |
| `searchKeyword` | string | ? | — | name contains, case-insensitive, trimmed; `%` and `_` are wildcards |
| `storageLocation` | string | ? | all | exact slug |
| `foldersOnly` | boolean or boolean word | ? | `false` | `true` → folders only |
| `isGlobalSearch` | boolean or boolean word | ? | `false` | `true` → matches from every folder and the top level |
| `fileType` | `all` \| `folder` \| `file` \| `pdf` \| `excel` \| `word` \| `image` \| `video` \| `audio` \| `archive` | ? | — | `folder` lists only folders and `file` only files; the others (except `all`) match the content type |
| `modifiedAt` | string | ? | — | absent, `""` or `all` → no date filter; any other value (e.g. `custom`) turns on the range below |
| `modifiedStartDate`, `modifiedEndDate` | string (date) | ? | today | ISO 8601 date; inclusive, server time zone |
| `excludedItemIds` | UUID[] or its JSON text | ? | — | items to leave out |
| `fileTypeOnly` | boolean or boolean word | ? | — | accepted, **has no effect**, not sent; use `fileType` |

**Output (200):** `data` is an array of item rows (Shared mechanics): folders first, then files, each by name ascending. Folder rows also carry `hasSubFolders` (last key): `true` when at least one folder sits directly inside, counting sub-folders the caller may not be able to open, in any storage location; files do not count and the filters do not apply. There is **no total** and no `pagination`; ask for the next `page` until a page comes back shorter than `pageSize`. Folders the caller may not list are left out before paging, so pages are full.

**Errors:** 400 `Invalid option: expected one of …` (fix the boolean word or `fileType`, which is case-sensitive). 500 `<…> error:` when the contents cannot be read, including when the access check of **any one** matching folder cannot be evaluated: the whole listing fails, whichever page is asked for; narrow the filters or report it. An unparseable date silently switches the date filter off (200).

**Example** (only files at the top level):

```json
{
  "operation": "folder_contents",
  "args": {
    "folderId": "root",
    "fileType": "file",
    "pageSize": 50
  }
}
```

#### `get_item`

**Purpose:** one file or folder by `id`. Needs `folder/view`, then a `read` grant on the folder (a file: on its parent folder; a top-level file: the claim alone).

| `args` key | Type | Req. |
|---|---|---|
| `id` | UUID | ! |

**Output (200):** `data` = one item row, or **`null`** when no visible record has this id (unknown, deleted, or outside the tenant context). `null` never says which. **Errors:** 403 `You do not have access to this folder`; 500 `<…> error:` (read failed).

#### `get_path` and `folder_breadcrumb`

**Purpose:** where an item sits. Both need only the `folder/view` claim.

| Operation | `args` | Output (200) |
|---|---|---|
| `get_path` | `id` (UUID, file or folder) | `data` = `"/Finance/2026/Q3/Q3-report.pdf"`: names from the top-level folder down to the item, a top-level item gives `/<name>`. A deleted parent shows as `undefined` and the walk stops there. 404 `Item (folder/file) not found` for an unknown id. |
| `folder_breadcrumb` | `folderId` (root \| UUID) | `data` = the folder chain, top-level ancestor first, the requested folder last; elements are **snake_case**: `id`, `logical_name`, `folder_id` (parent, `null` at the top), `depth` (`0` = the requested folder). `root`, an unknown id or a file id → `data: []`. |

#### `list_derived`

**Purpose:** the files derived from a source file (for example its split pages), newest first. Needs `folder/view` for `root`, or a `read` grant on `fileParentFolderId`.

| `args` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `fileId` | UUID | ! | — | the source file |
| `fileParentFolderId` | root \| UUID | ! | — | the source file's **real** folder (`root` for a top-level file); used only for the permission check |
| `page` | integer ≥ 1 | ? | `1` | **one-based**, unlike the other lists |
| `pageSize` | integer 1–100 | ? | `25` | |
| `search` | string | ? | — | name contains, case-insensitive, not trimmed; `%` and `_` are wildcards |

**Output (200):** the page info is **inside `data`**, not in the envelope: `data.data` = item rows (creation time descending, then `sequenceNo` descending), `data.pagination` = `{ page, pageSize, total, totalPages }`. A page beyond the last returns `data.data: []` with the real `total` and `totalPages`; an unknown `fileId` gives `total: 0`. **Errors:** 500 `Failed to retrieve derived files: …`.

#### `check_conflicts`

**Purpose:** before an upload, which of these names already exist as **files** in a folder (case-insensitive). Needs only `folder/view`.

| `args` key | Type | Req. |
|---|---|---|
| `parentFolderId` | root \| UUID | ! |
| `storageLocation` | string, non-empty | ! |
| `fileNames` | string[] | ! |

**Output (200):** `data.conflictingFiles` = `[{ "logicalName": … }]`, one entry per existing match (stored casing). An empty list means no file matched. **Errors:** 500 `Failed to check file conflicts - …`.

### Content

The tool can store files but cannot read a file's content yet (policy 12). `upload_file` is the only way it stores a file.

#### `upload_file` ⚠️

**Purpose:** upload one file into a folder (multipart). Needs `folder/create` for `root`, or a `write` grant on `parentFolderId`.

**Side effects:** ⚠️ confirm every call. Stores the bytes and creates a file record. The tool never replaces an existing file.

| `args` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `parentFolderId` | root \| UUID | ! | — | target folder; also sent as the record's folder |
| `storage_location` | string, non-empty | ! | — | storage-location slug (see the `fsl-local` rule below) |
| `filename` | string | ! | — | **only the text after the last `/` or `\` is kept** as the stored name; a name that ends up empty, `.` or `..` is refused |
| `content_base64` | string | ! | — | the file as base64 (whitespace ignored); **at most 10,485,760 decoded bytes (10 MB)**, larger is refused before any call |
| `content_type` | string | ? | `application/octet-stream` | media type |
| `conflict_action` | `keep_both` | ? | — | only value; on a name collision the file is saved as `<base> (n)<ext>`. Without it, a collision answers 409 and nothing changes |
| `file_category` | `content` \| `attachment` \| `import` \| `export` \| `output` \| `log` | ? | `content` (set by the tool, always sent) | |
| `tags` | string[] or its JSON text | ? | `[]` | |
| `namespace` | string | ? | — | stored on the record; with `parentFolderId` `root` it also files the upload into the folder chain it names (`/`-separated, created when missing) |

**The `fsl-local` rule:** `storage_location` **exactly** `fsl-local` stores the bytes in the platform. Any other slug takes the external-provider path (`google_drive` / `onedrive` with a valid linked folder; other providers answer 409 `INVALID_STORAGE_LOCATION_LINKED_FOLDER`). A slug that only **starts with** `fsl-local` (for example `fsl-local-archive`) also takes that external path, and can then store the bytes nowhere while the record is saved and the answer is 200. Use exactly `fsl-local` for local uploads.

**Output (200):** `data.savedAs` (the stored name; the numbered name after `keep_both`), `data.renamedFrom` (only when renamed), `message` `File saved successfully`. **The new file's id is not returned**: find it with `folder_contents`.

**Errors** (handler failures are bare `{"message": …}` bodies, mostly 500):

| Message | Next action |
|---|---|
| 409 `File already exist in storage location folder` | a same-named file or folder exists (exact, case-sensitive match); offer `conflict_action: "keep_both"` or another `filename` (new gate) |
| 404 `Storage location not found` | check the slug with `list_storage_locations` |
| 409 `INVALID_STORAGE_LOCATION_LINKED_FOLDER` | the location's linked folder is gone or the provider is not supported; run `validate_linked_folder`; stop |
| `Failed to save file - File size exceeded 50 MB limit` | the platform limit; the tool already caps at 10 MB |
| `Failed to save file - … OAuth …`, `… Reauthorization is required.`, `Invalid time value` | the provider sign-in needs renewing; run `check_storage_location_reauth` and tell the user the connection must be signed in again |
| `Failed to save file - A file with this name already exists in this location: …` | the record's folder already holds that name; pick another name |
| other `Failed to save file - …` | report the text; do not retry unchanged |

### Change

#### `update_file` ⚠️ (rename a file)

**Purpose:** rename a file. Needs `folder/change` for `root`, or an `edit` grant on `parentFolderId`. **Side effects:** ⚠️ confirm; also renames the provider copy on external locations.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `fileId` | UUID | ! | the file |
| `parentFolderId` | root \| UUID | ! | the file's **real** parent folder (`root` for a top-level file); it is also where the new name must be free |
| `logical_name` | string | ! | the new name **without its extension**: the platform appends the current one (`summary` for `report.csv` → `summary.csv`; sending `summary.csv` gives `summary.csv.csv`). Trimmed, not blank, none of `< > : " / \ \| ? *`, at most 255 characters |

**Output (200):** `data` `{}`. **Errors:** 409 `File name already exists.` (also when renaming to the current name), `File name is required.`, `Filename contains invalid characters: …`, `Filename is too long`; 404 `File not found`.

#### `create_folder` ⚠️

**Purpose:** create a folder under a parent (or the top level). Needs `folder/create` for `root`, or a `write` grant on `folder_id`. **Side effects:** ⚠️ confirm; on an external location the folder is created at the provider first.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `logical_name` | string, non-empty | ! | folder name |
| `storage_location` | string, non-empty | ! | slug |
| `folder_id` | root \| UUID | ! | the parent folder |
| `label` | string | ? | |
| `info` | object | ? | free-form; its `storage_location` key is always overwritten by the platform |

**Output (200):** `data` `{}`: **the new folder's id is not returned**; list the parent with `folder_contents` (`foldersOnly: true`) to find it. **Errors:** a duplicate name answers **500** `Failed to create folder - Folder name already exists in storage location folder.` (not 409); 404 `Storage location not found`; `Failed to create folder - Failed to Create folder into external file system: …` means a provider problem (check the connection, Workflow H).

#### `rename_folder` ⚠️

**Purpose:** rename a folder. Needs an `edit` grant on `folderId`. **Side effects:** ⚠️ confirm; also renames the provider copy.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `folderId` | UUID (`root` refused) | ! | the folder |
| `newName` | string, non-empty | ! | stored exactly as sent |
| `parentFolderId` | root \| UUID | ! | the folder's real parent; used for the name-conflict check |

**Output (200):** `data.data` (the folder as stored), `message` `Folder renamed successfully`. **Errors:** 409 `Folder name already exists.`; 404 `File not found` (the text says File even for a folder).

#### `move_item` ⚠️

**Purpose:** move one file or folder into another folder **of the same storage location**. Needs a `write` grant on the source and on `targetFolderId`. **Side effects:** ⚠️ confirm; on an external location the provider item is moved first.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `itemId` | UUID | ! | the item |
| `targetFolderId` | UUID | ! | the destination folder; **`root` is not allowed** (items cannot be moved to the top level) |
| `fileParentFolderId` | root \| UUID \| null | ? | the item's current parent; **send it when moving a file** (otherwise the file id is the permission target and the call is refused 403) |

**Output (200):** `data.data` (the moved record), `data.meta.target_folder_id`, `message` `Item moved successfully`. **Errors:** 404 `Item or target folder not found`; 409 `Item (file/folder) name already exists in the target directory.`; 500 `<…> error:` for a target that is not a folder, a different storage location, or a folder moved into itself or a descendant (indistinguishable; check these before the gate).

#### `move_items` ⚠️

**Purpose:** move several files and folders into one target folder, one by one. Needs only the `folder/create` claim. **Side effects:** ⚠️ confirm with the per-item table; **platform records only: provider copies are not moved** (use `move_item` for external locations).

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `items` | `[{ "id": UUID, "name": string, "type": "file" \| "folder" }]` | ! | all three keys on every item |
| `targetFolderId` | UUID | ! | not `root` |

**Output** (bare bodies, not the envelope): 200 `{ message: "All items moved successfully", moved: [ids] }`; **207** `{ message: "Some items were moved successfully, others failed", moved, failed }`; 422 `{ message: "None of the selected items could be moved", failed }` (also for an empty `items`). Each `failed` entry is `{ id, name, type, reason }`; reasons include `Item no longer exists` and `Cannot move an item into itself`. Report the moved and failed items separately. 404 `Target folder not found`.

### Folder access

#### `list_acl`

**Purpose:** the access grants stored **directly** on one folder (inherited ones are not listed). Allowed with an `admin` grant on the folder (or as platform admin).

| `args` key | Type | Req. |
|---|---|---|
| `folderId` | UUID | ! |

**Output (200):** `data` = grants (camelCase): `id` (the `aclId`), `version`, `tenantId`, `targetId`, `objectType`, `roleId`, `permissionLevel`, `info`, `roleCode`, `roleName`, `createdBy`, `createdByIdentity`, `createdAt`, `modifiedBy`, `modifiedByIdentity`, `modifiedAt`. **Errors:** 404 `Folder not found`; 403 when the caller lacks the `admin` grant.

#### `grant_acl` ⚠️ and `update_acl` ⚠️

**Purpose:** give a role a permission level on a folder, or replace an existing grant. Allowed with the `acl/create` (`acl/change`) claim, or `folder/create` (`folder/change`) plus an `admin` grant on `folderId`. **Side effects:** ⚠️ confirm every call; it changes what that role may do in the folder and its sub-folders.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `folderId` | UUID | ! | the folder |
| `aclId` | UUID | ! for `update_acl` only | the grant `id` from `list_acl` |
| `target_id` | UUID | ! | **must equal `folderId`** (the tool refuses otherwise) |
| `role_id` | UUID | ! | the role |
| `permission_level` | `no_access` \| `read` \| `edit` \| `write` \| `admin` | ! | |
| `info` | object | ? | free-form; **`update_acl` without `info` stores `{}`** |

`update_acl` **replaces** the grant's target, role, level and `info`: read it with `list_acl` first and send its `info` back to keep it.

**Output (200):** `data` = the stored grant (snake_case: `id`, `role_id`, `target_id`, `permission_level`, `version`, `info`, …), `message` `Folder ACL grant created successfully` / `Folder ACL grant updated successfully`. **Errors:**

| Message / `error_code` | Next action |
|---|---|
| 500 `error_code` `23505` (`duplicate key value violates unique constraint …`) | the role already has an active grant on this folder; offer `update_acl` on that grant (new gate) |
| 500 `Role not found` / `Target resource not found` | check the `role_id` / folder id with the user |
| 500 `Tenant isolation violation: role tenant does not match target tenant` | the role belongs to another tenant; stop |
| 500 `ACL grant not found and allow_insert is false` (`update_acl`) | the grant is gone; re-read with `list_acl` |
| 404 `Folder not found` | check `folderId` |

#### `delete_acl` ⚠️⚠️

**Purpose:** permanently remove one folder access grant (never a file or folder). Allowed with `acl/delete`, or `folder/delete` plus an `admin` grant on `folderId`. **Side effects:** ⚠️⚠️ two confirmations (policy 5); the grant is removed permanently (a new one can be created with `grant_acl`).

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `folderId` | UUID | ! | the folder the grant was listed on |
| `aclId` | UUID | ! | the grant `id` from `list_acl` for the same folder |

**Output (200):** `data` `{}`, `message` `Folder ACL grant deleted successfully`. Verify with `list_acl`. **Errors:** 404 `Folder or ACL grant not found`.

### Storage locations (read-only)

All five need the `file-storage-location/view` claim. Storage locations are platform-wide. No response carries a token or secret.

| Operation | `args` | Output (200) |
|---|---|---|
| `list_storage_locations` | `page` (≥ 0, default `0`, zero-based), `pageSize` (1–100, default `25`), `sortModel` (`[{field, sort}]` or its JSON text, at least one entry; `field` one of the record keys below; default name ascending; only the first entry is used), `searchedText` (name or slug contains, case-insensitive; `%` `_` wildcards), `paginationOff` (boolean word; `true` returns all), `enabledOnly` (boolean word) | `data.rows` = records, `data.totalCount` = matches. Lists only locations with a linked folder, plus `fsl-local`; read others by id or slug. `filterModel` is not supported (refused). |
| `get_storage_location` | `id` (UUID) | `data` = one record; any state (disabled, deleted marker). 404 `Storage location with ID '<id>' not found` (the body's `status` reads 500; trust `upstream_status`). |
| `get_storage_location_by_slug` | `slug` (the **full stored slug**, `fsl-…`, 1–100 characters) | as above; a location created as `finance-drive` is read as `fsl-finance-drive`. 404 `Storage location with slug '<slug>' not found`. |
| `validate_linked_folder` | `storageLocationSlug` (1–100 characters) | `data.isValid`: `true` when the linked folder is found (Google Drive: and not trashed), always `true` for `fsl-local`. Only `google_drive` and `onedrive` are checked: **`false` for `sharepoint`, `box`, `azure_blob`, `dropbox` does not mean the folder is gone.** An unknown slug answers **500** (not 404). Sign-in problems answer 500 `Failed to validate storage location linked folder: …`. |
| `check_storage_location_reauth` | `slug` (1–100 characters) | `data.valid`, `data.reauthentication_required` (always the opposite). `fsl-local`-provider locations: `valid: true`. **HTTP 200 with an empty body means "could not be determined"** (unknown slug, missing configuration or sign-in), never success. 403 `Invalid fsl provider` (plain text) for other external providers. |

Record keys (camelCase): `id`, `itemType` (`file_storage_location`), `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. `cfgData` (snake_case inside): `provider`, `linked_folder_id`, `connection_slug`, `conflict_policy`, plus `sharepoint_site_id` or `is_default` when present.

### Ingest (read-only)

#### `list_ingest_batches`

**Purpose:** a file's ingest batches and their progress (the runs themselves are not available, policy 7). Needs `folder/list`; with a folder id, a `read` grant on it decides.

| `args` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `fileId` | UUID | ! | — | the file |
| `parentFolderId` | root \| UUID | ! | — | the file's real folder (`root` for a top-level file); a permission target only |
| `page` | integer ≥ 0 | ? | `0` | zero-based |
| `pageSize` | integer 1–100 | ? | `25` | |
| `sortModel` | `[{field, sort}]` or its JSON text | ? | `createdAt` desc | `field` is one of the batch keys below |
| `filterModel` | `[{field, operator, value?}]` or its JSON text | ? | — | operators in Shared mechanics |

**Output (200):** `data` = batches with `id`, `createdAt`, `modifiedAt`, `createdBy`, `modifiedBy`, `tenantId`, `ingestType`, `ingestMode` (`upsert` \| `replace`), `ingestPath` (`direct` \| `staged`), `autoLoad`, `referenceId` (= `fileId`), `domain`, `system`, `status`, `recordCountTotal`, `recordCountSuccess`, `recordCountError`, `startedAt`, `completedAt`, `info`; `pagination` = `{ page, page_size, total_records }`. **Errors:** 404 `File not found`; 500 `Failed to fetch ingest batches` (a filter value that does not suit its field).

## Shared mechanics

- **Envelope (§4):** success is `{data, meta, status, error: false, message?}`; an error is `{data: null, meta, status, error: true, message, details?, error_code?}`. Permission denials are a bare `{"error": "…"}`; many handler failures (`upload_file`, `create_folder`, `move_items`, `check_conflicts`) are a bare `{"message": …}`. **Many state failures are HTTP 500**, so branch on `message` and `error_code`, never on the status alone. Request validation answers 400 with `details[]` (`field`, `message`, `code`) and runs **before** the permission check (400 before 403).
- **Item row** (returned by `folder_contents`, `get_item`, `list_derived`; camelCase). The keys that matter: `id`, `version`, `coreRecordId`, `domain`, `tenantId`, `namespace`, `tags`, `logicalName`, `checksum`, `size`, `mimeType`, `fileCategory`, `status` (`uploading` \| `saved` \| `failed` \| `pending_delete` \| `archived`), `info`, `recordType` (`file` \| `folder`), `folderId` (parent; `null` at the top level), `label`, `parentFileId`, `sequenceNo`, `derivationType`, `storageLocation`, `externalId`, `folderName`, `folderPath` (e.g. `Finance/2026/Q3`), `derivedFileCount`, `createdBy`, `createdByIdentity`, `createdAt`, `modifiedBy`, `modifiedByIdentity`, `modifiedAt`.
- **Naming styles are mixed, and the tool takes them as spelled:** path and query keys are camelCase (`folderId`, `fileId`, `parentFolderId`, `pageSize`, `storageLocation`, `storageLocationSlug`, `searchKeyword`, `searchedText`); JSON and form bodies are mostly snake_case (`storage_location`, `logical_name`, `folder_id`, `content_base64`, `target_id`, `role_id`, `permission_level`), with camelCase exceptions in `move_item` (`itemId`, `targetFolderId`, `fileParentFolderId`), `rename_folder` (`newName`, `parentFolderId`), `move_items` (`targetFolderId`) and `check_conflicts` (`parentFolderId`, `storageLocation`, `fileNames`). Responses mix too: item rows and `list_acl` are camelCase; `folder_breadcrumb` and the `grant_acl` / `update_acl` results are snake_case.
- **Paging:** zero-based `page` on `folder_contents`, `list_ingest_batches` and `list_storage_locations`; **one-based** on `list_derived`. Totals: `list_ingest_batches` → `pagination.total_records`; `list_derived` → `data.pagination.total` / `totalPages`; `list_storage_locations` → `data.totalCount`; `folder_contents` → none.
- **Boolean words** (`foldersOnly`, `isGlobalSearch`, `fileTypeOnly`, `paginationOff` of `list_storage_locations`, `enabledOnly`): a JSON boolean, or one of `true`, `1`, `yes`, `on`, `y`, `enabled` / `false`, `0`, `no`, `off`, `n`, `disabled` (any letter case).
- **JSON-text values** (`sortModel`, `filterModel`, `excludedItemIds`, `tags`): give the structured value or its JSON string; an invalid shape is refused before any call. Filter operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf` (non-empty array), `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`; `sort` is `asc` or `desc`.
- **Ids:** UUIDs (versions 1–8, either letter case). `root` only where a table says root \| UUID.

## Workflows

Each ⚠️ step is its own gate, using the preview format from the policy. A stop line means: report the result and continue only on a new, separate yes.

**A. Browse a folder:** `folder_contents` with the folder's `folderId` (`root` for the top level). To go deeper, use a folder row's `id`. Show folders with `hasSubFolders`, then files (`logicalName`, `size`, `modifiedAt`). Use `folder_breadcrumb` to show where the user is.

**B. Find a file or folder by name:** `folder_contents` with `folderId: "root"`, `isGlobalSearch: true` and `searchKeyword`, plus `foldersOnly: true` for folders or `fileType: "file"` for files. Use `get_path` to show where a hit lives.

**C. Upload a file**
1. Ask for anything missing: target folder, storage location, file name.
2. `check_conflicts` with the name. If it is taken, ask: another name, or `keep_both`.
3. ⚠️ Show the `upload_file` preview (base64 replaced by its size; storage location exactly `fsl-local` for local uploads). Send only on yes.
4. Report `savedAs` (and `renamedFrom`). Find the new file with `folder_contents` (`searchKeyword` = `savedAs`) and give its `id`.

**D. Save generated content as a file:** encode it as base64 and use Workflow C (⚠️ `upload_file` with `filename`, `content_base64`, `content_type` and the target folder; `storage_location` exactly `fsl-local` for local storage). Uploads always go through `upload_file`.

**E. Read a file:** not possible yet: say plainly that the tool cannot read a file's content (policy 12). Offer what it can show: `get_item` (name, `size`, `mimeType`, `folderPath`, `modifiedAt`) and `get_path`.

**F. Rename:** a file → `get_item` for its `folderId` and current name, then ⚠️ `update_file` with the new name **without the extension** and the real `parentFolderId` (`root` when `folderId` is `null`). A folder → ⚠️ `rename_folder` with its real parent. Verify with `get_item`.

**G. Organise:** ⚠️ `create_folder` (report that the id is not returned; find it with `folder_contents`). STOP: report the result; continue only on a separate yes. Then ⚠️ `move_item` per item (send `fileParentFolderId` for files), or ⚠️ `move_items` for many platform-only items, reporting moved and failed separately.

**H. Check a storage location:** `get_storage_location_by_slug` (or `list_storage_locations`), then `validate_linked_folder` and `check_storage_location_reauth`. Report `isValid` and `reauthentication_required`; an empty 200 is "not determined". When `reauthentication_required` is `true`, tell the user the connection must be signed in again.

**I. Folder access**
1. `list_acl` on the folder; show role, `permissionLevel`, `id`.
2. New role → ⚠️ `grant_acl` (`target_id` = `folderId`). Existing role → ⚠️ `update_acl` with the grant's `id` as `aclId` and its `info` sent back.
3. Remove → ⚠️ `delete_acl`, then ⚠️⚠️ the second confirmation naming folder, role and level.
4. Verify with `list_acl`.

**J. Ingest progress:** `list_ingest_batches` with the file and its real folder; report each batch's `status`, `ingestMode`, `domain` and record counts. Starting or re-running an ingest is not available through this tool.

**K. Delete requested:** say the tool cannot delete files or folders and point the user to the Portal UI (file manager). Offer what the tool can do instead (rename, move) only if the user wants it.

## User phrasing → call

| User says | Call |
|---|---|
| "what's in the Finance folder / show my files" | `folder_contents` `folderId` (`root` for the top level) |
| "only files here / only folders" | `folder_contents` `fileType: "file"` / `fileType: "folder"` (or `foldersOnly: true`) |
| "PDFs changed this week" | `folder_contents` `fileType: "pdf"`, `modifiedAt: "custom"`, `modifiedStartDate`, `modifiedEndDate` |
| "find the Q3 report anywhere" | `folder_contents` `folderId: "root"`, `isGlobalSearch: true`, `searchKeyword: "Q3 report"` |
| "which folders are called …" | `folder_contents` `folderId: "root"`, `isGlobalSearch: true`, `foldersOnly: true`, `searchKeyword` |
| "where is this file" | `get_path` `id` |
| "open / read / download that file" | no content call: the tool can't read a file's content yet; offer `get_item` for its details |
| "pages split from this PDF" | `list_derived` `fileId`, `fileParentFolderId`, `page: 1` |
| "is report.csv already there" | `check_conflicts` |
| "upload this file" | ⚠️ `upload_file` |
| "save this text as notes.md" | ⚠️ `upload_file` (the text as base64, `content_type: "text/markdown"`) |
| "rename the file to summary" | ⚠️ `update_file` `logical_name: "summary"` |
| "rename the folder" | ⚠️ `rename_folder` |
| "make a folder for 2026" | ⚠️ `create_folder` |
| "move this into Archive" | ⚠️ `move_item` |
| "move all of these" | ⚠️ `move_items` |
| "who has access to this folder" | `list_acl` |
| "give the Finance role edit access" | ⚠️ `grant_acl` `permission_level: "edit"`, `target_id` = `folderId` |
| "make it read only for them" | ⚠️ `update_acl` `permission_level: "read"` |
| "remove their access" | ⚠️⚠️ `delete_acl` |
| "which storage locations do we have" | `list_storage_locations` `page: 0`, `pageSize: 25` |
| "is the Google Drive link still working / do we need to reconnect" | `validate_linked_folder`, `check_storage_location_reauth` |
| "did the ingest of this file finish" | `list_ingest_batches` |
| "delete / purge / empty this" | no tool call: the tool deletes nothing; point to the Portal UI |

## Pitfalls

- **Status codes mislead.** A duplicate folder name is 500, not 409. A storage location's 404 body says `status` 500. `check_storage_location_reauth` can answer 200 with an empty body. Read `upstream_status`, `message` and `error_code`.
- **No ids back from creates:** `upload_file` and `create_folder` return no id; find the item with `folder_contents`.
- **Folder ids next to an item id are permission targets only:** `parentFolderId` (`update_file`, `list_ingest_batches`) and `fileParentFolderId` (`list_derived`, `move_item`) are never compared with the item's real folder. Always send the item's real parent (`root` for a top-level item), or the call can be refused, or check names in the wrong folder.
- **`upload_file` and `fsl-local`:** use exactly `fsl-local` for local uploads; a slug that merely starts with it goes down the external path and may store nothing while answering 200.
- **`upload_file` keeps only the last segment of `filename`:** `reports/2026/q3.pdf` is stored as `q3.pdf`.
- **Name checks differ:** `upload_file`'s collision check is exact and case-sensitive and also matches folders; `check_conflicts` is case-insensitive and files only, so the two can disagree.
- **`update_file` appends the extension:** send the name without it.
- **`list_derived` paging is one-based** with totals inside `data.pagination`; the other lists are zero-based.
- **`folder_contents`:** one folder whose access check cannot be evaluated fails the whole listing with 500; an unparseable date switches the date filter off without an error; `fileTypeOnly` does nothing; `hasSubFolders` also counts sub-folders the caller cannot open.
- **`move_items`** moves platform records only (provider copies stay) and reports per item (200 / 207 / 422); `move_item` and `move_items` cannot target `root`.
- **`update_acl` without `info` clears it**, and the tool requires `target_id` = `folderId` on both grant writes (the platform itself would not).
- **Provider token renewal on reads:** on `google_drive` / `onedrive` locations, `validate_linked_folder` (and the provider-backed writes) may renew the connection's provider tokens and store them.
- **`validate_linked_folder`** answers 500 for an unknown slug and `false` for providers it does not check.
- **Out of scope** (not offered by this tool): deleting or purging files and folders, replacing a file on upload, reading a file's content (as base64 or as a download, single file or ZIP), ingest batch saves and runs, creating or updating storage locations, listing provider connections, browsing a connected Google Drive, OneDrive or SharePoint directly, and record attachments (use `operation_core-data`).
