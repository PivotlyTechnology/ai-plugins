---
name: manage-data-access-control
description: Draft Pivotly Data Access Control changes (data groups, their grants, attribute exceptions and role assignments, clearing the access cache) as one message of step-by-step Portal instructions, and answer access questions with the read-only MCP tool config-item_data-access-control (effective access, data groups, a role's data groups, grants, attribute exceptions). Use it whenever someone asks what data they or a group of users can see or change, even without saying DAC, e.g. what data can I access, why can't I see the email column on customers, give the sales analyst role read access to the orders domain, create a data group for EMEA sales, hide salary from HR analysts, which data groups does this role have, unmask the phone attribute, my access change hasn't applied yet.
category: core
---

```skill
category: core
```

# Manage Pivotly Data Access Control

This skill does two things:

1. **Answers access questions** with the seven read operations of the MCP tool `config-item_data-access-control`.
2. **Drafts changes** (data groups, grants, attribute exceptions, role assignments, clearing the access cache) and gives the user **one complete message** with the Portal steps to make them. The tool cannot change anything. The Portal is the only way to make a change.

`§` numbers cite the internal Data Access Control API reference (`data_access_control`, revision 2026-10-23). That document is **not shipped** with this plugin. Use the numbers as citations only, and never tell the user to open the document.

## Safety rules

- **Never say you created, changed, assigned, removed or cleared anything.** You only read and draft. Phrase changes as steps for the user: "In the Portal, click …", never "I've added the grant".
- **Never offer API calls, curl, endpoints, SDK code or scripts to make a change**, even when asked. The Portal is the only route (§1.1, §1.2). If the user asks for an API or script route, say that changes to data access control are made in the Portal, and give the Portal steps.
- **Never read another user's effective access.** `get_my_effective_access` always returns the caller's own access. It takes no user id, and no other operation reads a user's access (§1.1). If someone asks "what can Jane see?", say this can't be read here. Offer what can be read: the effective access of the data groups that Jane's roles carry (`get_data_group_effective_access`). The Portal's **Effective Access** tab with the switch on **User** also shows it (it needs `effective-access-user` / `view` and `user` / `list`).
- **Never draft a global grant with every right** (Target Level **Global** with all of **Read**, **Insert**, **Update**, **Delete**, **Purge**, **Direct Write**) unless the user explicitly asks for exactly that. Prefer the narrowest target that does the job (**Data Set**, then **Area**) and only the rights asked for. Leave **Override** and **Suppress Events** off unless they are asked for by name. The Portal calls both "Elevated right — grant narrowly" (§1.2.5).
- **Reads need no confirmation.** The tool only reads, so there is no write gate. Run reads freely to ground a draft.
- **No approval step before the steps.** Don't send a plan and wait for a yes. Give the complete Portal message in one reply. Ask first only when you can't tell *which* data group, role, data set or area is meant. Ask that once, as one question.

## Mental model

- A **data set** is a published domain or a published data view (§1).
- A **data group** is a named, platform-wide container of access rules. It is not tied to a tenant or an app (§6.1). A data group gives no access until it has grants and is assigned to a role.
- A **grant** belongs to a data group. It gives operation rights on a target: every data set (`global`), every data set in an area (`area`), or one data set (`data_set`). It also sets the **attribute default access**, `include` or `exclude` (§6.2, §7.1, §7.2).
- An **attribute exception** belongs to a data group, a domain and an attribute. It has `read`, `write` and `unmask` flags (§6.3). It applies to **domains only** (§1.2.8, §10.2).
- A **role assignment** links a data group to a role. Users reach data groups through the roles they hold, directly or through a user group (§6.5, §1.2.3).
- **Effective access** is the computed result for one data group or for the caller, across every data set (§6.6). It is computed with the same rules the platform enforces (§6.7).
- **When changes apply:** there is no draft or publish stage. A change applies when it is saved in the Portal. Enforcement uses a cache that can lag up to **15 minutes** (§1, §1.2).

## Prerequisites

- **Only platform roles count, for the MCP reads and for the Portal.** The MCP server never sends `x-app-slug`, and the Portal sends neither `x-app-slug` nor `x-tenant-id`. So a permission counts only when it comes from a `platform` role assigned with no app or tenant (directly or through a user group), or when it is given directly to the user or their user group (§1.2, §3.3). App and tenant roles don't help.
- **Each read needs one permission** (§3.2). Holding it allows the read for any id.

| Operation | Permission (object type / action) |
|---|---|
| `get_my_effective_access` | `effective-access-user` / `view` |
| `get_data_group_effective_access` | `effective-access` / `view` |
| `list_data_groups` | `data-group` / `list` |
| `list_role_data_groups` | `role-data-group` / `list` |
| `list_data_group_grants` | `role-dac-policy` / `list` |
| `list_data_group_exception_data_sets`, `get_data_group_attribute_exceptions` | `role-dac-exception` / `list` |

- **The Portal does not check permissions in advance.** It shows every control to every signed-in user, and a change is refused only when it is saved (§1.2). So every drafted message names the permission each step needs (table in "Portal procedures").
- To give a role a missing permission, add a claim with that object type and action in the Portal. The `manage-roles-permissions` skill drafts those steps.

## Tool: `config-item_data-access-control`

Read-only. Input `{ operation, args }`. `args` may be omitted (it then counts as `{}`). Request headers are not tool inputs: the tenant comes from the MCP request's `x-tenant-id` header. Ids are **full UUIDs** (the schema enforces the format).

**Output:** the tool has no output schema. Results are the raw API response: `{ data, meta, status, error, pagination? }` on success (§4.1), and `{ data: null, status, error: true, message, details? }` on failure (§4.2). The record shapes below come from the doc (§6).

| `operation` | Purpose | `args` (required **bold**) | § |
|---|---|---|---|
| `get_my_effective_access` | What the caller can reach across every data set | `system_slug`, `app_slug`, `tenant_id`, `area`, `search`, `limit`, `offset` | §1.1, §10.7 |
| `get_data_group_effective_access` | What one data group gives across every data set | **`data_group_id`**, plus the same optional args | §10.7 |
| `list_data_groups` | The data group list | `page`, `pageSize`, `sortModel`, `filterModel` | §10.4 |
| `list_role_data_groups` | The data groups assigned to one role | **`roleId`**, `page`, `pageSize`, `sortModel`, `filterModel` | §10.5 |
| `list_data_group_grants` | One data group's grants | **`dataGroupId`**, `page`, `pageSize`, `sortModel`, `filterModel` | §10.1 |
| `list_data_group_exception_data_sets` | The data sets where a data group has attribute exceptions | **`dataGroupId`**, `area`, `page`, `pageSize` | §10.3 |
| `get_data_group_attribute_exceptions` | Every attribute of one domain with the data group's exception flags | **`dataGroupId`**, **`data_set`** | §10.2 |

The argument names mix case styles: `dataGroupId`, `roleId` and `pageSize` next to `data_group_id`, `data_set` and `system_slug`. Type each one exactly as shown.

### `args` properties

| Name | Type | Used by | Notes |
|---|---|---|---|
| `dataGroupId` | string, UUID | grants, exception data sets, attribute exceptions | Data group `id` from `list_data_groups` |
| `roleId` | string, UUID | `list_role_data_groups` | Role id, see "Finding ids" |
| `data_group_id` | string, UUID | `get_data_group_effective_access` | Same value as `dataGroupId` |
| `data_set` | string | `get_data_group_attribute_exceptions` | A **published domain** name, at least 1 character. It is trimmed and lower-cased. Data views are refused with 404 |
| `system_slug` | string | both effective-access reads | Default `core`. For the caller's access, only roles of this system count |
| `app_slug` | string | both effective-access reads | For the caller's access, it decides which role assignments count. Without it, only `platform` roles assigned with no app or tenant count (roles reached through a user group always count) |
| `tenant_id` | string, UUID | both effective-access reads | Grants and exceptions limited to other tenants are left out. Without it, only grants with no tenant apply |
| `area` | string | effective access; `list_data_group_exception_data_sets` | Exact, case-sensitive area name. On effective access it narrows only the listed data sets. On exception data sets it keeps enabled domains of that area |
| `search` | string | both effective-access reads | Case-insensitive substring of the data set name |
| `limit` | integer 1–500 | both effective-access reads | Data set rows per page. Default: no limit |
| `offset` | integer 0–2147483647 | both effective-access reads | Default `0` |
| `page` | integer ≥ 0 | paged lists | 0-based. Default `0` |
| `pageSize` | integer 1–100 | paged lists | Default `25`; `10` on `list_data_group_exception_data_sets` |
| `sortModel` | array of `{ field, sort }` | `list_data_groups`, `list_role_data_groups`, `list_data_group_grants` | `sort`: `asc` or `desc`. `field` is a record field, in exact case. Unknown fields are skipped. Default order: newest first |
| `filterModel` | array of `{ field, operator, value? }` | same three | All items must match. `operator`: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`. In `contains`, `startsWith` and `endsWith`, `%` and `_` are wildcards. A list that can't be used is ignored as a whole, without an error (§5.3) |

### What comes back

- **`list_data_groups`** (§6.1): `id`, `code`, `name`, `description`, `grantCount`, `attributeExceptionCount`, `assignedRoleCount`, `hasGlobalGrant`, `createdAt`, `modifiedAt`, … Soft-deleted data groups are not listed.
- **`list_data_group_grants`** (§6.2): `dacPolicyId`, `dacTargetLevel` (`global`, `area` or `data_set`), `dacTarget` (`null` for `global`), `dacAttributeDefaultAccess`, `dacReadAccess`, `dacInsertAccess`, `dacUpdateAccess`, `dacDeleteAccess`, `dacPurgeAccess`, `dacDirectWriteEnabled`, `dacSuppressEventsAccess`, `dacPolicyOverrideAccess`, `dacPolicyTenantId`, `dacIsDeleted`. ⚠️ **Soft-deleted grants are listed.** Send `filterModel: [{ "field": "dacIsDeleted", "operator": "equals", "value": false }]` to get live grants only. That is also why `grantCount` can be lower than `total_records`.
- **`list_role_data_groups`** (§6.5): `id` (assignment id), `entityId` (role id), `dataGroupId`, `dataGroupCode`, `dataGroupName`, `roleCode`, `roleName`, `roleScope`, `validFrom`, `validTo`, `isActive`. Assignments outside their validity window are listed with `isActive: false`.
- **`list_data_group_exception_data_sets`** (§6.4): `data_set`, `exception_count`, `unmasked`, ordered by `data_set`.
- **`get_data_group_attribute_exceptions`** (§6.3): one row per attribute of the domain's published schema: `attribute`, `read`, `write`, `unmask`, `source` (`exception` or `default`), `exceptionId`. The rows hold the **stored flags, not the resulting access** (see "How access is worked out"). It is not paged.
- **Effective access** (§6.6), the `data` object:
  - `subject`: `mode` (`data_group` or `user`), `id`, `code`, `name`, and `data_groups[]` (`data_group_id`, `code`, `via_roles[]` with `role_id`, `code`).
  - `context`, `computed_at` (when it was computed), and `universe` (counts of enabled data sets).
  - `global`: `granted`, `operations` (the rights as configured), `attribute_default_access`, `sources[]`.
  - `areas[]`: `area`, `data_set_count`, `operations` (as configured), `attribute_default_access`, `sources[]`, and `data_sets[]` (each adds `overridden_by`).
  - `data_sets[]`: the data sets where a winning grant has level `data_set` (each adds `overrides`).
  - Each data set row has `data_set`, `kind` (`domain` or `data_view`) and `operations`, which are the **resolved** rights: `read`, `insert`, `update`, `write`, `delete`, `purge`, `direct_write`, `policy_override`, `suppress_events`. It also has `attributes` (`posture`, `total`, `granted`, `denied`, `unmasked`), `resolve_error` and `sources[]` (`data_group_id`, `policy_id`, `level`, `target`, `via_roles`).
  - `paging`: `limit`, `offset`, `returned`, `has_more`.
  - ⚠️ **Data sets reached only through a `global` grant are not listed.** `global` summarises them instead (§10.7).

`posture` in plain words (it matches the Portal chips): `all` → **All**, `all_except` → **All except N**, `n_of_m` → **N of M**, `none` → **None** (§7.7).

### Errors → next action

| Result | Meaning | Do |
|---|---|---|
| HTTP 403 with body `{"error": "Authorization failed. You don't have access to perform this action."}` (not the standard envelope, §4.3) | The caller lacks that read's permission | Name the permission from the Prerequisites table. Remind the user that only platform roles count. Offer the `manage-roles-permissions` skill to draft the claim. Don't retry |
| 404 `Data set not found in domain cache: <data_set>` | `data_set` is not a published domain (data views are always refused) | Check the name (see "Finding ids"). Attribute exceptions exist for domains only |
| 500 `No active data_group entity with that id` | Unknown or deleted data group (effective access only) | Look up the id again with `list_data_groups` |
| 200 with `data: []` or all-`default` rows | An unknown but well-formed id is not an error on the lists (§14) | Confirm the id before you conclude "no grants" or "no exceptions" |
| 401 `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`) | The signed-in user is unknown to the platform | Stop and tell the user |
| A data set row with `resolve_error` set | That data set couldn't be resolved, for example because it has no published attribute list. Its rights read as no access | Report the message as it is |

## Finding ids and names

- **Data group id:** `list_data_groups` with `filterModel: [{ "field": "code", "operator": "contains", "value": "sales" }]` (or filter on `name`). Use the row's `id`.
- **Role id:** for roles the caller holds, use `config-item_roles-permissions` `list_my_roles`, or `subject.data_groups[].via_roles[].role_id` from `get_my_effective_access`. For other roles, ask the user for the id. (Not documented: where the Portal shows a role's id.)
- **Data set and attribute names:** take `data_set` names (with `kind`) from effective access. `get_data_group_attribute_exceptions` returns **every attribute** of a domain, so it is the attribute list too. To confirm that a domain or data view is published, or to find one by name, use `config-item_domain` `list_published` or `config-item_data-view` `list_published` (pass `search`).
- **Area names:** effective access `areas[].area`, or a grant's `dacTarget`. Area matching is exact and case-sensitive.
- The Portal steps themselves work with **names**, not ids.

## How access is worked out (§6.7)

Use these rules to explain results, and to choose checkboxes when you draft.

1. **Grants that apply.** A grant applies when it is not deleted and its tenant is empty or equals the tenant being resolved.
2. **Target match.** A `data_set` grant matches the exact name. An `area` grant matches every data set whose areas include it (exact, case-sensitive). A `global` grant matches every data set.
3. **Most specific level wins, per data group:** `data_set`, then `area`, then `global`.
4. **Rights are OR-merged across data groups.** A right held by any data group's winning grant is held.
5. **Attribute settings.** Each attribute starts from the grant's default (`include` = on, `exclude` = off). A set `read` flag flips the read setting, and a set `write` flag flips the write setting.
6. **Per attribute:** *readable* = the grant has Read and the read setting is on. *Writable* = the grant has Insert or Update, the write setting is on and the read setting is on (the grant's Read is not needed). *Unmasked* = readable and `unmask` set (unmask has no default).
7. **Rights need attributes.** `read` is false when no attribute is readable. `insert` and `update` are false when no attribute is writable.
8. **Writing needs Direct Write:** `write` is true only when `insert` or `update` holds and direct write is enabled.

Checkbox meaning in the **Attributes** panel (§1.2.8):

| Attribute default | Box ticked | Box not ticked |
|---|---|---|
| **Include** | Setting off (e.g. ticking **Read** hides the attribute) | Setting on |
| **Exclude** | Setting on (e.g. ticking **Read** shows the attribute) | Setting off |

## Answering access questions

1. **"What can I access?"** Run `get_my_effective_access` (add `search` or `area` to narrow it, and `app_slug` / `tenant_id` when the question is about one app or tenant). Report the data groups and the roles they come through (`via_roles`). Then report the global summary, the area bands, and each listed data set's resolved rights and attribute posture. Mention `computed_at`, and that enforcement can lag up to 15 minutes behind it.
2. **"Why can't I see column X on data set Y?"** Run `get_my_effective_access` with `search: "Y"`. Check `operations.read` and `attributes` on Y's row (or `global` if Y isn't listed). For each `sources[].data_group_id`:
   - Run `list_data_group_grants` (live grants only) to get that grant's `dacAttributeDefaultAccess`.
   - Run `get_data_group_attribute_exceptions` for Y, then apply the checkbox table.
   - Explain it in plain words, then offer a draft of the fix.
3. **"What does data group G give?"** Run `list_data_groups` to get the id, then `get_data_group_effective_access`. Add `list_data_group_grants` and `list_data_group_exception_data_sets` for the configured detail.
4. **"Which data groups does role R have?"** Get the role id (see "Finding ids"), then run `list_role_data_groups`. Point out rows with `isActive: false`.
5. **"Which roles carry data group G?"** That read is not offered here. In the Portal, the data group's **Roles** tab lists them read-only (§1.1, §1.2.3).
6. **"My change hasn't applied."** Cached access lags up to 15 minutes. Removing a role assignment does **not** refresh it at all. Offer §1.2.10 (clear the access cache) when the change must apply now.

Keep answers in plain words. Use backticks only for exact values. Never paste raw JSON unless asked.

## Drafting a change: the one-message format

Before drafting, read what you need to make the draft correct. These reads need no confirmation:
- the data group (`list_data_groups`);
- its live grants, so you don't draft a duplicate (`list_data_group_grants`);
- the attribute list and current flags (`get_data_group_attribute_exceptions`);
- the role's data groups (`list_role_data_groups`).

Then send **one message** with everything, in this order:

1. **Summary.** In plain words, what the change does and who gains or loses what. List any assumptions you made (for example "Read only, since you didn't ask for write").
2. **Permissions you need.** A table of each step and its permission, noting that it must come from a platform role.
3. **One section per Portal screen,** in the order the steps are done. Each section has:
   - a heading with the navigation path in bold labels;
   - a `Field | Enter | Note` table, with numbered rows when there are several grants or exceptions;
   - each warning on the row it applies to;
   - the button to click;
   - the success message to expect, in quotes.
4. **When it takes effect.** Mention the 15-minute lag, and §1.2.10 when it matters.

Format rules:
- Put Portal labels in **bold**.
- Use backticks only for literal values the user types (a code like `emea-sales`, a data set name) or that the platform shows as codes. Show messages in quotes, not in backticks.
- No `- [ ]` checklists. Use numbered steps and tables.
- No API, endpoint or script content.

**Default order for a new setup** (an authoring convention, not a platform rule): create the data group (§1.2.1), add its grants (§1.2.5), set exceptions (§1.2.8), and assign it to roles last (§1.2.3). Users then get the finished access in one go.

Skeleton:

```markdown
**What this does:** Creates the data group *EMEA Sales* and gives it read access to every data set in the `sales` area, with `salary` hidden on `employees`. Then assigns it to the role *Sales Analyst*, so everyone with that role can read sales data.

**Permissions you need** (from a platform role): data-group / create · role-dac-policy / create · role-dac-exception / create · role-data-group / create

### 1. Create the data group — **System** → **Admin** → **Data Groups** → **Add New Data Group**
| Field | Enter | Note |
|---|---|---|
| **Code** | `emea-sales` | Lower-case letters, digits, - and _ only; must be unused |
| **Name** | `EMEA Sales` | |
| **Description** | `Sales data for the EMEA region` | Optional |
Click **Save Data Group**. Expect "Created successfully!".

### 2. Add the grant — click the *EMEA Sales* row → **Grants** tab → **New Grant**
| # | Field | Enter | Note |
|---|---|---|---|
| 1 | **Target Level** | **Area** | ⚠️ If the dialog opens empty, set every field below |
| 2 | **Area** | `sales` | Exact, case-sensitive |
| 3 | **Operations** | **Read** only | |
| 4 | **Attribute default access** | **Include** | |
| 5 | **Elevated rights** | none | |
Click **Save**. Expect "Grant created successfully".
…
```

## Portal procedures (§1.2)

⚠️ The doc marks these steps as a draft: screen labels can change between Portal releases. Shared behaviour:
- Row menus are the three-dot **⋮** button at the right end of a row (screen readers call it "Row actions").
- Clicking a row in **Data Groups** or **Roles** opens its details panel.
- When a change is refused, the Portal shows the platform's message, or the fallback listed below.

| Step | Permission |
|---|---|
| Open **Admin** → **Data Groups** | `data-group` / `list` |
| Create / edit a data group | `data-group` / `create` / `change` |
| Open a role's **Data Groups** tab; a data group's **Roles** tab | `role-data-group` / `list` |
| Assign / remove a data group on a role | `role-data-group` / `create` / `delete` |
| Open the **Grants** tab | `role-dac-policy` / `list` |
| Add / edit / remove a grant | `role-dac-policy` / `create` / `change` / `delete` |
| Open the **Attributes** panel or **Data set exceptions** | `role-dac-exception` / `list` |
| Pick a data set in **Data set exceptions** | `domain` / `list` |
| Set / reset attribute exceptions | `role-dac-exception` / `create` / `delete` |
| **Effective Access** tab | `effective-access` / `view` (switch on **User**: `effective-access-user` / `view`, and `user` / `list` to pick a user) |
| **Clear Cache** | `tools-dac` / `clear` |

| § | Change | Where and how | Success / fallback message | Watch out |
|---|---|---|---|---|
| 1.2.1 | Create a data group | **System** → **Admin** → **Data Groups** → **Add New Data Group**. Fill **Code** (required; lower-case letters, digits, `-`, `_`), **Name** (required) and **Description**. Click **Save Data Group** | "Created successfully!" / "Failed to create data group" (also for a code already in use) | **Code** must be unique across all data groups, including deleted ones not yet purged, so `list_data_groups` can't fully confirm it is free. A new data group gives no access until it has grants and a role |
| 1.2.2 | Edit a data group | **Data Groups** → row **⋮** → **Edit** (the details panel has no edit control). Same fields. Click **Save Data Group** | "Saved successfully!" / "Failed to update data group" | Renaming or recoding changes nobody's access. Data groups can't be deleted in the Portal |
| 1.2.3 | Assign to a role | **System** → **Admin** → **Roles** → role row → **Data Groups** tab → **Assign Data Group**. Pick in **Select Data Group**, then click **Assign Data Group** | "Data group assigned to role successfully" / "Failed to assign data group" | ⚠️ Only the 100 most recently created data groups are offered, and the tab counts at most 100 assignments. The Portal offers no validity window: the assignment starts when saved and has no end date. A data group already on the role (even an expired assignment) is refused: "An active relationship with this identity already exists". Users of the role gain access, and their cache refreshes on save |
| 1.2.4 | Remove from a role | Role's **Data Groups** tab → row **⋮** → **Remove** → confirm **Remove** in **Remove Data Group Assignment?** | "Data group removed from role successfully" / "Failed to remove data group from role" | Permanent, including its history. ⚠️ It does **not** refresh cached access: users keep the access for up to 15 minutes. Add §1.2.10 when it must stop now |
| 1.2.5 | Add a grant | **Data Groups** → data group row (the panel opens on **Effective Access**) → **New Grant** (on **Grants**, or on **Effective Access** with the switch on **Data Group**). Fill **Target Level** (**Global** / **Area** / **Data Set**), the **Area** or **Data Set** name, **Operations** (**Read**, **Insert**, **Update**, **Delete**, **Purge**, **Direct Write**), **Attribute default access** (**Include** / **Exclude**) and **Elevated rights** (**Override**, **Suppress Events**). Click **Save** | "Grant created successfully" / "Failed to create grant" | One grant per target level and target, so at most one **Global** grant (a second one is refused as a duplicate). The target name is not checked: a misspelt name saves but never matches anything. Writing needs **Insert** or **Update** plus **Direct Write**. ⚠️ After **Close**, the dialog can reopen empty (then "Target level is required", "Schema validation error"), or with the last values saved. Check every field, or switch tabs and back to reset it. Grants apply in every tenant |
| 1.2.6 | Edit a grant | **Grants** tab (or the **Grants** card on **Effective Access**) → grant **⋮** → **Edit**. Same fields. Click **Save** | "Grant updated successfully" / "Failed to update grant" | Same rules as 1.2.5. Changing to **Global** drops the target. ⚠️ If it opens empty from **Effective Access**, close it and open it from **Grants**. The **Grants** tab shows a data set grant as "Data_set" |
| 1.2.7 | Remove a grant | Grant **⋮** → **Remove** → confirm **Remove** in **Remove Grant?** | "Grant removed successfully" / "Failed to delete grant" | Permanent. Clears every user's cached access, so it applies at once. The data group's attribute exceptions stay and keep applying under its other grants. It fails with "Internal server error" if the cache can't be locked within 2 seconds, or if the grant has row rules (not managed in the Portal) |
| 1.2.8 | Set attribute exceptions | Open the data set's **Attributes** panel in one of three ways. (a) **Grants** tab, **Attr. Default Access** badge: a **Data Set** grant opens it directly; a **Global** or **Area** grant opens **Data set exceptions**, where you pick in **Data set** and click **Manage attributes**, or click **Manage** under **Existing exceptions**. (b) **Effective Access** (switch on **Data Group**), **Global** card → **Manage** or **Manage exceptions**. (c) The chip in the **Attributes** column of the **Areas** or **Data Sets** card. Then tick **Read**, **Write** or **Unmask**, or use **Add exception** → choose **Attribute** → tick → **Save** | A checkbox saves on click with no message. **Add exception** shows "Exception saved" / "Failed to save attribute state" | **Domains only**: a data view shows "No attributes in this data set.". The settings are shared by every grant of the data group covering that data set. Ticks reverse the default (see the checkbox table). **Unmask** works only on readable attributes. The **Data set** picker offers domains only. Unticking every box leaves an exception that behaves like the default; use 1.2.9 to remove it. ⚠️ With the switch on **User**, the chip edits the first source data group of that row |
| 1.2.9 | Reset an attribute | In the **Attributes** panel, the **Reset to default** icon at the end of the row (no confirmation) | "Attribute reset to default" / "Failed to reset attribute" | Permanent. Clears every user's cached access, so it applies at once |
| 1.2.10 | Clear the access cache | **System** → **Maintenance Tools** (or **Tools** → **Maintenance** card) → **Clear Data Access Cache** → **Clear Cache** (no confirmation) | "Cache cleared successfully. Processed count: 0" / "Failed to clear DAC cache" | The count always shows 0. It discards every user's cached access in every tenant and app, which is recomputed on their next request. Use it after 1.2.4, or when a change can't wait 15 minutes |

**When each change takes effect** (§1.2):
- Saving a grant, an attribute exception or a role assignment refreshes the affected users' cache. If that refresh can't run within 2 seconds, it is skipped and takes up to 15 minutes.
- Removing a grant or resetting an attribute clears the whole cache.
- Removing a role assignment refreshes nothing.
- Clearing the cache applies everything at once.

## User phrasing → action

| User says | Do |
|---|---|
| "what data can I see / edit?" | `get_my_effective_access` |
| "what can I do on orders?" | `get_my_effective_access` with `search: "orders"` |
| "what's my access in the sales-hub app?" | `get_my_effective_access` with `app_slug: "sales-hub"` |
| "what can Jane see?" | Explain this can't be read (only your own access). Offer the data group reads, or the Portal **Effective Access** tab on **User** |
| "list the data groups" / "find the EMEA group" | `list_data_groups` (with a `filterModel` on `code` or `name`) |
| "what does the EMEA group give?" | `get_data_group_effective_access` with `data_group_id` |
| "show the group's grants" | `list_data_group_grants` with a `dacIsDeleted` equals `false` filter |
| "where does this group have column exceptions?" | `list_data_group_exception_data_sets` |
| "which customer fields are hidden for this group?" | `get_data_group_attribute_exceptions` with `data_set: "customers"`, plus the grant default |
| "which data groups does my role have?" | `config-item_roles-permissions` `list_my_roles` → `list_role_data_groups` with `roleId` |
| "create a data group" / "give role X read on Y" / "hide or unmask field Z" | Read what's needed, then one Portal message (§1.2.1, §1.2.5, §1.2.3, §1.2.8) |
| "remove the group from the role" | One Portal message: §1.2.4, plus §1.2.10 if it must apply now |
| "give them full access to everything" | Only an explicit request for every data set and every right gets a **Global** all-rights draft. Otherwise draft the narrowest grant and say why |
| "do it for me" / "give me the API call" | Say you can't make changes and that changes are made only in the Portal. Give the Portal steps |

## Pitfalls

- **The flags are not the access.** `get_data_group_attribute_exceptions` returns stored flags. Their meaning depends on the winning grant's default. Use effective access for the actual result.
- **Effective access is "now"; enforcement may not be.** The cache can lag up to 15 minutes. After a role removal, nothing refreshes it: the old access stays until the cache expires (up to 15 minutes) or is cleared (§1.2.10).
- **Global-only data sets are not listed** in effective access `areas` or `data_sets`. Read `global` for them.
- **`global.operations` and `areas[].operations` are configured flags** (`operations_basis: "configured"`). The resolved rights are on each data set row.
- **Grants lists include soft-deleted grants.** Always filter `dacIsDeleted`.
- **Unknown ids return empty lists, not errors,** on the list operations. Don't conclude "no access" from a wrong id.
- **`data_set` for attribute exceptions must be a published domain.** Data views have no attribute exceptions.
- **Targets and areas are case-sensitive and unchecked** in the Portal. Copy names from effective access.
- **Permissions come from platform roles only**, for both the MCP reads and the Portal. An app or tenant role that seems to carry the permission doesn't count.
- **Not offered here:** listing a data group's roles, reading another user's access, and every change. Use the Portal for those.
