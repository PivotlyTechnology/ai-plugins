---
name: manage-data-access-control
description: "Answer Pivotly data access control (DAC) questions with the read-only MCP tool config-item_data-access-control and draft Portal steps for every DAC change, as a fillable PDF request too: data groups, their grants and attribute exceptions, the data groups a role carries, a data group's effective access and your own, and how DAC relates to roles, user groups, data sets, functional areas, tenants, the access cache and permission claims. Use it whenever someone asks what data a group, a role or they themselves can read or change, even without saying DAC, e.g. what can finance-readers access, why can't I see the bank_account column, which data groups does this role carry, give the finance team read access to the vendor data set, hide or unmask an attribute, create or delete a data group, add a global grant, assign a data group to a role, my access change hasn't applied yet, clear the DAC cache, make this a PDF for my admin."
category: core
---

```skill
category: core
```

# Manage data access control (DAC)

This skill answers questions about Pivotly data access control with the MCP tool `config-item_data-access-control` (seven read operations) and drafts every change as Portal steps for the user to carry out. The tool cannot change anything, and neither can this skill.

`§` numbers cite the internal DAC API reference doc. That doc is not shipped with the plugin: never point a user to it. Everything needed is in this file.

## Policy (read before every answer)

1. **Read and draft only.** Never say you created, changed, assigned, removed or cleared anything. Every change is a Portal draft the user carries out; say "here are the steps", never "done".
2. **No API route for changes, ever.** Never offer API calls, curl, endpoints, HTTP methods, SDK code or scripts to make a change, even when asked or when the Portal can't do it. The Portal (§1.4) is the only path you describe.
3. **Your own access only.** `get_my_effective_access` is always the caller's own access. Never try to read another user's effective access. When asked about someone else, offer (a) the data-group route: which data groups their role carries (`list_role_data_groups`) and each group's access (`get_data_group_effective_access`), or (b) a Portal draft for the Effective Access tab in **User** mode (Draft 6).
4. **One draft message, no approval round-trip.** Write the full draft straight away. Ask first only when you cannot tell which data group, role, data set or area is meant: ask once, as one question, then draft. Look things up with the read operations instead of asking whenever a read can answer it.
5. **Role assignment is not available.** Assigning a data group to a role, or removing it, is not available in the current Portal (§1.4.7). Say so plainly, point the user to a platform administrator, and offer no API route.
6. **Narrowest grant.** Draft the narrowest target that does what was asked (Data Set before Area before Global) and only the operations asked for. Never draft a Global grant with every operation, or the elevated rights Override or Suppress Events, unless the user asked for exactly that; when they do, put the warning at that field.
7. **Never invent a Portal host.** Screen links come only from `portal_url` (see "Screen links").
8. **Reads need no confirmation.** All seven operations are reads with no side effects (§10); retrying is safe. There are no writes here, so there is no review card.
9. **A PDF follows the same rules** (P6). A PDF or Markdown handoff of a draft (see "Share as PDF") carries the draft's values and this policy: Draft 8 is never a step, the narrowest grant, no API routes, no invented host.

## Mental model (§1.1, §1.2, §3.3)

DAC decides which **data sets** a user can reach, which operations they can perform on each, and which **attributes** (columns) they can read, write and see unmasked. A data set is a published domain or a published data view, named by its slug; only enabled data sets count.

| Part | What it is | Relations |
|---|---|---|
| **Data group** | Named, platform-wide principal: `code`, `name`, optional `description`, `info`. No tenant, app or system. Seeded groups carry `info.seed = true`: `admin`, `system-sap`, `system-salesforce`, `system-ora`, `system-wd`, `system-hubspot`. | Owns grants and attribute exceptions; carried by roles. Access is granted only through data groups. |
| **Grant** | One access rule of one data group. Target level `global` (every data set), `area` (every data set in one functional area) or `data_set` (one data set). Operations `read`, `insert`, `update`, `delete`, `purge`, direct write; elevated rights policy override and suppress events; attribute default access `include` or `exclude`. Optionally limited to one tenant. | Shaped per attribute by the same group's attribute exceptions. |
| **Attribute exception** | Per-attribute override of one data group, for one data set and one attribute, with flags `read`, `write`, `unmask`. Optionally limited to one tenant. | Applies to every grant of that group that covers the data set. |
| **Role assignment** | A role carrying a data group, with an optional validity window (`validFrom`, `validTo`, end exclusive). | Links a role to a data group. |
| **Role and user** | A user holds roles directly and through the user groups they belong to. | The user reaches every data group carried by a role they hold, while the assignment is inside its window. |
| **Area** | A functional area, by slug (pattern `^fa-[a-z0-9][a-z0-9_-]{0,124}$`). A data set belongs to the areas listed on its published definition. | An `area` grant targets one area slug. |
| **Tenant** | A grant or exception with no tenant applies in every tenant; one with a tenant applies only in that tenant and wins over a tenant-wide one on the same target or attribute. | Limits grants and exceptions. |

**Which direct roles count for a user** (§1.2). Roles reached through user groups are always added, and every role must match the system slug in use (`system_slug`, default `core`).

| Context | Direct roles that count |
|---|---|
| No app | Platform-scoped roles held without an app or tenant on the assignment. |
| App, no tenant | App-scoped roles of that app, held for that app (or no app), without a tenant. |
| App and tenant | App-scoped roles of that app, and tenant-scoped roles of that app and tenant, held for that app (or no app) and that tenant (or no tenant). |

**Role inclusion does not pass data groups on** (§14.11). A data group reaches only users who hold the role that carries it, directly or through a user group; a role that includes that role does not hand the data group to its own holders.

**How access is merged, for one user and one data set** (§1.2):
1. Each data group's grants on the data set are found: `data_set` grants naming it, `area` grants naming one of its areas, `global` grants. For one group, level and target: tenant-specific beats tenant-wide, then the most recently modified wins.
2. Within each data group the most specific level wins: `data_set` over `area` over `global`.
3. The winning grants of all groups are combined: an operation is allowed when any of them allows it.
4. Attribute rights are worked out per data group (its winning grant plus its own exceptions on the data set), then combined: a right is given when any group gives it. Within one group:
   - `include` turns the attribute's read and write rights on; `exclude` turns both off;
   - a ticked `read` or `write` exception flag gives the opposite of the default; unticked keeps the default;
   - **readable** = grant allows read and the read right is on;
   - **writable** = grant allows insert or update and the read and write rights are both on;
   - **unmasked** = readable and the exception ticks `unmask`. A grant never gives unmask; only an exception does.
5. `read` is turned off when no attribute is readable; `insert` (or `update`) is turned off when no attribute is writable through a grant that allows it. Write access means insert or update (after this step) together with direct write.

**Cache and lag** (§1.2, §14.7). Enforcement results are cached per user, data set, system slug, app and tenant for up to **15 minutes**. Portal changes clear the affected users' entries when they can; otherwise entries expire on their own. Effective access read through the tool is computed live, so it can differ from what is enforced for up to 15 minutes. The Maintenance tools page clears the whole cache (Draft 7). Separately, the list of data sets a user can reach that **search features** use is not cleared by Portal changes or by the cache clear: after any change to data groups, grants, exceptions or role assignments it can keep the old access until it refreshes for that user, by default within an hour (the interval is a platform setting).

**Deleting a data group** removes its grants, attribute exceptions and role assignments with it, so users get no data access through it (§1.2).

**DAC versus permissions (claims) and ACL grants** (§1.2, §3.3). These are three separate layers:
- **Permissions** are claims `<object>.<action>` (for example `data-group.list`) that let a caller use a screen or a read. They come from the caller's roles (direct and through user groups, filtered by the app/tenant context) and from identity claims placed on the caller or their user groups. Matching: object or action `*` (or blank) is a wildcard; the most specific matching claim decides (naming the object beats `*`, then naming the action); at equal specificity deny wins; an allowing `*.*` claim (with no denying `*.*`) allows even when a more specific deny matches. Permissions are global to the object type, not checked per data group, role or user.
- **DAC** decides which data the user can reach. Holding `data-group.list` lets a caller list data groups, not read their data.
- **ACL access lists** protect folders and config items; they do not apply to DAC reads.

## Prerequisites

- The MCP tool `config-item_data-access-control` is connected. Clients see it under exactly this name. The tenant comes from the MCP request's `x-tenant-id` header; headers are not tool inputs.
- Each operation needs a permission (§3.3). A missing one returns a 403 (see "Errors").

| Operation | Permission |
|---|---|
| `list_data_groups` | `data-group.list` |
| `list_data_group_grants` | `role-dac-policy.list` |
| `get_data_group_attribute_exceptions`, `list_data_group_exception_data_sets` | `role-dac-exception.list` |
| `list_role_data_groups` | `role-data-group.list` |
| `get_data_group_effective_access` | `effective-access.view` |
| `get_my_effective_access` | `effective-access-user.view` |

- For screen links: `pivotly_server_info` (see "Screen links").

## Tool: `config-item_data-access-control`

Read-only (tool description and §10: every operation is a read with no side effects). Input `{ operation, args }`; `args` omitted = `{}`. Unknown `args` keys are rejected by the tool. Results are the raw API response: `{ data, meta, status, error, pagination? }` (§4.1). The tool listing has no output schema; the shapes below are from the doc.

### Inputs (`args`)

| Property | Type | Used by | Required | Default | Notes |
|---|---|---|---|---|---|
| `dataGroupId` | string, full UUID | `list_data_group_grants`, `get_data_group_attribute_exceptions`, `list_data_group_exception_data_sets` | yes for these | | 8-4-4-4-12 hex, any case. From `list_data_groups` `id`. |
| `roleId` | string, full UUID | `list_role_data_groups` | yes | | Role id; ask the user, or the caller's own roles via `config-item_roles-permissions` (`list_my_roles`) if connected. |
| `data_set` | string | `get_data_group_attribute_exceptions` | yes | | A published **domain** slug; trimmed and lowercased; data views are not supported (404). |
| `area` | string | `list_data_group_exception_data_sets`; both effective-access ops | no | | Functional area slug (`fa-…`), exact match. On the exception list at least 1 character when sent; on effective access blank = absent. |
| `page` | integer ≥ 0 | the four lists | no | `0` | Zero-based. |
| `pageSize` | integer 1–100 | the four lists | no | `25`; `10` on `list_data_group_exception_data_sets` | |
| `sortModel` | array of `{ field, sort: asc \| desc }` | `list_data_group_grants`, `list_data_groups`, `list_role_data_groups` | no | each list's own order | An array, not a JSON string; the tool JSON-encodes it. Applied in order. |
| `filterModel` | array of `{ field, operator, value? }` | same three | no | | Operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`; value string, number, boolean or null; combined with AND. |
| `data_group_id` | string, UUID | `get_data_group_effective_access` | yes | | Note the snake_case (the list ops use `dataGroupId`). Version digit 1–8, variant 8/9/a/b; nil and lowercase all-f accepted. |
| `system_slug` | string | both effective-access ops | no | `core` | Blank = `core`. In user mode only roles of this system slug count. |
| `app_slug` | string | both effective-access ops | no | | Blank = absent. Sets the app context for the user's direct roles. |
| `tenant_id` | string, UUID | both effective-access ops | no | | Tenant-limited grants and exceptions for it are used with tenant-wide ones; without it, tenant-wide only. |
| `search` | string | both effective-access ops | no | | Lists only data sets whose slug contains it, ignoring case; blank = absent. |
| `limit` | integer 1–500 | both effective-access ops | no | all | |
| `offset` | integer 0–2147483647 | both effective-access ops | no | `0` | |

`sortModel` / `filterModel` `field` must be a response key of that list, spelled exactly (grant row keys §6.1, data group keys §6.4, role assignment keys §6.5 below); the tool rejects any other key.

### `list_data_groups` (§10.4)
Every data group that is not deleted. Default order `createdAt`, newest first.
Row (§6.4): `id`, `version`, `tenantId` (always null), `appSlug` (always null), `code`, `name`, `description`, `info` (`seed: true` on seeded), `grantCount`, `attributeExceptionCount`, `assignedRoleCount` (not-deleted assignments, current or not), `hasGlobalGrant`, `isDeleted` (always false), `deletedAt`, `createdBy`, `createdByIdentity`, `createdAt`, `modifiedBy`, `modifiedByIdentity`, `modifiedAt`.
Find one group by code: `{"operation":"list_data_groups","args":{"filterModel":[{"field":"code","operator":"equals","value":"finance-readers"}]}}`. No match → `data: []`.

### `list_data_group_grants` (§10.1)
A data group's grants, default order `dacCreatedAt` newest first. **Deleted grants are listed** with `dacIsDeleted: true`; add `{"field":"dacIsDeleted","operator":"equals","value":false}` for live grants only.
Row (§6.1): `dacPolicyId` (grant id); the owning data group as `roleId`, `roleCode`, `roleName`, `roleDescription`, `roleInfo` (the `role…` names are historical) and again as `principalId`, `principalEntityType` (`data_group`), `principalCode`, `principalName`; `roleScope`, `roleSystemSlug`, `roleAppSlug`, `roleTenantId` (null for a data group); `dacTargetLevel` (`global` | `area` | `data_set`), `dacTarget` (null, area slug or data set slug), `dacAttributeDefaultAccess` (`include` | `exclude`), `dacReadAccess`, `dacInsertAccess`, `dacUpdateAccess`, `dacDeleteAccess`, `dacPurgeAccess`, `dacDirectWriteEnabled`, `dacPolicyOverrideAccess`, `dacSuppressEventsAccess`, `dacPolicyTenantId` (null = every tenant), `tenancyAlignmentOk`, `dacIsDeleted`, `dacDeletedAt`, `dacCreatedAt`, `dacCreatedBy`, `dacCreatedByIdentity`, `dacModifiedAt`, `dacModifiedBy`, `dacModifiedByIdentity`, `dacInfo` (`seed: true` on seeded grants).
Unknown or deleted data group → `data: []`, not an error.

### `get_data_group_attribute_exceptions` (§10.2)
One row per attribute of the domain `data_set`, in the domain's column order; not paged.
Row (§6.2): `attribute`, `read`, `write`, `unmask`, `source` (`exception` | `default`), `exceptionId` (null when `default`).
**The flags are exception flags, not access** (§14.5): a ticked flag flips the grant's default, so `read: true` under an `include` grant means the attribute is **hidden**. Use effective access for the result. Tenants are ignored here; with two live exceptions on one attribute, one of them is returned, unspecified which (§14.6). Unknown data group → every row `default`, all flags false.
`{"operation":"get_data_group_attribute_exceptions","args":{"dataGroupId":"0199f3a2-5b1c-7d40-9e21-3a4b5c6d7e8f","data_set":"invoice"}}`

### `list_data_group_exception_data_sets` (§10.3)
The data sets where the group has attribute exceptions, ordered by `data_set`, no sort or filter.
Row (§6.3): `data_set`, `exception_count` (across all tenants), `unmasked`. With `area`, only enabled domains of that area (data views never match). Follow up with `get_data_group_attribute_exceptions` per data set.

### `list_role_data_groups` (§10.5)
The data groups a role carries, default order `createdAt` newest first.
Row (§6.5): `id` (assignment id), `version`, `entityId` (role id), `dataGroupId`, `validFrom`, `validTo` (exclusive; null = open), `isActive` (now inside the window), `info`, `roleCode`, `roleName`, `roleScope` (`platform` | `app` | `tenant`), `dataGroupCode`, `dataGroupName`, `dataGroupDescription`, `createdBy`, `createdByIdentity`, `createdAt`, `modifiedBy`, `modifiedByIdentity`, `modifiedAt`.
Assignments outside their window are listed with `isActive: false` (filter `isActive` `equals` `true` for current ones). Rows stay listed even when the role or data group itself is deleted (§14.10).

### `get_data_group_effective_access` (§10.7, data group mode)
The live effective access of one data group (`data_group_id`), with optional `system_slug`, `app_slug`, `tenant_id`, `area`, `search`, `limit`, `offset`. Result: see "Reading effective access".
`{"operation":"get_data_group_effective_access","args":{"data_group_id":"0199f3a2-5b1c-7d40-9e21-3a4b5c6d7e8f","area":"fa-finance"}}`

### `get_my_effective_access` (§10.8 then §10.7, user mode)
The caller's own effective access: the tool reads the caller's id and asks for that user's access. Takes the same optional fields, no id. Needs `effective-access-user.view`. Not documented: whether the result also carries the caller's profile; read the result before relying on anything beyond §6.6. `subject.data_groups[].via_roles` shows which of the caller's roles brought each group.

## Reading effective access (§6.6)

`data` is one object:
- `subject`: `mode` (`data_group` | `user`), `id`, `code`, `name`, `description` (data group mode), `data_groups[]` `{ data_group_id, code, via_roles[{ role_id, code }] }` (`[]` when the user reaches none).
- `context`: `system_slug`, `app_slug`, `tenant_id` used. `computed_at`: when it was computed (live; enforcement may lag up to 15 minutes).
- `universe`: `data_set_count`, `domain_count`, `data_view_count` of all enabled data sets (never narrowed).
- `global`: `granted`, `operations_basis` (`configured`), `operations` (null when not granted), `attribute_default_access`, `sources[{ data_group_id, policy_id, via_roles }]`. **Configured flags, not merged access.** Data sets reached only through a global grant are not listed individually.
- `areas[]`: one band per targeted area, ordered by `area`: `area`, `data_set_count`, `operations_basis`, `operations` (configured), `attribute_default_access`, `sources`, `data_sets[]` (this page's data sets in the area, each with `overridden_by`: the winning `data_set` grants that beat the area, or null).
- `data_sets[]`: data sets where a `data_set` grant wins in at least one group, ordered by `data_set`, each with `overrides` (less specific grants it displaced).
- `paging`: `limit`, `offset`, `returned`, `has_more`. `area`, `search`, `limit`, `offset` narrow only the listed data sets.

Data set row: `data_set`, `kind` (`domain` | `data_view`), `operations` (**merged**: `read`, `insert`, `update`, `write`, `delete`, `purge`, `direct_write`, `policy_override`, `suppress_events`), `attributes` { `posture`, `total`, `granted` (readable), `denied`, `excepted` (= denied), `unmasked` }, `attribute_write_unmask_applicable` (true only for domains), `resolve_error` (non-null = merge failed, row reports no access), `sources[{ data_group_id, policy_id, level, target, via_roles }]`.

| `posture` | Say |
|---|---|
| `none` | no attribute readable |
| `all` | every attribute readable |
| `all_except` | some hidden, and a winning grant includes by default |
| `n_of_m` | some readable, and no winning grant includes by default |

When explaining, translate: `include` = "all columns visible unless excepted", `exclude` = "columns hidden unless excepted", `write` = "can save changes (insert or update plus direct write)".

## Errors → next action

| Result | Meaning | Do |
|---|---|---|
| Tool rejects the input (pattern, enum, unknown key) | Malformed id (not a full UUID), wrong key, wrong type | Fix it yourself and call again; ids come from the reads. |
| 403 `{"error":"Authorization failed. You don't have access to perform this action."}` (not the standard envelope) | Caller lacks the operation's permission (table above) | Tell the user which permission is missing in plain words; don't retry. Offer the matching Portal screen if they have access there. |
| 404 `Data set not found in …: <data_set>` | `data_set` is not a published domain (data views unsupported) | Check the slug; for a data view use effective access instead. |
| 500 `No active data_group entity with that id` | Unknown or deleted data group | Look it up with `list_data_groups`. |
| 500 `No active user entity with that id` | Caller's user not found | Report; don't retry. |
| 400 `Too big: expected number to be <=100` etc. | Paging out of range | Fix the value. |
| 400/403/409/500 with `error_code` (effective access only) | Platform failure while computing | Report the message; don't retry blindly. |
| 401 (`Token validation failed`, `USER_NOT_IN_IAM`, …) | Connection or sign-in problem | Ask the user to reconnect; don't retry in a loop. |
| `data: []` on a list | Unknown id, or nothing there: never a not-found error (§14.3) | Check the id before concluding "no access". |

## Shared mechanics

- **Ids** are full UUIDs; get them from `list_data_groups` (`id`), grants (`dacPolicyId`), assignments (`dataGroupId`, `entityId`). Never guess or shorten one.
- **Paging**: lists return `pagination` `{ page, page_size, total_records }`; page past the end = empty list. Effective access pages with `limit`/`offset` and `data.paging.has_more`. Count and page are read separately, so `total_records` can disagree with rows after a concurrent change.
- **Spelling mix is real**: list ops take `dataGroupId`/`roleId`/`pageSize` (camelCase); `data_set`, `data_group_id`, `system_slug`, `app_slug`, `tenant_id` are snake_case; response keys follow each row's own style. Copy them as written.
- **Filters**: `contains`/`startsWith`/`endsWith` are case-insensitive and only apply to string values (`%` and `_` act as wildcards); `equals` is skipped when value is null; on an id field a partial UUID matches as a substring; a value of the wrong type for the field fails with 500 (e.g. a string on a boolean).

## Screen links

Before the first Portal link in a conversation, call `pivotly_server_info` once (no arguments) and take `portal_url` (the Portal web app address, no trailing slash). Don't mention the call. Reuse the value for the rest of the conversation.
- `portal_url` present: open every draft with `<portal_url>` + the screen path below, then the menu path as a fallback.
- `portal_url` absent (or the call fails): ask the user once for their Portal address. Never invent a host and never use a sample host.

| Screen | Link | Menu path | Deep link |
|---|---|---|---|
| Data Groups (§1.4.1) | `<portal_url>/admin/data-groups` | Admin → Data Groups | None: no query parameters; the record drawer is not in the URL. Give the link, then "find the row in the grid and click it". |
| Tools (§1.4.8) | `<portal_url>/tools` | Tools | |
| Maintenance tools page (§1.4.8) | `<portal_url>/tools/classic` | Tools → Maintenance card | |
| Roles (§1.4.9) | `<portal_url>/admin/roles` | Not documented; fallback: Data Groups drawer → **Roles** tab → **Roles** link | Query parameters below. |

Roles screen parameters (§1.4.9), only these, only under their conditions:
- `scope=app` shows application roles; without it, platform roles.
- `app=<app slug>`: only with `scope=app`; unknown or missing shows the first app by slug.
- `role=<role id>`: selects that role only if it is among the roles loaded for the scope and app in effect (sorted by code, 50 at a time); otherwise the first role shows. Add it only when you know the role id; tell the user to pick the role if it is not selected.
- `tab=`: `permissions`, `included`, `access_control` or `users` (Permissions, Included Roles, Access Control, Users tabs).
Example: `<portal_url>/admin/roles?role=0199f3a1-1a2b-7c3d-8e4f-5a6b7c8d9e0f&tab=users` (a platform role). How tenant-scoped roles are reached on this screen is not documented: link without `scope` and tell the user to pick the role.

## Portal drafts

Every change is ONE complete message, in this order:
1. A short plain-words summary of what the change does (and who it affects).
2. The screen link and the menu path fallback.
3. Numbered steps with the exact Portal labels in **bold** (as in §1.4).
4. Field entries as a table `Field | Enter | Note`.
5. Warnings placed at the exact field or step they concern.
6. The success message to expect, and the failure message.
7. The permission the user needs, in plain words.
8. The closing line, as written (P2): "Can't make this change yourself? Ask me for a PDF to send to someone who can." Draft 8 is not a draft and gets no closing line.

No `- [ ]` checklists. Use backticks only for literal values the user types (code, data set slug); labels go in bold, messages in quotes. Resolve what you can with reads before drafting (the data group's code, its grants, the grant's default access); ask once only if the target is ambiguous.

**Example: create a data group**
> This creates a new, empty data group "Sales Readers". It gives nobody access until it has grants and a role carries it.
>
> Open [Data Groups](PORTAL_URL/admin/data-groups) (menu: Admin → Data Groups).
> 1. Click **Add New Data Group**. The dialog "Create New Data Group" opens.
> 2. Fill in the fields:
>
> | Field | Enter | Note |
> |---|---|---|
> | **Code** | `sales-readers` | Required. Only lowercase letters, numbers, hyphens and underscores. |
> | **Name** | `Sales Readers` | Required. |
> | **Description** | `Read access to sales data` | Optional. |
> 3. Click **Save Data Group**. You should see "Created successfully!". If it fails you'll see the server's message, or "Failed to create data group".
>
> You need the data-group.create permission.
>
> Can't make this change yourself? Ask me for a PDF to send to someone who can.

PORTAL_URL stands for the real `portal_url` value. In a draft, write the link as plain text or a Markdown link, never in backticks.

### Draft 1: create or edit a data group (§1.4.2)
Create: **Add New Data Group** → "Create New Data Group". Edit: row action **Edit** → "Edit Data Group". Fields **Code** (required; pattern `^[a-z0-9-_]+$`, else "Code must contain only lowercase letters, numbers, hyphens, and underscores"), **Name** (required), **Description** (optional). **Save Data Group** → "Created successfully!" / "Saved successfully!"; failure: the server's message, or "Failed to create data group" / "Failed to update data group". Needs data-group.create or data-group.change.

### Draft 2: delete a data group (§1.4.3)
Row action **Delete** (not shown for seeded data groups, `info.seed = true`: if the target is seeded, say it cannot be deleted in the Portal). Dialog "Delete Data Group?" asks: Delete "<name or code>"? Its grants, attribute exceptions and role assignments are removed with it, so users get no data access through this group. → **Delete**. Success "Data group deleted"; failure the server's message, or "Failed to delete data group". Needs data-group.delete.
Warning at the **Delete** step: every grant, exception and role assignment of the group goes with it; users lose the access it gave (check `assignedRoleCount` first and say how many roles carry it).

### Draft 3: add or edit a grant (§1.4.4)
1. On the Data Groups screen, click the data group's row. The drawer opens on **Effective Access**; open **Grants**.
2. Click **New Grant** (dialog "New Grant"), or use a grant's **Edit** action (dialog "Edit Grant").
3. Fields:

| Field | Enter | Note |
|---|---|---|
| **Target Level** | Data Set, Area or Global | Narrowest that fits. Global = every data set (warn). |
| **Area** (Area level) | pick the published functional area | Shown for Area. |
| **Data Set** (Data Set level) | the data set slug, e.g. `vendor` | Typed. |
| **Operations** | tick Read, Insert, Update, Delete, Purge, Direct Write as asked | Write access needs Insert or Update plus Direct Write. Warn at Delete and Purge. |
| **Attribute default access** | Include or Exclude | Include = all columns visible and writable unless excepted; Exclude = hidden unless excepted. |
| **Elevated rights** | Override, Suppress Events: leave unticked unless asked | Warn here: elevated rights. |

4. Click **Save** → "Grant created successfully" or "Grant updated successfully".
Needs role-dac-policy.create or role-dac-policy.change.
Warning when editing: the **Grants** tab shows at most the first 25 grants (newest first); if `grantCount` is above 25, say the grant may not be listed there.
The documented Portal steps have no tenant field: if a tenant-limited grant is asked for, say the documented steps don't cover it.

### Draft 4: remove a grant (§1.4.4)
Drawer → **Grants** → the grant's **Remove** action → confirm "Remove Grant?" with **Remove**. The grant is removed permanently (not kept as a deleted grant). Success "Grant removed successfully"; failure the server's message, or "Failed to remove grant". Needs role-dac-policy.delete. Identify the grant for the user by level, target and ticked operations (from `list_data_group_grants`).

### Draft 5: set attribute exceptions (§1.4.5)
1. Drawer → **Grants** → click the grant's attribute default access badge (Include or Exclude).
   - Data Set grant: the drawer "Attributes · <data set>" opens.
   - Area or Global grant: the dialog "Data set exceptions" opens; pick the data set in **Data set**, then the attributes drawer opens.
2. Tick or untick **Read**, **Write**, **Unmask** per attribute. Warning here: these settings are shared by every grant of this group that covers the data set. Each change saves at once; no success message. Failure: the server's message, or "Failed to save attribute state".
3. For an attribute without an exception: **Add exception** → dialog "Add field exception" → choose **Attribute**, tick Read, Write or Unmask, save → "Exception saved"; failure the server's message, or "Failed to save exception".
4. To remove an exception: **Reset to default** (only on rows that have one). Removed permanently → "Attribute reset to default"; failure the server's message, or "Failed to reset attribute".
Needs role-dac-exception.create, and role-dac-exception.delete for a reset.

Which box to tick depends on the winning grant's default (read it with `list_data_group_grants` first; §1.2):

| Goal for the attribute | Default `include` | Default `exclude` |
|---|---|---|
| Hide it | tick **Read** | no exception (Reset to default) |
| Visible, read-only | tick **Write** | tick **Read** |
| Visible and writable | no exception | tick **Read** and **Write** |
| Unmasked | also tick **Unmask** (attribute must stay readable) | tick **Read** and **Unmask** |

Unmask is never given by a grant, only by an exception. Readable also needs the grant to allow Read; writable needs Insert or Update. Another data group of the same user can still give the right (any group is enough), so check `sources` in effective access before promising a column is hidden.

### Draft 6: view effective access (§1.4.6)
Click the data group's row; the drawer opens on **Effective Access**. **Data Group** shows this group's access (needs effective-access.view; its grant and exception lists need role-dac-policy.list and role-dac-exception.list). For a user: switch to **User**, use **Select a user** (placeholder "Search users...", "No users found" when nothing matches; "Select a user to see their effective access." until chosen); needs effective-access-user.view and user.list. **Find a data set…** narrows the list; **Refresh** recomputes. This is the route for another user's access.

### Draft 7: clear the access cache (§1.4.8)
Link: portal_url + `/tools/classic` (menu: **Tools** → **Maintenance** card, "Legacy tools — domain delete, connector upload, and utilities."). Find "Clear Data Access Cache" and click **Clear Cache** → "Cache cleared successfully. Processed count: <n>"; failure "Failed to clear DAC cache". Needs tools-dac.clear.
Note in the draft: this clears the whole enforcement cache for everyone; the data set list that search features use is not cleared and may keep old access until it refreshes (by default within an hour).

### Draft 8: assign a data group to a role, or remove it (§1.4.7)
Not a draft. Say: this is not available in the current Portal. The Roles screen has no data group tab, and the data group's **Roles** tab is read-only (it shows "Assigned from the Role screen. To assign this data group to a role." with a **Roles** link, "{n} role(s) carry this data group", columns Role, Code, Assigned). Ask a platform administrator to make the change. Offer no API route. You can still show which data groups a role carries (`list_role_data_groups`).

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

- **When** (P1): only when the user asks ("share this", "make it a PDF", "send this to my admin"). When the user reports the Portal refused a step, answer it, then offer the PDF in one line, once. Never check the user's permissions first.
- **Same values** (P3): the spec is built from the draft in the conversation. Asked before there is a draft → the draft and the PDF in one reply.
- **Requester** (P4): what the user said; otherwise the PDF keeps an empty **Requested by** field. Never ask just for the PDF.
- **Where, fallbacks, one script** (P7–P9): in `references/share-as-pdf.md`. The script and that file are the same in `manage-roles-permissions` and `manage-variables-secrets`.

What fills the spec here:

| Spec part | From this skill |
| --- | --- |
| `area` | "Data access control" |
| `ref` | The data group's code (§1.4.2) |
| `title`, `subtitle` | The change in a few words, e.g. "Give finance-readers read access to vendor"; facts: the data group, the grant's level and target, the operations, the exceptions |
| `who_can` | "Someone who can … in the Portal", naming what the draft does: create or edit data groups, delete one, add or remove grants, set attribute exceptions, clear the access cache |
| At a glance | Intro: the draft's summary of what the change does and who it affects. Table **Setting** · **Value**: Draft 1 Code, Name, Description; Draft 2 the data group, and that its grants, exceptions and role assignments go with it; Draft 3 Target, Operations, Attribute default access, Elevated rights; Draft 4 the grant by level, target and operations; Draft 5 one row per attribute and its resulting access; Draft 7 what is cleared |
| You'll need | The draft's permission line, plus `data-group.list` for the Data Groups screen (§1.4.1) |
| Not in the Portal | Draft 8, when the change needs a data group given to or taken from a role (Policy 5, P6); deleting a seeded data group (Draft 2) |
| Steps | **Open the data group:** `link` `/admin/data-groups`, `menu` "**Admin → Data Groups**", `lead` "find the row in the grid and click it": the screen has no deep link. Draft 7 instead opens `link` `/tools/classic`, `menu` **Tools** → **Maintenance** card.<br>Then one step per draft step that changes something: `fields` from its `Field \| Enter \| Note` table (Code and Data Set `code`; Target Level, Attribute default access and Operations `choice`), with the Global, Delete, Purge and Elevated rights warnings as `warning`; `expect` its success message.<br>Exceptions (Draft 5): a `table` **Attribute** (`code`) · **Read** · **Write** · **Unmask**; the shared-settings warning, "saves at once" and the 15-minute lag in `watch_out`; **Add exception** as `small_print` |
| If something fails | Each draft step's failure message, each "or the server's message": "Failed to create data group", "Failed to update data group", "Failed to delete data group", "Failed to remove grant", "Failed to save attribute state", "Failed to save exception", "Failed to reset attribute", "Failed to clear DAC cache"; and "Error fetching data groups" when the grid can't load (§1.4.1). Saving a grant has no documented failure message (§1.4.4): write the row as "Any message instead of “Grant created successfully”" and say the Portal's exact message is not documented |
| `changes_example` | e.g. "a different data set" |

A secret, a token or a password never goes in the spec (P5).

## Workflows (reads)

**What can data group X access?** `list_data_groups` (filter `code` `equals`) → `id` → `get_data_group_effective_access` with `data_group_id`; page with `limit`/`offset` while `paging.has_more`. Explain `global`, `areas[]` and `data_sets[]` separately. For the grants behind it: `list_data_group_grants` (live only).

**What can I access?** `get_my_effective_access` (add `app_slug`/`tenant_id`/`system_slug` when the user names a context). Name the data groups and the roles that brought them (`subject.data_groups[].via_roles`).

**What can user Y access?** Not readable here (Policy 3). Offer: which data groups their role carries (`list_role_data_groups` with a role id the user gives) and each group's access, or Draft 6 (User mode).

**Which data groups does role R carry?** `list_role_data_groups` with `roleId`; filter `isActive` `equals` `true` for current ones and mention expired ones.

**Which roles carry data group X?** Not among this tool's operations. Give the count from `list_data_groups` (`assignedRoleCount`, includes assignments outside their window) and a Portal pointer: Data Groups → the row → **Roles** tab.

**Why can't I see column C in data set D?** `get_my_effective_access` with `search` D → check `operations.read` and `attributes`. Then, for each data group in `sources`, `list_data_group_grants` (winning grant's default) and `get_data_group_attribute_exceptions` (domain only) → apply the merge rules; remember one group's readable attribute is enough. If a change was made in the last 15 minutes, mention the cache (Draft 7) and the search list lag.

**Where does group X have exceptions?** `list_data_group_exception_data_sets` → `get_data_group_attribute_exceptions` per data set; explain flags against the grant's default, never as access.

**Change requests** (create, edit, delete, grant, exception, cache): read what you need, then write the matching Draft in one message.

## User phrasing → call

| User says | Do |
|---|---|
| "list data groups", "is there a finance group?" | `list_data_groups` (`filterModel` on `code` or `name`) |
| "what grants does X have?" | `list_data_group_grants` (+ `dacIsDeleted` `equals` false) |
| "what can X see?", "X's access to vendor" | `get_data_group_effective_access` (`search`: `vendor`) |
| "what can I access?", "do I have write on invoice?" | `get_my_effective_access` |
| "what can Jane see?" | Policy 3: data-group route or Draft 6 |
| "which columns are hidden for X on invoice?" | `get_data_group_attribute_exceptions` + grant default |
| "where does X have exceptions?", "what's unmasked?" | `list_data_group_exception_data_sets` |
| "which data groups does this role carry?" | `list_role_data_groups` |
| "who gets data group X?" | `assignedRoleCount` + Portal Roles tab; users of a role: Roles screen `tab=users` |
| "create / rename / delete a data group" | Draft 1 / Draft 2 |
| "give X read on vendor", "add a global grant" | Draft 3 (narrowest; warn on Global) |
| "remove that grant" | Draft 4 |
| "hide / mask / unmask salary for X" | Draft 5 |
| "assign this data group to a role" | Draft 8 (not available) |
| "my change hasn't applied", "clear the DAC cache" | Explain lag; Draft 7 |
| "share this", "make it a PDF", "send this to my admin", "I can't change data groups myself" | Share as PDF; with no draft yet, the draft and the PDF in one reply (P1, P3) |
| "the Portal says "Failed to create data group"", "it says I don't have access" | Explain the message from the draft, then one line offering the PDF, once (P1) |
| "how does DAC relate to roles / permissions / ACLs?" | Mental model |

## Pitfalls

- **Exception flags are not access.** `read: true` under `include` means hidden (§14.5).
- **Global grants are summarised, not listed**: a group with only a global grant shows empty `areas` and `data_sets`; read `global`.
- **`global` and `areas[].operations` are configured flags**; only data set rows carry merged access.
- **Deleted grants** appear in `list_data_group_grants` unless filtered (§14.4).
- **Role inclusion** does not pass data groups on (§14.11); **system slug**: user mode counts only roles of `system_slug` (default `core`, §14.12).
- **Lag**: effective access is live; enforcement may lag up to 15 minutes, and search features' data set list up to its refresh interval (by default an hour).
- **Unknown ids return empty lists** (§14.3), so "no rows" can mean a wrong id.
- **Layer difference**: the REST doc says sort/filter on an unknown key is silently dropped and path ids are not format-checked (§5.1, §14.2); the tool instead rejects unknown `field` keys and requires full UUIDs. Trust the tool's error.
- **Data views**: `get_data_group_attribute_exceptions` and the `area` filter of `list_data_group_exception_data_sets` cover domains only.
- **Count vs Portal**: the Portal Grants tab shows at most 25 grants; `grantCount` may be higher.

## Not documented (gaps)

- Tool output schema: none in the listing; shapes above come from the doc (§6). For `get_my_effective_access`, whether the caller profile is included in the result is not documented.
- No tool operation lists the roles that carry a data group (§10.6 exists in the doc but not in the tool).
- The Roles screen's menu path, and how tenant-scoped roles are selected on it.
- A tenant field in the Portal grant and exception steps.
- How an administrator assigns a data group to a role (§14.1: open).
