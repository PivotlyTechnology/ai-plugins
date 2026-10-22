---
name: transact-core-data
description: "Read and write the records inside published Pivotly domains through the MCP tool operation_core-data: insert, update, upsert, soft delete, purge (hard delete), undelete, link a source reference, bundles of up to 1000 writes and related child writes, plus following up on queued write transactions and uploading, listing or removing record attachments. Use it whenever someone wants the actual data in a Pivotly domain rather than its definition, even without naming Pivotly, e.g. add a customer record, update the status of order C-1001, upsert these rows, show me active customers created this year, how many orders are open, delete that record, restore the deleted record, did my async write go through, why did the write fail with TARGET_NOT_FOUND, attach this PDF to the record, what files are on this record, remove that attachment."
category: core
---

```skill
category: core
```

# Pivotly Core Data (records, write transactions, attachments)

Everything here is drawn from the internal Core Data API reference (`doc_revision` 2026-10-15-r2). That doc is **not shipped** with this skill; `§` numbers below are citations only.

## Safety / confirmation policy

These rules apply to every call. They are repeated at each ⚠️ step because they are easy to skip mid-task.

1. **Only the MCP tool.** Use `operation_core-data` and nothing else. Never call the REST API directly, never build URLs, and never ask for or pass tokens, hosts, keys or headers. `x-tenant-id` and `x-app-slug` are request headers of the MCP connection, **not tool inputs**.
2. **Reads need no confirmation**: `read`, `list_transactions`, `get_transaction`, `list_attachments`.
3. **Every write needs its own explicit yes, per call.** That covers `write` (any record operation), `save_attachment` and `delete_attachment`. One yes covers exactly one call. "Insert it and attach the file" is two gates. "Delete it and then purge it" is two gates. Never chain a second write on a yes you got for the first.
4. **Hard delete needs a second confirmation.** For `operation: "purge"`, or `operation: "delete"` with `hard_delete: true` anywhere (top level, a bundle element's `_parameters`, or an `_expands` child's `_parameters`): after the first yes, ask again, naming the domain and each record (`core_record_id` or the unique-key values) that will be permanently removed. Only a second, separate yes sends the call.
5. **Delete with `core_record_id` removes attachments first.** When confirming any `operation: "delete"` that carries `core_record_id` (with or without `hard_delete`), say: "This first removes every attachment of this record in `<domain>`, before the write runs. That removal stays even if the write is refused, fails, or is only queued." (`operation: "purge"` does not run this pre-step.)
6. **Never set these:** `_parameters.user_id` or `_parameters.override_transaction_policy` (in bundle elements or `_expands` children). They make a write run as another user or skip rule sets without any right check. The top-level `user_id` is server-set; never send it.
7. **Defaults this skill chose** (these are not platform defaults; `latency` has no platform default):
   - `latency: "synchronous"`. Use `asynchronous` or `batch` only when the user asks for queued or background processing. Use `staged` (parked, never executed) or `seeded` (recorded only, never executed) only on an explicit request that names them.
   - Never send `suppress_events: true` unless the user asks for no events. It needs the suppress-events right; without it the call fails 403 `EVENT_SUPPRESS_DENIED` with side effects kept.
8. **Never invent** `domain`, `system`, `tenant_id`, record ids (`core_record_id`, `file_id`, transaction `id`), attribute names or attribute values. Take them from the user or from a prior tool result. If one is missing, ask.
9. **Never retry a failed write unchanged.** Report the failure (`error_code`, `message`, and what the doc says was kept), then propose a changed call. That proposal is a new gate.
10. **Writes take effect immediately.** There is no draft or review stage for records. A synchronous write is live when it returns. A queued write is not done when it returns 202. Never report "done" until the outcome has been verified (Workflow D).

**How a confirmation preview looks.** Every ⚠️ gate uses this format:

- First, say in plain words what will change: the operation, the domain, the target record(s), and anything permanent (purge, attachment removal, file-entry deletion).
- Then show the exact call in a fenced `json` block, pretty-printed: 2-space indent, one key per line, one array element per line. Show `operation` and `args` exactly as they will be sent. Never put JSON inline in a sentence or collapse it onto one line.
- **Bulk writes** (a bundle `data` array, or `_expands` children): state the count of writes and that the bundle is all-or-nothing. Then show each element so it can be checked, either as one formatted object per element or as a table with one row per element (`# | operation | key | changed attributes`). Remember that `_expands` children are **not** all-or-nothing when the parent fails (see Pitfalls).
- **Resolve gaps before the gate.** Ask for any unknown `system`, `tenant_id`, id or value first, then show the final payload. A preview never contains a `<placeholder>`. The approval asks one question: send *this* payload, yes or no.

## Mental model

- **Records** live in **domains** (published `domain` configuration items). A record is a flat object: platform metadata columns (`id`, `is_deleted`, `created_at`, `created_by`, `modified_at`, `modified_by`, `deleted_at`, `last_tx_id`, plus `version`, `subversion`, `version_token`, `tenant_id`, … depending on domain settings) and the domain's attribute columns (lower-cased `column_name`s). Callers can never write metadata columns.
- **Write** (§10.1) runs one record operation: `insert`, `update`, `upsert`, `delete` (soft delete), `undelete`, `purge` (hard delete), or `link` (attach a source reference). It can run on one record, on one record plus related child writes (`data._expands`), or as an ordered **bundle** of 1–1000 writes (`data` is an array).
- **Every write creates a write transaction** (`tx_id`). A `synchronous` write returns the outcome (HTTP 201). `asynchronous` and `batch` writes return 202 and are polled with `get_transaction` until `status` is `complete`, then you read `result`.
- **Read** (§10.2) returns a page of records with filters, column selection, one-column sort, paging, counts, related-record `expands` and `read_from: "archive"` history.
- **Attachments** (§10.5–§10.8) are files tied to (`domain`, record id).
- **Identity:** `system` selects the caller's roles and the cross-reference namespace. `core` is the platform's own system. `tenant_id` and `app_slug` select which data-access rights apply, and `tenant_id` scopes multi-tenant domains. Many outcomes depend on the published domain configuration (multi-tenancy, versioning, cross-references, unique keys, required attributes, foreign keys, rule sets).

## Prerequisites

- The Pivotly MCP server is connected and authorized. Clients see the tool as **`operation_core-data`** (no server prefix). If calls fail with 401 (`Missing bearer token`, `Token validation failed`, `Authenticated user was not found in IAM`), tell the user to reconnect or authorize the connector. Never ask for a token.
- The target domain must be **published**, and **enabled** for writes.
- The caller needs data-access rights for the domain in the chosen scope (§3.3): read; insert; update (also used by undelete); insert **and** update (upsert); delete; purge; suppress events. `link` needs no right. Rights are cached for up to 15 minutes.
- Transactions need claim `transaction` with `list` or `view`. Attachments need claim `attachment` with `create`, `view` or `delete`. The claim scope comes from the connection's `x-tenant-id` / `x-app-slug` headers. If a claim is denied, report it; you cannot change it.

## Tool: `operation_core-data`

Input: `{ "operation": <enum>, "args": { … } }`. `operation` is required. `args` is omitted = `{}`. Results are the **raw API response** (§4 envelope).

| `operation` | REST (§) | Side effects |
|---|---|---|
| `write` | `POST /v3/core-data-write` (§10.1) | ⚠️ writes records; ⚠️⚠️ for `purge` / `hard_delete` |
| `read` | `POST /v3/core-data-read` (§10.2) | read-only |
| `list_transactions` | `GET /v3/transactions` (§10.3) | read-only |
| `get_transaction` | `GET /v3/transactions/{id}` (§10.4) | read-only |
| `save_attachment` | `POST /v3/attachments/{coreRecordId}/{domain}/save` (§10.5) | ⚠️ stores a file and attaches it; not idempotent |
| `list_attachments` | `GET /v3/attachments/{domain}/{coreRecordId}` (§10.6) | read-only |
| `delete_attachment` | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` (§10.8) | ⚠️ detaches; may delete the file entry everywhere |

The listing has no `annotations` and no `outputSchema`. The side effects above come from the doc, and the output shapes below come from the doc's REST responses. **Not documented:** whether a failed call comes back as an MCP `isError` result or as a normal result carrying `"error": true`. Check both, then branch on `error_code` and `message`.

### `write` ⚠️

**Purpose:** create, change, remove, restore or cross-reference records.

**Side effects:** ⚠️ confirm every call. ⚠️⚠️ `purge`, or `delete` with `hard_delete: true`, is irreversible and needs the second confirmation. `delete` with `core_record_id` removes attachments first (policy rule 5).

`args`: `{ "parameters": {…}, "data": {…} | [ … ] }`. `parameters` is required. `data` is omitted = `{}`.

| `args.parameters` key | Type | Req. | Notes |
|---|---|---|---|
| `domain` | string, minLength 1 | ! | lower-cased; must be a published domain |
| `system` | string | ! (non-empty) | from the user; `core` = the platform's own system |
| `operation` | `insert` \| `update` \| `upsert` \| `delete` \| `undelete` \| `purge` \| `link` | ! | case-sensitive |
| `latency` | `synchronous` \| `asynchronous` \| `batch` \| `staged` \| `seeded` | ! | case-sensitive; this skill uses `synchronous` (policy 7) |
| `tenant_id` | `""` or lowercase UUID (braces allowed) | ! for multi-tenant domains | from the user |
| `app_slug` | string | ? | application scope for rights |
| `core_record_id` | RFC 9562 UUID | ! for `undelete`, `link` | target id; on insert it becomes the new id |
| `source_record_ref` | string | ! for `link` | the calling system's id for the record; `"0"` = none; for `link` not `""`, `"0"` or `"null"` |
| `hard_delete` | boolean | ? (default `false`) | with `delete`, performs `purge` ⚠️⚠️ |
| `version_token` | UUID or `""`/`"null"` | ? | first-write-wins token last seen |
| `require_fww_lock` | boolean | ? | `true`: fail 409 `FWW_LOCK_REQUIRED` instead of dropping first-write-wins attributes |
| `force_fww_override` | boolean | ? | honoured only when `system` is `core` |
| `source_change_ref` | string | ? | compared as **text** with the stored value (echo suppression) |
| `force_source_change` | boolean | ? | apply even if `source_change_ref` is not newer |
| `parent_tx_id`, `bundle_id`, `group_id` | RFC 9562 UUID | ? | recorded on the transaction |
| `bundle_seq` | integer | ? | recorded on the transaction |
| `enforce_not_null` | boolean | ? (default `true`) | `false` disables required-attribute / required foreign-key checks on insert |
| `suppress_events` | boolean | ? | never unless asked (policy 7) |
| `return_record` | boolean | ? | stored record in `data`; synchronous only |
| `direct_write`, `enforce_unique`, `user_id` | — | — | ignored by the tool, not sent; never set them |

**Target identification** (update, upsert, delete, purge), in precedence order: `core_record_id`, then `source_record_ref` (cross-referenced domain, non-`core` system), then all values of at least one unique key in `data`. `undelete` and `link` use `core_record_id` only. `upsert` with no match inserts.

**`data` by operation:** insert takes the attributes, including every required one unless it has a default. update takes **only the attributes to change**; each value replaces the stored one wholesale, and `""` / `null` clear it. delete and purge ignore `data` except for unique-key values used to find the target. undelete and link ignore `data`. Bundle and `_expands` shapes are in Shared mechanics.

**Output (synchronous, 201):**
- `data`: `{id, core_record_id, <written attributes>}`. For delete, purge and undelete it is `{id, core_record_id, "is_deleted": true}`. Undelete also shows `true`; read the record back to confirm. A bundle returns `{}`. With `return_record` it is `{record, read_view}`.
- `meta`: `tx_id`, `core_record_id`, `transaction_type_performed`, `skipped`, `version_changed`, `version`, `subversion`, `version_token`, `resolved_via`, `records_processed`, `attachment_cleanup` (delete/purge), `policy_result` / `warnings` / `violations` (rule sets), `return_record_unreadable` / `return_record_failed`.
- `message`: `inserted`, `updated`, `deleted`, `undeleted`, `link created`, `Purged base row and <n> … row(s).`, `BUNDLE_COMPLETED: all child transactions succeeded`, `… COMPOUND_COMPLETED: parent and all expanded child transactions succeeded`.

There is **no `result` key**. Tell the outcomes apart with `skipped`, `transaction_type_performed`, `version_changed` and `message`.

**Output (queued, 202, `data` `{}`):** `asynchronous` / `batch` return `Transaction enqueued for background processing` with `meta.tx_id`. `staged` returns `Transaction staged for deferred processing`. `seeded` returns `Transaction seeded as complete`. Validation happens late: a queued write returns 202 **even when it will fail**, so poll it (Workflow D).

**Non-error outcomes (201) to report, not hide:**

| `message` | Meaning → next action |
|---|---|
| `No inputs were provided that match the domain schema` | no `data` key is an attribute; nothing written. Check the attribute names with the user. |
| `skipping because no writeable columns were being set` | the values are unchanged, or the user may not write those columns |
| `… first write wins columns dropped from update: <attr>…` | those attributes were not written. Offer a resend with `version_token` (new gate). |
| `source_change_ref already processed (stored: …, inbound: …)` | skipped as an echo |
| `No operation: already deleted` / `No operation: not currently deleted` / `NOT_FOUND: No base row found for purge` / `no operation same` | no-op; report it |

**Errors → next action** (most are HTTP 500; branch on `error_code`, then `message`):

| `error_code` / message | Next action |
|---|---|
| 400 `Schema validation` + `details[{field,message,code}]` | fix the field named in `details`; ask if the value is unknown |
| embedded `CONFIG_NOT_FOUND: domain` (400) | domain not published; confirm the domain name with the user; stop |
| embedded `TENANT_REQUIRED` (400) / `22P02` tenant UUID | ask for the correct `tenant_id` |
| `domain disabled` | stop; the domain is disabled for writes |
| `insert_access denied`, `update_access denied`, `delete_access denied`, `purge_access denied`, `upsert requires insert and update access` | stop; the user lacks the right in this `system` / `app_slug` / `tenant_id` scope |
| `TARGET_NOT_FOUND` (404) | `read` to locate the record; ask which one |
| `DUPLICATE_ON_INSERT` / `INVALID_INSERT_TARGET` (409) | the record exists; offer `update` or `upsert` (new gate) |
| `AMBIGUOUS_UNIQUE_TARGET` (400) | keys point to different records; ask, then target by `core_record_id` |
| `XREF_PAIR_NOT_ACTIVE`, `XREF_SRR_IN_USE`, `XREF_STALE_ID` (409) | cross-reference conflict; report; stop |
| `RECORD_ALREADY_DELETED` / `RECORD_NOT_CURRENTLY_DELETED` (409) | `read` with `include_deleted_records: true`; report the state |
| `FWW_LOCK_REQUIRED` (409) | read the current `version_token`; ask before resending with it |
| `Record changed (subversion mismatch)` (400) / `P0001: Record changed (subversion mismatch)` | someone else wrote first; re-read, show it, ask |
| `P0001` `NOT_NULL: <attribute> is required` | ask the user for that attribute |
| `EVENT_SUPPRESS_DENIED` (403) | drop `suppress_events` only if the user agrees (new gate) |
| `FK_*` (e.g. `FK_STRICT_MISS`, `FK_INVALID_UUID`, `FK_REQUIRED_UNSATISFIED`, `FK_UNIQUE_LOOKUP_FAILED`) | report the foreign-key attribute; placeholder records created earlier are **kept**; ask |
| `POLICY_BLOCKED` | a rule set blocked it; show `message` (the first violation) and `meta.violations`; ask what to change |
| `DEFAULT_REFKEY_FAILED`, `domain_read_view_unavailable`, `DUPLICATE_READ_VIEW_ROW`, `READ_VIEW_ENRICH_FAILED` | domain configuration problem; report; stop |
| `HARD_DELETE_NOT_ALLOWED: Hard delete is disabled for this domain.` | the record is now **soft-deleted** and its attachments removed (kept); report; do not retry |
| embedded `PURGE_EXCEPTION: …` (409/400/500) | the final delete failed (e.g. still referenced); report |
| `BUNDLE_FAILED` (400) | every element was rolled back; `get_transaction` on `meta.tx_id` and read `log` (`log.log[0]` = the failing element) |
| `COMPOUND_FAILED` (400) | an `_expands` child failed; parent and children rolled back |
| `core row not Active`, `conflict_existing`, `link requires …`, `column "version" does not exist` | link not possible (missing or deleted record, existing link, or unversioned domain); report |
| `Latency must be …` / `Internal server error` | check that the `latency` spelling is lowercase and exact |
| `Failed to retrieve attachment by core record ID`, `Soft delete attachment error:`, `Failed to retrieve attachment by ID`, `Database error:` | the delete pre-step failed; some attachments may already be detached; report |
| `Bundle exceeds the maximum of 1000 elements; split into smaller bundles.` | split the bundle; each part is its own gate |

**Example** (synchronous upsert by unique key):

```json
{
  "operation": "write",
  "args": {
    "parameters": {
      "domain": "customers",
      "system": "core",
      "operation": "upsert",
      "latency": "synchronous",
      "return_record": true
    },
    "data": {
      "customer_code": "C-1001",
      "name": "Acme Ltd",
      "status": "active"
    }
  }
}
```

Response: 201, `message` `updated` or `inserted`, `meta.tx_id`, `data.record`.

### `read`

**Purpose:** find, list, count or inspect records. Read-only.

`args`: `{ "parameters": {…} }`.

| Key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `domain` | string | ! | — | published domain |
| `system` | string | ! | — | non-empty unless the domain uses `all_systems` |
| `tenant_id` | `""` or lowercase UUID | ! multi-tenant | — | a `tenant_id` key in `filters` replaces the automatic tenant filter |
| `app_slug` | string | ? | — | rights scope |
| `filters` | object | ? | `{}` | grammar in Shared mechanics; keys must be readable columns |
| `select_cols` | string[] | ? | all readable | each must be readable |
| `sort_col` | string | ? | `id` | `""` = no sort; not trimmed |
| `sort_dir` | `asc` \| `desc` | ? | `asc` | one column, no tie-breaker |
| `limit` | integer 0–2147483646 | ? | `25` | 2147483647 only with `count_mode: "exact"` |
| `offset` | integer ≥ 0 | ? | `0` | |
| `count_mode` | `none` \| `estimate` \| `exact` \| `auto` | ? | `auto` | |
| `expands` | (string \| object)[] | ? | `[]` | related records; see Shared mechanics |
| `max_expand_items` | integer | ? | `8` | max top-level expands |
| `max_depth` | integer | ? | `2` | top-level expands run at ≥ 2, nested at ≥ 3 |
| `read_from` | `current` \| `archive` | ? | `current` | `archive` needs domain `archive: true` |
| `include_deleted_records` | boolean | ? | `false` | |
| `force_meta` | boolean | ? | `true` | with `select_cols`, also return the metadata columns |
| `require_order` | boolean | ? | `false` | `true` with `sort_col: ""` fails |
| `hard_cap`, `user_id` | — | — | — | ignored, not sent |

**Output (200):** `data` is the records (`read_view`, expand aliases, and `source_record_ref` / `xref_version_token` on cross-referenced domains). `meta` has `total_records` (null for `none`), `has_more`, `count_mode` (the mode actually used), `page`, `page_size`. `pagination` is present only when a total is known. An archive read can repeat the same `id`, once per version.

**Errors → next action** (all 500 with `error_code`):

| `error_code` / message | Next action |
|---|---|
| `READ_ACCESS_DENIED` | stop; no read right in this scope |
| `READ_COL_NOT_AUTHORIZED: select_cols\|filters\|sort_col references unreadable column "<c>" …` | the column is unknown or unreadable; drop it or ask for the right name |
| `42P01` `Domain "<domain>" not found …` | not published; confirm the name |
| `TENANT_REQUIRED` / `22P02` tenant UUID | ask for `tenant_id` |
| `parameters.system is required for per_system access model …` | ask for `system` |
| `Archive read requested but domain … does not have archive enabled.` | use `read_from: "current"` |
| `Too many expansions (max <n>)`, `Expansion …` texts | fix the expand (alias, domain, `join`) |
| `22P02` / `22007` / `22008`, `42601`, `42883`, `42704` | a filter value doesn't fit the column type, or an empty array was sent; fix the filter |
| `Internal server error` | timeout or cancellation; narrow the query, or use `count_mode: "none"` / `"estimate"` |

**Example:**

```json
{
  "operation": "read",
  "args": {
    "parameters": {
      "domain": "customers",
      "system": "core",
      "filters": {
        "status": "active",
        "created_at": { "gte": "2026-01-01T00:00:00Z" }
      },
      "select_cols": ["customer_code", "name", "status"],
      "sort_col": "name",
      "limit": 50,
      "count_mode": "exact"
    }
  }
}
```

### `list_transactions`

**Purpose:** find write transactions by domain, record, status, parent, etc. Read-only. Note: there is **no tenant filter**, so a caller with the claim sees every tenant's transactions, including payloads.

| `args` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `page` | integer ≥ 0 | ? | `0` | **0-based** |
| `pageSize` | integer 1–100 | ? | `25` | |
| `sortModel` | JSON string or `[{field, sort: "asc"\|"desc"}]` | ? | `createdAt` desc | an invalid model is silently ignored |
| `filterModel` | JSON string or `[{field, operator, value?}]` | ? | none | operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; an invalid model is silently ignored |
| `tenantId` | UUID | ? | — | ignored by the tool, not sent |

Fields are the camelCase row keys (`domain`, `coreRecordId`, `status`, `result`, `parentTxId`, `bundleId`, `groupId`, `createdAt`, …). **Output:** `data` is the transaction rows (same keys as `get_transaction`), plus `pagination {page, page_size, total_records, count_mode}`. `total_records` can disagree with the rows when a filter uses an unknown or snake_case field.

**Errors:** 403 `{"error":"Authorization failed. …"}` means the `transaction` `list` claim is missing; stop. 500 `Failed to fetch transactions` means a filter value doesn't fit its field (e.g. `status equals foo`, a non-date with `after`); fix the filter. 400 → fix `page` / `pageSize`.

**Example** (children of a bundle or compound write): `filterModel` `[{"field":"parentTxId","operator":"equals","value":"<meta.tx_id>"}]`, `sortModel` `[{"field":"createdAt","sort":"asc"}]`.

### `get_transaction`

**Purpose:** poll a queued write, or inspect any write. Read-only.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `id` | RFC 9562 UUID | ! | the `tx_id` from `write` `meta.tx_id` or a `list_transactions` row |

**Output:** `data` is one transaction:

- `status`: `not_set`, `staged`, `preprocessing`, `pending`, `processing`, `complete`, `cancel_requested`.
- `result`: `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `not_found`.
- `opTypeReq`, `latency`, `domain`, `system`, `coreRecordId`, `changedCols`, `parentTxId`, `bundleId`, `bundleSeq`, `groupId`.
- `input`, `response`, `changes`, `log`: these are **pretty-printed JSON text**; parse them. The failure text is `response.result.message`.

Queued failures store no `error_code` or HTTP status. **Errors:** 404 `Transaction not found` (check the id), 400 `Invalid UUID`, 403 → missing the `transaction` `view` claim.

### `save_attachment` ⚠️

**Purpose:** upload a file and attach it to a record.

**Side effects:** ⚠️ confirm every call. Stores the bytes and creates a file entry, a folder named after the domain (first time only) and the attachment, and runs the domain's file event rules. **Not atomic:** the record is checked only after the file is stored.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `coreRecordId` | RFC 9562 UUID | ! | record id |
| `domain` | string `^\w+$` | ! | |
| `filename` | string | ! | extension kept; **must be unique among live files of the domain** (case-sensitive), even across records |
| `content_base64` | string | ! | file bytes, base64 |
| `content_type` | string | ? | stored as `mimeType`; absent → null |

**Output (200):** `data` `{message: "Attachment saved successfully", fileId, coreRecordId, domain}`. `fileId` is what `delete_attachment` needs; it is not the attachment `id`.

**Errors:**

| Message | Next action |
|---|---|
| `A file with this name already exists in this location: …` | ask for another `filename` (new gate) |
| `Create attachment error:` | the domain is not published, or the record is missing or soft-deleted. **The file and attachment are kept anyway** and appear in `list_attachments`. Report this; do not retry. |
| `Core Record ID must be a valid UUID` / `Domain must contain only alphanumeric characters and underscores` | fix the input |
| 413 `request file too large` | the file is too big |
| 403 `{"error": …}` / `Failed to check authorization via …` | the `attachment` `create` claim is missing, or the connection's tenant header is bad; report |

### `list_attachments`

**Purpose:** list a record's live attachments. Read-only. There is no tenant or data-access check, and an unknown record returns an empty list.

| `args` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `domain` | string `^\w+$` | ! | — | |
| `coreRecordId` | RFC 9562 UUID | ! | — | |
| `page` | integer ≥ 0 | ? | `0` | 0-based |
| `pageSize` | integer 1–100 | ? | `10` | |
| `sortModel` | as `list_transactions` | ? | `createdAt` desc | |
| `filterModel` | `[{field, operator, value?}]` | ? | — | operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty` only; value string \| number \| boolean \| null |

**Output:** `data.rows[]` has `id`, `fileId`, `domain`, `coreRecordId`, `logicalName`, `mimeType`, `size`, `tags`, `createdAt`, `createdBy`, `status` (`saved`), `fileCategory`, `storagePath`, …. `data.rowCount` is the exact total. There is no `pagination`. **Errors:** 500 `Failed to retrieve attachments by domain and record` means the filter value doesn't fit its field.

### `delete_attachment` ⚠️

**Purpose:** detach a file from a record.

**Side effects:** ⚠️ confirm every call, and say plainly: if the file is no longer attached to this record, its **file entry is deleted, which also detaches it from every other record** it is attached to.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `file_id` | UUID | ! | `fileId` from `save_attachment` or `list_attachments` |
| `domain` | string | ! | must equal the attachment's domain; a wrong domain returns **200 with nothing changed** |
| `core_record_id` | UUID | ! | record id |

**Output (200):** `message` `Attachment marked for deletion successfully`, and `data.attachmentId` (= the file id). Verify with `list_attachments`. **Errors:** 404 `Attachment not found` (already gone; a repeat always gives 404), 500 `Failed to retrieve attachment by ID` (a non-UUID id), 500 `Database error:` (the detach is kept but the file-entry delete failed).

## Shared mechanics

- **Envelope (§4):** success is `{data, meta, status, error: false, message?, pagination?}`. Error is `{data: null, meta: {traceId?, tx_id?…}, status, error: true, message, details?, error_code?}`. Claim denials return a bare `{"error": "<text>"}`. Many validation and state failures are **HTTP 500**, so branch on `error_code`, then `message`, never on the status alone. An "embedded" code sits inside `message` as `EXCEPTION: err_code: <state>. err_msg: <code>. err_detail: <detail>`.
- **Naming styles are mixed, and the tool takes them as spelled:**
  - `write` / `read` keys are snake_case under `args.parameters` (`core_record_id`, `select_cols`, `tenant_id`).
  - `list_transactions` and `list_attachments` use camelCase (`pageSize`, `sortModel`, `filterModel`, `tenantId`), and `save_attachment` takes `coreRecordId`.
  - `save_attachment` also takes snake_case `filename`, `content_base64`, `content_type`, and `delete_attachment` takes `file_id`, `core_record_id`.
  - Responses mix too: write `meta` is snake_case (`tx_id`); transaction and attachment rows are camelCase (`coreRecordId`, `fileId`).
- **Bundle (`data` is an array, 1–1000):** each element is either a plain attribute object, which inherits `parameters`, or `{ "_parameters": {…overrides}, "_data": {…} }`. Elements run in order, each as its own child transaction. **The first failure rolls back every element.** `${root:<key>}` in an element's top-level values resolves against the request `parameters`. Never put `user_id` or `override_transaction_policy` in `_parameters`.
- **Related child writes (`data._expands`):** `{ "<alias>": [ {…} | { "_parameters": {…}, "_data": {…} } ] }`. The parent is written first, then each child. Children **inherit every parent parameter**, including `operation`, `core_record_id`, `source_record_ref` and `version_token`, so give each child its own `_parameters.operation` and never let it inherit a `core_record_id` meant for the parent. Children get the parent's foreign key automatically when a relationship is published. `${parent:<attribute>}` resolves against the written parent (e.g. `${parent:id}`).
- **Reference syntax:** the whole string must be `${scope:path}` (`root` or `parent`). `"PO-${parent:id}"` stays literal. A missing path gives `null`.
- **Read `filters` grammar:**
  - Keys are column names; all conditions are ANDed.
  - Values: `null` (IS NULL); an array (IN; an empty array fails 500 on scalar columns); a scalar (equality; `*` / `?` are wildcards); or an operator object using `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `between: [low, high]`, `like`, `contains`, `contained_by`, `not_in` (non-empty), `is_null`, `is_not_null`.
  - Text compares case-insensitively.
  - A filter on `is_deleted` or `deleted_at` turns off the automatic soft-delete exclusion.
- **Read `expands`:**
  - Use `"alias"` (= `{alias, domain: alias}`), or the object form `{alias!, domain | data_set | target!, cardinality?, join?: {on?: {target_col!, base_col?}, match?: {<child col>: "${parent:<col>}"}}, select_cols? | select?, sort_col?, sort_dir? | order?: {by, dir}, expands?}`.
  - Without `join`, the published relationship is used.
  - At most **50 child records per expand for the whole page**.
  - A failing child read yields `null` / `[]` without failing the request.
- **Foreign keys (§6.6):** set by id (`"<fk attribute>": "<uuid>"`), by a unique-lookup value, or by a source-reference value. On no match the attribute's `resolution_policy` decides; the default `auto_create` **creates a placeholder target record**. Mention this in the preview when the payload carries lookup values.
- **Attribute defaults:** applied on effective inserts when the key is absent (`meta.domain_defaults`).
- **Concurrency:** there is no idempotency key. `upsert` with a stable target is safe to repeat; a repeated `insert` fails 409. First-write-wins (`fww`) attributes are dropped unless `version_token` matches.

## Workflows

Each ⚠️ step is its own gate, using the preview format from the policy. A stop line means: report the result and continue only on a new, separate yes.

**A. Find or inspect records:** `read` with `domain`, `system` (ask), `tenant_id` if multi-tenant (ask), and `filters` / `select_cols` / `limit`. Report `meta.total_records` and `has_more`. Page with `offset`.

**B. Insert / update / upsert a record**
1. Ask for anything missing: `domain`, `system`, `tenant_id` (multi-tenant), and the attribute names and values.
2. For update, `read` the target first and show the current values next to the new ones. If the target is ambiguous, ask which record and use its `id` as `core_record_id`.
3. ⚠️ Show the `write` preview (`latency: "synchronous"`; `return_record: true` is this skill's suggestion). Send only on yes.
4. Report `message`, `meta.transaction_type_performed`, `meta.skipped`, `meta.tx_id` and any rule-set warnings. A skipped or no-op outcome is not a success; say what happened.

**C. Delete, purge, undelete**
1. `read` (with `include_deleted_records: true` for undelete) and show the record(s).
2. ⚠️ Show the preview. For `delete` with `core_record_id`, include the attachment-removal warning (policy 5). Optionally run `list_attachments` first so the user sees what will go.
3. ⚠️⚠️ For `purge`, or `hard_delete: true`, ask the second confirmation, naming the domain and each record. Warn that a domain without `hard_delete_allowed` soft-deletes the record, removes its attachments, keeps both, and then fails 500.
4. Report the outcome. After an undelete, `read` the record to confirm `is_deleted: false`, because the write response shows `true`.

**D. Queued write follow-up** (only when the user chose `asynchronous` / `batch`)
1. ⚠️ Send the write (its own gate). The 202 response carries `meta.tx_id`. Say it is **queued, not done**.
2. `get_transaction` with `id` = `meta.tx_id`. While `status` is `pending` or `processing`, say so and check again later (background runs pause 10 s for `asynchronous`, 60 s for `batch`; background processing can be disabled, so a write can stay `pending`). `staged` never runs.
3. When `status` is `complete`, report `result`. For `error`, parse `response` and show `result.message`. For bundle or compound children, use `list_transactions` filtered on `parentTxId`.
4. Optionally `read` the record to show its end state.

**E. Bulk load (bundle)**
1. Build the `data` array from the user's rows. Never fabricate rows. Split anything over 1000 rows into several bundles; each bundle is its own gate.
2. ⚠️ Preview: the count, "all-or-nothing", and one row or object per element.
3. On `BUNDLE_FAILED`, `get_transaction` on `meta.tx_id` and read `log.log[0]` to find the failing element. Propose a fix; the corrected bundle is a new gate.

**F. Parent with related children (`_expands`)**
1. ⚠️ Preview the parent and each child with its own `_parameters.operation`, and the child count.
2. Warn: if a child fails, everything rolls back (`COMPOUND_FAILED`). If the **parent** fails, children that succeeded are **kept** and the response is the parent's error.
3. Report the outcome; use `list_transactions` on `parentTxId` for the children.

**G. Attach a file:** confirm that the record exists (`read`). ⚠️ Show the `save_attachment` preview: filename, content type, size, and the domain-wide filename uniqueness rule (omit the base64 body from the preview and state its length). Send, report `fileId`, then verify with `list_attachments`.

**H. Remove an attachment:** `list_attachments` to get the `fileId` and the exact `domain`. ⚠️ Show the `delete_attachment` preview, including the file-entry-deletion reach. Send, then `list_attachments` to verify.

**I. Link a source reference:** `core_record_id` + `source_record_ref` (not `""`, `"0"` or `"null"`), on a versioned domain. ⚠️ Gate, then report.

## User phrasing → call

| User says | Call |
|---|---|
| "show / find / how many active customers" | `read` `filters {status: "active"}`, `count_mode: "exact"` |
| "customers created since January" | `read` `filters {created_at: {gte: "2026-01-01T00:00:00Z"}}` |
| "names starting with Ac" | `read` `filters {name: {like: "Ac*"}}` |
| "include deleted ones" | `read` `include_deleted_records: true` |
| "with their contacts" | `read` `expands [{alias: "contacts", domain: "contacts", …}]` |
| "history / previous versions" | `read` `read_from: "archive"` |
| "add / create a record" | ⚠️ `write` `operation: "insert"` |
| "change / set / update" | ⚠️ `write` `operation: "update"` + target |
| "create or update / sync these" | ⚠️ `write` `operation: "upsert"` |
| "import these rows in one go" | ⚠️ `write` bundle (`data` array) |
| "delete / remove the record" | ⚠️ `write` `operation: "delete"` (soft delete) |
| "delete permanently / wipe / purge" | ⚠️⚠️ `write` `operation: "purge"` (second confirmation) |
| "restore / undo the delete" | ⚠️ `write` `operation: "undelete"` + `core_record_id` |
| "tie our ERP id to this record" | ⚠️ `write` `operation: "link"` |
| "run it in the background" | ⚠️ `write` `latency: "asynchronous"`, then `get_transaction` |
| "did it go through / why did it fail" | `get_transaction` `id` = tx_id |
| "what writes happened on this record" | `list_transactions` `filterModel [{field: "coreRecordId", operator: "equals", value: …}]` |
| "attach this file" | ⚠️ `save_attachment` |
| "what files are on it" | `list_attachments` |
| "remove that file" | ⚠️ `delete_attachment` |

## Pitfalls

- **Status codes lie.** Rights denials, missing required attributes, foreign-key failures and rule-set blocks are 500s. Read `error_code` and `message`.
- **202 is not success.** Queued writes are validated only when they run. Poll `get_transaction`. Failed queued writes are never retried (`maxAttempts` 0).
- **Partial commits:**
  - `HARD_DELETE_NOT_ALLOWED` leaves the record soft-deleted.
  - Foreign-key `auto_create` placeholders survive a failed write.
  - The delete attachment pre-step survives any outcome.
  - `save_attachment`'s `Create attachment error:` leaves a live attachment.
  - A failed `_expands` parent keeps the successful children.
- **Children inherit parent parameters.** A child without its own `_parameters.operation` repeats the parent's operation, and it inherits `core_record_id`.
- **Attribute names are lower-cased column names.** Wrong names are silently ignored (`No inputs were provided that match the domain schema`). Empty `""` is stored as `null`.
- **Update is partial,** and JSON attributes are replaced, not merged. A plain JSON string for a `json` / `jsonb` attribute is rejected on update.
- **`return_record`** works only with `synchronous`.
- **Read paging** sorts on one column with no tie-breaker, so offset paging over equal values can skip or repeat rows.
- **Expands** return at most 50 children per page in total.
- **Doc vs tool schema (same names, different strictness):**
  - `sortModel` / `filterModel` are JSON-encoded strings in the REST doc; the tool also accepts the structured array and encodes it.
  - `tenant_id` must be a lowercase UUID (or `""`) in the tool schema, while the doc accepts any letter case for writes. Lower-case it only if the user agrees it is the same id.
  - The tool rejects unknown keys in `filters` operator objects and in `expands` objects, which the doc says are ignored.
  - `save_attachment` through the tool is the JSON form only: `tags`, `parent_file_id`, `sequence_no` and `derivation_type` are unavailable.
  - `direct_write`, `enforce_unique`, `hard_cap`, `user_id` and `tenantId` (list_transactions) are accepted by the schema but not sent.
  - `override_transaction_policy` is not a schema property; it is reachable only inside `data` elements, and this skill never sets it.
- **Error code vs message text in the doc:** `FK_REQUIRED_NULL` comes with the message `FK_REQUIRED_CANNOT_BE_NULL: …`, and `FK_TARGET_NOT_FOUND` with `FK_TARGET_DOMAIN_NOT_FOUND: …`. Match on `error_code`.
- **Out of scope** (not exposed by this tool): single-record GET by domain path, egress, the transaction archive, the cross-reference listing, and attachment download.
