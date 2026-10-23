---
name: manage-domain
description: Find, read, list, create, update, disable (soft-delete), publish, inspect and permanently delete Pivotly domains (logical entity types such as Customer or Order, stored as config items whose cfg_data declares attributes, indexes, history and system access) through the Pivotly MCP tool config-item_domain, checking every save with validate_schema first. Use it whenever someone wants to model, change or remove an entity, table or schema in Pivotly, even without saying domain, e.g. create a Customer domain with name and email, add a loyalty_tier attribute to customer, is this domain definition valid, publish the order domain, did the publish actually work, which domains are published, show the publication history for customer, disable that domain, drop the draft_orders domain for good, Validation failed INVALID, IMMUTABLE_SLUG, PUBLISH_IN_FLIGHT.
category: core
---

```skill
category: core
```

# Manage Pivotly domains

`§` numbers cite the internal domain API reference (revision 2026-10-06). That document is **not shipped** with this plugin; everything needed to use the tool is in this skill.

## Safety / confirmation policy

These rules apply to every call in this skill. Each step below repeats the ones that apply to it.

- **Only the tool.** Work only through `config-item_domain`. Never call the Pivotly REST API directly, even if a path is mentioned below.
- **Reads are free.** `get_by_slug`, `get`, `list`, `list_publications`, `list_successful_publications`, `get_publication`, `list_domain_publications`, `get_published_info`, `list_published` and `validate_schema` need no confirmation. `validate_schema` writes nothing and crosses no stage.
- **One write, one confirmation.** `create`, `update`, `soft_delete`, `publish` ⚠️ and `delete_permanently` ⚠️⚠️ each need an explicit yes **for that call**. A yes never covers a second call, a retry, or a changed payload.
- **Every ⚠️ step renders the Review card with `show_widget`, then waits.** Markdown only when that tool is unavailable or the call fails (see "Review card"). Never call the tool before the reply.
- **Validate before the card.** Before the card for `create` or `update`, run `validate_schema` on exactly the `args` that will be sent, **only if the live tool lists `validate_schema`** in its `operation` enum. A pass never replaces the user's yes.
- **One stage, one gate. Never advance a stage unasked.** Saving (`create` / `update`) and going live (`publish`) are separate stages. "Create X" ends after create: report the saved result and *offer* to publish. Even "create and publish X" in one breath is **two** gates, because the user has not yet seen what they would publish. The publish card is shown only after the save result is on screen, and it shows the saved version, not the create payload.
- **Resolve gaps before the gate.** If any value is unknown (slug, attribute names, data types, flags, system slugs, picklist slugs, FK targets), ask for it first. A card never contains a `<placeholder>`, and a reply option never both answers a question and approves the write.
- **Never invent** slugs, ids, attribute or column names, `system_slug` values, picklist slugs, `read_view_slug` values or `fk_config.target_domain` values. Use what the user states or what a read returned. The platform does not check that systems, picklists, data views or FK targets exist (§6.4, §6.5, §6.9), so an invented one is accepted silently or fails later at publish.
- **Read before update.** Always `get` the id first (or `get_by_slug` to find it). `update` to an id that does not exist **silently creates a new domain** (§8.5). If the read returns 404, stop. Never update that id; offer `create` instead.
- **`delete_permanently` needs two confirmations.** The first is the card's button or a yes. The second is the user **typing the domain slug** in chat, exactly. Anything else (a "yes", a near match, a different case) cancels.
- **Never retry a failed write unchanged or unasked.** Show the error, explain it, fix the cause with the user, validate again, then show a new card and get a new yes.
- **No secrets.** Never ask for, print or pass hosts, tokens, tenant ids, app slugs or keys. The connection supplies identity and tenant. Request headers are not tool inputs.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile). Don't mention this call.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_domain_customer`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What the card shows, per step:**

| Step | Title · subtitle | Summary rows | Settings line / warning | Proceed button |
|---|---|---|---|---|
| `create` | `name` (or slug) · "New domain · {description}" | one row per attribute | the domain settings | "Create domain ↗" |
| `update` | `name` · "Update domain · version {n} → {n+1}" | one row per attribute; mark *added* / *changed* / **removed** | settings, and every flag that changes | "Update domain ↗" |
| `soft_delete` | `name` · "Disable domain · stays readable and publishable" | Setting / Value: slug, id, version | — | "Disable domain ↗" |
| `publish` | `name` · "Publish · version {n} as saved" | the **saved** attributes (from `get`) | what becomes permanent; warning for every column and data dropped | "Publish domain ↗" |
| `delete_permanently` | `name` · "Delete permanently · {deletion mode}" | Setting / Value: slug, mode, what is dropped | "Irreversible. No dry run exists." | "Delete permanently ↗" |

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names). A value not in this table is shown under its doc term, unchanged.

| Source value | Say |
|---|---|
| `text` | Text |
| `smallint` / `integer` / `bigint` / `numeric` / `decimal` / `real` / `double precision` | Number |
| `boolean` | Yes/No |
| `date` | Date |
| `timestamp` / `timestamp with time zone` | Date & time |
| any other `data_type` (`jsonb`, `uuid`, `text[]`, …) | the doc term, in `code` |
| `unique: true` | unique |
| `indexed: true` | indexed |
| `nullable: false` | not-null (recorded only) |
| `triggers_version_change: true` | new version on change |
| `masking.masked: true` | masked |
| `fk_config` | links to {`target_domain`} |
| `picklist` | picklist {`slug`} |
| `default_value` `literal` | default {value} |
| `default_value` `refkey` | reference key {value} |
| `default_conflict_resolution.code: lww` / `fww` | Last writer wins / First writer wins |
| `archive: true` + `archive_policy` | Change history on · {max_record_versions} versions · {retention_days} days |
| `archive: false` | Change history off |
| `track_versions: true` / `false` | Version tracking on / off |
| `xref_enabled: true` / `false` | Cross-reference on / off |
| `multi_tenant: true` / `false` | Per tenant / Not per tenant |
| `dedupe_enabled: true` / `false` | Dedupe on / off |

**Icon:** domain → `ti-database` (Tabler outline, never `-filled`).

**Summary column headers:** attributes → "Field" | "Type · options"; soft-delete, delete → "Setting" | "Value".

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per field). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
  {only after a validate_schema pass:}
  <p style="font-size:12px;color:var(--text-muted);margin:6px 0 0">Checked before saving · uniqueness, references and permissions are checked when it saves</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} domain ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity (slug, name, description, full_path, id, version), Behavior (conflict resolution, archive + policy, the four flags, area, read_view_slug), Indexes, Access (system_access), Other}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for schema[] (columns: name, column_name, data_type, triggers_version_change, unique, indexed, nullable, and any other key an attribute sets), one for indexes[], one for system_access[]:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Example of the visible part for a new domain: `ti-database` · "Customer" · "New domain · Customer master records"; header row "Field" | "Type · options"; rows customer_name → "Text · indexed · new version on change", email → "Text · unique · new version on change"; settings line "Last writer wins · Change history on · 100 versions · 365 days · Version tracking on · Cross-reference on · Not per tenant · Dedupe off"; buttons "Create domain ↗" and "Request changes ↗".

For `delete_permanently` the button reads "Delete permanently ↗"; the second confirmation (typing the slug) is asked in chat after the click, with no button for it.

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

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **domain** is a logical entity type (e.g. Customer, Order), stored as a **config item** with `item_type` `domain`. Its `cfg_data` declares the attributes (`schema[]`), indexes, history (`archive`), cross-reference (`xref_enabled`), versioning, tenancy, dedupe and system access.
- Lifecycle, in the doc's words (§1):
  1. **Author**: create, read, list, update and soft-delete the config item. Every save validates the whole definition and increments `version`. **Saving never touches storage.**
  2. **Publish**: materialise the current stored version: build or extend the table and views, reconcile indexes, **drop undeclared columns with their data**, refresh the published-domain cache. Each publish writes a **publication record**.
  3. **Inspect**: read the published-domain information cache.
  4. **Delete**: permanently delete a domain (storage, views, caches, publication records and the config item).
- **Soft-delete** (`soft_delete`) only disables the item (`enabled: false`). It stays listed, readable and publishable.
- Identity: config item `id` (UUID) for `get` / `update` / `soft_delete`; `slug` for `get_by_slug` / `publish`; the same slug passed as `domain` for publication, inspect and delete operations; publication `id` for `get_publication`.

## Prerequisites

- The Pivotly MCP connector is connected and authorised. The client may show the tool with a server prefix; use the name the client lists. The tool takes the tenant from the connection; you never pass it.
- The caller needs the permission for object type `domain`: `view` (reads by slug or id, publication reads, `get_published_info`), `list` (`list`, `list_published`), `create`, `change` (`update`), `delete` (`soft_delete`, `delete_permanently`), `publish`. `delete_permanently` also needs the platform-scoped `domains`/`delete` (§3.3).
- A 403 means the permission is missing. Tell the user which one. Do not retry.

## Tool: `config-item_domain`

Call shape: `{ "operation": <string, required>, "validate_schema_as": <"create" | "update">, "args": <object, optional, default {}> }`. `validate_schema_as` is allowed only with `validate_schema`, and required there. The result is the raw API response (Shared mechanics).

| `operation` | Purpose | Required `args` | Optional `args` | Side effects | § |
|---|---|---|---|---|---|
| `get_by_slug` | Read a domain by exact, case-sensitive slug | `slug` | — | read-only | 8.1 |
| `get` | Read a domain by id, with `publish_status` | `id` | — | read-only | 8.2 |
| `list` | List / search domain config items | — | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` | read-only | 8.3 |
| `create` | Save a new domain (not published) | `data` | `parameters` (`id` forbidden) | ⚠️ creates a config item | 8.4 |
| `update` | Full resubmission of a domain | `id`, `data` | `parameters` (`id` must equal `args.id`) | ⚠️ replaces `cfg_data`; unknown id **creates** | 8.5 |
| `soft_delete` | Disable a domain (`enabled: false`) | `id` | `data` (renames / replaces if sent), `parameters` (ignored) | ⚠️ modifies; not a delete | 8.6 |
| `publish` | Materialise the current stored version | `slug` | — | ⚠️ changes storage; can drop columns and data | 9.1 |
| `list_publications` | Every publication record of every domain | — | — | read-only; unbounded | 9.2 |
| `list_successful_publications` | Records whose `createResult` is `success` | — | — | read-only | 9.3 |
| `get_publication` | One publication record | `id` (publication id = `meta.pub_id`) | — | read-only | 9.4 |
| `list_domain_publications` | One domain's records, `version` descending | `domain` | — | read-only | 9.5 |
| `get_published_info` | Published-domain cache entry | `domain`, `version` | — | read-only | 10.1 |
| `list_published` | Currently published domains | — | `page`, `pageSize`, `search` | read-only | 10.2 |
| `delete_permanently` | Drop a domain irreversibly | `domain` | — | ⚠️⚠️ irreversible | 10.3 |
| `validate_schema` | Run the `create` or `update` checks on `args`; nothing is sent | `validate_schema_as` + that operation's `args` | — | read-only; writes nothing | — |

### `args` properties (mirrors the tool's `inputSchema`; unknown keys are rejected)

| Name | Type | Req. | Notes |
|---|---|---|---|
| `slug` | string | `get_by_slug`, `publish` | Exact, case-sensitive; non-empty. |
| `id` | string, UUID | `get`, `update`, `soft_delete`, `get_publication` | Config item id, or publication id for `get_publication`. |
| `domain` | string | `list_domain_publications`, `get_published_info`, `delete_permanently` | Domain slug; non-empty. |
| `version` | number | `get_published_info` | Integer ≥ 1. Must be the **currently published** version (from `list_published`). |
| `fetchType` | `"list"` \| `"paginated"` | `list` | Default `paginated`. `list` returns every match; `page` / `pageSize` are then not sent. |
| `page` | number | `list`, `list_published` | Integer ≥ 0, 0-based, default 0. |
| `pageSize` | number | `list`, `list_published` | Integer 1–100, default 25. `list_published` with neither `page` nor `pageSize` returns everything. |
| `slugContains` | string | `list` | Case-insensitive substring on slug; `%` and `_` are wildcards. |
| `search` | string | `list`, `list_published` | `list`: substring on name or slug. `list_published`: trimmed substring on the domain slug. |
| `sortModel` | array of `{ field, sort }` | `list` | `sort`: `asc` \| `desc`. Default `createdAt` descending. Structured, never a JSON string. |
| `filterModel` | object or bare items array | `list` | Shared mechanics → Filters. Structured, never a JSON string. |
| `parameters` | object `{ id? }` | `create`, `update`, `soft_delete` | `create`: `id` FORBIDDEN. `update`: `id` must equal `args.id`. `soft_delete`: ignored. |
| `data` | object | `create`, `update` (required); `soft_delete` (optional) | Below. |

### `args.data` (config item envelope, §6.1, §8.4–§8.6; unknown keys such as `is_deleted` are rejected)

| Field | Type | Req. | Rule |
|---|---|---|---|
| `slug` | string | ! | 1–50 chars, `^[a-z0-9](?:[a-z0-9_]*[a-z0-9])?$` and starting with a letter (lowercase letters, digits, `_`; no dashes; no trailing `_`). Must not start with `sys_`, `dvw_`, `dtm_`, `dtv_`. Unique across **all** config items. `update`: send the CURRENT slug (rename only while never published). `soft_delete`: if sent, renames. |
| `item_type` | string | ! | Exactly `domain`. Cannot change. |
| `cfg_data` | object | ! | The COMPLETE definition (below). `update` replaces the stored one wholesale. `soft_delete`: if sent, replaces it. |
| `name` | string ≤ 255 | ? | `create`: empty/omitted → the slug. `update` / `soft_delete`: not blank; `null` rejected. |
| `description` | string ≤ 1000 or null | ? | `update`: `null` / blank clears it. |
| `full_path` | string ≤ 500 | ? | `create`: empty/omitted → the slug. `update` / `soft_delete`: not blank (blank → 500 `23502`). |
| `parent_item_id` | string (UUID) | ? | Existence not checked. Cannot be cleared. |
| `enabled` | boolean or null | ? | `create`: null → `true`. `update`: boolean only. An item disabled by `soft_delete` stays disabled unless `true` is sent. `soft_delete`: ignored. |
| `version` | integer > 0 | ? | IGNORED (server-managed); never sent. Do not send. |
| `id` | string (UUID) | ? | `create`: FORBIDDEN. `update`: optional, must equal `args.id`. |

### `cfg_data` top level (§6.2; keys not listed are stored as sent)

| Key | Type | Req. | Rule / publish behaviour |
|---|---|---|---|
| `domain_name_singular` | string | ! | Display name (`REQUIRED`, `TYPE`). |
| `domain_table_name` | string | ! | Must equal `slug` exactly (`SLUG_TABLE_MATCH`). |
| `default_conflict_resolution` | `{ code }` | ! | `code` `lww` (last writer wins) or `fww` (first writer wins). |
| `schema` | array, ≥ 1 | ! | Attributes (next table). Removing one drops its column and data at the next publish. |
| `area` | string or string[] | ? | Free-form tag. |
| `read_view_slug` | string or null | ? | `^[a-z][a-z0-9_-]{0,127}$`. Data view existence not checked. |
| `archive` | boolean | ? | History table. **Send explicitly**: omitted, publish still builds history but the cache reports `archiveEnabled: false`, and a later delete leaves the history table behind. |
| `archive_policy` | object | when `archive` true | `max_record_versions`, `retention_days`: whole numbers ≥ 0. Missing with `archive: true` → `ARCHIVE_POLICY_REQUIRED`. |
| `track_versions` | boolean | ? | Adds `version`, `subversion`, `version_token`. Once published `true`, cannot be set `false`. |
| `xref_enabled` | boolean | ? | Needs `track_versions: true` (`XREF_REQUIRES_TRACK`). Once published `true`, cannot be set `false`. |
| `multi_tenant` | boolean | ? | Adds `tenant_id`; unique indexes become per tenant. Once published `false`, cannot be set `true`. `true` → `false` drops `tenant_id` at publish. |
| `dedupe_enabled` | boolean | ? | Adds `superseded_by_id`. Once published `true`, cannot be set `false`. |
| `system_access` | array of `{ system_slug, change_tracking? }` | ? | `system_slug` required, existence not checked. `change_tracking`: `{ mode: "specific_columns", include_cols?, exclude_cols? }`; each col must be a `schema[].column_name`. No other keys. |
| `indexes` | array of `{ columns, unique?, name? }` | ? | `columns` non-empty; each a `schema[].column_name` or one of `id`, `tenant_id`, `is_deleted`, `created_at`, `modified_at`, `version`, `version_token`, `last_tx_id`. Two indexes may not have the same ordered `columns`. `unique` on a single-column index: a boolean, or a string the platform reads as one (`true`/`false`, `yes`/`no`, `on`/`off`, `1`/`0`, or a prefix such as `t`, `f`); prefer a JSON boolean. `name` ≤ 50, `^[a-z0-9](?:[a-z0-9_]*[a-z0-9])?$`, ignored at publish. |
| `access_control` | — | — | IGNORED: overwritten at save with `model: "all_systems"`; never sent. Do not send. |
| `contact` | `{ name? }` | ? | Not validated. |

The four flags `track_versions`, `xref_enabled`, `multi_tenant`, `dedupe_enabled`: an omitted flag counts as `false` at publish and **drops** its platform columns and data. Always send all four explicitly.

### `cfg_data.schema[]` attribute (§6.3; other keys are rejected)

| Key | Type | Req. | Rule |
|---|---|---|---|
| `name` | string | ! | `^(?!_)[A-Za-z0-9_]+$`; unique (case-insensitive); not a reserved name; not starting `sys_`, `p_`, `_`. |
| `column_name` | string ≤ 63 | ! | Same pattern and reserved rules; lower-cased at publish. **Uniqueness is checked only at publish** (duplicate fails the publish). |
| `data_type` | enum | ! | `text`, `text[]`, `smallint`, `integer`, `bigint`, `serial`, `numeric`, `decimal`, `real`, `double precision`, `money`, `boolean`, `date`, `time`, `time with time zone`, `timestamp`, `timestamp with time zone`, `interval`, `uuid`, `jsonb`, `inet`, `cidr`, `macaddr`, `macaddr8`, `point`, `line`, `lseg`, `box`, `path`, `polygon`, `circle`, `int4range`, `int8range`, `numrange`, `tsrange`, `tstzrange`, `daterange`. Cannot change once published. **Never use `serial`** (use `integer`). |
| `triggers_version_change` | boolean | ! | Whether a change to this attribute counts as a version change. |
| `nullable` | boolean | ? | Recorded only; no NOT NULL is created. |
| `unique` | boolean | ? | Unique index over non-deleted rows (text compared case-insensitively). |
| `indexed` | boolean | ? | Plain index. |
| `description`, `notes` | string | ? | Not validated. |
| `conflict_resolution` | `{ code? }` | ? | `lww` \| `fww`. |
| `masking` | `{ masked, mask_format? }` | ? | `masked` boolean required. `mask_format` text with `${<column>}` is evaluated at publish. |
| `fk_config` | object | ? | Relationship. Only these keys: `target_domain` (required at publish), `target_attr` (default `id`), `alias`, `required`, `resolution_policy` (`auto_create` default \| `strict` \| `do_nothing` \| `lookup_only`), `cardinality` (`N:1` default \| `1:1` \| `N:M`), `navigable` (`child_to_parent` \| `parent_to_children` \| `bi_directional` default \| `none`), `source_ref_attr`, `unique_col_lookup`, `unique_col_lookup_target`, `notes`. Values are not checked at save; bad ones fail publish. Two attributes may not share an alias (alias, else `target_domain`): `DUPLICATE_ALIAS`. |
| `json_doc` | object | ? | Only when `data_type` is `jsonb`. |
| `default_value` | `{ source, value }` or null | ? | `source`: `literal` (the `value` key must be present) \| `refkey` (`value` = a non-blank reference-key generator slug; attribute must be `text`). |
| `picklist` | `{ slug, record_label_attribute?, parameters? }` or null | ? | `slug` `^[a-z][a-z0-9_-]{0,127}$`, existence not checked. `parameters[]`: `{ name: ^p_[a-z][a-z0-9_]*$, value: non-empty string or ${...} }`, overrides only. |

`picklist_slug`, `picklist_parameters` and `picklist_source_type` on an attribute are rejected (`LEGACY_FLAT_PICKLIST_TRIO`); use `picklist`.

Reserved attribute names (case-insensitive): `id`, `version`, `subversion`, `domain`, `superseded_by_id`, `is_deleted`, `deleted_at`, `version_token`, `last_tx_id`, `created_at`, `modified_at`, `created_by`, `modified_by`, `created_by_system`, `modified_by_system`, `tenant_id`, `core_record_id`, `core`, `source_record_ref`, `source_record_ct`, `has_attachment`, `updated_at`, `modified_by_source_record_ref`.

## Reads

**`get_by_slug`** (`args.slug`) and **`get`** (`args.id`). Output `data` (camelCase): `id`, `itemType`, `isDeleted` (stays `false`), `version`, `enabled`, `parentItemId` (**always `null` on reads**), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData` (stored `cfg_data` incl. injected `access_control`), `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. `get` re-orders `cfgData` keys and adds **`publish_status`** only when a publication record exists for this exact `version` (`pending` \| `processing` \| `complete`). `complete` means finished, **not** succeeded.
- Errors: 404 `domain with slug "<slug>" not found` (also when the slug belongs to another item type). 404 `Config item not found`, 404 `Config item type mismatch: expected domain, got <actual type>`. On 404, ask the user. Never guess another slug.

**`list`**. `data[]` rows: `id`, `itemType`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `modifiedAt`, `modifiedBy`, `parentItemId`, **`is_published`** (a `complete` publication exists for this version, even a failed one). Includes disabled domains. `pagination` `{ page, page_size, total_records }`. Filtering on `parentItemId`, or a value of the wrong type, gives 500 `Failed to fetch config items`.

```json
{
  "operation": "list",
  "args": {
    "search": "cust",
    "pageSize": 25,
    "sortModel": [
      { "field": "slug", "sort": "asc" }
    ]
  }
}
```

**Publication reads.** `list_domain_publications` (`args.domain`) is the one to use; it is empty, not 404, when none exist. `get_publication` (`args.id` = `meta.pub_id`): 404 `Domain publication not found`. `list_publications` is unbounded; prefer the per-domain read. `list_successful_publications` counts `createResult: success` only. Record fields that matter: `id`, `domain`, `version`, `enabled`, `domainCfg` (published snapshot), `status`, `publishPhase`, `createResult`, `createMessage`, `pruneResult`, `pruneMessage`, `archiveResult`, `archiveMessage`, `archiveEnabled`, `xrefEnabled`, `createdAt`.
- Values: `status` `pending` \| `processing` \| `complete`. `publishPhase` `pending_create` \| `create` \| `pending_prune` \| `prune` \| `pending_archive_update` \| `complete`. Results `not_set` \| `success` \| `error`.

**`get_published_info`** (`args.domain`, `args.version`) and **`list_published`** (`data.domainInfoList[]`, ordered by `domain`). Fields: `domain`, `version`, `enabled`, `domainCfg`, `colsAll`, `colTypes`, `notnullCols`, `tvcCols`, `fwwCols`, `uniqueCols`, `fkResolverCfg`, `fkResolverCols`, `archiveEnabled`, `archiveMaxRecordVersions`, `archiveRetentionDays`, `xrefEnabled`, `trackVersions`, `multiTenant`, `dedupeEnabled`, `metaDataCols`, `accessControlModel`. `get_published_info` also returns `data.domainSystemInfoCache` (empty for domains saved through this API).
- `list_published` may include platform system datasets that are not domain config items.
- Errors: 404 `Domain not found in cache: <domain>` (never published, or deleted). 404 `Domain found in cache but version <version> not found. Available: <published version>`: retry once with the "Available" version (a read, so allowed).

## `validate_schema` (read-only; writes nothing)

Runs exactly the input checks of `create` or `update` on the `args` that operation would be sent. No API call, no stage crossed, no confirmation.

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is not there, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the card. Never report that as a payload problem.
- Input: `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args of that operation> }`.
- **Passed:** the result text starts with `validation: passed`, followed by `{ valid: true, validated_as, checked, wrote: false, not_checked }`. `not_checked` says what is checked only when the write runs: uniqueness, references to other items, publish-time rules and permissions.
- **Rejected:** an `isError` result `invalid_input: invalid input: …` listing each issue with its path, e.g. `args.data.cfg_data.domain_table_name: operation "create": args.data.cfg_data.domain_table_name: SLUG_TABLE_MATCH: …`. The same issue codes as a save (Shared mechanics).
- A pass never replaces the user's yes, and the write can still fail on stored-state rules (slug taken, `IMMUTABLE_*`, `TYPE_CHANGE_NOT_ALLOWED`) or permissions.

```json
{
  "operation": "validate_schema",
  "validate_schema_as": "create",
  "args": { "data": { "slug": "customer", "item_type": "domain", "cfg_data": { "...": "the full cfg_data" } } }
}
```

## Writes

### `create` ⚠️ (validate, then the card; saves only, never publishes)

Required in `data`: `slug`, `item_type: "domain"`, `cfg_data` with `domain_name_singular`, `domain_table_name` (= slug), `default_conflict_resolution.code`, and a non-empty `schema` whose entries all have `name`, `column_name`, `data_type`, `triggers_version_change`. No `id` anywhere.
- **Authoring convention (this skill's choice, not a platform default):** always send `archive` (with `archive_policy` when `true`) and all four flags explicitly. Ask the user for their values. If they have no preference, propose `track_versions: true`, `xref_enabled: true`, `multi_tenant: false`, `dedupe_enabled: false`, `archive: true` with an `archive_policy` they confirm. Label these as suggestions on the card.
- Output (snake_case): `data.id`, `data.version` (`1`), `data.slug`, `data.cfg_data`, `meta` `{ action: "insert", id, slug, version, item_type }`. Keep `data.id`.
- Not idempotent. A repeat with the same slug fails `23505`.

```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "customer",
      "item_type": "domain",
      "name": "Customer",
      "description": "Customer master records",
      "cfg_data": {
        "domain_name_singular": "Customer",
        "domain_table_name": "customer",
        "default_conflict_resolution": { "code": "lww" },
        "archive": true,
        "archive_policy": {
          "max_record_versions": 100,
          "retention_days": 365
        },
        "track_versions": true,
        "xref_enabled": true,
        "multi_tenant": false,
        "dedupe_enabled": false,
        "schema": [
          {
            "name": "customer_name",
            "column_name": "customer_name",
            "data_type": "text",
            "indexed": true,
            "triggers_version_change": true
          },
          {
            "name": "email",
            "column_name": "email",
            "data_type": "text",
            "unique": true,
            "triggers_version_change": true
          }
        ]
      }
    }
  }
}
```

### `update` ⚠️ (read the id first; validate, then the card; full resubmission)

- `args.id` + `args.data` with the CURRENT `slug`, `item_type: "domain"` and the **complete** `cfg_data`. It replaces the stored one wholesale: an omitted key is removed, and an omitted attribute **loses its column and data at the next publish**.
- Build `cfg_data` from the `cfgData` of the read, change only what the user asked, and drop `access_control`. Map envelope fields back by name: read `fullPath` → send `full_path`. Omit `parent_item_id`: reads always show `null`, and omitted keeps the stored value.
- Send all four flags explicitly. For a published domain, their published values are `trackVersions`, `xrefEnabled`, `multiTenant`, `dedupeEnabled` from `get_published_info`. Sending those keeps storage as is. Show them on the card and point out any change.
- Optional fields omitted keep their stored values. Send `"enabled": true` only if the user wants a disabled domain re-enabled.
- On the card, mark attributes added, changed and **removed** compared with the read.
- Output: like create, with `meta.action` `update`. **`meta.action: "insert"` means the id was unknown and a new domain was created.** Report it at once.
- No concurrency check (last write wins). Saving does not publish. Offer "Publish a domain".

### `soft_delete` ⚠️ (the card; disables, does not delete)

`args.id` only. Do not send `data` unless the user wants to rename or replace `cfg_data`, which it would do exactly like an update. Sets `enabled: false`, `version` +1. The item stays readable, listed and **publishable**, and storage is untouched. A stored `cfg_data` that fails today's validator makes it fail with `INVALID`. Undo: `update` with `"enabled": true`.

### `publish` ⚠️ (its own card, after the save result is on screen)

`args.slug`. Publishes the **current stored version** as-is (no re-validation, no version check, `enabled` ignored). It runs synchronously. Steps: create (add-only), prune (**drops undeclared columns with their data**), archive.
- Output that matters: `meta.pub_id` (= `data.response.meta.pub_id`), `data.response.result`, `data.response.error_code`, `data.response.message`, `meta.create_result`, `meta.prune_result`, `meta["archive result"]` (the key has a space). `data.pub_id`, `data.statuses` and `data.has_warnings` carry no information.
- **A 200 is not proof of success**, and the tool does not flag it as an error.
  - Success: `data.response.result` is `"success"` AND `data.response.error_code` is `null`.
  - Create step failed: still 200, `data.response` has **no `result` key**. The reason is in the newest record's `createMessage` (`Create failed. err_msg: EXCEPTION in <step>. message: <reason>`).
  - Unhandled failure: 200 with `message` `Unhandled exception in domain publish process` and a non-null `error_code`. Everything is rolled back, and the record stays `pending`. That blocks `delete_permanently` (409) and no operation resets it.
  - 500 `Prune step failed` / `Archive step failed` (`meta.pub_id` present): earlier steps stay committed. Read the record's `pruneMessage` / `archiveMessage`.
  - 500 with `error_code` `CFG_NOT_FOUND`: no domain with that slug.
- Each call adds a publication record. Republishing an unchanged definition is safe.

### `delete_permanently` ⚠️⚠️ (irreversible; the card, then the typed slug)

`args.domain`. Mode chosen by the platform (`meta.deletion_mode`):
- `unpublished_config_only` (never published): hard-deletes the config item. No storage is dropped. Old failed publication records remain.
- `published_domain`: drops the read view and base table, the history table if `archiveEnabled` was `true`, xref partitions if `xrefEnabled` was `true`, then caches, **all publication records** and the config item. **Anything built on its views, such as a published data view, is dropped too, without warning.**
- Output: `data.tables_dropped`, `data.views_dropped`, `data.partitions_dropped`, `data.cache_rows_deleted`, `data.config_items_deleted`, `meta.domain`, `meta.deletion_mode`.
- Errors (code in `details.error_code`, no top-level `error_code`): 409 `PUBLISH_IN_FLIGHT` (a record is `pending`/`processing`; it cannot be deleted through this tool). 400 `FK_DEPENDENCY_EXISTS` with `meta.dependent_domains` (delete or re-point the dependents first; a self-reference counts). 403 `PERMISSION_DENIED` (needs `domains`/`delete`). 400 `MISSING_DOMAIN`. 404 `Domain "<domain>" not found`. The 400 `<internal function name> failed` error is rolled back. Not idempotent: a repeat gives 404.

## Shared mechanics

- **Result text.** Every call that reaches Pivotly returns one text block: `upstream_status: <HTTP status>`, then the response body (JSON pretty-printed), nothing dropped. The result is `isError` when the status is not 2xx or the envelope has `error: true`. Still check `data.response` on `publish` (a failed publish can be a plain 200).
- **Refused before sending.** Input that breaks a rule the tool knows comes back `isError` as `invalid_input: invalid input: <path>: <message>; …` and nothing is sent. Fix the input; it is not a platform failure. `downstream call failed: <class> (request <id>)` means the call never got an answer (connection, sign-in, tenant): report it, don't change the payload.
- **Envelope.** Success: `{ data, meta, status, error: false, message?, pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. A 403 permission denial is `{ "error": "Authorization failed. You don't have access to perform this action." }`.
- **Branch on `error_code`, not HTTP status.** Every save-time rejection is HTTP 500 with `error_code`:
  - `INVALID`: message `Validation failed`. `details[]` lists **all** issues `{ path, code, detail, severity, remediation, current?, proposed? }`. Show each `path` + `code` + `detail`.
  - `23505`: slug already used. On create, the message gives the existing id; the user may want `update` instead.
  - `22023`: slug used by another item type, item type conflict, `Missing required field: slug`, or `... Code: IMMUTABLE_SLUG` (rename of a published domain).
  - `23502`: `enabled` null or blank `full_path` on update.
  - `23514`: slug starts with a digit.
  - `22P02`: a single-column `indexes[].unique` string that is not a boolean spelling.
- **400** = request shape. `details[]` is `{ field, message, code }`. Messages include `ID should not be provided for creation. Use PATCH for updates.`, `ID mismatch between URL and body.` and `Item type mismatch: URL specifies "domain" but body specifies "<item_type>".`
- **Key styles are mixed. Copy them as shown, never convert.** Reads use camelCase (`cfgData`, `fullPath`, `isDeleted`) with ISO-8601 times, plus snake_case `publish_status` / `is_published`. Save responses and all request fields use snake_case (`cfg_data`, `full_path`) with offset timestamps. `cfg_data` contents are snake_case everywhere. List args are camelCase (`fetchType`, `pageSize`, `slugContains`, `sortModel`, `filterModel`). Published-info timestamps are database-format text. The publish `meta["archive result"]` key contains a space.
- **Filters** (`list`). `filterModel`: `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` (logic operators `and` default \| `or`), or a bare items array. Item `{ field, operator, value? }`.
  - `field` (and `sortModel[].field`): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.
  - `operator`: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value); `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore` (non-null value); `isAnyOf` (non-empty array); `isEmpty`, `isNotEmpty` (value ignored).
  - The platform silently ignores a sort or filter that doesn't fit this shape, so the tool rejects it instead: fix it rather than dropping it.
  - `quickFilterValues` match name, slug, description or fullPath.

## Workflows

### Find or inspect a domain (read-only)
1. `get_by_slug` `{ slug }`, or `list` `{ search: "<text>" }` when the slug is unsure. 2. Show name, slug, version, enabled, attributes in plain words. 3. Published state: `list_published` `{ search: "<slug>" }` → `version`; details with `get_published_info` `{ domain, version }`; history with `list_domain_publications` `{ domain }`.

**Create a domain** (stage: author)
1. Collect the slug, display name, attributes (`name`, `column_name`, `data_type`, `triggers_version_change`, plus any unique / indexed / FK / picklist / default), conflict resolution, `archive` + policy, and the four flags. Ask for anything missing. Never invent FK targets, picklist slugs or system slugs.
2. Build the final `args` for `create`. Check what the tool can't: unique `column_name`s, no `serial`.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args.
   Rejected → fix mechanical issues yourself (`domain_table_name` = slug, `item_type` `domain`, your own type or format mistakes); a fix that changes a value the user gave or what they asked for (renaming their slug or an attribute, changing a type, dropping an attribute): show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report `id`, `version`, `slug`. **Stop here.** Offer: "Publish a domain". Do not publish on the create yes.

**Update a domain** (stage: author)
1. `get` the id (resolve it with `get_by_slug` if the user gave a slug). On 404, stop and offer create instead. **Never update an unread id.**
2. If published (`list_published` with `search`, then `get_published_info`), note the published flags, attribute types and slug. These cannot change in the forbidden directions.
3. Build the complete `args` (`id` + `data`) from the read + the requested change. List added, changed and removed attributes, and warn that removed ones lose their data at the next publish.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 4.
6. Call `update` with exactly that payload. Check `meta.action` is `update`, not `insert`. On error: report, propose a fix, back to step 4. Never retry unasked.
7. Report the new `version`. **Stop.** Offer: "Publish a domain".

**Publish a domain** (stage: go-live; its own gate)
1. `get` the domain to show the version that will be published. If it is already published, also read `get_published_info` (or the newest successful record from `list_domain_publications`) and compare.
2. Work out what becomes permanent or destructive:
   - storage is built or extended from this version;
   - columns in `colsAll` that are no longer in `schema[].column_name` are **dropped with their data**;
   - platform columns of any flag now `false` or omitted are dropped (e.g. `tenant_id` if `multi_tenant` goes `false`);
   - after publish, the slug cannot be renamed and attribute `data_type`s cannot change; `track_versions` / `xref_enabled` / `dedupe_enabled` `true` cannot go back to `false`; `multi_tenant` `false` cannot become `true`;
   - existing rows that violate a new unique index fail the create step.
3. ⚠️ Preview this publish from the saved version (step 1–2), never the create payload → Review card (render, then wait). On the yes, call `publish` with `args.slug`.
4. **Verify.** Check `data.response.result` / `error_code`, then `list_domain_publications`. Report the newest record for that `version`: `status`, `createResult`, `pruneResult`, `archiveResult` and any `*Message`. Say "published" only if all three results are `success`.

**Diagnose a failed publish.** `list_domain_publications` → newest record → explain `createMessage` / `pruneMessage` / `archiveMessage`. Typical causes: missing `fk_config.target_domain`, bad `cardinality` / `resolution_policy` / `navigable`, duplicate `column_name`, non-boolean `nullable`/`unique`/`indexed` strings, rows violating a new unique index, `Could not obtain lock ... within 2 seconds`. A lock-wait failure points to no definition error: offer a re-publish (new card). For the others, fix the definition via "Update a domain" first. A record stuck `pending`/`processing` cannot be reset through this tool. Tell the user to raise it with the platform team.

**Disable a domain.** `get` → ⚠️ Preview "this only disables it; it stays readable and publishable" → Review card (render, then wait). On the yes, `soft_delete` with `args.id` → report `enabled: false`, new `version`.

**Delete a domain permanently** (stage: teardown) ⚠️⚠️
1. `get_by_slug` for the exact slug and id. `list_published` with `search` to see whether it is published. `list_domain_publications` to check for `pending`/`processing` records (if any, stop: it would 409).
2. Impact summary: the mode (`published_domain` or `unpublished_config_only`); for published, the table, views, history (if `archiveEnabled`), all records and every dependent object such as published data views, lost without warning; FK dependents block it. **Irreversible. No dry run exists.**
3. Confirmation 1: ⚠️⚠️ Preview that summary, button "Delete permanently ↗" → Review card (render, then wait).
4. Confirmation 2: ask the user to type the slug. Proceed only on an exact, character-for-character match with the slug from step 1.
5. `delete_permanently` with `args.domain` → report `meta.deletion_mode` and the dropped lists. On `FK_DEPENDENCY_EXISTS`, show `meta.dependent_domains` and stop.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the customer domain" | `get_by_slug` `{ slug: "customer" }` |
| "which domains do we have / find the order one" | `list` `{ search: "order" }` |
| "is customer published? which version?" | `get` (`publish_status`) or `list_published` `{ search: "customer" }` |
| "what columns does the live customer table have" | `list_published` → `get_published_info` `{ domain, version }` |
| "make a new Customer entity with name and email" | Workflow "Create a domain" → `validate_schema` → `create` ⚠️ |
| "is this domain definition valid? / check it before saving" | `validate_schema` `{ validate_schema_as: "create" }` (or `"update"` for an existing domain) |
| "add loyalty_tier to customer" / "remove a field" | Workflow "Update a domain" → `get` → `validate_schema` → `update` ⚠️ |
| "push it live / deploy / make it real" | Workflow "Publish a domain" → `publish` ⚠️ |
| "did the publish work / why did it fail" | `list_domain_publications` `{ domain }` |
| "publish history for customer" | `list_domain_publications` `{ domain: "customer" }` |
| "turn off / deactivate / archive the domain" | `soft_delete` ⚠️ (explain it only disables) |
| "delete / drop / remove it for good" | Workflow "Delete a domain permanently" → `delete_permanently` ⚠️⚠️ |
| "re-enable it" | `get` → `validate_schema` → `update` with `"enabled": true` ⚠️ |

## Pitfalls

- **Unknown id on `update` inserts** a new domain (`meta.action: "insert"`). Always read first.
- **`update` replaces `cfg_data` wholesale.** There is no merge, and the read's `parentItemId` is always `null`, so never echo it back.
- **Omitted flags drop data at the next publish.** Send `track_versions`, `xref_enabled`, `multi_tenant` and `dedupe_enabled` every time. Also send `archive`.
- **`serial` locks the domain** after its first publish (`TYPE_CHANGE_NOT_ALLOWED`). Use `integer`.
- **Save-time checks are not publish-time checks.** `fk_config` values, duplicate `column_name` and non-boolean `nullable`/`unique`/`indexed` strings pass save and `validate_schema`, and fail publish.
- **`publish_status: complete` / `is_published: true` do not mean success.** Check `createResult` / `pruneResult` / `archiveResult`.
- **Soft-delete is not delete.** A disabled domain can still be published, and its cache is then marked `enabled: false`.
- **Slug normalisation differs.** `get_by_slug` and `publish` match exactly. `get_published_info` trims, lower-cases and turns `-` into `_`. `delete_permanently` trims and lower-cases only.
- **The tool is stricter than the REST layer.** It rejects unknown keys in `data`, `parameters`, attributes, `fk_config`, `system_access[]` and other nested objects (the REST layer would strip or store them), requires UUID ids, and rejects a sort or filter the platform would silently ignore. `cfg_data` top level and `archive_policy` stay open.
- **Gaps (not documented):** the tool has no `outputSchema` (output shapes here come from the REST reference, which the tool returns raw) and no `annotations` (side effects above come from the REST reference).
