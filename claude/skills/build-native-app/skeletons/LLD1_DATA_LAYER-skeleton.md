# Skeleton — Native App LLD-1 Data Layer (scripts · picklists · domains · data_views · confirmed items)

Tailored from the Design Pipeline's LLD-1 (Database). A native app authors no DDL; the "database" for an
app is **four config types**: **scripts** (action targets and picklist sources), **picklists** (choice
sets), **domains** (entities) and **data_views** (queries/reports), plus the **items no skill owns** that the
app only uses: workflows, prompts, processes and file sets. This document specifies the ones the app depends
on — it does not create them (that is `manage-script` / `manage-picklist` / `manage-domain` /
`manage-data-view`, upstream; the items no skill owns are never created or published here). Items marked
`[to-author]` are Phase-0 prerequisites that must be created **and published** before the build.

**How to use:** substitute `<App>`. **LLD-0 owns the contract *shapes* (slugs, a view's output column set, a
domain's key attributes, the claim vocabulary) — cite those by contract id, don't restate them. LLD-1 is the
OWNING document for the full, buildable *detail*:** every attribute (type/nullability/keys/picklist binding),
every data_view's full derivation (the `direct_sql` body or the full builder spec — not just its output
columns), and every picklist's full source configuration. **Prose that leans on LLD-0's summary does NOT
satisfy this document.** Mark every script, picklist, domain and data view `[existing]` or `[to-author]`,
with its reuse choice (`reused <slug>` or `new <slug>`, one line of reason); a reuse candidate the user has
not confirmed yet is `[to-confirm]`. Mark every user-confirmed item (§6) `[existing]` once the user confirms
it, `[to-confirm]` until then.

**Counter-check:** the owning `manage-*` skill's checks for any item authored here, plus — for every item,
existing or new — confirm each field/column/param the app uses **resolves in the published definition** (the
`manage-*` skills' published reads). A referenced-but-missing field is invisible to save-time checks. Before
the design approval, no item here is `[to-confirm]`.

---

# Pivotly <App> — LLD-1: Data Layer

## 1. Scope & dependencies
Which scripts/picklists/domains/data_views the app touches, and which user-confirmed items (§6); the bindings
to LLD-0's contracts C0/C1/C4.

**Phase-0 plan** (the order Phase 0 runs; derived from the dependencies, never hand-ordered). One row per
config item this app creates, updates or publishes:

| # | Type | Slug | Action | Depends on |
|---|---|---|---|---|
| 1 | script | `<slug>` | create + publish | — |

- **Type:** script · picklist · domain · data_view.
- **Action:** create + publish · update + publish · publish only · update to restore a cycle reference.
- **Depends on:** every script, picklist, domain and data view the item references (attribute picklist
  bindings, relationship targets, a view's builder sources and `usdf.<name>` in its `direct_sql`, a dynamic
  picklist's source domain, view or script). A published item that fits satisfies a dependency and gets no
  row; a workflow source is a user-confirmed item (§6) and gets no row either.
- **Order:** an item comes after everything it depends on; among ready items, script → picklist → domain →
  data view, then by slug. A cycle is broken at a picklist when it has one (picklist publish never checks its
  source), otherwise at the item whose reference can be left out for now (it gets a later "update to restore"
  row; an item that is already live is never published without a reference it has today). For a removal or
  rename, the item's users are updated first, then the item.

## 2. Domains
Per domain a subsection (a prose summary does NOT satisfy this section):
- **Purpose** and `[existing]`/`[to-author]`.
- **Full attributes table (mandatory)** — one row per attribute:
  `attribute · column_name · data_type · nullable · unique · indexed · picklist binding · notes`.
- **Domain-level flags:** `default_conflict_resolution`, `archive`/`archive_policy`, `track_versions`,
  `xref_enabled`, `multi_tenant` (state each that applies).
- **Relationships:** xrefs / foreign keys or soft business-key references to other domains (name the
  related domain + key).
- **Access:** the read/write the app needs (ties to the page in the component map).

## 3. Picklists
Document every picklist in a **source-aware table** (mandatory). A `values` list is shown **only** for
`source.type: static`; **every dynamic type is documented by its source binding — never a value list.**
Authoritative `source` fields (from `picklist.cfg_data.schema.json → $defs.Source`):

| source.type | What LLD-1 must show |
|---|---|
| `static` | inline `values[]` — each `{ value, label, description }` |
| `domain_query` | `domain` (slug) · `value_attribute` (default `id`; usually `core_record_id`) · `label_attribute` · `description_attribute?` · `filter?` (column→value) · `cache_ttl?` |
| `data_view` | `view_slug` · value/label(/description) attribute mappings · `cache_ttl?` |
| `workflow` / `script` | `slug` (the producing workflow/script; a script is in §5, a workflow in §6) |
| any dynamic | plus `parameters[]` (`p_*` name·type) · `filter_criteria?` · the **server-side search field** (for lazy/searchable selects) |

Recommended §3 table (works for both static and dynamic):

| slug | source.type | values (static) OR source binding (dynamic) | params/filter | search field |
|---|---|---|---|---|
| pkl-…-status | static | Draft · Submitted · Approved · … | — | — |
| pkl-…-supplier | domain_query | domain `suppliers`; value `core_record_id`; label `name`; desc `category` | — | `name` (server-side `like`) |

## 4. Data views
Per view a subsection carrying the **full derivation** (LLD-0 owns the output-column *shape*; LLD-1 owns the
*derivation*, which has no other owning document, so it MUST live here):
- **`authoring_mode` + `implementation`.**
- **The full definition:** the **actual `direct_sql` body** (this plugin authors data_views in `direct_sql`
  only). In the body, reference parameters by **bare name** (`p_date`, never `:p_date`/`$1`), read tables as
  `usdf.<slug>` (published domain views), PostgreSQL dialect — see `manage-data-view`.   `sources` / `joins` / `columns` / `filters` / `sort`.
- **Primary source + joins** (which domains).
- **Columns** table: `name · type · derived?` — this is the C4 shape the UI binds.
- **Parameters:** each `p_`-param — type · required? · default.
- **Kind:** row-level (a list) or **aggregation** (counts/sums/rollups). Views are **read-only**.

## 5. Scripts
One row per script the app runs from an action or uses as a dynamic picklist's source (authored through
`manage-script`; the Python itself through `write-script`). A script is usable only when it is published,
enabled and not blank: the run executes only the published script.

| slug | used by (page action / picklist) | status | inputs the app sends | result the app reads |
|---|---|---|---|---|
| `<slug>` | `<page_slug>` · action `<action_key>` | `[existing]` / `[to-author]` | `param_inputs` names · types | the fields of `result_data` it shows |

## 6. User-confirmed items (no owning skill)
One row per workflow, prompt, process (behind a `pe_action`) and file set the app uses as a data source or
an action target. This skill cannot read them: each is listed with the state it needs and confirmed by the
user; it is never authored, published or enabled here (a missing one is authored by the user outside this
skill). Saving, publishing and resolving a page check none of them, so a wrong one fails only when the app
calls it.

| type | slug | used by | state it needs | status |
|---|---|---|---|---|
| workflow | `<slug>` | `<page_slug>` · action `<action_key>` | published | `[to-confirm]` |
| prompt | `<slug>` | … | enabled (a prompt has no publication step) | `[existing]` — confirmed `<date>`, "`<user's words>`" |
| process | `<slug>` | … | published on the record's domain and offering the action | … |
| file set | `<slug>` | … | exists | … |

## 7. Read/write rule  *(the native-app data rule)*
A page list may read from a **domain** (`coreDataRead`) OR a **data_view** (`executeView`); **writes always
target a domain** via `parameters.core_record_id`. An editable view-backed list therefore binds **both** a
read view and a write domain — state both. Aggregations are read-only by nature.

## 8. Verification
The owning `manage-*` skill's checks per authored item; confirm every referenced field/column/param resolves in the
published definition; confirm every `[to-author]` item is published before the build (Phase-0). List the
exact slugs to confirm.
**Completeness gate — LLD-1 is INCOMPLETE (a gate failure) if:** any domain lacks its full attribute table
(§2), any data_view lacks its `direct_sql` body / full builder spec (§4), any picklist row lacks either
its static `values` or its dynamic source binding (§3), any script the app runs or binds lacks its §5 row, or
any workflow, prompt, process or file set the app uses lacks its §6 row. Fix the document before proceeding.
