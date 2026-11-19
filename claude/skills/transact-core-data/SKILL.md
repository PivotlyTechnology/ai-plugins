---
name: transact-core-data
description: Read and write the records inside published Pivotly domains through the MCP tool operation_core-data. It reads records with filters, paging, counts and related-record expansion; inserts, updates, upserts, soft deletes, purges, undeletes and links a source reference; runs related child writes and all-or-nothing bundles of up to 1000 writes; follows up on queued write transactions; and attaches a file or content to a record through a single-use transfer link (large files included), lists, downloads and removes a record's attachments. Use it whenever someone wants the actual data in a Pivotly domain rather than its definition, even without naming Pivotly, e.g. add a customer record, update the status of order C-1001, show me active customers, how many orders are open, delete that record, did my async write go through, why did the write fail with TARGET_NOT_FOUND, attach this PDF to the record, download the file on this record.
category: core
---

```skill
category: core
```

# Pivotly Core Data (records, write transactions, attachments)

Everything here is drawn from the internal Core Data API reference (`doc_revision` 2026-11-10) and the tool's own description. That doc is **not shipped** with this skill; `§` numbers below are citations only. Rules marked `P1`…`P14` are this skill's policies; `S`, `G` and `T` ids name the tool's own rules (file transfer; T7 for nested `_parameters`).

**Read `references/attachments.md` before any attachment upload or download, and when a transfer operation is refused or fails.**

## Safety / confirmation policy

- **Never write without a yes.** Every call that changes data needs its own confirmation through the Review card: `write` (any `operation`: `insert`, `update`, `upsert`, `delete`, `undelete`, `purge`, `link`, a bundle, `_expands` child writes), an attachment upload, and `delete_attachment`. `read`, `list_transactions`, `get_transaction`, `list_attachments`, `attachment_upload_status` and `request_attachment_download` change no data and run without a card.
- **An attachment upload has one approval** (P3): one card, shown after `request_attachment_upload` has answered, covers running the upload command and `commit_attachment_upload`. There is no second card for the commit.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Then end the turn and wait.
- **One confirmation covers one call.** "Add the customer and attach the PDF" is two cards: the `write`, report its result, then read the new record (P1) and show the upload card. A switch of operation after an error (insert failed with `INVALID_INSERT_TARGET`, so upsert instead) is a new card.
- **The record id comes from a record read (strict, P1).** `coreRecordId` (`core_record_id` for `delete_attachment`) is the `id` of a row that `read` returned for that `domain` in this conversation, unchanged, before every `request_attachment_upload`, `request_attachment_download`, `list_attachments` and `delete_attachment`. Never take it from the user's typing alone, a file name, a write's result or a guess: `read` the record first.
- **There is no draft.** A `synchronous` write is live when the call returns. A queued write (`asynchronous`, `batch`) goes live when the background run executes it, possibly minutes later, with no further chance to stop it through this tool. Say so on the card.
- **Never advance unasked.** After a write, report the outcome and offer the next step (read back, attach, poll); don't run another write.
- **Resolve every value before the card.** `domain`, `system`, `tenant_id` (multi-tenant domains), the target id or unique key, and attribute values are asked for first; the card shows the exact payload that will be sent, never a placeholder.
- **⚠️⚠️ irreversible or wide-reaching:** `purge` (or `delete` + `hard_delete: true`); `delete` with `core_record_id` (removes the record's attachments first, kept even if the delete fails); `delete_attachment` (can detach the file from every other record). Their cards carry a warning line and a risk-naming button.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses a `write` that purges or sets `hard_delete: true`, in `parameters` or in any bundle element's or `_expands` item's `_parameters`, unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- Don't choose `staged` or `seeded` latency, `suppress_events`, `force_fww_override` or `enforce_not_null: false` unless the user asks for that exact thing; when they do, put it on the card's warning line.
- **Writes always run as the signed-in user, with rule sets applied (strict, P14).** A bundle element's or `_expands` item's `_parameters` holds only keys of the `write` `parameters` table (§10.1); the tool refuses every other key there, at every depth (`core-data.tool.md` T7). So:
  - **Never add** `user_id`, `override_transaction_policy` or any key §10.1 doesn't list to a nested `_parameters`.
  - **The user asks** to write as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy → refuse, with no card and no call. Say that every write through this tool runs as the signed-in user with rule sets applied, and that a write as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround: not the key at the top level, not in the record's attributes, not another tool.
  - **A pasted payload, a file or record data holds such a key** → don't send it. Name each key and where it is (e.g. `data[2]._parameters.user_id`). Only when the user then asks for it, offer the same write without those keys, on a new Review card.
  - **The tool answers `invalid_input` with a T7 message** → explain it as above; never retry with the key moved or renamed.
  - **References in a nested `_parameters`** (`core-data.tool.md` T7, §6.3, §6.4, §6.5): an `_expands` item's `_parameters` may hold one whole `${parent:<path>}` reference for an allowed key, e.g. `"core_record_id": "${parent:id}"`. A whole reference with any other scope (`${root:…}` included) is refused there (it would resolve to null), so never write one. `_expands` is always an object of arrays of child writes, written out in full: never set it to a reference or any other value (the tool refuses that, T7 _Non-object `_expands`_). A bundle element's `_parameters` never gets a reference: the platform doesn't resolve references there, so a key with a typed rule (a UUID, an enumeration, a boolean or an integer) is refused with `invalid_input`, and a text key such as `domain` or `source_record_ref` is sent as the literal text. Put `${root:<key>}` references in the element's data instead, where §6.3 resolves them.
  - **Why** (§6.3, §6.4): the platform merges a nested `_parameters` over the request parameters unfiltered, so there a `user_id` would replace the caller's identity for that write and `override_transaction_policy: true` would skip rule sets without a right check. This is only the reason for the refusal, never an option.
- **Privacy (P7).** Never read a file's bytes into the conversation to upload it, and never send file content as a tool argument: the tool takes none. Never show the user a token, a header value or a transfer command, and never repeat them.
- Authentication is handled by the MCP connection. Never ask for, accept or paste a token.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` (unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_upsert_customers_c1001`, `review_purge_orders_record` or `review_attach_contract_pdf`.
4. End the turn. Don't restate the card in prose (one line at most, e.g. what happens on yes). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What the card shows per write**
- Header title: domain + target ("customers · C-1001", "6 order records", "contract.pdf → customers · C-1001"). Subtitle: `{what happens} · {latency in plain words}` (an upload: "Attach file · runs the upload, then saves").
- Summary "Field" | "New value" for single writes: one row per attribute in `data`. For `update`, show "old → new" when you read the record first. For delete/undelete/purge/link: "Setting" | "Value" with domain, system, how the target is found, the target's key values.
- **The upload card** (P3, shown after `request_attachment_upload` answered): "Setting" | "Value" rows for the domain, the record as the `read` showed it (an identifying attribute and its `id`), the file name, its size, its SHA-256, the tags, and the folder path (P11). No content field.
- Bulk (bundle): title has the count and "all-or-nothing"; "Record" | "Details", one row per element (key attribute | other values | element operation if overridden), up to ~20 rows, the rest in *All settings*; JSON holds every element.
- Settings line: system, tenant, latency, `return_record`.
- Warning line when: permanent (`purge`), attachments removed (`delete` with `core_record_id`), file detached from other records (`delete_attachment`), queued (cannot be stopped), `_expands` (children inherit parent parameters), or any flag from the "unless the user asks" list.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `insert` / `update` / `upsert` | Add record / Change record (only listed fields) / Change if found, else add |
| `delete` / `undelete` / `purge` / `link` | Soft delete (can be restored) / Restore deleted record / Delete permanently / Link a source reference |
| `synchronous` | Runs now, result shown |
| `asynchronous` / `batch` | Queued, runs in the background |
| `staged` / `seeded` | Parked, never run by this API / Recorded as complete, never run |
| `system: "core"` | Pivotly itself (no cross-references) |
| `return_record: true` | Send back the stored record |
| `hard_delete: true` | Delete permanently |
| `enforce_not_null: false` | Required-field checks off |
| `suppress_events: true` | No events from this write |
| `version_token` | Version last seen |
| `require_fww_lock: true` | Refuse if first-write-wins lock not held |
| `source_change_ref` / `force_source_change: true` | Source change number / Apply even if not newer |
| `""` or `null` as a value | Clear the field (stored empty) |
| `_expands.<alias>` | Related <alias> records written with it |
| `parent_folder` / `sub_folder` | Folders before / after the domain folder |

**Icon per object type** (Tabler outline): record writes → `ti-table`; delete/purge → `ti-trash`; undelete → `ti-restore`; link → `ti-link`; attachments → `ti-paperclip`.

**Summary column headers:** single write → "Field" | "New value"; writes without attributes and the upload card → "Setting" | "Value"; bundles → "Record" | "Details".

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {latency in plain words}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{New value}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{value, or old → new}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{System · tenant · latency, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Target, Parameters, Behaviour, Child writes}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for data attributes (or one row per bundle element), columns = exact keys, "—" when unset:}
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
  {then the parameters:}
  <table class="rc-md"><thead><tr><th>parameters key</th><th>value</th></tr></thead><tbody><tr><td><code>{key}</code></td><td><code>{value}</code></td></tr></tbody></table>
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
Buttons: "Insert record ↗", "Update record ↗", "Upsert records ↗", "Soft delete record ↗", "Restore record ↗", "Link reference ↗", "Attach file ↗"; for ⚠️⚠️ name the risk: "Delete permanently ↗", "Delete record and its attachments ↗", "Remove attachment ↗". The upload card's JSON panel shows the `request_attachment_upload` args that were sent; never a ticket, header, link or command (P7).

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {latency in plain words}
>
> | Field | New value |
> |---|---|
> | {Field label} | **{value}** |
>
> {system · tenant · latency} · {warning, if any}
>
> Reply **yes** to {verb} {object}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- **Records** live in **domains** (published `domain` configuration items). A record is a flat object: platform metadata columns (`id`, `is_deleted`, `created_at`, `created_by`, `modified_at`, `modified_by`, `deleted_at`, `last_tx_id`, plus `version`, `subversion`, `version_token`, `tenant_id`, … depending on domain settings) and the domain's attribute columns (lower-cased `column_name`s). Callers can never write metadata columns.
- **Write** (§10.1) runs one record operation: `insert`, `update`, `upsert`, `delete` (soft delete), `undelete`, `purge` (hard delete), or `link` (attach a source reference). It can run on one record, on one record plus related child writes (`data._expands`), or as an ordered **bundle** of 1–1000 writes (`data` is an array).
- **Every write creates a write transaction** (`tx_id`). A `synchronous` write returns the outcome (HTTP 201). `asynchronous` and `batch` writes return 202 and are polled with `get_transaction` until `status` is `complete`, then you read `result`.
- **Read** (§10.2) returns a page of records with filters, column selection, one-column sort, paging, counts, related-record `expands` and `read_from: "archive"` history.
- **Attachments** (§10.5–§10.8) are files tied to (`domain`, record id), each filed in a folder path (§10.5). Their content moves through single-use transfer links on the MCP server, never through the conversation (`core-data.tool.md` G2, G3).
- **Identity:** `system` selects the caller's roles and the cross-reference namespace. `core` is the platform's own system. `tenant_id` and `app_slug` select which data-access rights apply, and `tenant_id` scopes multi-tenant domains. Many outcomes depend on the published domain configuration (multi-tenancy, versioning, cross-references, unique keys, required attributes, foreign keys, rule sets).

## Prerequisites

- The Pivotly MCP connection is set up and authorized; the caller exists as a Pivotly user (else 401 `USER_NOT_IN_IAM`).
- The domain is **published** and `enabled`. Domain definitions are managed with `config-item_domain`, not this tool.
- Rights: `write`/`read` need data-access rights on the domain for the (`system`, `app_slug`, `tenant_id`) combination: read; insert; update (also undelete); insert **and** update (upsert); delete; purge; suppress events; `link` needs none. Rights are cached up to 15 minutes. Transactions need claim `transaction` + `list`/`view`; attachments need claim `attachment` + `create`/`view`/`download`/`delete` (§3.2).
- Tenant: for `write`/`read` it is `parameters.tenant_id` (required on multi-tenant domains). For transaction and attachment calls it comes from the MCP request's `x-tenant-id` header, which is not a tool input. No tool returns tenant ids: ask the user.
- **Attachment uploads and downloads** need file transfer enabled on the server, and a client with code execution and network access to the MCP server's host (`core-data.tool.md` S3). See `references/attachments.md`.
- Never send `user_id` (server-set).

## Tool `operation_core-data`

Call shape: `{ "operation": <one of 10>, "args": { … } }`. `operation` is required; `args` omitted = `{}`; unknown `args` keys are refused. The tool has no tool-level parameters. Results of the endpoint operations are the raw API response (envelope in Shared mechanics); the four transfer operations answer with their own result (below). The listing has no `outputSchema` and no `annotations`: shapes and side effects below come from the doc and the tool's description. **Not documented:** whether a failed endpoint call comes back flagged as an MCP error result; always check `error`, `status`, `error_code` and `message` in the body.

| `operation` | Side effects | Gate |
|---|---|---|
| `write` | `POST /v3/core-data-write` (§10.1) | ⚠️ writes records; ⚠️⚠️ for `purge` / `hard_delete` |
| `read` | `POST /v3/core-data-read` (§10.2) | read-only |
| `list_transactions` | `GET /v3/transactions` (§10.3) | read-only |
| `get_transaction` | `GET /v3/transactions/{id}` (§10.4) | read-only |
| `list_attachments` | `GET /v3/attachments/{domain}/{coreRecordId}` (§10.6) | read-only |
| `delete_attachment` | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` (§10.8) | ⚠️⚠️ detaches; may delete the file entry everywhere |
| `request_attachment_upload` | checks the claim, issues an upload link; writes nothing (`core-data.tool.md` T3, T5) | part of the upload's one approval (P3) |
| `commit_attachment_upload` | starts `POST /v3/attachments/{coreRecordId}/{domain}/save` (§10.5) with the staged file | ⚠️ stores the file and attaches it; covered by the upload card |
| `attachment_upload_status` | none | read-only |
| `request_attachment_download` | reads §10.6, stages the file from `GET /v3/attachments/{attachmentId}/download` (§10.7), issues a download link | changes no data |

**The four transfer operations are refused while file transfer isn't enabled on the server** (`FILE_TRANSFER_NOT_ENABLED`, `core-data.tool.md` section 5). The tool has no other upload operation and takes no file content (G2).

### write (§10.1) — ⚠️ confirm every call

`args`: `{ "parameters": {…} !, "data": {…} | [ … ] }`. Resend `domain`, `system`, `operation`, `latency` on every call.

| `parameters` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `domain` | string, minLength 1 | ! | — | lower-cased; must be published |
| `system` | string, minLength 1 | ! | — | `core` = Pivotly itself (no cross-references) |
| `operation` | enum `insert`, `update`, `upsert`, `delete`, `undelete`, `purge`, `link` | ! | — | case-sensitive |
| `latency` | enum `synchronous`, `asynchronous`, `batch`, `staged`, `seeded` | ! | — | only `synchronous` returns the outcome (201); others 202 + `meta.tx_id` |
| `tenant_id` | `""` or UUID (8-4-4-4-12 hex, any case, braces allowed) | ! on multi-tenant | none | `""` = none |
| `app_slug` | string | ? | none | application scope for rights |
| `core_record_id` | RFC 9562 UUID | ! `undelete`, `link` | none | target id; on insert becomes the new id |
| `source_record_ref` | string | ! `link` | none | calling system's id for the record; `""`/`"null"` = none; `"0"` = no source reference; for `link` not `""`, `"0"` or `null` (any case) |
| `hard_delete` | boolean | ? | `false` | with `delete` performs purge |
| `version_token` | UUID (8-4-4-4-12 hex), `""` or `"null"` | ? | none | first-write-wins check |
| `require_fww_lock` | boolean | ? | `false` | `true`: 409 `FWW_LOCK_REQUIRED` instead of dropping fww attributes |
| `force_fww_override` | boolean | ? | `false` | honoured only for `system` `core` |
| `source_change_ref` | string | ? | none | compared as **text** (`"10"` < `"9"`) |
| `force_source_change` | boolean | ? | `false` | apply even if not newer |
| `enforce_not_null` | boolean | ? | `true` | `false`: no required checks on insert, metadata-only insert allowed |
| `suppress_events` | boolean | ? | `false` | needs the suppress-events right (else 403 `EVENT_SUPPRESS_DENIED`) |
| `return_record` | boolean | ? | `false` | `synchronous` only |
| `parent_tx_id`, `bundle_id`, `group_id` | RFC 9562 UUID | ? | none | recorded on the transaction |
| `bundle_seq` | integer | ? | none | recorded on the transaction |
| `direct_write`, `enforce_unique`, `user_id` | — | — | — | accepted, not sent (no effect / server-set) |

Target by operation: `insert` none (a match is an error); `update`, `upsert`, `delete`, `purge` → `core_record_id`, else `source_record_ref`, else every value of a unique key in `data`; `upsert` with no match inserts; `undelete`, `link` → `core_record_id` only. `data` for delete/purge/undelete/link is ignored except unique-key values used to find the target.

`data` shapes: **object** = one write (partial on update: only sent attributes change; a value replaces the stored one wholesale; `""`/`null` clear it); may carry `_expands` (§ Shared mechanics). **Array** of 1–1000 objects = bundle: each element is plain data or `{ "_parameters": {…}, "_data": {…} }` (element `_parameters` merged over the request `parameters`, element wins; it takes only keys of the table above, with no `${…}` reference: P14, `core-data.tool.md` T7; an array `_data` is a nested bundle); runs in order, synchronously; first failure rolls back every element.

**Output (synchronous 201).** `data`: insert/update/upsert `{id, core_record_id, <written attributes>}`; delete/purge `{id, core_record_id, "is_deleted": true}`; undelete the same (flag shows `true` although restored: read back to confirm); link `{id, core_record_id}`; bundle `{}`; with `return_record` `{record, read_view}`. `meta` keys that matter: `tx_id`, `core_record_id`, `requested_operation`, `transaction_type_performed`, `skipped`, `version_changed`, `version`, `subversion`, `version_token`, `records_processed`, `resolved_via`, `attachment_cleanup` (delete/purge), `policy_result`/`warnings` (rule sets). There is **no `result` key**: success = `message` (`inserted`, `updated`, `deleted`, `undeleted`, `link created`, `Purged base row and <n> <cross-reference> row(s).`, `BUNDLE_COMPLETED: all child transactions succeeded`, `… COMPOUND_COMPLETED: …`) with `skipped: false`.

**201 that wrote nothing** (report it, don't call it done): `No inputs were provided that match the domain schema` (attribute names wrong), `skipping because no writeable columns were being set` (no change or no write rights), `… warning. first write wins columns dropped from update: <attr>`, `source_change_ref already processed (…)`, `No operation: already deleted`, `No operation: not currently deleted`, `NOT_FOUND: No base row found for purge`, `no operation same`.

**Output (202).** `data` `{}`; `asynchronous`/`batch`: `message` `Transaction enqueued for background processing`, `meta.tx_id` → poll `get_transaction`. `staged`: `Transaction staged for deferred processing` (never executed). `seeded`: `Transaction seeded as complete` (never executed; result `error`).

**Errors → next action** (branch on `error_code`, then `message`; most are HTTP 500)
| Code / message | Next action |
|---|---|
| 400 `Schema validation` + `details[]` | fix the field named in `details[].field`; re-confirm if the payload changes |
| `Internal server error` | check `latency` spelling (case-sensitive); else report |
| embedded `CONFIG_NOT_FOUND: domain` (400) | domain name wrong or unpublished; ask |
| embedded `TENANT_REQUIRED` (400) | ask for `tenant_id`, new card |
| `domain disabled` | stop; the domain is disabled |
| `insert_access denied`, `update_access denied`, `delete_access denied`, `purge_access denied`, `upsert requires insert and update access` | stop; caller lacks the right (changes can take 15 minutes to apply) |
| `TARGET_NOT_FOUND` (404) | `read` to find the record; ask |
| `DUPLICATE_ON_INSERT` / `INVALID_INSERT_TARGET` (409) | record exists; offer `update`/`upsert` (new card) |
| `AMBIGUOUS_UNIQUE_TARGET` (400) | unique keys point at different records; ask which |
| `XREF_PAIR_NOT_ACTIVE`, `XREF_SRR_IN_USE`, `XREF_STALE_ID` (409) | source reference conflict; report, ask |
| `RECORD_ALREADY_DELETED` / `RECORD_NOT_CURRENTLY_DELETED` (409) | report the record's state |
| `FWW_LOCK_REQUIRED` (409) | `read` for the current `version_token`, show the user, ask |
| `Record changed (subversion mismatch)` | someone else wrote; re-read, ask before retrying |
| `P0001` `NOT_NULL: <attribute> is required` | ask for the value |
| `FK_*` (e.g. `FK_STRICT_MISS`, `FK_UNIQUE_LOOKUP_FAILED`, `FK_INVALID_UUID`) | report; placeholder target records created earlier in the write are kept |
| `POLICY_BLOCKED` | show `message` (the rule's text); ask how to change the data |
| `DEFAULT_REFKEY_FAILED`, `domain_read_view_unavailable`, `READ_VIEW_ENRICH_FAILED` | domain configuration problem; report |
| `HARD_DELETE_NOT_ALLOWED: Hard delete is disabled for this domain.` | report: record is now **soft-deleted** and attachments removed |
| embedded `PURGE_EXCEPTION` | e.g. still referenced by another record (`23503` → 409); report |
| `BUNDLE_FAILED` / `COMPOUND_FAILED` (400) | everything rolled back; `get_transaction` with `meta.tx_id`, parse `log`: `log.log[0]` holds the failing child |
| `core row not Active`, `conflict_existing` | `link`: record missing/deleted, or a different primary link exists |
| `EVENT_SUPPRESS_DENIED` (403) | right missing; drop the flag only with a new card |
| `invalid_input` at a key of a nested `_parameters`, at a non-object `_expands`, or at an `_expands` item's reference with a scope other than `parent` (`core-data.tool.md` T7; refused before any call) | P14: explain it; never retry with the key moved or renamed |

Example (synchronous upsert by unique key):
```json
{ "operation": "write", "args": { "parameters": { "domain": "customers", "system": "core", "operation": "upsert", "latency": "synchronous", "return_record": true },
  "data": { "customer_code": "C-1001", "name": "Acme Ltd", "status": "active" } } }
```
→ 201, `message` `updated` or `inserted`, `meta.core_record_id`, `data.record`.

### read (§10.2) — read-only

`args`: `{ "parameters": {…} }`.

| `parameters` key | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `domain` | string, minLength 1 | ! | — | published |
| `system` | string | ! | — | non-empty unless the domain uses `all_systems` |
| `tenant_id` | `""` or UUID (8-4-4-4-12 hex) | ! on multi-tenant | none | a `tenant_id` key in `filters` replaces the automatic tenant filter |
| `app_slug` | string | ? | none | rights scope |
| `filters` | object | ? | `{}` | grammar in Shared mechanics; keys must be readable columns |
| `select_cols` | string[] (no blank entry) | ? | all readable | each must be readable; a blank entry fails |
| `sort_col` | string | ? | `id` | `""` = no sort; not trimmed |
| `sort_dir` | enum `asc`, `desc` | ? | `asc` | one sort column, no tie-breaker |
| `limit` | integer 0–2147483646 | ? | `25` | 2147483647 only with `count_mode` `exact` |
| `offset` | integer 0–2147483647 | ? | `0` | |
| `count_mode` | enum `none`, `estimate`, `exact`, `auto` | ? | `auto` | |
| `expands` | array of string or object | ? | `[]` | related records; max 50 child records per expand per page |
| `max_expand_items` | integer 0–2147483647 | ? | `8` | max top-level expands; the tool refuses more |
| `max_depth` | integer 0–2147483647 | ? | `2` | top-level expands run at ≥ 2, nested at ≥ 3 |
| `read_from` | enum `current`, `archive` | ? | `current` | `archive` needs domain `archive` |
| `include_deleted_records` | boolean | ? | `false` | |
| `force_meta` | boolean | ? | `true` | with `select_cols`, also return metadata columns |
| `require_order` | boolean | ? | `false` | `true` + `sort_col` `""` is refused |
| `hard_cap`, `user_id` | — | — | — | accepted, not sent (no effect / server-set) |

`expands[]` item: `"alias"` (= `{alias, domain: alias}`, not blank) or `{ alias! (not blank), domain | data_set | target (one !), cardinality? ("one" → object or null, else array), join?: { on?: { target_col! (non-empty), base_col? }, match?: { <child column>: "${parent:<col>}" | "${root:<col>}" | <static filter value> } }, select_cols? | select?, sort_col?, sort_dir? | order?: {by, dir}, expands? }`. No other key. A `join.match` needs at least one reference entry. Without `join` the published relationship is used. The tool checks nested `expands` like top-level ones and refuses an invalid one before the call (the API would otherwise return that alias as `[]`/`null`).

**Output (200).** `data`: array of records (selected readable columns, metadata when `force_meta`, plus `source_record_ref`/`xref_version_token` on cross-referenced domains, `read_view`, one key per expand alias). `meta`: `total_records` (null for `none`), `has_more`, `count_mode` (chosen mode), `page` (= `offset / limit + 1`), `page_size`. `pagination` only when a total is known. Archive reads return every archived version (same `id` can repeat).

**Errors → next action** (all HTTP 500 with `error_code`): `READ_ACCESS_DENIED` → stop, no read right. `READ_COL_NOT_AUTHORIZED: select_cols|filters|sort_col references unreadable column "<c>"…` → fix the column name (read once without `select_cols` to see readable columns). `TENANT_REQUIRED` → ask for `tenant_id`. `parameters.system is required for per_system access model…` → send `system`. `Domain "<domain>" not found…` (`42P01`) → check name/publication. `Archive read requested but domain … does not have archive enabled.` → read current. `22P02`/`22007`/`22008` → a filter value doesn't convert; fix it. `42601` → an empty array filter on a scalar or range column. `Too many expansions (max <n>)`, `Expansion …` messages → fix the expand. `Internal server error` → timeout/cancel: narrow filters, use `count_mode` `none` or `estimate`.

Example:
```json
{ "operation": "read", "args": { "parameters": { "domain": "customers", "system": "core",
  "filters": { "status": "active", "created_at": { "gte": "2026-01-01T00:00:00Z" } },
  "select_cols": ["customer_code", "name", "status"], "sort_col": "name", "limit": 50, "count_mode": "exact" } } }
```

### list_transactions (§10.3) — read-only

`args`: `page` (integer ≥ 0, 0-based, default 0), `pageSize` (1–100, default 25), `sortModel` (`[{field, sort: "asc"|"desc"}]`, default `createdAt` desc), `filterModel` (`[{field, operator, value?}]`, operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; `value` string, number, boolean, `null`, string[] or number[]), `tenantId` (accepted, **not applied**, not sent). Each model is the array or its JSON text. `field` must be one of the row keys below; the tool refuses any other. It also refuses, before the call, an array value with `equals`, `status` `equals` a value outside the status list, a non-date with `after` on `createdAt`/`modifiedAt`, and `contains` on `jobId` or `transactionTargetType`.

**Output:** `data[]` transaction rows; `pagination` `{page, page_size, total_records, count_mode}` (`exact`/`estimate`). Row keys: `id` (tx_id), `tenantId`, `transactionTargetType`, `opTypeReq`, `opTypePerf` (always = `opTypeReq`), `latency`, `domain`, `system`, `coreRecordId`, `jobSlug`, `jobId`, `createdBy`, `createdAt`, `modifiedAt`, `status` (`not_set`, `staged`, `preprocessing`, `pending`, `processing`, `complete`, `cancel_requested`), `result`, `skipped`, `versionChanged`, `attemptCount`, `maxAttempts` (always 0), `bundleId`, `bundleSeq`, `groupId`, `parentTxId`, `input`, `response`, `changes`, `log` (the last four are JSON **text**), `changedCols`. No tenant filter: rows of every tenant, with full request payloads; show only what the user needs.

**Errors:** 403 `{"error":"Authorization failed. …"}` → caller lacks claim `transaction` `list`; 500 `Failed to fetch transactions` → another filter value doesn't fit its field; fix it; 400 → paging bounds.

### get_transaction (§10.4) — read-only

`args`: `{ "id": "<tx_id>" }` (RFC 9562 UUID, required). **Output:** `data` = one transaction row (keys as above). Polling: `status` `pending` = not run yet; `complete` = finished → read `result` (`success`, `warning`, `skipped`, `error`); `staged` = parked forever. Failure text: parse `response` as JSON → `result.message`. Queued failures store no `error_code` or HTTP status. **Errors:** 404 `Transaction not found`; 400 `Invalid UUID`; 403 claim `transaction` `view` missing.

### list_attachments (§10.6) — read-only

`args`: `domain` ! (1–100 ASCII letters, digits or underscores, exact case), `coreRecordId` ! (RFC 9562 UUID, from a `read`, P1), `page` (default 0), `pageSize` (1–100, default **10**), `sortModel` (default `createdAt` desc), `filterModel` (operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`; `value` string, number, boolean or `null`). Each model is the array or its JSON text; `field` must be a row key below. Before the call the tool refuses the filters §5.2 says fail: `contains`/`startsWith`/`endsWith` on `fileCategory` or `status`, and with `equals` a boolean (except on the id fields), a non-whole number for `size` or `version`, a value outside the `fileCategory` or `status` lists, non-JSON text for `attachmentInfo`, a non-date for `createdAt`/`modifiedAt`, or a `tags` value not written as an array literal (`{a,b}`).

**Output:** `data.rows[]` with `id` (attachment id), `fileId` (the **file** id), `domain`, `coreRecordId`, `logicalName` (file name), `mimeType`, `size`, `fileCategory`, `status` (`saved`), `tags`, `createdBy`, `createdAt`, `modifiedBy`, `modifiedAt`, `version`, `label`, `storagePath`, `folderId`, `namespace` (the folder path), `externalId`, `attachmentInfo`, `tenantId`; `data.rowCount` = exact total. Unknown domain/record → empty list. **Errors:** 500 `Failed to retrieve attachments by domain and record` (storage failure); 403 claim `attachment` `view` missing.

### delete_attachment (§10.8) — ⚠️⚠️ confirm every call

`args`: `file_id` ! (RFC 9562 UUID: the row's `fileId`, **not** its `id`), `domain` ! (the attachment's domain, exact case), `core_record_id` ! (RFC 9562 UUID, from a `read`, P1). Detaches the file from the record; when the file then has no other live attachment to this record, the file entry is deleted, which also detaches it from **every other record**. The stored content is not removed. **Output:** 200 `message` `Attachment marked for deletion successfully`, `data.attachmentId` (= the file id). A wrong `domain` also returns 200 and changes nothing: verify with `list_attachments`. **Errors:** 404 `Attachment not found` (also on repeat); 500 `Failed to retrieve attachment by ID`; 403 claim `attachment` `delete` missing.

### request_attachment_upload (`core-data.tool.md` section 4) — part of the upload's one approval

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `domain` | string | ! | the record's domain: 1–100 ASCII letters, digits or underscores, exact case (§10.5) |
| `coreRecordId` | string | ! | RFC 9562 UUID, from a `read` (P1) |
| `filename` | string | ! | non-empty; the name the attachment gets (§10.5); P13 |
| `size_bytes` | integer | ! | the exact byte count, at least 1, within the transfer limit (S6) |
| `content_type` | string | ? | media type; from the file extension when omitted |
| `sha256` | string | ? | 64 hex digits: the bytes' SHA-256, checked on upload |
| `tags` | string[] | ? | tags of the attachment (§10.5) |
| `parent_folder` | string | ? | folder names separated by `/`, placed before the domain folder; at most 10 (§10.5) |
| `sub_folder` | string | ? | folder names separated by `/`, placed after the domain folder; at most 10 (§10.5) |

Checks the claim `attachment` / `create` (T3) and reads no record (T5); moves no bytes. **Output:** `ticket_id`, `upload_url`, `method` (`PUT`), `headers`, `size_bytes`, `expires_at`, `curl`, `next`. Never show `upload_url`, `headers` or `curl` to the user (P7). Steps: `references/attachments.md` §3.

### commit_attachment_upload / attachment_upload_status (`core-data.tool.md` section 4)

`args`: `{ "ticket_id": "<from request_attachment_upload>" }` (required). `commit_attachment_upload` starts §10.5 with the staged file and answers at once with `{ ticket, next }`; call it before `commit_by`, with no second approval (P3). `attachment_upload_status` returns the ticket: `state`, `filename`, `content_type`, `size_bytes`, then `expires_at` or `commit_by` while waiting, `received_bytes` or `sent_bytes` while running, and `result` (the §10.5 answer; `result.body.data.fileId` on success) or `error` when finished. Retrying and errors: `references/attachments.md` §5, §6.

### request_attachment_download (`core-data.tool.md` section 4) — changes no data

`args`: `domain` !, `coreRecordId` ! (from a `read`, P1), `fileId` ! (RFC 9562 UUID: the `fileId` of that record's `list_attachments` row). The server reads that record's attachments and refuses a file that isn't exactly one of them (`NOT_ATTACHED`, T2), then stages the file. **Output:** `ticket_id`, `download_url`, `method` (`GET`), `headers`, `filename` (the name in Pivotly), `content_type`, `size_bytes`, `sha256`, `expires_at`, `save_as` (always `pivotly-<file id>[.<extension>]`), `curl`, `next`. Steps: `references/attachments.md` §4.

## Shared mechanics

- **Naming is mixed, as the API is:** `write`/`read` `parameters` and record/`meta` fields are snake_case; transaction and attachment rows and list params are camelCase (`pageSize`, `sortModel`, `coreRecordId`, `fileId`); `delete_attachment` takes snake_case `file_id`, `core_record_id`; the transfer operations mix both (`coreRecordId`, `fileId` next to `size_bytes`, `ticket_id`, `parent_folder`). Attachment `domain` sits at `args.domain`, write/read `domain` at `args.parameters.domain`.
- **Envelope.** Success `{data, meta, status, error: false, message?, pagination?}`. Error `{data: null, meta: {traceId?, tx_id?…}, status, error: true, message, details?, error_code?}`. Claim denials (transactions, attachments) are `{"error": "…"}` only. Codes may be in `error_code`, `meta.code`, the whole `message`, or **embedded** in `message` as `EXCEPTION: err_code: <state>. err_msg: <code or text>. err_detail: <detail>`. HTTP 500 is common for business failures: never classify by status alone.
- **Filter grammar (`read`).** Keys = columns (case-insensitive), all ANDed. `null` → IS NULL; array → IN (an empty array fails on scalar and range columns); scalar → equals (a string with `*`/`?` is a wildcard pattern); object of operators `eq`, `neq` (scalar or `null`), `gt`, `gte`, `lt`, `lte` (scalar), `between` (exactly `[low, high]`, inclusive), `like` (string: `*`, `?`, also `%`, `_`; case-insensitive), `contains`/`contained_by` (JSON/array columns), `not_in` (non-empty array), `is_null`, `is_not_null` (boolean). The tool refuses any other operator key. Text compares case-insensitively. A filter on `is_deleted` or `deleted_at` turns off the automatic soft-delete exclusion.
- **Grid models (`list_transactions`, `list_attachments`).** `sortModel` and `filterModel` are given as the array or as its JSON text; the tool checks both against the same rules, sends a text unchanged and JSON-encodes an array (§5.2).
- **Related child writes (`data._expands`).** `{ "<alias>": [ {…child data} | { "_parameters": {…}, "_data": {…} } ] }`: always an object whose values are arrays of child writes, written out in full, wherever `_expands` appears; the tool refuses a reference or any other value there (P14, `core-data.tool.md` T7). Parent written first, then each child synchronously. Children **inherit every parent parameter** not overridden (including `operation`, `core_record_id`, `source_record_ref`): give each child its own `_parameters.operation` and never let it inherit a parent `core_record_id`. A child's `_parameters` takes only keys of the `write` `parameters` table, each a value or one whole `${parent:<path>}` reference; a whole reference with any other scope (`${root:…}` included) is refused (P14, `core-data.tool.md` T7); the same holds for grandchildren, an `_expands` inside a child's data. The child's `domain` defaults to the alias; a missing foreign key to the parent is filled from the published relationship. A failing child rolls back parent and children (`COMPOUND_FAILED`); a failing **parent** does not stop the children, which are kept if they succeed.
- **References `${scope:path}`.** The whole string must be the reference (`"PO-${parent:id}"` stays literal). `root` = the request `parameters` object, resolved only in the top-level values of a bundle element's data, never in its `_parameters` (P14). **Inside a nested bundle** (an element whose `_data` is an array), `${root:<key>}` in an inner element's data reads the **enclosing element's merged parameters**: the request parameters, that element's `_parameters` over them, and the `latency`, `bundle_id`, `bundle_seq` and `parent_tx_id` the platform sets for it, not the request parameters alone (P14); `parent` = the parent record as written, resolved in the top-level values of an `_expands` child's `_data` and `_parameters`. Nested values are not resolved. Missing → `null`.
- **Foreign keys** (attribute with `fk_config`): send the id (`"<fk attribute>": "<uuid>"`, not checked for existence), or the configured unique-lookup key, or the source-reference key. On no match the attribute's `resolution_policy` applies: `auto_create` (default; creates a placeholder target record), `strict` (fails `FK_STRICT_MISS`), `lookup_only`, `do_nothing`. Tell the user a write may create placeholder records in another domain.
- **Defaults on insert.** An absent attribute with `default_value` gets it (`literal` value or a generated `refkey`); `meta.domain_defaults.applied[]` reports it.
- **First-write-wins.** On update, `fww` attributes are dropped (warning) unless the request's `version_token` equals the stored token; `require_fww_lock: true` makes it a 409 instead.
- **Queued processing.** Pending writes run in background runs (up to 500 records / 240 s); when the queue empties the worker waits 10 s (`asynchronous`) or 60 s (`batch`). Background processing can be disabled per deployment (writes stay `pending`). No retries.

## Workflows

**Look up records.** Ask domain/system/tenant if unknown (suggest `system` `core` for direct use — an authoring default, not the platform's) → `read` with filters → summarise; for "how many", `count_mode` `exact` and `limit` 0 or small. Page with `offset` while `meta.has_more`.

**Add a record (insert).**
1. Resolve `domain`, `system`, `tenant_id` (multi-tenant), attribute values; if attribute names are unknown, `read` one record (limit 1) to see them, or ask.
2. ⚠️ Review card with `operation` `insert`, `latency` `synchronous` (authoring default) → Review card (render, then wait).
3. `write` → check `message` `inserted` and `meta.skipped` false; report `meta.core_record_id`. Offer: read back, attach a file.

**Change a record (update / upsert).**
1. Find the target: `read` with the key the user gave (e.g. `filters: {"customer_code": "C-1001"}`) → get `id`, current values (and `version_token` if versioned). Several matches → ask.
2. ⚠️ Review card showing old → new, target by `core_record_id` → Review card (render, then wait).
3. `write` → check `message` `updated` and no "first write wins columns dropped" / "skipping" text; report what changed.

**Bulk write (bundle, all-or-nothing).** Build up to 1000 elements (split larger sets into separate bundles, one card each) → ⚠️ Review card with the count and per-record rows → Review card (render, then wait) → `write` → `BUNDLE_COMPLETED: …` = all stored; `BUNDLE_FAILED` = none stored: `get_transaction` with `meta.tx_id` (or `list_transactions` filtered `parentTxId`) and report the failing element from `log`.

**Write a record with related children (`_expands`).** Build parent data + `_expands` with explicit child `_parameters.operation` → ⚠️ Review card listing the parent and each child, warning that children run even if the parent fails → Review card (render, then wait) → `write` → check for `COMPOUND_COMPLETED`.

**Soft delete a record.**
1. `read` to confirm the target and get its `id`; `list_attachments` for it (P1).
2. ⚠️⚠️ Review card: "Soft delete (can be restored)"; if attachments exist, warning "its {n} attachments are removed first, even if the delete fails" → Review card (render, then wait).
3. `write` `operation` `delete` → check `message` `deleted` (or `No operation: already deleted`). Offer undelete if it was a mistake.

**Restore a record (undelete).** Find the id (`read` with `include_deleted_records: true`) → ⚠️ Review card → Review card (render, then wait) → `write` `operation` `undelete` + `core_record_id` → `read` it back to confirm `is_deleted` false (the write response always shows `true`).

**Purge a record (permanent).** Never chained after a soft delete in one yes.
1. `read` (with `include_deleted_records: true`) to show exactly which record.
2. ⚠️⚠️ Review card: "Delete permanently", warning "cannot be undone; if hard delete is disabled for the domain the record is left soft-deleted"; button "Delete permanently ↗" → Review card (render, then wait). Use `operation` `purge` (authoring default over `delete` + `hard_delete`).
3. `write` with `confirm_irreversible: true` → `Purged base row …` = gone; `HARD_DELETE_NOT_ALLOWED…` = only soft-deleted; report which.

**Link a source reference.** Needs `core_record_id` + `source_record_ref` (not `""`, `"0"`, `null`), versioned domain → ⚠️ Review card → Review card (render, then wait) → `write` `operation` `link` → `link created` or `no operation same`.

**Queued write and follow-up.** Only when the user wants background processing: ⚠️ Review card says "Queued, runs in the background; can't be stopped here" → Review card (render, then wait) → `write` with `asynchronous` (or `batch`) → 202, keep `meta.tx_id` → `get_transaction` a few times, spaced out (the worker idles 10 s / 60 s between runs) until `status` `complete` → report `result`, and on `error` the `response` → `result.message`. Still `pending` after several checks: report and stop. **Never re-send a pending write** (no idempotency key; it would run twice).

**Why did a write fail / did it go through?** With a `tx_id`: `get_transaction`. Without: `list_transactions` with `filterModel` on `coreRecordId` or `domain` (+ `createdAt` `after`), sorted `createdAt` desc → read `status`, `result`, `response`.

**Attach a file or content to a record.** Follow `references/attachments.md` §3. Every upload goes through the transfer flow, content already in the conversation included (P2): the record from a `read` (P1), the upload card after `request_attachment_upload` (P3) → Review card (render, then wait).

**Download an attachment.** Follow `references/attachments.md` §4: the record from a `read` (P1), the `fileId` from its `list_attachments` row, then `request_attachment_download` (P4).

**Remove an attachment.** `read` the record (P1) → `list_attachments` → pick the row; use its `fileId` → ⚠️⚠️ Review card: warning "if this file is attached to other records it is removed from them too" → Review card (render, then wait) → `delete_attachment` → `list_attachments` again to verify it is gone.

## User phrasing → call

| User says | Call |
|---|---|
| "show me active customers" / "find order C-1001" | `read`, `filters` `{"status": "active"}` / `{"order_no": "C-1001"}` |
| "how many orders are open" | `read`, `filters`, `count_mode` `exact`, `limit` 0 → `meta.total_records` |
| "customers with their contacts" | `read`, `expands` `["contacts"]` or an object with `join.match` |
| "show deleted records too" / "history of this record" | `include_deleted_records: true` / `read_from` `archive` + `filters` `{"id": …}` |
| "add a customer" | ⚠️ `write` `insert` |
| "change the status of C-1001" | `read` → ⚠️ `write` `update` by `core_record_id` |
| "create or update these rows" / "sync this list" | ⚠️ `write` `upsert` (bundle for many) |
| "delete that record" | ⚠️⚠️ `write` `delete` |
| "bring it back" / "undo the delete" | ⚠️ `write` `undelete` |
| "remove it for good" / "hard delete" | ⚠️⚠️ `write` `purge` |
| "do it in the background" | ⚠️ `latency` `asynchronous` → `get_transaction` |
| "did my write go through" | `get_transaction` / `list_transactions` |
| "attach this file from my machine" / "attach this big video" | `read` → `request_attachment_upload` → ⚠️ upload card (`references/attachments.md` §3) |
| "attach the file I just added to the chat" | the attached file in the client's upload folder (P2) → same flow |
| "save this text / this report as an attachment" | write it to a workspace file first (P2) → same flow |
| "download the file on this record" / "give me that attachment" | `read` → `list_attachments` → `request_attachment_download` (`references/attachments.md` §4) |
| "is my upload done" | `attachment_upload_status` with the `ticket_id` (P5) |
| "the upload failed" | `references/attachments.md` §5, §6 (P12 first) |
| "what files are on this record" | `read` → `list_attachments` |
| "remove that attachment" | ⚠️⚠️ `delete_attachment` with `fileId` |
| "write this as user X" / "create it on behalf of …" | P14 refusal: no card, no call; the Pivotly Portal or an administrator |
| "skip the rules" / "override the transaction policy" / "bypass the rule set" | P14 refusal: no card, no call; the Pivotly Portal or an administrator |

## Pitfalls

- **The record id comes from a record read** (P1): the tool doesn't check the record before an upload link (`core-data.tool.md` T5), and §10.5 checks the domain and the record only after the file is stored and attached.
- **`fileId`, not `id`:** `delete_attachment`, `request_attachment_download` and §10.7 take the file id of a `list_attachments` row; its `id` is the attachment id (§10.6 Notes).
- **Names are unique per folder** (P11), not per record or per domain: a second live file with the same name in the same folder is refused with 500 (§10.5). Without folder fields, every record of the domain shares the domain's top-level folder.
- **Saving is not atomic** (P10): a 500 `Create attachment error:` leaves the file and its attachment in place.
- **A plain file name downloads reliably** (P13): §10.7 can't serve a name with a character outside tab, U+0020–U+007E and U+0080–U+00FF.
- **A transfer link works once**, and must be started before `expires_at` (`core-data.tool.md` S4).
- **In a sandbox client the shell isn't the user's computer** (P2): attached files are in `/mnt/user-data/uploads`, and downloads go to `/mnt/user-data/outputs` and then to the user through the client's file-sharing tool (P4). Never ask for a local path or folder there.
- **A command that can't reach the server** (curl exit 6, 7, 28 or 35) means no direct transfer in this conversation: give the Portal directions, never a new link (P12).
- **Gaps (not documented):** the tool has no `outputSchema` or `annotations` (shapes and side effects here come from the doc and the tool's description); no tool lists domains, their attributes or tenant ids (ask the user, or read a record to see attribute names); `parent_file_id`, `sequence_no` and `derivation_type` cannot be set on an upload; a record's cross-references and archived transactions are not available here.
- 201 is not "written": check `message` and `meta.skipped`. A queued write returns 202 even when it will fail.
- `update` is partial and replaces JSON attributes wholesale (no deep merge); a plain JSON string for a `json`/`jsonb` attribute fails on update.
- Unknown keys in `data` are silently ignored; columns the caller can't write are silently dropped.
- `delete` with `core_record_id` removes the record's attachments **before** the write, for every latency, kept even if the write fails. The doc does not say `undelete` restores them.
- `purge` on a domain without `hard_delete_allowed` soft-deletes, removes attachments, then fails 500.
- Foreign-key failures and `POLICY_BLOCKED` keep side effects (placeholder records, consumed reference-key numbers).
- **Nested `_parameters` take only §10.1's keys** (P14, `core-data.tool.md` T7): never `user_id` or `override_transaction_policy`, not even when the user asks; a T7 `invalid_input` is explained, never retried with the key moved.
- **No reference in a bundle element's `_parameters`** (P14): it isn't resolved there, so a typed key refuses it and a text key sends it as literal text; `${root:<key>}` goes in the element's data, `${parent:<path>}` only in an `_expands` item, whose `_parameters` refuses any other scope. `_expands` itself is always an object of arrays, never a reference.
- **Tool details** (`core-data.tool.md` T8): an upper-case max UUID (`FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF`) is refused in `write`'s UUID parameters, so write UUIDs as `read` returned them (lower-case nil and max are accepted); a `read` filter array and `not_in` may hold any JSON value (objects and arrays included, for JSON columns; `not_in` still needs at least one element); `max_expand_items` counts only the top-level `expands` list, never a nested one; `direct_write`, `enforce_unique` (`write`) and `hard_cap` (`read`) are accepted and not sent.
- Offset paging over equal sort values can repeat or skip rows (single sort column, no tie-breaker).
- Each expand returns at most 50 child records for the whole page.
- `list_transactions` ignores `tenantId` and shows every tenant's transactions.
- `return_record` works only with `synchronous`; unreadable → `data.record` null and `meta.return_record_unreadable` true.
