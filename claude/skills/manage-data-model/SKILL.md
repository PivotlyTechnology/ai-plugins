---
name: manage-data-model
description: Find, read, list, create, update, disable and permanently delete Pivotly data models (saved views of the domain model, item_type data_model, dml- slugs) through the MCP tool config-item_data-model, and read the live domain catalog and relationships to draw and explain the ERD, trace how domains connect, report unpublished changes and check the model for problems. Use it whenever someone wants to see, save or question how Pivotly domains fit together, even without saying data model, e.g. show me the ERD for the sales area, draw customer and everything around it, how is invoice connected to customer, what breaks if I change customer, what hasn't been published in the model, save this view for the finance team, export a data dictionary, delete dml-old-model.
category: core
---

```skill
category: core
```

# Pivotly data models (`config-item_data-model`)

`§` numbers cite the internal reference doc this skill was written from; it is not shipped, and everything you need is here. `P1`–`P11` and `S1` are this skill's own rules, some of them describing how the Pivotly Portal draws a data model. A § is a platform fact.

## Safety and confirmation policy
- **Writes:** `create`, `update` and `delete_permanently`. **Everything else is a read** and needs no approval, `validate_schema` included.
- **No write without a yes on the exact payload (P8, P9).** Every ⚠️ step renders the Review card with `show_widget` and waits (Markdown only when that tool is unavailable). One yes covers one call with the payload on that card. A change, a retry or a second write needs a new card.
- **Writes take effect at once.** A data model has no publish step (§1). "Save it" ends at the save; never add an unasked write after it.
- **`delete_permanently` is irreversible (MCP-02):**
  - the server refuses it unless `confirm_irreversible: true` sits next to `operation` (not inside `args`);
  - the flag goes only on the one call the user approved on its card; every other call refuses it;
  - a refusal that names the flag means nothing was sent.
- **Never change a domain or a relationship from this skill (P9).** They are changed through `manage-domain` (P10).
- **Never show a configured (draft) relationship as live without its status (P9).** Every drawing and table carries the status labels below.
- **Never invent attributes, relationships or a Portal host (P9).** What a read didn't return is said to be missing, not filled in.

## Mental model
- A **data model** (`item_type: "data_model"`, slug prefix `dml-`) is a saved view of the domain model: which domains it shows (`cfg_data.selection`), how (`cfg_data.display`) and where they sit (`cfg_data.layout`). It holds no domain definitions and no relationships (§1).
- A **domain** is an entity type such as customer. Domains, attributes and relationships are always read live from the catalog operations; the saved selection and positions are laid over them. A saved position for a domain no longer in the result is ignored, not an error.
- **No operation expands a saved data model.** Read it, then send its `selection` to `get_catalog` (§1).
- **Identity:** `id` (UUID) for `get`, `update` and `delete_permanently`; `slug` for `get_by_slug`. Slug and `item_type` never change.
- **Saved and published sides** belong to domains, not to data models. "Configured" is the saved definition, "published" is what is live.

## Prerequisites and access
- Request headers (sign-in, tenant) are never tool inputs.
- **Data model rights:** `data_model.view`, `data_model.create`, `data_model.edit`, `data_model.delete`. A grant on the item, or on an area that covers it, decides before the code, whether it allows or denies. With no grant that decides, a **restricted** data model refuses, even with the code (§3.3).
- **Catalog rights are separate:** `domain.list` and `domain.view`, through platform-wide roles. Someone may open a data model and still be refused its domains (§14).
- `get` and `get_by_slug` return `access` (`can_edit`, `can_delete`, `can_manage`, …). Use it to say early that a change will be refused; the write still decides for itself.

**What a gap can mean (say it, don't pick one):**

| You see | It can mean |
|---|---|
| A slug in `meta.missing_domains` | The domain doesn't exist, the user may not view it, it lacks the side `source` asks for, or it is a platform system view (`sys_…`). The platform doesn't tell these apart (§10.1). |
| A domain absent from `list_domains` or an area's results | It may be one the user may not view: those are left out without an error. |
| 404 `NOT_FOUND` on a data model | No such item, or the user may not view it (§8.2). |
| 403 `You don't have access to this item.` | It exists and is restricted. `meta.restricted_by` names the area or the item itself, with `managing_roles`: the roles that can give access (§3.3). |
| A short `list_relationships` answer | It lists only relationships whose source domain the user may view (§10.2). Say so with any "what points at X" or path answer. |
| 403 naming `domain.list` or `domain.view` | The user can't read the catalog at all; `data_model` rights don't help. |

## Operations
Call: `{ "operation": "<op>", "args": { … } }`. Unknown argument names are refused.

| Operation | Kind | `args` | Use it to |
|---|---|---|---|
| `get_by_slug` | read | `slug`! (1–100 characters, exact case, no spaces around it) | Open a data model by slug |
| `get` | read | `id`! | Open it by id; check the type before an update or a delete |
| `list` | read | below | Find data models, with a total |
| `create` | ⚠️ write | `data`! | Save a new data model |
| `update` | ⚠️ write | `id`!, `data`! | Change, rename, disable, reclassify or restrict one |
| `delete_permanently` | ⚠️⚠️ irreversible | `id`!, plus top-level `confirm_irreversible: true` | Remove one for good |
| `get_catalog` | read | below | The domains a selection matches, with definitions and relationships |
| `list_relationships` | read | none | Every relationship, whatever the domain; no filter, no pages |
| `get_area_tree` | read | `include_locked`? | Functional areas with the number of domains in each branch |
| `list_domains` | read | `q`?, `areas`?, `include_system`?, `page`?, `page_size`? | Light search for domains; no definitions, no relationships |
| `get_domain_set` | read | `domains`! (at least 1) | A known set of domains with saved and published definitions |
| `validate_schema` | read | the `args` of `create` or `update`, plus top-level `validate_schema_as` | Check a save without writing |

Results are the raw API response: `data`, `meta`, `status`, `error`, `message?`, and `pagination` on `list`. The tool publishes no output schema; the shapes here come from the API reference.

### `list`
| Name | Type | Default | Notes |
|---|---|---|---|
| `fetchType` | `paginated` or `list` | `paginated` | `list` returns every match |
| `page`, `pageSize` | integer | 0, 25 | Zero-based; `pageSize` 1–100 |
| `search`, `slugContains` | string | | Name or slug (`slugContains`: slug only) contains it, any case; `%` and `_` are wildcards |
| `area` | string | | One area code, exact; areas below it are not included |
| `unclassified` | boolean | false | Only data models with no area; with `area` it matches nothing |
| `include_locked` | boolean | false | Adds restricted data models the user may not view, as locked rows |
| `sortModel` | array of `{ field, sort }` | newest first | `sort`: `asc` or `desc` |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }` | | Give it structured, not as JSON text |

- Fields: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`.
- Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`.
- On `enabled`, `isDeleted` and `aclRequired` use `equals` with `true`; `"true"` and `1` count as false. A value a field can't be compared with fails with 500.
- "Which data models show customer?": `filterModel` `[{ "field": "cfgData", "operator": "contains", "value": "customer" }]`. It matches anywhere in the definition, so confirm each hit in `cfgData.selection.domains`. Data models that select by area aren't found this way.
- A **locked row** has only `id`, `slug`, `name`, `item_type`, `area` and `access.can_view: false`. Show it as locked. `pagination.total_records` counts locked rows too.

### `get_catalog`
| Name | Type | Default | Notes |
|---|---|---|---|
| `selection_mode` | `union`, `explicit` or `filter` | `union` | `explicit`: only the listed domains (none listed = none). `filter`: only those of the areas (no areas = every domain). `union`: both (both empty = every domain) |
| `domains`, `areas` | arrays of strings | `[]` | Case ignored. A published area includes the areas below it |
| `include_system` | boolean | false | Also system domains found through areas; never the platform's system views |
| `source` | `all`, `configured` or `published` | `all` | Which side a domain must have |
| `detail` | `full`, `lightweight` or `model` | `full` | `lightweight`: no definitions. `model`: `cfg_data` and `published_cfg`. `full`: `cfg_data` and `read_view` |
| `include_relationships` | boolean | true | |

- Each domain: `id`, `slug`, `name`, `areas`, `area_details[]` (`code`, `name`, `color`, `active`), `enabled`, `implementation`, `is_system`, `publication_status`, `configured_version`, `published_version`, `counts` (`attributes`, `configured_relationships`, `published_relationships`), then what `detail` adds.
- **`detail: "model"` is the one for attributes** when you don't need the read view. Its `cfg_data` is the saved definition whatever `source` says; for a published drawing take attributes from `published_cfg`.
- `full` and `model` answers can be large. Follow P3 below.
- `relationships` holds only those whose **source** is a returned domain. `target.in_set: false` means the target is outside this selection, nothing more.
- Read `meta.missing_domains` every time domains were named, and report it.

### `list_relationships`, `get_domain_set`, `get_area_tree`, `list_domains`
- **Relationship:** `relationship_key` (`<source domain>.<source attribute>`), `status`, `source` and `target` (`domain`, `attribute`), `alias`, `cardinality` (`N:1`, `1:1`, `N:M`), `required`, `navigable` (`child_to_parent`, `parent_to_children`, `bi_directional`, `none`), `resolution_policy` (`auto_create`, `strict`, `do_nothing`, `lookup_only`), the snapshots `configured` and `published`, `configured_domain_version`, `published_domain_version`. A key with no value is left out. `target.in_set` comes only from `get_catalog` and `get_domain_set`. An unpublished definition can hold another value, as typed: show it as returned.
- **`get_domain_set`** answers like `get_catalog` with `explicit` and `detail: "model"`. Compare `cfg_data` with `published_cfg` to show what publishing a domain would change.
- **`get_area_tree`:** a flat list; build the tree from `parents[].code` (an area can have several). `code` is the value for `area`, `areas` and `selection.areas`. `item_count` counts domains in the branch, not data models, and only those with a saved definition that the user may view. With `include_locked: true` it also counts restricted ones the user may not view.
- **`list_domains`:** `q` (at most 200 characters) matches a domain's slug or name, or the code or name of one of its areas. Without `*` it means contains; with `*` the whole value must match (`sales*` = starts with). `page` is **one-based**, `page_size` 1–500, default 50. `meta.total_count` is the total.

### `validate_schema`
Read-only, writes nothing, no approval. `{ "operation": "validate_schema", "validate_schema_as": "update", "args": { …exactly what the save will send… } }`. Leave `confirm_irreversible` out.

- **Only if the live tool lists it** in its `operation` values. If it is missing, or the call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the card. Don't report that as a payload problem.
- **Passed:** the result starts with `validation: passed`. Show the card; a muted line may say what is only checked on save (`not_checked`).
- **Rejected,** an input validation error naming a path included (for example `Invalid input at args.data.cfg_data.selection.mode`) (P8): no card. Fix your own mistakes (type, format, missing default) yourself. A fix that changes what the user gave or asked for is shown and asked first. Validate again; after 3 failed rounds, stop and report.
- **It checks the input, not the stored state.** On `update` the server still refuses some payloads that pass: a blank `name`, a blank `full_path`, `enabled: null`. Uniqueness, rights, area codes and locks are also decided only by the save.

## Drawing and reading the model
### Choose the output once (P1)
The first time the user asks to see a data model, the ERD or part of the domain model, ask once how they want it (AskUserQuestion where the client has it), and reuse the answer until they ask for another. Offer only what this client can deliver, one marked Recommended.

| Client | Offer | Recommended |
|---|---|---|
| Claude.ai, Claude Desktop, Cowork | 1–6 | 1 |
| Claude Code, Codex, Cursor, Windsurf | 1 as a self-contained HTML file in the workspace (or a scratch folder the user names), no network beyond pinned CDN scripts; 2; 3; 4(a) where a local renderer exists; 5; 6 | 2 |
| Can do none of these | 5, plus 3 | 5 |
| Can't tell | 2, 3, 5, saying the others need a client that renders them | 2 |

1. **Interactive page:** pan and zoom, crow's-foot ends, the status colours, a legend, click a relationship for its Relationship detail, and a Condensed tab grouped by area. Uses `layout.erd.positions` when drawn from a saved data model, else a deterministic automatic layout (most-connected domains first, related domains adjacent). Escape every name and text that came from Pivotly.
2. **Quick preview:** a Mermaid `erDiagram` in the reply with a status legend under it. Best when the user wants something fast or there are at most about 30 domains.
3. **Open in the Portal:** `<portal_url>/tools/data-modeling?id=<id>`, with `portal_url` from `pivotly_server_info`. Not saved yet: offer to save it first. No `portal_url`: give the name and slug and say it is on the Data modeling page. Never guess a host.
4. **Image:** (a) where local commands run and a renderer is really installed (check), a PNG or SVG from the same data; (b) everywhere, the link of option 3 plus "switch to ◇ ERD, click Fit to screen, then take the screenshot". Never claim to screenshot the Portal: no tool can.
5. **Text:** domains and relationships as tables.
6. **Data dictionary:** Markdown, PDF or Excel, one section per domain with its attributes and relationships.

### Read only what is needed (P3)
1. **Find domains:** `list_domains`. It is the light first read for "which domains are there", a name or an area.
2. **Nothing named, or a large model:** `get_area_tree` for the branches and their counts, then `get_catalog` with `detail: "lightweight"` for names, status and relationships. Before drawing more than about 40 domains, offer to scope by area.
3. **Attributes:** `get_catalog` with `detail: "model"` for the chosen domains or areas only. `full` only when the read view matters. A known set with both definitions: `get_domain_set`.
4. **Relationships pointing in from outside the set:** `list_relationships` (P2).

### Open a saved data model
1. `get_by_slug` or `get` → `cfgData`.
2. Send `cfgData.selection` to `get_catalog`: `mode` as `selection_mode`, then `domains`, `areas`, `include_system`. **Leave out any that is absent or `null`:** the catalog refuses `null` and `""`.
3. **`selection.mode` may be unset** (absent, `null` or `""`). The platform sets no default for it (§14). Leave `selection_mode` out, so the catalog uses `union`; tell the user the data model sets no mode and what that selected. With both lists empty that is every domain, so start with `lightweight`.
4. Lay `layout.erd.positions` (the Portal's form: `{ slug: { x, y } }`) over the result. Use `display.mode` for the first tab and `display.show_metadata` for the metadata attributes.
5. Report `meta.missing_domains` with the meanings above. Never call them deleted.

### Drawing rules (P2)
- Draw only relationships whose source and target are both drawn. List the rest, including those coming in from other domains, as "N relationships to domains not shown", naming the domains.
- Each relationship shows its status and its cardinality, crow's foot on the many side (`N:1`: many at the source, one at the target).
- **No `target.domain` or no `cardinality`:** it can't be drawn. Say "N relationships have no definition and were left out" and name their `relationship_key`s.
- **System views.** Relationships can point to the platform's own views (`sys_users`, `sys_roles`, …). The catalog never returns them, whatever `include_system` says, and lists them in `missing_domains` when asked for. Draw such a target as an outside box labelled "system view", or list "N relationships to system views". Never call it missing or broken, and never offer to include, create or publish it. To check a `sys_` name: `config-item_domain` `list_published` with `search: "sys_"`. Not there: say the target can't be confirmed and may be a typo.
- Name the `source` drawn (configured or published) when it isn't the default. In a published drawing leave out `unpublished` relationships and use the `published` snapshot; in a configured one leave out `removed_unpublished`.

**Status labels** (show the label, not the code; same wording for a domain's `publication_status`):

| Code | Label | Line | Means |
|---|---|---|---|
| `published` | Published | green `#2f9e44`, solid | Saved and published agree |
| `modified_unpublished` | Modified · unpublished | orange `#f08c00`, solid | They differ, or the published definition wasn't recorded |
| `unpublished` | Unpublished | grey `#847e73`, dashed | Only saved, not live |
| `removed_unpublished` | Removed · unpublished | red `#e03131` | Still published, no longer in the saved definition |

**Don't call these someone's pending edit:**
- A relationship `modified_unpublished` with `published: {}`: its published definition was never recorded, so it may not have changed at all. Publishing the source domain again records it (§10.1).
- A domain with `id: null` and `configured_version: null`: it is published but has no saved definition, so there is nothing to edit or publish. Its relationships read Removed · unpublished for the same reason.

### Domain boxes, as the Portal draws them (P11)
- First row: `id`, uuid, PK.
- Then one row per entry of `cfg_data.schema`, in order: name = `column_name`, else `name`; data type = `data_type`. Marks: `unique: true` → UQ; `nullable: false` → required; `picklist.slug` → the picklist's name; FK when the attribute is the `source.attribute` of a relationship of that domain (its own `fk_config` is the same relationship as configured).
- Metadata attributes only when `display.show_metadata` is `true`: `created_by` uuid, `created_at` timestamptz, `modified_by` uuid, `modified_at` timestamptz, `last_tx_id` uuid, `is_deleted` boolean. With `cfg_data.track_versions` also `version` int, `subversion` int, `version_token` uuid. With `cfg_data.xref_enabled` also `source_record_ref` text.
- Tags from `cfg_data`: `archive` → archive, `xref_enabled` → xref, `track_versions` → versioned, `multi_tenant` → multi-tenant.
- With `lightweight` draw name, status and attribute count only, and say so.

**Mermaid form** (this skill's convention): target first, `N:1` = `||--o{`, `1:1` = `||--o|`, `N:M` = `}o--o{`; `..` instead of `--` for Unpublished. Put every status other than Published in the label. Replace spaces in a data type with `_`.

```mermaid
erDiagram
  customer ||--o{ sales_order : "customer_id"
  region ||..o{ sales_order : "region_id (Unpublished)"
  sales_order {
    uuid id PK
    text order_number
    uuid customer_id FK
  }
```

### Domain card (P4): "tell me about the customer domain"
1. `get_catalog` `{ "selection_mode": "explicit", "domains": ["customer"], "detail": "full" }`: attributes, outgoing relationships, status, versions, `read_view`.
2. `list_relationships`, keep `target.domain` = `customer`: incoming relationships (the catalog doesn't return them).
3. Show attributes (name, data type, FK), both relationship lists with Alias, Cardinality, Required, Navigable, Resolution policy and Status, the publication status and versions, and the read view.
4. **`read_view.binding_status: "configured_unbound"`: warn.** Record reads of the domain fail until that data view is published; the domain itself needs no new publish (§10.1) → `manage-data-view`. The same happens when a bound read view has `output_count` 0. The read view shown is the one named at the last publish.

### Pending changes report (P5)
`get_catalog` (`source: "all"`, `lightweight`) plus `list_relationships`. List domains that are Modified · unpublished or Unpublished, and relationships that are anything but Published, each with a diff of `configured` against `published`, one line per key. Keep the two cases under "Don't call these someone's pending edit" in their own group. The platform doesn't compare `notes`: say so if they differ. For attribute changes, `get_domain_set` and compare `cfg_data` with `published_cfg`. To publish → `manage-domain`.

### Impact and paths (P6)
Use `list_relationships` for both, and say it covers only relationships whose source domain the user may view.
- **"What breaks if I change X?"** Incoming relationships of X, and whether each is `required`. This shows relationships only, not forms, scripts or data views.
- **"How is A connected to B?"** The shortest chains, as `a.attr → b.attr`. Source to target with `child_to_parent` or `bi_directional`, target to source with `parent_to_children` or `bi_directional`, neither with `none`. To query along a chain → `manage-data-view`.

### Model health check (P7)
1. `get_catalog` `{ "source": "all", "include_system": true, "detail": "lightweight" }`, with no `domains` or `areas`: the lookup of what exists. Do this even when the check is scoped: `in_set: false` in a scoped read only means outside the selection.
2. `list_relationships`.
3. `get_catalog` with `detail: "full"` for the domains in scope, for `read_view`. For a large tenant, scope to an area or a data model.
4. Counts first, then the findings, each with one line on what to do:

| Finding | Say and do |
|---|---|
| Target not in the catalog (after the `sys_` check of P2) | It doesn't exist or the user may not view it. Never "deleted" for certain. → `manage-domain` |
| Target unpublished or disabled; worse when `required` | Publish or enable the target → `manage-domain` |
| Removed · unpublished, with a `published` snapshot | Still live; publishing the source domain removes it → `manage-domain` |
| Removed · unpublished, both snapshots `{}` | "Leftover published relationship with no definition". Publishing the source domain again removes it → `manage-domain` |
| Either of those without `configured_domain_version` | The source domain has no saved definition, so it can't be published and the relationship stays as it is |
| Domain that is neither source nor target | Not connected, as far as the user may view. Often fine |
| `configured_unbound` read view | Publish the data view → `manage-data-view` |
| Named domain in `missing_domains` | The meanings above; fix the selection with an update if the user agrees |

## Review card
Every ⚠️ step shows this card and waits. Never call the write before the reply.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dml_order_to_cash`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in it.

**Plain words** (summary and All settings only; Markdown preview and JSON keep exact names):

| Source value | Say |
|---|---|
| `selection.mode`: `explicit` / `filter` / not set | Only the listed domains / The domains of the listed areas (none listed: every domain) / No mode set |
| `selection.include_system`: `true` / `false` | System domains shown / hidden |
| `display.mode`: `condensed` / `erd` | Condensed view / ERD view |
| `display.show_metadata`: `true` / `false` | Metadata attributes shown / hidden |
| `layout.erd.positions: {}` | Laid out automatically by the Portal |
| `enabled`: `true` / `false` | Enabled / Disabled |
| `acl_required`: `true` / `false` | Restricted: only roles with a grant / Not restricted |
| `area` | Areas of the data model |

**Icon:** data model → `ti-sitemap`. **Columns:** "Setting" | "Value"; on an update, "old → new" for what changes. **Summary rows:** Slug, Domains (or Areas) with the count, View, System domains, Enabled; up to about 20 names, the full list in All settings. **Buttons:** "Create data model ↗", "Update data model ↗", "Disable data model ↗", "Delete permanently ↗", always with "Request changes ↗".

**HTML card** (the `widget_code`). Keep `<style>` and `<script>` exactly as written; fill only the `{…}` parts, escaping `<` and `&` in every value, and use the slug as `{target}` in the buttons:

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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Type · options}</span>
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
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per attribute:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{object} key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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

The JSON panel holds the whole call, including `confirm_irreversible` on a delete.

**Markdown fallback (only when the render procedure can't run):**

> **{Name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Label} | **{plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the data model, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table, markdown as tables with exact names in backticks, JSON in a fenced `json` block.

## Create a data model
**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, even after a permanent delete, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate (the check can't see permanently deleted items); then follow the error table.

`args.data` (the same object serves `update`; any other key is refused):

| Name | Type | `create` | `update` |
|---|---|---|---|
| `slug` | string | Required. `^[a-z][a-z0-9_-]{0,127}$`, at most 100 characters (or `get_by_slug` can't read it), starts with `dml-` (P8). Check the pattern yourself: the server answers a bad one with 409 `23514` | Required: the current slug |
| `item_type` | string | Required: `data_model` | Required: `data_model` |
| `cfg_data` | object | Required (shape below) | Optional: absent keeps the stored one; sent **replaces it whole** |
| `name` | string, ≤ 255 | Default: the slug | Not blank |
| `description` | string or null, ≤ 1000 | Default: null | `""` or null clears it |
| `full_path` | string, ≤ 500 | Default: the slug | Not blank |
| `parent_item_id` | UUID | Not checked to exist | Can be replaced, never cleared; reads always show `parentItemId: null` |
| `enabled` | boolean or null | Default: true | Not null |
| `area` | array of codes | Published, active areas (`code` from `get_area_tree`) | Replaces the list; `[]` clears it |
| `acl_required` | boolean | Only `false`; restrict afterwards with an update | See "Restrict or reclassify" |
| `acl_grant` | object | Ignored, never sent | Read only when `acl_required` goes from false to true |
| `id` | UUID | Forbidden | Optional, must equal `args.id` |
| `version` | integer | Ignored, never sent | Ignored, never sent |

`args.parameters` (`{ id? }`) is never needed; leave it out.

**`cfg_data`, always the full Portal shape (P8)**, so it opens in the Data modeling page like one saved there. The platform itself requires none of these keys (§6.2).

```json
{
  "operation": "create",
  "args": { "data": {
    "slug": "dml-order-to-cash",
    "item_type": "data_model",
    "name": "Order to cash",
    "area": ["sales"],
    "cfg_data": {
      "schema_version": "1.0",
      "selection": { "mode": "explicit", "domains": ["customer", "invoice", "sales_order"], "areas": [], "include_system": false },
      "display": { "mode": "condensed", "show_metadata": false },
      "layout": { "erd": { "positions": {} }, "condensed": { "order_by_area": {} } }
    }
  } }
}
```

- `explicit`: the domains, `areas: []`. `filter`: the areas (`[]` = all areas), `domains: []`; it follows the areas as domains join them. Sort both lists; no duplicates ignoring case. `union` can't be saved: for areas plus extra domains, save the resulting list as `explicit`.
- Defaults unless the user says otherwise: `condensed`, `show_metadata: false`.
- **Never save positions this skill made for its own drawing**; send `positions: {}` and the Portal lays it out.
- Never copy domain definitions or relationships into it.

### Steps: create
1. Settle name, slug, selection and view. Ask for what only the user knows; ask "this fixed list, or whatever is in the area?" when it isn't clear.
2. Check the selection, because the save doesn't: `get_catalog` with `explicit`, `lightweight` → `missing_domains`; area codes against `get_area_tree`. Unknown areas are reported nowhere else. Tell the user about any gap first.
3. Slug check (S1 above).
4. Validate, only if the live tool lists `validate_schema` (otherwise step 5): `validate_schema_as: "create"` with the exact `create` args. Rejected → the rules under `validate_schema`.
5. ⚠️ Preview the same payload → Review card (render, then wait). A requested change → back to step 3 for a new slug, else step 4.
6. `create` with exactly that payload. Report `id`, `slug`, `version` and the Portal link (P1, option 3). It is in use at once; there is nothing to publish. On an error: report it, propose a fix, back to step 4. Never retry unasked.

## Update or disable a data model
1. `get` by id (from a slug: `get_by_slug` first). Confirm `itemType` is `data_model`; note `version`, `access` and `cfgData`. **Never update an id you haven't read:** an id never used creates a new data model, and that of a permanently deleted one is refused with 409 (P8).
2. Build only what changes, plus `slug` and `item_type`. Reads are camelCase (`cfgData`), writes snake_case (`cfg_data`).
   - **Rename, describe, reclassify, disable:** leave `cfg_data` out. The stored definition is kept.
   - **Change the selection, view or layout:** send the **whole** stored `cfg_data` with the edit applied, unknown keys included. Nothing is merged. Keep `layout` as read, unless the user asks to reset positions: then `layout.erd.positions: {}` and the rest of `layout` unchanged (P8). Check new domains and areas as in create step 2. Numbers of 16 or more digits are read as strings: send them back as strings.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "update"` with the exact `update` args. **A pass is not a promise here:** it checks the input's shape only. Check yourself that `name` and `full_path` aren't blank and `enabled` isn't null, because the server refuses those.
4. ⚠️ Preview → Review card (render, then wait). A requested change → back to step 2.
5. After the yes, `get` again. If `version` moved, someone saved in between and your payload would overwrite it (the platform has no check): show the difference, rebuild, new card. Otherwise `update` with exactly that payload.
6. Read the answer:
   - `meta.action: "insert"`: the id was unused and a **new** data model was created. Say so at once.
   - `meta.access_lost: true`: saved, but the user can no longer view it. `data` has only `id`, `slug`, `version`.
   - Otherwise report the new `version`.

**Disable** is an update with `enabled: false`; there is no soft delete. It is a mark only: a disabled data model is still listed, read and updated (§6.1). Enable again with `true`.

```json
{ "operation": "update", "args": { "id": "6f1c2a9e-3b7d-4c55-9a1e-2d8f0b4e7c11", "data": { "slug": "dml-order-to-cash", "item_type": "data_model", "enabled": false } } }
```

### Restrict or reclassify (§6.7)
Same steps as an update, with a warning line on the card about who loses or gains access.

| Change | The user needs |
|---|---|
| `acl_required` on an unrestricted data model | A Manage grant on it, or `acl.manage` |
| `acl_required` on a restricted one | A Manage grant on it, or `acl.override` |
| `area`, when its own `acl_required` is `true` | A Manage grant on it, or `acl.override` |
| Adding an area that is restricted, or lies below one | Manage on that restricted area |
| Removing such an area, or any change of `area` while in one | Manage on that restricted area |

- To restrict, some role must hold Manage afterwards. Send `acl_grant: { "role_id": "<UUID>", "manage": "allow", … }` (`view`, `execute`, `edit`, `publish`, `delete`, `manage`: `allow`, `deny` or `null`). It **replaces** any grant that role already has on the data model. The user supplies the role's id (a live platform role); never guess it.
- Send `acl_required` (with `acl_grant`) on its own, without other changes: then only the rights above decide, not View and Edit.
- The data model's `area` classifies the data model itself. It isn't `selection.areas`, which picks domains.

## Permanently delete a data model
1. `get` by id. **Go on only if `itemType` is `data_model`.** The delete removes whatever item has that id, of any type (§14). `Config item type mismatch: expected data_model, got <item_type> not found`, or any other 404: refuse and say why (P8).
2. Offer disabling first (`enabled: false`). Explain what delete means: no restore, its access grants go too, its slug and id stay taken for good. Domains aren't touched.
3. ⚠️⚠️ Preview → Review card (render, then wait), with the name, slug, version and the warning "Permanent. It can't be undone and the slug can't be used again."
4. Only after the yes to that card, with the flag at the top level:

```json
{ "operation": "delete_permanently", "confirm_irreversible": true, "args": { "id": "6f1c2a9e-3b7d-4c55-9a1e-2d8f0b4e7c11" } }
```

5. Report `data.slug` and `data.id`. Several deletes: one card and one yes each.

## Errors → next action
Branch on `status` and `error_code`, not on the text.

| Error | On | Do |
|---|---|---|
| 400 `INVALID` | create, update | Read `details[]` (`path`, `code` `REQUIRED` / `TYPE` / `VALUE`, `detail`), fix, validate, new card |
| 400 `22023` | create, update | The slug belongs to another item type, the slug sent isn't the stored one, or the id is another type's. Choose another slug, or re-read the item |
| 409 `23505` | create | The slug is taken, perhaps by a deleted item. New slug, S1 again. If the message gives the id of a live data model, ask whether they meant to update it |
| 409 `23505` | update | The id is a permanently deleted item's. Nothing to restore: create a new one under a new slug |
| 409 `23514` | create | The slug breaks the pattern |
| 409 `23502` | update | Blank `full_path` or `enabled: null` (a blank `name` is 400 `INVALID` on `$.name`) |
| 409 `CFG_ITEM_LOCKED` | update, delete | It came from another environment by configuration transport. `name`, `description` and `cfg_data` can't change here, nor can it be deleted; change it at the source and promote it again, or have the lock overridden. `enabled`, `full_path`, `area`, `parent_item_id` and `acl_required` can still change |
| 400 `FA_NOT_PUBLISHED` | create, update | The message names the codes. Pick from `get_area_tree` → `manage-functional-area` |
| 400 `ACL_MANAGE_GRANT_REQUIRED`, `ACL_GRANT_INVALID` | create, update | See "Restrict or reclassify" |
| 403 `ACCESS_DENIED` | data models | Tell the user which right or grant the message names. Don't retry |
| 403 `PERMISSION_DENIED`, or `You do not have the domain.list permission.` | catalog reads | `domain.list` and `domain.view` are needed |
| 404 `NOT_FOUND` | get, update, delete | Not there, or not viewable |
| 400 `22P02` | `get_catalog`, `list_relationships`, `get_domain_set` | Not your request: one domain's saved relationship has an unreadable `required`. Use `get_catalog` without that domain, or with `include_relationships: false`; correct it → `manage-domain` |
| 401 | any | Sign in again |
| 500 | `list` | Often a filter value the field can't be compared with. Otherwise report it |

## User phrasing → call
| The user says | Do |
|---|---|
| "show me the ERD for the sales area" | P1; area `code` from `get_area_tree`; `get_catalog` `selection_mode: "filter"`, `areas: ["sales"]`, `detail: "model"` (P3 first if it is large); P2 |
| "draw customer and everything around it" | `list_relationships` → every domain one relationship away, both ways; `get_catalog` `explicit` with customer and those; P2 |
| "open dml-sales-overview" | "Open a saved data model", then P1 |
| "which domains are in HR?" / "find the order domains" | `list_domains` with `areas` or `q` |
| "tell me about the order domain" | P4 |
| "what hasn't been published yet in the model?" | P5 |
| "what breaks if I change customer?" / "how is invoice connected to customer?" | P6 |
| "check the model for problems" | P7 |
| "which data models do we have?" | `list` |
| "save this view as a data model for the finance team" | Create |
| "is this valid?" / "check it before saving" | `validate_schema` with the matching `validate_schema_as` |
| "add invoice to dml-order-to-cash" / "rename it" / "turn it off" | Update |
| "reset the layout" | Update with `layout.erd.positions: {}` |
| "only finance should see this data model" | Restrict (update) |
| "delete dml-old-model" | Delete, offering disable first |
| "export a data dictionary" / "give me a picture of it" | P1 option 6 / option 4 |
| "add a relationship from order to customer" | Not here: → `manage-domain` (P9, P10) |

**Hand-offs (P10).** `manage-domain`: add, change or remove attributes and relationships, and publish. `manage-data-view`: queries along a chain, and read views. `manage-functional-area`: the area codes used to select domains.

## Wording
Use the Portal's words in your own sentences; quote a label only to point at a control.

| Concept | Say | Portal label | Never say |
|---|---|---|---|
| The saved item | data model | "Data model", "Save data model" | diagram file, schema, ERD file |
| The page | the Data modeling page | | ERD editor, designer |
| Views | Condensed view, ERD view | "▤ Condensed", "◇ ERD" | list mode, graph view |
| A box | domain; "in the model" | "Domains", "PINNED · IN MODEL" | entity, table, node |
| A row in a box | attribute, data type, FK | "Data type", "FK" | column, field |
| A line | relationship | "Relationship detail" | edge, foreign key constraint, link |
| Relationship details | Alias, Cardinality, Required, Navigable, Resolution policy, Domain version, Status | same | multiplicity, nullable, direction |
| Filters | area, system domains, metadata attributes | "Area", "All areas", "Include system tables", "Show metadata columns" | |
| Layout | fit to screen, reset positions | "Fit to screen", "Reset saved positions to auto-layout" | auto-arrange |
| State | enabled, disabled | "Enabled", "Disabled" | active, archived |

## Pitfalls
- **Two paging styles.** `list`: `page` from 0, `pageSize`. `list_domains`: `page` from 1, `page_size`.
- **Two key styles.** Reads use camelCase; writes, save answers, locked rows and the catalog use snake_case.
- **The last save wins,** and `cfg_data` is replaced whole, layout included.
- **Selections aren't checked on save.** Unknown domains appear later in `missing_domains`; unknown areas never do.
- **Counts differ.** `list_domains` also returns published domains with no saved definition (`id: null`, no area), so its total can exceed `visible_item_count` of `get_area_tree`.
- **What the Portal reads from `display` and `layout`** isn't documented by the platform, which stores any content. Leave keys you don't know as they are.
