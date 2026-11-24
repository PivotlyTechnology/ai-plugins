---
name: manage-domain
description: Find, read, list, create, update, publish, inspect and permanently delete Pivotly domains (entity types such as Customer or Order, stored as domain config items whose cfg_data declares attributes, indexes, history and system access) through the MCP tool config-item_domain, checking every save with validate_schema first and checking every publish outcome. Use it whenever someone wants to model, change, publish or remove an entity, table or schema in Pivotly, even without saying domain, e.g. create a Customer domain with name and email, add a loyalty_tier attribute to customer, is this domain definition valid, publish the order domain, did the publish actually work, which domains are published, show the publication history for customer, delete the domain config item, drop the draft_orders domain and its data for good, Validation failed INVALID, IMMUTABLE_SLUG, PUBLISH_IN_FLIGHT.
category: core
---

```skill
category: core
```

# Manage Pivotly domains

`§` numbers cite the internal domain API reference (doc_revision 2026-11-11). That doc is not shipped with this skill; everything needed is here.

## Safety / confirmation policy

- **Reads run freely**: `get_by_slug`, `get`, `list`, `list_publications`, `list_successful_publications`, `get_publication`, `list_domain_publications`, `get_published_info`, `list_published`, and `validate_schema` (writes nothing).
- **Writes need an explicit yes for that exact call**: `create`, `update`, `publish` (⚠️); `soft_delete`, `delete_permanently` (⚠️⚠️, irreversible). One yes covers one call with the payload shown, never a chain. Never retry a failed write unasked.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `soft_delete` and `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **One stage, one gate. Never advance a stage unasked.** The stages are save (`create` / `update`) → `publish` → delete. "Create X" ends at create: report the saved item, then *offer* publish. "Create and publish X" said in one breath is still two gates: the publish card is shown only after the saved result is on screen.
- **Every create/update is checked with `validate_schema` first** (only if the live tool lists it), then shown as a Review card.
- **Every ⚠️ step renders the Review card with `show_widget`** (render, then wait). Markdown only when that tool is unavailable or the call fails.
- **A publish can return HTTP 200 and still have failed** (§9.1). Always check the outcome (Workflow C) before saying it is live.
- **`soft_delete` is not "disable".** It PERMANENTLY deletes the config item and leaves the published domain in place (§8.6). Never call it disable, deactivate or archive. To switch a domain off, `update` with `data.enabled: false`.
- Never put a value you had to guess into a payload; ask first, then show the card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_domain_customer`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Card content per operation**
| Operation | Title · subtitle | Summary | Proceed button |
|---|---|---|---|
| `create` | `name` · "New domain · {slug}" | one row per attribute | Create domain ↗ |
| `update` | `name` · "Update · version {n} → {n+1}" | attributes, changed rows marked "new" / "changed" | Update domain ↗ |
| `publish` | `name` · "Publish · saved version {n}" | the SAVED attributes (from a fresh read), not an earlier payload | Publish domain ↗ |
| `soft_delete` | `name` · "Delete config item · {slug} v{n}" | Setting / Value: id, slug, version, published yes/no | Delete config item ↗ |
| `delete_permanently` | domain · "Permanently delete domain and its data" | Setting / Value: published version, columns, publications, mode | Delete permanently ↗ |

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `text` / `text[]` | Text / List of text |
| `smallint`, `integer`, `bigint`, `numeric`, `decimal`, `real`, `double precision` | Number |
| `boolean` | Yes/No |
| `date` / `timestamp with time zone` | Date / Date & time |
| `jsonb` | JSON document |
| other `data_type` values | the value itself, e.g. `uuid`, `daterange` |
| `nullable: false` | required (§6.3) |
| `unique: true` | unique |
| `triggers_version_change: true` | new version on change (§6.3) |
| `masking.masked: true` | masked |
| `fk_config.target_domain: x` | links to x |
| `picklist.slug: p` | picklist p |
| `default_value` | default {value} / ref key {value} |
| `default_conflict_resolution.code` `lww` / `fww` | Last writer wins / First writer wins (§10.1 `fwwCols`) |
| `archive: true` + `archive_policy` | Change history on · up to {max_record_versions} versions · retention_days {n} |
| `track_versions: true` | Versions tracked |
| `xref_enabled: true` | Cross-references on |
| `multi_tenant: false` | Single tenant (can't be turned on after publish) |
| `dedupe_enabled: true` | Dedupe on |
| `enabled: false` | Switched off |
| `area: [codes]` | Functional areas {codes} |

**Icon:** domain → `ti-database` (Tabler outline). **Summary headers:** attributes → "Field" | "Type · options"; deletes → "Setting" | "Value".

**Warning line** (only when it applies): create/update of a one-way flag or a first publish → "After publish, the slug and attribute data types can't change"; `multi_tenant: false` → "Multi-tenant can't be turned on later"; `soft_delete` → "Permanent. The published domain and its records stay"; `delete_permanently` → "Permanent. Removes every record, history and publication of this domain".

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
    <i class="ti ti-database" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Type · options}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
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
  {repeat per group: Identity (slug, name, description, full_path, enabled, area), Behavior (conflict resolution, history, versions, cross-references, tenancy, dedupe), Indexes, System access, Other}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for schema[] (columns name, column_name, data_type, triggers_version_change, nullable, unique, other keys; "—" when unset), one for indexes[], one for system_access[]:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{…}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Example (new domain): `ti-database` · "Customer" · "New domain · customer"; header "Field" | "Type · options"; rows Customer name → "Text · required · new version on change", Email → "Text · unique · new version on change", Credit limit → "Number"; settings "Last writer wins · Change history on · up to 100 versions · retention_days 365 · Versions tracked"; warning "After publish, the slug and attribute data types can't change"; buttons "Create domain ↗", "Request changes ↗".

For ⚠️⚠️ steps the button names the risk. **Skill convention:** after the click, ask in chat for the slug (soft_delete) or domain name (delete_permanently) to be typed; call only when it matches exactly.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Field | Type · options |
> |---|---|
> | {Field label} | **{Plain type} · {flags}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} domain, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **domain** is a logical entity type (Customer, Order). It is a config item of `item_type` `domain`; its `cfg_data` declares attributes (`schema[]`), `indexes`, history (`archive`, `archive_policy`, `track_versions`) and `system_access` (§1).
- Lifecycle (§1): **author** (`create`, `update`; every save is validated, all-or-nothing) → **publish** (materializes the latest saved item as a managed record store, add-only, and records a publication) → **inspect** (`get_published_info`, `list_published`, publication reads) → **delete**.
- Two deletes, both permanent: `soft_delete` removes only the config item, the published domain stays (§8.6); `delete_permanently` removes the published domain, its records and history, its publication records and its config item (§10.3).
- Identity: config item `id` (UUID) and `slug`; the published domain is addressed by its name = the slug, lowercased (`domain`).
- Saving never publishes. Changes to a published domain take effect only after a new publish (§8.5).

## Prerequisites

- The Pivotly connector is connected and signed in. The tenant comes from the MCP request's `x-tenant-id` header; headers are never tool inputs.
- Permissions on object type `domain` (§3.2): `domain.view` (get, publication reads, get_published_info), `domain.list` (list, list_published), `domain.create`, `domain.edit` (update), `domain.delete` (soft_delete, delete_permanently), `domain.publish`. Domains have no `execute` action (the item's `access.can_execute` flag exists but no domain operation uses it).
- An item with `acl_required: true` also needs its own grants for the action. Changing `acl_required`, or `area` on a restricted item, needs `acl.manage` (§3.2).
- `data.area` holds functional-area **codes**, never `fa-` slugs. Get them from `config-item_functional-area` `list_published` (each area's `code`); when the user names an area by display name or `fa-` slug, look up its `code` there. Only published, active areas are accepted (`FA_NOT_PUBLISHED`).

## Tool: `config-item_domain`

Input: `{ operation, validate_schema_as?, args }`. Results are the raw API response envelope (§4): success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. Some refusals are not envelopes: permission denied `{"error":"Authorization failed. You don't have access to perform this action."}` (403). **Not documented:** how the tool marks a non-2xx (error result or plain envelope) and any `outputSchema`. Read `error`, `status`, `message`, `error_code`, `details` on every result before chaining. No `annotations`: side effects below come from the doc.

| Property | Type | Required | Notes |
|---|---|---|---|
| `operation` | enum | yes | `get_by_slug` · `get` · `list` · `create` · `update` · `soft_delete` · `publish` · `list_publications` · `list_successful_publications` · `get_publication` · `list_domain_publications` · `get_published_info` · `list_published` · `delete_permanently` · `validate_schema` |
| `validate_schema_as` | `create` \| `update` | with `validate_schema` only | Not allowed with any other operation |
| `args` | object | per operation | Omitted = `{}`; no extra keys allowed |

### Operations

| Operation | § | Side effect | `args` (! = required) | Key result fields |
|---|---|---|---|---|
| `get_by_slug` | 8.1 | read | `slug`! exact, case-sensitive | `data.id`, `version`, `slug`, `cfgData`, `enabled`, `area`, `aclRequired`, `access` |
| `get` | 8.2 | read | `id`! UUID | as above + `publish_status` (absent if this version never published) |
| `list` | 8.3 | read | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` | `data[]` items with `is_published`; `pagination` |
| `create` | 8.4 | ⚠️ writes | `data`!; `parameters`? (no `id`) | `data` saved row (snake_case), `meta.action` `insert`, `meta.id`, `version` 1 |
| `update` | 8.5 | ⚠️ writes | `id`!, `data`!; `parameters`? (`id` = `args.id`) | `data` saved row, `meta.action` `update` (or `insert`!), `meta.version` |
| `soft_delete` | 8.6 | ⚠️⚠️ deletes config item | `id`! (`data`/`parameters` ignored, not sent) | `data { id, item_type, slug, version }`, `meta.cleaned` |
| `publish` | 9.1 | ⚠️ go-live | `slug`! exact | `message`, `data.response.result`, `meta.pub_id`, `meta.create_result`, `meta.prune_result`, `meta["archive result"]` |
| `list_publications` | 9.2 | read | none | `data[]` publication records, every domain, unpaged |
| `list_successful_publications` | 9.3 | read | none | records whose `createResult` is exactly `success` |
| `get_publication` | 9.4 | read | `id`! publication id (`meta.pub_id` of publish) | one record |
| `list_domain_publications` | 9.5 | read | `domain`! exact stored lowercase name | records, highest `version` first; unknown → `[]` |
| `get_published_info` | 10.1 | read | `domain`! (trimmed, lowercased, `-` → `_`), `version`! positive integer | `data.domainInfoCache`, `data.domainSystemInfoCache[]` |
| `list_published` | 10.2 | read | `page`, `pageSize`, `search`, `activeOnly` | `data.domainInfoList[]`, `pagination` |
| `delete_permanently` | 10.3 | ⚠️⚠️ drops domain + data | `domain`! (trimmed, lowercased; `-` not converted) | `meta.deletion_mode`, `data` counts/names |
| `validate_schema` | — | read, writes nothing | `validate_schema_as`! + that operation's exact `args` | passed / rejected with issue paths |

### `args.data` for `create` / `update` (§6.1)

| Field | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string | ! | ! | `^[a-z](?:[a-z0-9_]*[a-z0-9])?$`, 1–50 chars, no `sys_` / `dvw_` / `dtm_` / `dtv_` prefix, unique across all config items, = `cfg_data.domain_table_name`. Update: the CURRENT slug (a new one renames only while unpublished) |
| `item_type` | string | ! | ! | exactly `domain` |
| `cfg_data` | object | ! | ! | COMPLETE object; update replaces the stored one as a whole |
| `name` | string ≤255 | omitted/`""` → slug | omitted keeps; `""` refused | |
| `description` | string ≤1000 or null | | `null`/`""` clears | |
| `full_path` | string ≤500 | omitted → slug | omitted keeps; blank → 409 | |
| `parent_item_id` | UUID | | | existence not checked; reads return `parentItemId` null |
| `enabled` | boolean / null | null → `true` | boolean only (null → 409) | |
| `area` | string[] | | omitted keeps, `[]` clears | functional-area **codes** |
| `acl_required` | boolean | `false` only | change needs `acl.manage` | |
| `id` | UUID | FORBIDDEN | optional, = `args.id` | |
| `version` | integer | ignored | ignored | no concurrency token; last write wins |

### `cfg_data` (§6.2–§6.6)

| Field | Req. | Rule |
|---|---|---|
| `domain_name_singular` | ! | non-empty string |
| `domain_table_name` | ! | exactly `slug` (`SLUG_TABLE_MATCH`) |
| `default_conflict_resolution` | ! | `{ code: lww \| fww }` |
| `schema` | ! | ≥1 attribute (below) |
| `archive` / `archive_policy` | | `archive: true` requires `archive_policy { max_record_versions?, retention_days? }` (whole numbers ≥0) |
| `track_versions` | | boolean; true → false impossible once published; must be true when `xref_enabled` is true |
| `xref_enabled` | | boolean; true → false impossible once published |
| `multi_tenant` | | boolean; false → true impossible once published |
| `dedupe_enabled` | | boolean; true → false impossible once published |
| `system_access` | | `[{ system_slug!, change_tracking?: { mode!: specific_columns, include_cols?, exclude_cols? } \| null }]`; cols must be `schema[]` `column_name`s; reduced to these keys at save |
| `indexes` | | `[{ columns!: [...], unique?, name? }]`; columns = `column_name`s or meta columns `id`, `tenant_id`, `is_deleted`, `created_at`, `modified_at`, `version`, `version_token`, `last_tx_id`; no two with the same ordered columns; `name` ≤50, `^[a-z0-9](?:[a-z0-9_]*[a-z0-9])?$` |
| `read_view_slug` | | data view slug or null; existence not checked |
| `area` | | stored only; NOT the item's functional areas (`data.area`) |
| `access_control` | | ignored, overwritten at every save (§6.8) |

**Attribute `schema[]` (§6.3–§6.4):** `name`!, `column_name`! (≤63; both `^(?!_)[A-Za-z0-9_]+$`, not reserved, no `sys_` / `_` / `p_` prefix; `name` unique case-insensitively), `data_type`! (one of `text`, `text[]`, `smallint`, `integer`, `bigint`, `serial`, `numeric`, `decimal`, `real`, `double precision`, `money`, `boolean`, `date`, `time`, `time with time zone`, `timestamp`, `timestamp with time zone`, `interval`, `uuid`, `jsonb`, `inet`, `cidr`, `macaddr`, `macaddr8`, `point`, `line`, `lseg`, `box`, `path`, `polygon`, `circle`, `int4range`, `int8range`, `numrange`, `tsrange`, `tstzrange`, `daterange`), `triggers_version_change`! (JSON boolean). Optional: `nullable` (default true; false = required), `unique`, `indexed`, `description`, `notes`, `conflict_resolution { code }`, `masking { masked!, mask_format? }`, `fk_config { target_domain (required at publish), target_attr (default id), alias (unique), required, resolution_policy: auto_create|strict|do_nothing|lookup_only, cardinality: N:1|1:1|N:M, navigable: child_to_parent|parent_to_children|bi_directional|none, source_ref_attr, unique_col_lookup, unique_col_lookup_target, notes }`, `json_doc` (only with `jsonb`), `default_value { source: literal|refkey, value }` (`refkey` needs `text`), `picklist { slug!, record_label_attribute?, parameters?: [{ name: ^p_…, value }] }`, `system_access` (array). Never `picklist_slug` / `picklist_parameters` / `picklist_source_type` (`LEGACY_FLAT_PICKLIST_TRIO`).

**Reserved names** (case-insensitive): `id`, `version`, `subversion`, `domain`, `superseded_by_id`, `is_deleted`, `deleted_at`, `version_token`, `last_tx_id`, `created_at`, `modified_at`, `created_by`, `modified_by`, `created_by_system`, `modified_by_system`, `tenant_id`, `core_record_id`, `core`, `source_record_ref`, `source_record_ct`, `has_attachment`, `updated_at`, `modified_by_source_record_ref`.

**Checked only at publish, not at save** (§6.10): `fk_config.target_domain` present; `fk_config` enum values; `nullable` / `unique` / `fk_config.required` readable as booleans; attribute `system_access` is an array.

### Errors → next action

| Error | Next action |
|---|---|
| 400 `INVALID`, `message` `Validation failed`, `details[] { path, code, detail, current?, proposed? }` (§6.9) | Fix per issue (mechanical yourself, user values by asking), validate again |
| 400 `22023` with `Code: FA_NOT_PUBLISHED` | Re-look-up codes in `config-item_functional-area` `list_published`; ask |
| 400 `22023` with `Code: IMMUTABLE_SLUG` | Published slug can't change; keep the slug |
| 400 `22023` "already exists with item_type" / 409 `23505` | Slug taken; ask for another, or update the existing item |
| 409 `23514` | Slug must start with a lowercase letter |
| 409 `23502` | Don't send `enabled: null` or blank `full_path` on update |
| 409 `CFG_ITEM_LOCKED` | Item locked by configuration transport; change it at its source. Stop |
| 403 `ACCESS_DENIED` / `PERMISSION_DENIED` / permission-denied body | Report the missing `domain.*` permission or grant. Stop |
| 404 `NOT_FOUND` | Wrong id/slug or not viewable; search with `list` |
| 500 `CFG_NOT_FOUND` on publish | No visible config item for that slug (a 500, not 404) |
| 409 `P0001` `VERSION_BACKFILL_REQUIRED` | An operator must run the version repair before publishing again. Stop |
| 500 `EXCEPTION in <step>. message: …`, `Create step failed` | Publish failed; fix the cause (often `fk_config`), update, publish again (separate gates) |
| 500 `Prune step failed` / `Archive step failed` | Materialized changes stay published; report it |
| `PUBLISH_IN_FLIGHT` (409), `FK_DEPENDENCY_EXISTS` (400, `meta.dependent_domains`) | See Workflow E |

## validate_schema

Read-only, writes nothing, no confirmation, crosses no stage. Runs the input checks of `create` or `update` on `args`.
- **Only if the live tool lists it**: check the tool's `operation` enum at run time. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip validation for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
- Call: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": <exact create args> }`. Send nothing else (no tool-level extras).
- **Passed** (result starts with `validation: passed`): show the Review card for the same `args`; it may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
- **Rejected** (issues listed with their path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (`domain_table_name` = `slug`, a missing `triggers_version_change` you can see the user meant, your own type mistakes). A fix that changes a user value or what they asked for (renaming their slug, changing a type, dropping an attribute) is shown and asked first. After 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the yes. Stored-state rules (slug uniqueness, area codes, publish-time immutables, permissions) are checked only when the write runs.

## Shared mechanics

- **Mixed name styles, reproduced as sent:** request `data` and `cfg_data` keys are snake_case; item reads (§8.1–§8.3) return camelCase item fields (`cfgData`, `fullPath`, `aclRequired`, `parentItemId`) with snake_case keys inside `cfgData`; save responses (§8.4, §8.5) return snake_case (`cfg_data`, `full_path`); publication records and published info are camelCase (`createResult`, `domainCfg`, `colsAll`); publish `meta` has a key with a space, `"archive result"`. List query args are camelCase (`pageSize`, `slugContains`, `activeOnly`, `fetchType`).
- **`list` (§5.1):** `fetchType` `paginated` (default) or `list` (all; page args ignored); `page` ≥0 zero-based; `pageSize` 1–100 (default 25); `slugContains` / `search` case-insensitive, `%` and `_` are wildcards. `sortModel: [{ field, sort: asc|desc }]`; `filterModel: { items: [{ field, operator, value? }], logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` or a bare items array. Fields: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Pass structured values; the tool JSON-encodes them. Invalid sort/filter is ignored silently by the API; a wrong-type filter value fails with 500.
- **`list_published` (§5.2):** no page args → full list; either page arg → the other defaults (`page` 0, `pageSize` 25). `search` is plain text on the domain name; `activeOnly` true leaves out domains whose config item has `enabled: false`. Includes platform `sys_` datasets.
- **Publication values (§7.9):** `status` `pending` → `processing` → `complete` (`complete` also for a failed publish); `createResult` / `pruneResult` / `archiveResult` ∈ `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `not_found`.
- **Publish-time defaults (§6.10):** absent `track_versions`, `xref_enabled`, `multi_tenant`, `dedupe_enabled` → `false`; `nullable` → true; `unique` → false; attribute `conflict_resolution.code` → the domain default. Authoring convention of this skill: always send these four flags explicitly so every read reports the same value (§14).

## Workflows

### A. Find and inspect (reads, no confirmation)
1. By slug → `get_by_slug`; by id → `get` (adds `publish_status`); browse → `list` (`search`, `is_published` per item).
2. Is it live and did the last publish work? → `list_domain_publications` with `domain` = slug: first record's `status`, `createResult`, `pruneResult`, `archiveResult`. `publish_status` / `is_published` say `complete` / true even for a failed publish (§14).
3. What is published → `list_published` (`search`), then `get_published_info` with `domain` and the published `version` (a wrong version answers 404 naming the available one). Show `colsAll`, `colTypes`, `notnullCols`, `uniqueCols`, flags.
4. One publication → `get_publication` with `meta.pub_id`; all → `list_publications`; only successful → `list_successful_publications`.

### B. Create a domain

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Gather: display name, slug (combined rule; propose one from the name, lowercase with underscores), attributes (name, `data_type`, required?, unique?), and the one-way flags (`multi_tenant`, `track_versions`, `xref_enabled`, `dedupe_enabled`), change history (`archive` + `archive_policy`). Conventions, shown on the card: `column_name` = `name`; `triggers_version_change: true`; `default_conflict_resolution.code` `lww`; the four flags `false` unless asked.
2. Functional areas the user named → `config-item_functional-area` `list_published`, use each area's `code`.
3. Check the slug is free: `get_by_slug` (404 = free). If a published domain of that name exists (`list_published` `search`), say the new item will be validated against it (§8.4).
4. Validate, only if the live tool lists `validate_schema` (otherwise step 5): `validate_schema_as: "create"` with the exact create args. Rejected → fix / ask, validate again (max 3 rounds). Passed → step 5.
5. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 4.
6. Call `create` with exactly that payload. Report `meta.id`, `slug`, `version` 1. On error: report, propose a fix, back to step 4. Never retry unasked.
7. **STOP.** Offer: Publish a domain (Workflow D). Don't publish unasked.

### C. Update a domain
1. Read fresh: `get_by_slug` (or `get`) → `id`, current `slug`, `version`, complete `cfgData`. Check publication state with `list_domain_publications`.
2. Build `args { id, data }`: `slug` = current slug, `item_type` `domain`, `cfg_data` = the complete stored `cfgData` with the change applied (every attribute, index and flag kept). Item fields you don't change can be omitted (kept).
3. Published domain: no `data_type` change on an existing `column_name`, no slug change, no true → false on `track_versions` / `xref_enabled` / `dedupe_enabled`, no false → true on `multi_tenant`. A published `serial` attribute makes every re-save fail (`TYPE_CHANGE_NOT_ALLOWED`, §14): report it, don't work around it.
4. Validate, only if the live tool lists `validate_schema` (otherwise step 5): `validate_schema_as: "update"` with the exact update args. Rejected → fix / ask, validate again (max 3). Passed → step 5.
5. ⚠️ Preview → Review card marking new and changed rows (render, then wait). Change requested → back to step 4.
6. Call `update`. Check `meta.action`: `update` = saved as `version` +1; `insert` = the id did not exist and a NEW domain was created (§8.5) — tell the user. Never retry unasked.
7. **STOP.** If the domain is published, say the change takes effect only after a publish, and offer Workflow D.

### D. Publish a domain
1. Read the saved item fresh (`get_by_slug`): `version`, `enabled`, `cfgData`. Check `list_domain_publications` for a publish still `pending` / `processing`.
2. Pre-check the publish-only rules (see "Checked only at publish"); fix through Workflow C first if any fails.
3. ⚠️ Review card of the SAVED version: attributes, flags, "add-only; slug and data types become fixed" (render, then wait).
4. Call `publish` with `args.slug`.
5. **Verify the outcome; a 200 is not enough:**
   - `message` = `Unhandled exception in domain publish process` → FAILED: report `data.response.error_code` and `data.response.error_message`. Its record stays `pending`, which later blocks `delete_permanently` (`PUBLISH_IN_FLIGHT`).
   - Otherwise `data.response.result` `success` or `warning` (then name which of `meta.create_result`, `meta.prune_result`, `meta["archive result"]` is `warning`, e.g. a dependent data view no longer matches).
   - Confirm with `get_publication` (`meta.pub_id`) or `list_domain_publications`: `status` `complete` and `createResult` `success` / `warning`. Ignore `data.pub_id`, `data.statuses`, `data.has_warnings` (always empty / false).
6. Report what is live (`version`, result). Errors: see the errors table; never retry unasked.

### E. Delete (⚠️⚠️, irreversible; one workflow per operation)
**E1. Delete the config item only (`soft_delete`, §8.6).**
1. `get` / `get_by_slug` → `id`, `slug`, `version`; check if published (`list_domain_publications` with `domain` = slug).
2. ⚠️⚠️ Review card: "Deletes the config item permanently. The published domain, its records, history and publication records stay; a new item with this slug is validated against the published configuration. To remove everything, use delete_permanently." (render, then wait). Then ask the user to type the slug.
3. Call `soft_delete` with `args.id` and `confirm_irreversible: true`. Report `data`. A repeat answers 404.

**E2. Permanently delete the domain and its data (`delete_permanently`, §10.3).**
1. Read state: `get_by_slug` (may 404 after E1), `list_published` / `get_published_info` (version, columns), `list_domain_publications` (any `pending` / `processing` → it will be refused).
2. ⚠️⚠️ Review card: what is removed (record store, history store and read views, cross-reference partitions, published information, per-system information, relationship information, every publication record, the config item), "cannot be undone, every record is lost" (render, then wait). Then ask the user to type the domain name.
3. Call `delete_permanently` with `args.domain` and `confirm_irreversible: true`. Report `meta.deletion_mode` (`unpublished_config_only` or `published_domain`) and `data` (`tables_dropped`, `views_dropped`, `partitions_dropped`, counts).
4. `FK_DEPENDENCY_EXISTS` → list `meta.dependent_domains`; those must stop referencing it first. `PUBLISH_IN_FLIGHT` → a publication is `pending` / `processing` (possibly a failed publish stuck at `pending`); this tool cannot clear it, report it. `CFG_ITEM_LOCKED` → stop.

## User phrasing → call

| User says | Call |
|---|---|
| show me the customer domain | `get_by_slug` `{ slug: "customer" }` |
| which domains do we have / find order domains | `list` `{ search: "order" }` |
| which domains are published / live | `list_published` (`activeOnly: true` for enabled only) |
| what columns does the published customer domain have | `list_published` → `get_published_info` `{ domain, version }` |
| did the publish work / publication history | `list_domain_publications` `{ domain: "customer" }` |
| is this definition valid / check before saving | `validate_schema` + `validate_schema_as` `create` or `update` |
| create a Customer domain with name and email | Workflow B |
| add loyalty_tier to customer / make email required | Workflow C |
| put it in the Sales area | `config-item_functional-area` `list_published` → code → Workflow C with `data.area` |
| publish the order domain | Workflow D |
| turn the domain off | Workflow C with `data.enabled: false` (not `soft_delete`) |
| delete the domain config but keep the data | Workflow E1 (`soft_delete`) |
| drop the domain and all its data | Workflow E2 (`delete_permanently`) |

## Pitfalls

- `update` is a full resubmission: always send the current `slug`, `item_type` and the complete `cfg_data`; a partial `cfg_data` erases the rest.
- `update` with an unknown id creates a new domain (200, `meta.action` `insert`). Always read the id first.
- A slug starting with a digit passes validation but fails when stored (409 `23514`). Use `^[a-z](?:[a-z0-9_]*[a-z0-9])?$`.
- Publishing an unknown slug is a 500 `CFG_NOT_FOUND`, not a 404.
- A prune or archive failure (500) leaves the materialize step's changes published.
- Publish item-level checks ignore tenant and app context; a grant held only there can pass the route check and still be refused (§14).
- An absent `archive` still builds the history store but `get_published_info` shows `archiveEnabled: false`; publication records show `xrefEnabled: true` when `xref_enabled` is absent. Send flags explicitly.
- `parentItemId` reads back as null even when stored.
- `get_published_info` / `list_published` timestamps are storage-format text, not ISO 8601.
- Doc vs tool spelling: REST path segments (`{id}`, `{slug}`, `{domain}`, `{version}`) are `args.id`, `args.slug`, `args.domain`, `args.version`; REST `sortModel` / `filterModel` are JSON text, the tool takes structures; REST `activeOnly` is text, the tool also takes a JSON boolean. The tool's UUID pattern on `data.id`, `data.parent_item_id` and `parameters.id` is lowercase-only (the doc says case-insensitive): send lowercase UUIDs.
