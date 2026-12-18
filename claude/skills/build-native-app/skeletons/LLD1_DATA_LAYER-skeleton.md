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
not confirmed yet is `[to-confirm]`. Mark every workflow and prompt (§6.1, §6.2) `[existing]` or `[to-author]` the same way, and every user-confirmed
item (§6.3) `[existing]` once the user confirms it, `[to-confirm]` until then. A disabled item (`enabled: false`) is
ignored: never a candidate, never `[existing]` (F7, D-78).

**Counter-check:** the owning `manage-*` skill's checks for any item authored here, plus — for every item,
existing or new — confirm each field/column/param the app uses **resolves in the published definition** (the
`manage-*` skills' published reads). A referenced-but-missing field is invisible to save-time checks. Before
the design approval, no item here is `[to-confirm]`.

---

# Pivotly <App> — LLD-1: Data Layer

## 1. Scope & dependencies
Which scripts/prompts/picklists/domains/data_views/workflows/reports the app touches, and which user-confirmed
items (§6.3); the bindings
to LLD-0's contracts C0/C1/C4.

**Phase-0 plan** (the order Phase 0 runs; derived from the dependencies, never hand-ordered). One row per
config item this app creates, updates or publishes:

| # | Type | Slug | Action | Depends on |
|---|---|---|---|---|
| 1 | script | `<slug>` | create + publish | — |

- **Type:** script · prompt · picklist · domain · data_view · workflow · report · event_rule.
- **Action:** create + publish · update + publish · publish only · update to restore a cycle reference · set up
  schedule (a script that runs on its own, F14 step 4a) · area-only update (F42).
- **Depends on:** every item it references (attribute picklist bindings, relationship targets, a view's
  builder sources and `usdf.<name>` in its `direct_sql`, a dynamic picklist's source domain, view, script or
  workflow, a workflow's steps: the scripts, domains, data views and prompts they call; a report's data sources; an
  event rule's watched domain and the script it runs or the domain it writes to). A published item that
  fits satisfies a dependency and gets no row.
- **Order:** an item comes after everything it depends on; among ready items, script → prompt → picklist →
  domain → data view → workflow → report, then by slug. A prompt is live as soon as it is created (no
  publication); a workflow's publish starts the schedule or webhook triggers it declares (F14 step 4b). A cycle is broken at a picklist when it has one (picklist publish never checks its
  source), otherwise at the item whose reference can be left out for now (it gets a later "update to restore"
  row; an item that is already live is never published without a reference it has today). For a removal or
  rename, the item's users are updated first, then the item.

## 2. Domains
Per domain a subsection (a prose summary does NOT satisfy this section):
- **Purpose** and `[existing]`/`[to-author]`.
- **Full attributes table (mandatory)** — one row per attribute:
  `attribute · column_name · data_type · input / format · nullable · unique · indexed · picklist binding · notes`.
  **input / format** (D-74): how the app edits and shows the value, carried into the field spec. `—` when the
  data type says it (a `date`, `time`, `timestamp`, integer, decimal, `money` or `boolean` attribute); the
  `input` a typed value stored as `text` needs (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`,
  `percent`), settled at the design gate; the `format` the design shows (`currency: <ISO code>`,
  `percent: true`, `decimals: <n>`).
- **Reference-key defaults** (D-297; only when an attribute's `default_value` has `source` `refkey` and the app
  inserts into this domain): per attribute, the generator its `value` names and the tenant it must be published
  for: none on a domain without tenants (page code sends no tenant), the baked tenant of each environment on a
  multi-tenant one or one written as a child (`_expands`) of a multi-tenant record (D-396), which the Portal cannot publish: the design gate's gap and the way chosen (a domain change
  through `manage-domain`, or a platform administrator outside the Portal API, D-302); each becomes a `confirm`
  checklist row for the administrator.
- **Domain-level flags:** `default_conflict_resolution`, `archive`/`archive_policy`, `track_versions`,
  `xref_enabled`, `multi_tenant` (state each that applies).
- **Relationships:** xrefs / foreign keys or soft business-key references to other domains (name the
  related domain + key).
- **Access:** the read/write the app needs (ties to the page in the component map).
- **Attachments** (D-127; only when the app attaches files to this domain's records), the user's choices at
  the design gate: parent folder (recommended `<app_slug> files`, or none), sub-folder (none, or the record
  values its name is built from through `folderName()`), a name already on the record: `rename` (the
  default; the page offers `nextFreeName()`) or `rename or replace` (D-129: replace removes the old file
  first, then uploads), and whether its pages remove attachments; replace or removal puts `attachment.delete`
  on the app's services role only (D-308).

## 3. Picklists
Document every picklist in a **source-aware table** (mandatory). A `values` list is shown **only** for
`source.type: static`; **every dynamic type is documented by its source binding — never a value list.**
Authoritative `source` fields (`picklist.md` §6.3–§6.6):

| source.type | What LLD-1 must show |
|---|---|
| `static` | inline `values[]` — each `{ value, label, description }` |
| `domain_query` | `domain` (slug) · `value_attribute` (default `id`; usually `core_record_id`) · `label_attribute` · `description_attribute?` · `filter?` (column→value) · top-level `filter_criteria?` (`picklist.md` §6.6) |
| `data_view` | `view_slug` · value/label(/description) attribute mappings · top-level `parameters[]` (`p_*` name·type, `picklist.md` §6.5) |
| `workflow` / `script` | `slug` (the producing workflow/script; a script is in §5, a workflow in §6.1) |
| any dynamic | a search matches the label and description columns (`picklist.md` §10.1); `workflow` / `script` sources ignore `parameters` (§6.5) |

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
  `usdf.<slug>` (published domain views), PostgreSQL dialect — see `manage-data-view`.
- **Primary source + joins** (which domains).
- **Columns** table: `name · type · derived?` — this is the C4 shape the UI binds.
- **Parameters:** each `p_`-param — type · required? · default.
- **Kind:** row-level (a list) or **aggregation** (counts/sums/rollups). Views are **read-only**.
- **Tenant** (only for a view whose source domains include a multi-tenant one, D-246): the design gate's answer: read
  the domain directly, a report record source with `app_slug` mapped, or kept with the exposure accepted (Technical
  Design §10).

## 5. Scripts
One row per script the app runs from an action or uses as a dynamic picklist's source (authored through
`manage-script`; the Python itself through `write-script`). A script is usable only when it is published,
enabled and not blank: the run executes only the published script. A run a page starts and the script source
of a report a page runs both run as the person using the app (a report that runs as a service account runs its script sources as that account, F30), except a script that uses a connection or a secret, which always runs as a service account (F7, D-347), so the script names no default Run As account: when the published one names one, the design gate's
`decision` (F7, F40) either clears it or gives the page (or the report's source) a separate
script with none, and the table records which; a run on its own names its service account, set as its schedule's
`run_as_id` (F14 step 4a).

| slug | used by (page action / picklist) | status | inputs the app sends | result the app reads | runs on its own | runs as |
|---|---|---|---|---|---|---|
| `<slug>` | `<page_slug>` · action `<action_key>` / source of report `<report_slug>` | `[existing]` / `[to-author]` | `param_inputs` names · types | the fields of the JSON the script prints that it shows | `<when, in plain words and as cron>` / — | the person using the app (no default Run As / default cleared, OI-<n> / separate script for `<original slug>`, OI-<n>) / service account `<name>`, from the page through `<app_slug>-run-as-<name>` / through event rule `<slug>` (§10) / on its schedule |

Per script, what its code and the scripts it imports read, recorded for the script that is run (F7: the literal `get_env_variable`, `get_privileged_secret` and
`resolve_connection` calls, and connection slugs given to connectors); none of it is created by this skill:

| script | kind | name | what it holds or does | example / state |
|---|---|---|---|---|
| `<slug>` | setting (`env` variable, scope `app` as a label; `global` when a workflow reads it too) | `<app-name>-<name>` | <what it holds> | <example value> |
| `<slug>` | secret, allowed for this script (consumer type `script`) | `<name>` | <why the script needs it> | value never recorded |
| `<slug>` | connection | `<connection slug>` | <system (connector)> | exists and active / missing (or not visible to you) / inactive / not finished (read through `manage-connection`) |

<only for a script an event rule runs after a save (F7, D-349):> Its requests: domain `<domain>` (`track_versions`), what a
request holds, `status` (`conflict_resolution` `fww`, `triggers_version_change` `true`: `requested`, `in progress`, `done`,
`failed`), the result fields, what happens to a request left `in progress`, who may add one and who may read which (§9),
<only in a multi-tenant app:> the setting that holds the tenant, and <the schedule that picks up missed requests / none>.

Role members and public outside data, one row per feature (F7, the design gate's `decision`, D-130, D-131, D-241):

| feature | page | source | option (OI-<n>) | how |
|---|---|---|---|---|
| <people picker / team directory> | `<page_slug>` | role `<role_code>`, user group `<group_code>` | read in the app / dropped | `listUserGroupMembers('<group_code>')` / — |
| <public reference data> | `<page_slug>` | <outside system> | on demand / scheduled | script `<slug>` printing the data as JSON / script `<slug>` into `<domain>`, <schedule> |

## 6. Workflows, prompts and user-confirmed items

### 6.1 Workflows
One row per workflow the app runs from an action or uses as a dynamic picklist's source (through
`manage-workflow`, D-77). A workflow is usable only when published (the run uses the published version). A run a page starts
runs as the person using the app, except a workflow with a step that uses a connection or a secret, which the page starts as a service account (F7, D-347, D-348), so the workflow it runs names no default Run As account: when the published one
names one (read from the item while its publication is current, F7), the design gate's `decision` (F7, F40) either
clears it or gives the page a separate workflow with none, and the table records which. A process action's task that runs a
workflow is never relied on (D-250): a page that needs the run after the action starts it itself, on its row here,
and the design gate's decision on the task is in §6.3. A scheduled run names its service account, set as its schedule trigger's
`run_as_id` (F14). A page never runs a schedule-only workflow (every trigger a schedule: its call starts no run,
§10.17): a page that needs one run now gets its own workflow with a `manual` trigger, on its own row, the
original kept for its schedules (F7). A missing one is designed here and created, then published, in Phase 0;
it is never run by this skill (the acceptance run exercises it through the app).

| slug | used by (page action / picklist) | status | triggers | what the app sends | what the app reads | runs as |
|---|---|---|---|---|---|---|
| `<slug>` | `<page_slug>` · action `<action_key>` | `[existing]` / `[to-author]` / unpublished | manual / schedule `<cron>` / webhook | `<input names · types>` | `<result fields>` | the person using the app (no default Run As / default cleared, OI-<n> / separate workflow for `<original slug>`, OI-<n>) / service account `<name>`, from the page through `<app_slug>-run-as-<name>` / on its schedule |

Per new workflow, its steps in order (built as `manage-workflow` defines them, never restated here):

| workflow | step | connector · operation | connection | what it does |
|---|---|---|---|---|
| `<slug>` | `<step id>` | `<connector>` · `<operation>` | `<connection slug>`: exists and active / missing (or not visible to you) / inactive / not finished (read through `manage-connection`) / — | <in plain words> |

<only when a step reads a setting or a secret (F7, D-387, D-388):> What the workflows' steps read:

| workflow | kind | name | what it holds or does | example / state |
|---|---|---|---|---|
| `<slug>` | setting (`env` variable, scope `global`), read as `${env:<name>}` | `<app-name>-<name>` | <what it holds> | <example value> |
| `<slug>` | secret, allowed for this workflow (consumer type `workflow`), read as `${secret:<name>}` | `<name>` | <why the step needs it> | value never recorded |

### 6.2 Prompts
One row per prompt the app runs from an action (through `manage-prompt`, D-77). A prompt is live as soon as
it is created: invoke runs the saved definition, published or not (`prompt.md` §14.4). Its slug is taken while
the prompt exists, disabled or not, and only a permanent delete frees it (`prompt.md` §6.1, §8.7). A missing
one is designed here and
created in Phase 0; it is never invoked by this skill.

| slug | used by | status | template (with its variables) | variables (name · type) | output (text / JSON contract) | model |
|---|---|---|---|---|---|---|
| `<slug>` | `<page_slug>` · action `<action_key>` | `[existing]` / `[to-author]` | <the template text> | `<name>` · `<type>` | <text, or the JSON fields required> | `<provider>` · `<model>` |

### 6.3 Processes and file sets (user-confirmed, no owning skill)
One row per process (behind a `pe_action`) and file set the app uses. This skill cannot read them: each is
listed with the state it needs and confirmed by the user; it is never authored or published here (a missing
one is authored by the user outside this skill). Saving, publishing and resolving a page check none of them,
so a wrong one fails only when the app calls it. Each `script` or `workflow` task of an action a page runs (its
`tasks`, read through `manage-action`) is a design-gate decision recorded in its row (D-250): removed from the
action (through `manage-action`, with the user's yes, then published again), kept and not relied on (no access
grant, no default Run As question), or the page doesn't start that run (the task stays, not relied on). The task is queued with the identity native-apps reference §10.24
names, a refused one is skipped without a trace, and whether anything runs it is not settled (§14.6).

| type | slug | used by | state it needs | follow-up tasks (design-gate decision, D-250) | status |
|---|---|---|---|---|---|
| process | `<slug>` | `<page_slug>` · action `<action_key>` | published on the record's domain and offering the action | `<script / workflow>` `<slug>`: removed / kept, not relied on / not started by the page, OI-<n> · none | `[to-confirm]` |
| file set | `<slug>` | … | exists | — | `[existing]` — confirmed `<date>`, "`<user's words>`" |

## 7. Read/write rule  *(the native-app data rule)*
A page list may read from a **domain** (`coreDataRead`) OR a **data_view** (`executeView`); **writes always
target a domain** via `parameters.core_record_id`. An editable view-backed list therefore binds **both** a
read view and a write domain — state both. Its edit form reads the record from the domain by id first, since a
view's row normally has no `version_token` (D-338). Aggregations are read-only by nature.

## 8. Verification
The owning `manage-*` skill's checks per authored item; confirm every referenced field/column/param resolves in the
published definition; confirm every `[to-author]` item is published before the build (Phase-0). List the
exact slugs to confirm.
**Completeness gate — LLD-1 is INCOMPLETE (a gate failure) if:** any domain lacks its full attribute table
(§2), any data_view lacks its `direct_sql` body / full builder spec (§4), any picklist row lacks either
its static `values` or its dynamic source binding (§3), any script the app runs or binds lacks its §5 row, or
any workflow or prompt the app uses lacks its §6.1 / §6.2 row (and a new one its steps, or its template and
model), or any process or file set lacks its §6.3 row. Fix the document before proceeding.

## 9. Data access per role
Derived from the pages each role uses (F40): read a domain → Read on it; run a data view with the app's helper →
Read on the view, granted for no tenant, on the user group's `app` role (no permission code is checked, D-249); a
report's data-view source → Read on the view on the user group's `app` role; a data view feeding a
form, a `data_view` picklist or a process-engine source → Read on the view; a view's source domains get nothing for the view's sake (D-249); add
records → Insert + Direct Write; edit → Update + Direct Write; delete → Delete; a script that reads or writes a domain, or an event rule that writes to one → the same
rights on it for the account it runs as, in a data group of that account's role (F40, D-350); a `domain_query` picklist's label lookup → Read
on its domain; a report's record source → Read on its domain in the `app` role's data group (it reads with no app, where
only direct platform roles and roles held through a user group count, unless the source maps an `app_slug`); on a
multi-tenant domain the source maps `app_slug` from the report's guarded `app_slug` parameter and the Read stays on the `tenant` role (P3, F30, F40); a process-engine action's write → a `decision` (F40). Purge, Override and Suppress Events only when the design names them (a `decision` naming them as
elevated rights, granted on as few data sets and roles as possible, F40). Grants at Data Set level only: never Global. Roles whose grants, row rules and exceptions are
identical share one data group; otherwise one data group per role. This skill creates none of them: an
administrator does.

**<data group name>** · for the role(s) <role names>

| Data set | Via | Read | Insert | Update | Delete | Purge | Direct Write | Attribute default | Elevated |
|---|---|---|---|---|---|---|---|---|---|
| `<domain or data view slug>` | page reads / a data view the app or a report runs / a form, `data_view` picklist or process-engine source / script `<slug>` / event rule `<slug>` | ✓ | ✓ / — | ✓ / — | ✓ / — | — | ✓ / — | Include | — |

| Hidden attribute | Data set | Read | Write | Unmask |
|---|---|---|---|---|
| `<attribute>` | `<domain slug>` | — | — | — |

<only when a grant has a row rule (`data-access-control.md` §6.4):>

| Row rule on | Operation | Rule, in plain words | Why |
|---|---|---|---|
| `<domain or data view slug>` | Read | `created_by` is the person reading | each person sees only their own requests (F7, D-349) |

Each data view the app runs is its own design-gate `decision` (F40): anyone with Read on this view gets the rows it
returns, read with the access of the data group it was published for rather than their own; only the output
columns they may read are returned, and the only rows taken away are those the row rules of their own grants on
the view exclude; on a function-backed view no row rule applies (D-398).

## 10. Automatic reactions (event rules)
One row per reaction the design relies on (F14): created and published through `manage-event-rule` in Phase 0,
after the domain it watches and the script it runs or the domain it writes to. A reaction runs a script, never a workflow
(an event rule's job for one stays `pending`), or writes one record directly (F14 step 4c).

| event rule | when this happens | this happens | watches (domain · operation · conditions) | does | runs as | status |
|---|---|---|---|---|---|---|
| `<slug>` | <in plain words> | <in plain words> | `<domain>` · insert / update / … · <conditions / —> | runs script `<slug>` / writes: insert, update, upsert or delete in `<domain>` | service account `<name>` | `[to-author]` / `[existing]` |

Per direct write, what it writes (every attribute read from the target domain; for an update, an upsert or a delete, the
unique attribute that finds the record):

| event rule | target attribute | value |
|---|---|---|
| `<slug>` | `<attribute>` | the changed record's `<attribute>` / its value before or after the change / fixed: `<value>` / the time of the write |
