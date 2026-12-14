---
name: admin-data-access-control
description: "Answer Pivotly data access control questions with the read-only tool admin_data-access-control (data groups, their grants, row rules and attribute exceptions, the data groups a role carries, effective access, your own data groups) and draft every change as Portal steps: create, edit, delete or purge a data group, add, edit or remove a grant, set or remove row rules, set attribute exceptions, give a data group to a role or take it from one, clear the data access cache. Any draft can become a fillable PDF request for someone with Portal access. Use it whenever someone asks who can see which records or columns in Pivotly, even without saying data access control, e.g. what can the sales_emea data group reach, why can't finance read the vendor domain, give finance_readers read access to vendor, hide the salary column, add a row rule so reps only see their own orders, which data groups does this role carry, what data groups do I have, make it a PDF for my admin."
category: core
---

```skill
category: core
```

# Pivotly data access control

Reads data access control (DAC) with `admin_data-access-control`, and writes every change as a **Portal draft**: numbered steps a person follows in the Pivotly Portal. The tool only reads; nothing in this skill changes data access.

`§` numbers cite the data access control API reference (`doc_revision` 2026-12-11), which is internal and **not shipped** with this skill: never tell the user to open it. `P1`…`P9` are this skill's own rules for the Share as PDF handoff; they are skill policy, not platform facts.

## Safety policy

- **Read only.** `admin_data-access-control` only reads (§1.5, tool annotation `readOnlyHint: true`). Never write data access through any tool, API call, script or other route. Every change is a person's Portal step (§1.4).
- **Never say a change was made.** A draft is a plan. Say "nothing has changed until someone does these steps in the Portal", and never report a draft as done, applied or saved.
- **Never check the user's own permissions before drafting** or before offering the PDF: no `get_my_effective_access`, `list_my_data_groups` or `admin_roles-permissions` call as a pre-check (P1). The draft states which permission the Portal step needs (§1.4); that line is information, not a check. Reading the *target* (the data group, its grants) to fill the draft is fine.
- **Seeded data groups are never deleted or purged.** The Portal offers only Edit for a seeded data group (§1.2, §1.4.4), so no Delete or Purge draft and no PDF: say so plainly (P6). Seeded: `info.seed` is `true` (§6.1), i.e. `admin`, `platform_developer`, `platform_operator`, `system_sap`, `system_salesforce`, `system_ora`, `system_wd`, `system_hubspot` (§1.2).
- **No API routes, no invented hosts** in a draft or a PDF. Screen links are `<portal_url>` + the screen path, with `portal_url` taken only from `pivotly_server_info`; without it, give the menu path alone (P6).
- **Narrowest change.** Draft the narrowest grant level that does the job, with only the operations asked for; never tick an elevated right unasked (P6).
- **No review card.** This skill makes no write call, so it has no approval card. The one yes it asks for is the P2 closing question, and that yes only makes a PDF (P1).
- **The PDF follows the same rules as the draft (P6).**

## Mental model

- **Data groups own all data access.** A grant always belongs to a data group, never to a role or a user (§1.1). A data group reaches a person only through a **role that carries it**, held directly, through a group of users, or through role inclusion; every link counts only while valid now (§1.1).
- **A grant** sits at one level: `global` (every data set), `area` (every data set in a Functional Area and its published sub-areas) or `data_set` (one domain or data view, by slug). It sets five operations (read, insert, update, delete, purge), three elevated rights (direct write, policy override, suppress events) and the **attribute default access**: `include` (every column readable unless an exception says otherwise) or `exclude` (none readable unless an exception says otherwise) (§1.1).
- **Merging.** Within one data group, `data_set` beats `area` beats `global`; the nearest area wins. A tenant grant beats a no-tenant grant on the same target. Across data groups, rights add up. A `global` grant never reaches a **restricted** domain (§1.1).
- **Attribute exceptions** are per data group, per data set, per column. Each ticked flag (`read`, `write`, `unmask`) *reverses* the grant's default for that column; unmask is only ever granted by an exception (§1.1, §6.5). Flags are not access: effective access shows the result.
- **Row rules** narrow one operation of one `data_set` grant to matching rows. A rule that no longer compiles denies every row for its operation (§1.1, §6.3).
- **Data views** are data sets of their own, and each runs as a data group (its editor's **Source data group**, else the default data group) (§1.3, §1.4.14).
- **Caching.** Enforcement can use a cached result for up to 15 minutes after a change; clearing the data access cache applies every change at once (§1.1, §1.4.13).
- **Standard data groups** (§1.2): `admin` (role `platform.admin`), `platform_developer`, `platform_operator`, `default` (no role; the `DEFAULT_DATA_GROUP` setting, not seeded, can't be deleted while it is the default), and the five `system_*` connector groups.

## Prerequisites

- The Pivotly MCP server is connected. Clients see the tool as `admin_data-access-control`.
- The tenant comes from the MCP request's `x-tenant-id` header; request headers are never tool inputs (tool description).
- Each read checks one permission (§3.2): `list_data_group_grants`, `list_grant_row_rules` → `role_dac_policy.list`; `get_data_group_attribute_exceptions`, `list_data_group_exception_data_sets` → `role_dac_exception.list`; `list_data_groups` → `data_group.list`; `list_role_data_groups` → `role_data_group.list`; `get_data_group_effective_access` → `effective_access.view`; `get_my_effective_access` → `effective_access_user.view` (tool description); `list_my_data_groups` → none.
- Before the first draft in a conversation, call `pivotly_server_info` (no arguments) once and keep its `portal_url` for screen links.

## Tool: `admin_data-access-control`

Read-only, idempotent; no confirmation needed. Input `{ operation, args }`; `args` omitted = `{}`. Results are the raw API response: `{ data, meta, status, error }`, plus `pagination: { page, page_size, total_records }` on page-based lists (§4.1, §5.1).

**Inputs** (mirror of the tool's `inputSchema`; unknown keys are refused)

| Name | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | One of the operations below |
| `args.dataGroupId` | string, full UUID | for the 4 data group reads | Data group id (`id` of a `list_data_groups` row) |
| `args.policyId` | string, full UUID | `list_grant_row_rules` | Grant id: `dacPolicyId` of a grant row |
| `args.roleId` | string, full UUID | `list_role_data_groups` | Role id (see "Where ids come from") |
| `args.data_set` | string, non-empty | `get_data_group_attribute_exceptions` | Domain or data view slug, or a system data set name such as `sys_users` |
| `args.area` | string | no | `list_data_group_exception_data_sets`: a domain area code, ≥ 1 character. Effective access: a Functional Area, any text |
| `args.page` | integer ≥ 0 | no | 0-based; default `0` |
| `args.pageSize` | integer 1–100 | no | Default `25`; `10` on `list_data_group_exception_data_sets` |
| `args.sortModel` | array of `{ field, sort: asc \| desc }` | no | Structured array; the tool JSON-encodes it. `field` = a key of that operation's row |
| `args.filterModel` | array of `{ field, operator, value? }` | no | Structured array; operators per operation in "Shared mechanics" |
| `args.data_group_id` | string, UUID | `get_data_group_effective_access` | Version digit 1–8, variant 8, 9, a or b (§10.8) |
| `args.system_slug` | string | no | Effective access: blank means `core` |
| `args.app_slug` | string | no | Effective access: keep this app's permissions |
| `args.tenant_id` | string, UUID | no | Effective access: also apply grants and exceptions for this tenant |
| `args.search` | string | no | Effective access: data set slug contains, case-insensitive |
| `args.limit` | integer 1–500 | no | Effective access: rows per page; unset = every listed row |
| `args.offset` | integer 0–2147483647 | no | Effective access: default `0` |

**Operations**

| Operation | § | Required args | Optional args | Returns `data` |
|---|---|---|---|---|
| `list_data_groups` | §10.5 | — | `page`, `pageSize`, `sortModel`, `filterModel` | Data group rows; deleted ones never listed |
| `list_data_group_grants` | §10.1 | `dataGroupId` | `page`, `pageSize`, `sortModel`, `filterModel` | Grant rows, **removed grants included** |
| `list_grant_row_rules` | §10.2 | `dataGroupId`, `policyId` | — | Live row rules, ordered read → purge; no paging |
| `get_data_group_attribute_exceptions` | §10.3 | `dataGroupId`, `data_set` | — | One row per column with the exception flags; no paging |
| `list_data_group_exception_data_sets` | §10.4 | `dataGroupId` | `area`, `page`, `pageSize` | Data sets with exceptions, by `data_set` |
| `list_role_data_groups` | §10.6 | `roleId` | `page`, `pageSize`, `sortModel`, `filterModel` | The role's own live assignments |
| `get_data_group_effective_access` | §10.8 | `data_group_id` | `system_slug`, `app_slug`, `tenant_id`, `area`, `search`, `limit`, `offset` | Effective access document, data group mode |
| `get_my_effective_access` | §10.9, §10.8 | — | same filters as above | The caller's own effective access, user mode |
| `list_my_data_groups` | §10.10 | — | — | `{ data_groups }` the caller's roles carry; `meta: { action, id, count }` |

**Fields that matter**

- Data group row (§6.1): `id`, `code`, `name`, `description`, `info` (`{"seed": true}` = seeded), `grantCount`, `attributeExceptionCount`, `assignedRoleCount`, `hasGlobalGrant`.
- Grant row (§6.2): `dacPolicyId` (→ `policyId`), `dacTargetLevel` (`global`/`area`/`data_set`), `dacTarget` (`null` for global; area code; data set slug), `dacAttributeDefaultAccess`, `dacReadAccess`, `dacInsertAccess`, `dacUpdateAccess`, `dacDeleteAccess`, `dacPurgeAccess`, `dacDirectWriteEnabled`, `dacPolicyOverrideAccess`, `dacSuppressEventsAccess`, `dacPolicyTenantId` (`null` = every tenant), `dacIsDeleted`. The `role*` and `principal*` fields describe the owning **data group**, not a role.
- Row rule row (§6.3): `operation`, `criteria` (`{ logic: all|any, conditions }`, §6.4), `compileStatus` (`ok`/`error`), `compileError`, `compiledSql` (display only).
- Resolved attribute row (§6.5): `attribute`, `read`, `write`, `unmask`, `source` (`exception`/`default`), `exceptionId`. A `default` row shows all flags `false` and means "the grant's default applies".
- Exception data set row (§6.6): `data_set`, `exception_count`, `unmasked`.
- Assignment row (§6.7): `entityId` (role id), `dataGroupId`, `roleCode`, `roleScope`, `dataGroupCode`, `validFrom`, `validTo`, `isActive`.
- Effective access (§6.8): `subject` (`mode`, `data_groups[].via_roles[]`), `context`, `computed_at`, `universe`, `global` band, `areas[]` bands, `data_sets[]` rows (`operations`, `attributes.posture` `none`/`all`/`all_except`/`n_of_m`, `sources`, `overrides`, `resolve_error`), `paging` (`has_more`). Data sets reached only through `global` are not listed: the `global` band covers them.
- Caller data groups (§6.9): `data_groups[]` of `{ id, code, name, description }`, sorted by code.

**Where ids come from.** `dataGroupId` / `data_group_id`: `id` from `list_data_groups` (filter on `code`). `policyId`: `dacPolicyId` from `list_data_group_grants`. `roleId`: the user, the `role=<role id>` part of a Portal role link, `entityId` of an assignment row, or `role_id` in effective access `via_roles`. No operation of this tool lists roles.

**Errors → next action**

| Result | Meaning | Do |
|---|---|---|
| Refused by the tool before any call (a pattern, enum, range or unknown key, or a filter that would match every row) | The args break the schema | Fix the args yourself and call again |
| 400 `Too small…`, `Too big…`, `Invalid input…`, `Invalid UUID`, `Schema validation error` | A query value breaks its rule (§5.1, §10.8) | Fix the value; never retry unchanged |
| 400 `FILTER_UNSUPPORTED` / `FILTER_VALUE_INVALID` (`error_code`) | `list_data_groups` filter not applicable (§5.4) | Use an operator the column kind takes |
| 401 `Missing bearer token`, `Token validation failed`…; `USER_NOT_IN_IAM` | Sign-in problem (§3.1) | Tell the user to reconnect the Pivotly server; stop |
| 403 `You do not have the <object_type>.<action> permission.` | The user lacks that read permission (§3.2) | Say which permission is missing; carry on with what is readable. Drafts don't depend on it |
| 404 `Grant with id <policyId> not found` | Unknown, removed, or another data group's grant (§10.2) | Re-list grants with `dacIsDeleted` `equals` `false` |
| 404 `Data set not found in domain cache: <data_set>` | No domain or data view has that slug (§10.3) | Ask for the exact slug |
| 500 `No active data_group entity with that id` | Wrong or deleted data group (§10.8) | Re-find the id with `list_data_groups` |
| 500 `Failed to fetch …` | The read failed, often a filter value that does not fit its column (§11) | Remove or fix the filter; ask before retrying |
| 400/403/409/500 with a five-character `error_code` | Effective access computation failed (§10.8, §10.10) | Report the message; don't retry unasked |

**Example**

```json
{ "operation": "list_data_group_grants", "args": { "dataGroupId": "8c1f2d3e-4a5b-4c6d-9e7f-0a1b2c3d4e5f", "filterModel": [ { "field": "dacIsDeleted", "operator": "equals", "value": false } ], "sortModel": [ { "field": "dacTarget", "sort": "asc" } ] } }
```
→ `data[0]`: `dacPolicyId` `7a2e9d14-…`, `dacTargetLevel` `data_set`, `dacTarget` `customer`, `dacAttributeDefaultAccess` `include`, `dacReadAccess` `true` (§10.1).

## Shared mechanics

- **Mixed spelling, kept as the source has it.** Inputs mix camelCase (`dataGroupId`, `policyId`, `roleId`, `pageSize`, `sortModel`, `filterModel`) and snake_case (`data_set`, `data_group_id`, `system_slug`, `app_slug`, `tenant_id`). Row fields are camelCase in §6.1–§6.3 and §6.7, snake_case in §6.6, §6.8 and `list_my_data_groups`. Never convert.
- **Paging.** Page-based lists: `page` (0-based) and `pageSize`; `pagination.total_records` counts every match. A page past the end returns `data: []` (§5.1). Effective access pages with `limit` / `offset` and reports `data.paging.has_more` (§5.5).
- **Sorting** (§5.2): `sortModel` on `list_data_group_grants`, `list_data_groups`, `list_role_data_groups`. First entry = primary order. Defaults: grants `dacCreatedAt` descending; data groups and assignments `createdAt` descending.
- **Filtering on `list_data_group_grants` and `list_role_data_groups`** (§5.3): operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`; all entries must match. A field that is not a row key is skipped silently.
- **Filtering on `list_data_groups`** (§5.4): by column kind — text/uuid: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `doesNotContain`, `doesNotEqual`, `isAnyOf`; number: those six plus `=`, `!=`, `>`, `>=`, `<`, `<=`, `isAnyOf`; date: the six plus `is`, `not`, `after`, `onOrAfter`, `before`, `onOrBefore`; boolean: the six plus `is`; `info`: the six. An inapplicable entry is refused with 400.
- **The tool refuses match-all filters** before calling: `equals` with no value or `null`; `contains` / `startsWith` / `endsWith` / `doesNotContain` with a number or boolean; `isAnyOf` with `[]` or a non-array; number and date comparisons with a missing, `null` or `""` value (tool description).
- **Ids** are full UUIDs in this tool (its input pattern), even where the API itself would accept a partial id (§3.4).

## Read workflows

Reads need no confirmation. Explain results in plain words; keep the doc's terms (data group, grant, row rule, attribute exception, effective access).

1. **Find a data group.** `list_data_groups` with `filterModel` `[{"field":"code","operator":"equals","value":"<code>"}]` (or `contains` on `name`). Keep `id`; note `info.seed`.
2. **What can a data group reach?** `get_data_group_effective_access` with `data_group_id`. Report the `global` band, each `areas[]` band and the listed `data_sets[]` with their `operations` and `attributes.posture`. Page with `limit`/`offset` while `paging.has_more`. Say the result is computed now; enforcement can lag up to 15 minutes (§10.8).
3. **Its grants.** `list_data_group_grants` with `dacIsDeleted` `equals` `false`, unless the user asks about removed grants (§10.1).
4. **A grant's row rules.** `list_grant_row_rules` with `dataGroupId` and the grant's `dacPolicyId`. Explain `criteria` in words; flag any `compileStatus: "error"` rule: it denies every row for its operation (§6.3). `area` and `global` grants always return `[]` (§10.2).
5. **Column exceptions.** `list_data_group_exception_data_sets` finds the data sets with exceptions (the only way to find exceptions under `area` or `global` grants, §10.4); then `get_data_group_attribute_exceptions` with `data_set` for the columns. Read each flag together with the winning grant's `dacAttributeDefaultAccess`: under `include` a ticked `read` hides the column, under `exclude` it shows it (§6.5, §10.3).
6. **Which data groups does a role carry?** `list_role_data_groups` with `roleId`. Own assignments only; included roles are not listed, and `isActive: false` rows are outside their validity window (§10.6).
7. **Which roles carry a data group?** Not exposed by this tool: `list_data_groups` gives only `assignedRoleCount`. In the Portal, the data group drawer's `Roles` tab lists them (read-only, §1.4.1); or check candidate roles with `list_role_data_groups`.
8. **My own access.** `get_my_effective_access` (same filters as 2; user mode) or `list_my_data_groups`. `list_my_data_groups` applies no app, tenant or system context, so it can list more than user mode does (§10.10). Only when the user asks about their own access, never as a pre-check before a draft.
9. **Another user's effective access.** Not exposed by this tool (it takes no user id). Point to the Portal: the data group drawer's `Effective Access` tab offers user mode; it uses platform roles and the `core` system slug (§1.4.1, §10.8 notes).

## Portal drafts

Every change is a draft of Portal steps (§1.4). Fill values from the conversation and from reads of the target; ask for anything still unknown (a code, a data set slug, the operations) **before** writing the draft, so no draft carries a `<placeholder>` the user must invent.

**Message order (every draft):**
1. One line: what the change does and who it affects, then "Nothing has changed yet: someone does these steps in the Portal."
2. The screen: `<portal_url><screen path>` as a link, and the menu path in bold. No `portal_url` → menu path only.
3. Numbered steps. Bold the Portal's labels. Fields as a **Field | Enter | Note** table. Warnings in their step.
4. **You'll see:** the Portal's success message.
5. **If it fails:** the refusals of that procedure (below), each with what to do.
6. **Needs:** the permission the procedure names (§1.4), e.g. `role_dac_policy.create`.
7. The closing question, as written (P2): "Want this as a PDF to hand to someone who can make the change? If a PDF can't be made, you'll get a Markdown file instead."

Only drafts end with that question: not explanations, reads or "not available" answers (P2). A yes is a request for the PDF (P1): follow "Share as PDF".

### Screens (§1.4.1)

| Screen | Menu path | Path |
|---|---|---|
| Data groups list and drawer (tabs `Effective Access`, `Grants`, `Roles`) | **Platform › Admin › Data groups** | `/admin/data-groups` |
| Role Administration | **Platform › Admin › Roles** | `/admin/roles?scope=platform\|app&app=<app slug>&role=<role id>&tab=data_groups` (or `/admin/roles`) |
| Maintenance tools | **Platform › Settings › Maintenance tools** | `/tools/classic` |

### Procedures

- **Create a data group (§1.4.2).** **Add New Data Group** → dialog **New Data Group**: **Code** (required; lower-case letters, digits, underscores, ≤ 50; can't change later), **Name** (required), **Description** → **Create Data Group**. You'll see `Created successfully!`. Fails: `Code is required`, `At most 50 characters.`, `Use underscores instead of hyphens.`, `Spaces aren’t allowed. Use underscores.`, `Use lowercase letters only.`, `Only lowercase letters, numbers and underscores are allowed.`, `Name is required`. Needs `data_group.create`. Then offer grants, exceptions and a role assignment as separate drafts.
- **Edit a data group (§1.4.3).** Row's **Row actions** › **Edit** → **Edit Data Group** (Code read-only: `The code can’t change after the data group is created.`); change Name or Description → **Save Data Group**. You'll see `Saved successfully!`. Needs `data_group.edit`. Allowed on seeded data groups.
- **Delete or purge a data group (§1.4.4).** Seeded → no draft (Safety policy). Otherwise **Row actions** › **Delete** (confirm `Delete "<name>"? Its grants, attribute exceptions and role assignments are removed with it, so users get no data access through this group.` → **Delete**; you'll see `Data group deleted`) or **Purge** (permanent; confirm `Permanently remove "<name>"? This can't be undone. A data group that still has grants, attribute exceptions or role assignments can't be purged.` → **Purge**; you'll see `Data group purged`). Warn in the step: delete removes its grants, exceptions and role assignments; purge can't be undone. Fails (dialog `Can’t delete <name>` / `Can’t purge <name>`): `DATA_GROUP_IN_USE` — data views are tagged with it; re-tag each view first (§1.4.14 procedure); `DATA_GROUP_IS_DEFAULT` — point the `DEFAULT_DATA_GROUP` setting at another data group first; purge only: something still refers to it. Needs `data_group.delete`.
- **Add a grant (§1.4.5).** Click the data group's row to open its drawer → **Grants** tab › **New Grant** (or **Effective Access** tab in Data Group mode › **New Grant**). Dialog **New Grant**: **Target Level** `Global` / `Area` / `Data Set`; **Area** (a published Functional Area code) or **Data Set** (pick from the list; else `Pick a data set from the list`); operations **Read**, **Insert**, **Update**, **Delete**, **Purge** (all off by default); **Attribute default access** `Include` (default) or `Exclude`; **Elevated rights** **Override**, **Suppress Events** (off) → **Save**. You'll see `Grant created successfully`. No Direct Write control: saved with direct write off. Warnings: `Global` reaches every data set except restricted domains (§1.1); an elevated right only when asked. Fails: red box `Managed by <roles>` (403 `ACCESS_DENIED`: a restricted target needs Manage on it, held by the person saving, §1.3); `No domain or data view named "<target>" exists. Choose an existing data set.` (400 `DATA_SET_NOT_FOUND`); `You do not have the role_dac_policy.create permission.` Needs `role_dac_policy.create`.
- **Edit a grant (§1.4.6).** **Grants** tab (or the Effective Access **Grants** band) › row's **Row actions** › **Edit** → **Edit Grant**, same fields; stored direct write is kept → **Save**. You'll see `Grant updated successfully`. Fails as for adding. Needs `role_dac_policy.edit`.
- **Remove a grant (§1.4.7).** Row's **Row actions** › **Remove** → confirm **Remove Grant?** (`Are you sure you want to remove this grant? This action cannot be undone.`) → **Remove**. Permanent. You'll see `Grant removed successfully`. Needs `role_dac_policy.delete`.
- **Set a row rule (§1.4.8).** **Grants** tab › a `Data Set` grant's **Row actions** › **Row rules** (not offered on area or global grants) → drawer `Row rules · <data set>`, one card per operation → **Add rule** (or **Edit rule**). In the builder pick **All** or **Any**; **Add condition**: a column, an operator (`=`, `≠`, `>`, `≥`, `<`, `≤`, `is one of`, `is not one of`, `is empty`, `is not empty`, `overlaps`) and a right side, **Value** or **User** (`current user`, `user's tenant`, `current app`, `user's roles`, `user's data groups`); **Add related record check** for a matching row in another domain (one level only) → **Save rule**. You'll see `<Operation> rule saved`. Fails: `Add at least one condition. An empty rule would allow every row.`; `The rule did not compile` (400 `ROW_RULE_COMPILE_ERROR`); 403 `ACCESS_DENIED` on a restricted data set without Manage; also refused: a non-read rule on a data view, any rule on a function-backed data view. Needs `role_dac_policy.create`.
- **Remove a row rule, or recompile (§1.4.9).** Remove: the card's **Remove rule** → confirm `Remove <operation> rule?` → **Remove**; you'll see `<Operation> rule removed`; needs `role_dac_policy.delete`. Recompile: **Recompile** in the Row rules drawer (no confirmation); a rule that no longer compiles is kept, marked as a compile error, and denies its operation's rows; the Portal warns when any failed; needs `role_dac_policy.edit`.
- **Set attribute exceptions (§1.4.10).** Open `Attributes · <data set>`: from a `Data Set` grant, **Row actions** › **Exceptions** (or its **Attr. Default Access** badge); from an `Area` or `Global` grant, the same menu opens **Data set exceptions** → pick a domain → **Manage attributes** (or **Manage** on an entry); or from **Effective Access**. Tick or untick **Read**, **Write**, **Unmask** per column; **Reset to default** removes an exception (`Attribute reset to default`); **Add exception** picks a column and its flags (at least one) → **Save** (`Exception saved`). Show the columns as a table **Attribute** · **Read** · **Write** · **Unmask**. Watch out: each tick saves at once with no confirmation or message; the setting is shared by every grant covering the data set; enforcement can lag up to 15 minutes (§1.1). Needs `role_dac_exception.create` to save, `role_dac_exception.delete` to reset.
- **Give a data group to a role (§1.4.11).** **Platform › Admin › Roles** → **Platform Roles** or **App Roles** (app roles: pick the **Application**, and the **Tenant**) → select the role → **Data Groups** tab (`Data groups on <role code>`) → **Assign Data Group** → pick in **Data Group** (`Name (code)`) → **Assign Data Group**. You'll see `Assigned <data group> to <role code>`. No valid-from or valid-to: valid from now, no end. The button shows only to someone holding `role_data_group.create`. Fails: `Choose a data group.`; `This data group is already assigned to this role.` (409 `DUPLICATE`); a list of restricted items and their managers (403 `ACCESS_DENIED`). Needs `role_data_group.create`. It can't be done from the data group drawer.
- **Take a data group from a role (§1.4.12).** Role's **Data Groups** tab → the row's remove icon → confirm **Remove Data Group** (`Remove <name> from <role code>? Users lose the record-level access it grants through <role code> at once. <name> itself is not changed.`) → **Remove**. Permanent. You'll see `Removed <name> from <role code>.` Needs `role_data_group.delete`.
- **Clear the data access cache (§1.4.13).** `/tools/classic`, section **Clear Data Access Cache** → **Clear Cache** (no confirmation). You'll see `Cache cleared successfully. Processed count: <n>`. Needs `tools_dac.clear`.
- **Change a data view's data group (§1.4.14).** In the data view editor, **Properties** tab, field **Source data group**; it offers the data groups the person's roles carry, the default data group and the current one; clearing it tags the view with the default data group. A published view keeps its old data group until published again. Screen path and permission: not documented here; give the steps without a link.

Where §1.4 gives a step no failure message (§1.4.7, §1.4.9, §1.4.10, §1.4.12, §1.4.13), write "Any message instead of “<the success message>”" and say the Portal's exact message is not documented.

### Example draft

> Give `finance_readers` read access to the `vendor` domain. Nothing has changed yet: someone does these steps in the Portal.
>
> **Screen:** <portal_url>/admin/data-groups — **Platform › Admin › Data groups**
>
> 1. Click the `finance_readers` row to open its drawer, open **Grants**, press **New Grant**.
>
> | Field | Enter | Note |
> |---|---|---|
> | **Target Level** | **Data Set** | The narrowest level |
> | **Data Set** | `vendor` | Pick it from the list |
> | Operations | **Read** | Leave the others off |
> | **Attribute default access** | **Include** | Every column readable unless an exception says otherwise |
> | **Elevated rights** | none | |
>
> 2. Press **Save**. **You'll see:** `Grant created successfully`.
>
> **If it fails:** `No domain or data view named "vendor" exists. Choose an existing data set.` → check the slug. A red box with `Managed by <roles>` → `vendor` is restricted: someone holding Manage on it must save the grant.
> **Needs:** `role_dac_policy.create`.
>
> Want this as a PDF to hand to someone who can make the change? If a PDF can't be made, you'll get a Markdown file instead.

(Write `<portal_url>` as the real `portal_url` from `pivotly_server_info`.)

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

- Make it only when the user asks ("share", "PDF", "send this to my admin", "I can't do this myself") or says yes to the closing question; asked before there is a draft → send the draft and the PDF in the same reply (P1, P3).
- The user reports the Portal refused a step: explain it from the draft, then offer the PDF in one line, once per conversation (P1).
- Same values as the draft, unchanged (P3). **Requested by** from what the user said about themselves, else left empty; never ask just for the PDF (P4). No secret values (P5). Where the file goes: P7. Fallback to Markdown: P8. One procedure and one script, shared with other Pivotly skills (P9).

| Spec part | Fill with (from the draft) |
|---|---|
| `area` | "Data access control" |
| `ref` | The data group's code (§1.4.2) |
| `title`, `subtitle` | The change in a few words, e.g. "Give finance_readers read access to vendor"; facts: the data group, the grant's level and target, the operations, the exceptions |
| `who_can` | "Someone who can … in the Portal", naming what the draft does: create or edit data groups, delete or purge one, add, edit or remove grants, set, remove or recompile row rules, set attribute exceptions, give a data group to a role or take it from one, clear the access cache |
| `glance` | Intro: what the change does and who it affects. Table **Setting** · **Value**: data group create/edit → Code, Name, Description; delete → the data group, and that its grants, attribute exceptions and role assignments are removed with it; purge → the data group, and that it can't be purged while it still has grants, attribute exceptions or role assignments; grant add/edit → Target Level, Area or Data Set, Operations, Attribute default access, Elevated rights; grant remove → the grant by level, target and operations; row rules → the grant's data set, the operation and the conditions; exceptions → one row per attribute and its resulting access; role assignment → the role code and the data group; cache → what is cleared |
| `needs` | The draft's **Needs** line: `data_group.create`, `data_group.edit`, `data_group.delete`, `role_dac_policy.create`, `role_dac_policy.edit`, `role_dac_policy.delete`, `role_dac_exception.create`, `role_dac_exception.delete`, `role_data_group.create`, `role_data_group.delete` or `tools_dac.clear` |
| `not_in_portal` | Left out: every write here is a Portal step. Deleting or purging a seeded data group gets no draft and no PDF (P6) |
| `steps` | Data group drafts: `link` `/admin/data-groups`, `menu` "**Platform › Admin › Data groups**"; create starts at **Add New Data Group**; edit, delete, purge at the row's **Row actions** menu; grants, row rules and exceptions with `lead` "click the data group's row to open its drawer". Role drafts: `link` `/admin/roles?scope=platform\|app&app=<app slug>&role=<role id>&tab=data_groups` filled in, `menu` "**Platform › Admin › Roles**", **Data Groups** tab. Cache: `link` `/tools/classic`, `menu` "**Platform › Settings › Maintenance tools**", section **Clear Data Access Cache**. Then one step per draft step that changes something: `fields` from the **Field \| Enter \| Note** table (Code and Data Set `code`; Target Level, Attribute default access and Operations `choice`), the Global, Delete, Purge and Elevated rights warnings as `warning`; exceptions as a `table` **Attribute** (`code`) · **Read** · **Write** · **Unmask**, with the shared-settings warning, "saves at once" and the 15-minute lag in `watch_out` and **Add exception** as `small_print`; `expect` each step's success message. §1.4.14 steps carry no `link` |
| `fails` | Each step's refusals from the draft's **If it fails** (`shows`, `means`, `do`), messages exactly as above; steps without a documented message: "Any message instead of “<success message>”", noting the exact message is not documented |
| `changes_example` | e.g. "a different data set" |
| `portal_url` | `pivotly_server_info`'s `portal_url`; left out when unknown |

## User phrasing → call

| User says | Do |
|---|---|
| "what data groups are there", "find the sales group" | `list_data_groups` (+ `filterModel` on `code` / `name`) |
| "what can sales_emea see", "what does this group reach" | `get_data_group_effective_access` with `data_group_id` |
| "show its grants", "is there a global grant" | `list_data_group_grants` (`dacIsDeleted` `equals` `false`) |
| "what row rules does this grant have", "why do reps only see their orders" | `list_grant_row_rules` |
| "which columns are hidden on customer for this group" | `get_data_group_attribute_exceptions` with `data_set` |
| "where does this group have column exceptions" | `list_data_group_exception_data_sets` |
| "which data groups does this role carry" | `list_role_data_groups` with `roleId` |
| "which roles have this data group" | Not in this tool: `assignedRoleCount`, then the drawer's `Roles` tab (Read workflow 7) |
| "what can I see", "my effective access" | `get_my_effective_access` |
| "what data groups do I have" | `list_my_data_groups` |
| "what can user X see" | Not in this tool: Portal **Effective Access** tab, user mode (Read workflow 9) |
| "create a data group", "give X read on Y", "hide the salary column", "add a row rule", "give this role the data group", "remove the grant", "clear the cache" | The matching Portal draft (Procedures), ending with the P2 question |
| "delete the admin data group", "purge platform_operator" | No draft, no PDF: seeded data groups can't be deleted or purged (§1.2, §1.4.4; P6) |
| "share this", "make it a PDF", "send this to my admin", "I can't change data groups myself" | Share as PDF (the draft too, in the same reply, when there is none yet) (P1, P3) |
| "the Portal says "This data group is already assigned to this role."", "it says I don't have access" | Explain the message from the draft, plus one line offering the PDF, once (P1) |
| "make the change for me", "just do it through the API" | Say this skill only reads and drafts; give the Portal draft |

## Pitfalls

- **Removed grants are listed** by `list_data_group_grants` with `dacIsDeleted: true`; filter them out before calling a grant live (§10.1).
- **Unknown ids give empty lists, not errors**, on `list_data_group_grants`, `list_data_group_exception_data_sets` and `list_role_data_groups`; `get_data_group_attribute_exceptions` shows every column as `default` for an unknown data group (§14). An empty answer can mean a wrong id.
- **Exception flags are not access** (§6.5). Use effective access for the result.
- **Several exceptions on one column** (one for every tenant, one for a tenant): `get_data_group_attribute_exceptions` shows one of them; which one is not determinable (§10.3).
- **`area` filters differ:** `list_data_group_exception_data_sets` matches a domain's own area codes only and leaves data views out; effective access also follows published parent areas and covers data views (§14).
- **Display vs enforcement:** effective access is computed now; enforcement may use a cached result for up to 15 minutes. Offer the cache-clear draft only when the user needs the change applied at once (§1.1, §10.8).
- **User mode depends on context:** `get_my_effective_access` counts roles by `system_slug` (default `core`), `app_slug` and `tenant_id`; `list_my_data_groups` applies none, so the two can disagree (§14).
- **Malformed filters on grants and assignments are ignored, not refused** by the API (§5.3); the tool refuses only match-all entries, so check the result really is filtered.
- **`DEFAULT_DATA_GROUP`:** the `default` data group is not seeded, but it can't be deleted while that setting names it (§1.2, §1.4.4).
- **Restricted targets** need Manage on the target for a grant, a row rule or a role assignment; the refusal names who manages it (§1.3, §1.4.5, §1.4.8, §1.4.11).
- **Not exposed by this tool** (doc endpoints with no operation): the roles that carry a data group (§10.7), effective access for another user by id (§10.8 `user_id`), and the caller's profile on its own (§10.9; used only inside `get_my_effective_access`). Output of `get_my_effective_access` when its first step fails is not documented: read the result before relying on it.
