---
name: manage-roles-permissions
description: Draft Pivotly roles and the permissions (claims) under them, with step-by-step Pivotly Portal instructions to create the role and add or remove its permissions, plus read-only lookups of your own roles, a role's permissions and your own permissions through the MCP tool config-item_roles-permissions. Use it whenever someone wants a new role, access level or permission set in Pivotly, even without saying role, e.g. create a role for support staff who can look up users, make a role like Admin but read-only, give the finance team view-only access, what permissions does this role have, which roles do I have, what am I allowed to do, remove a permission from a role, why can't I open Admin › Roles.
category: core
---

```skill
category: core
```

# Pivotly roles & permissions: draft a role, then walk the user through the Portal

This skill drafts a role and the permission rules (claims) it carries, and gives the user one complete message with the Portal steps to create it. It also answers "which roles / permissions do I have" and "what does role X allow" with the read-only tool `config-item_roles-permissions`.

`§` numbers cite the internal roles & permissions API reference (revision 2026-10-20). That document is **not shipped** with this plugin; everything needed is in this file.

## Safety policy

- **The tool is read-only** (§1.1). Nothing can be created, changed or removed through it. Every change is made by the user in the Portal (§1.2). The three reads need no confirmation.
- **Never say you created, changed or removed anything.** You only draft and explain. Write "Here's the role to create", never "I've created the role".
- **Never offer API calls** (curl, endpoints, scripts) to make a change. The Portal is the only way you point to.
- **Never draft the full-admin rule** (Object Type **All**, Action **All**, Effect **Allow**, code `*.*`) unless the user explicitly asks for full admin. When they do, put the Portal's warning on that row (see "The full-admin rule").
- **In scope:** create a role (§1.2.1); add and remove permissions on a role (§1.2.4). **Out of scope:** editing a role, disabling or enabling a role, assigning roles to users (§1.2.2, §1.2.3, §1.2.5). If asked, say in one line that this skill doesn't cover it and that it is done in the Portal.
- There is no draft/publish stage here: roles and permissions take effect as soon as the Portal saves them (§1). A new permission counts at the next permission check of anyone holding the role (§10.23). Say so when it matters; don't promise a review step that doesn't exist.

## Mental model

- **Role**: a named set of permission rules. Every role has a **scope**: `platform` (applies everywhere), `app` (inside one app) or `tenant` (inside one app for one tenant) (§1).
- **Claim** (role claim, shown in the Portal as a **permission**): one rule with a code `<object_type>.<action>` and an effect, `allow` or `deny` (§1). `*` in either part matches anything (§3.3.3).
- **How a request is decided** (§3.3.3): the platform collects the matching rules of every role that counts for the caller. The most specific rules win (a named object type beats `*`; then a named action beats `*`). Among the winners any `deny` refuses; otherwise `allow` permits. **No matching rule means refused**, so a role only needs Allow rules for what it should do.
- **Platform administrator**: a caller with an `allow` rule for `*` / `*` (code `*.*`) and no `deny` for `*` / `*` is permitted everything, even where a more specific `deny` applies (§3.3.3).
- A role reaches a user directly (a user-role assignment) or through a group (§1).

## Prerequisites

- The user makes changes in the Portal, signed in, holding the permissions each action needs (table below). The Portal does **not** check permissions in advance: every screen and button appears for everyone, and a missing permission shows up as a failed action, often with a general message (§1.2).
- **Only the user's `platform` roles count in the Portal** (§1.2, §3.3.2). Permissions held through `app` or `tenant` roles don't apply there.
- For the tool: the caller must be a registered Pivotly user (§3.2). The tenant is taken from the MCP request's `x-tenant-id` header; request headers are not tool inputs (tools.json).

Portal permissions for the in-scope tasks (§1.2):

| Portal action | Permission needed |
|---|---|
| Open **Admin › Roles** | `role:list` |
| Save a new role | `role:create` |
| Open a role's **Permissions** tab | `role-permission:view` |
| **Assign Permission** | `role-permission:create` |
| Remove a permission | `role-permission:delete` |

A permission `x:y` is the claim code `x.y`. For example `role:create` is Object Type **Role**, Action **Create** (§1.2).

## Drafting rules

**Ask or draft?** Draft directly with sensible values the user can change. Ask one short question only when the role's purpose is unclear (e.g. "a role for Sam" with nothing about what Sam does). Never ask for System: write "pick your system" unless the user names one.

### Role fields (§1.2.1)

| Field | Rule | How to draft it |
|---|---|---|
| **Code** | Required. Lowercase letters, numbers, hyphens and underscores only; **no periods**. Must be unused by any role of the same scope, deleted roles included (§1.2.1, §10.7) | Kebab-case of the name, e.g. `support-viewer` |
| **Name** | Required | Short display name, e.g. `Support Viewer` |
| **Description** | Optional in the dialog, but **always draft one**: a role with no description can't be edited later until one is typed (`Invalid input: expected string, received null`, §1.2.2) | One sentence saying what the role is for, ending with "Read-only." when it is |
| **System** | Required. Picked from the list; once picked it can't be cleared | "pick your system", unless the user names one |
| **Scope** | Required. **Platform** (default), **App** or **Tenant**. Can't be changed after saving | See the scope guide |
| **App** | Shown and required only for **App** and **Tenant**; picked by name | The app the user names; ask only if they want App/Tenant and named no app |
| **Tenant** | Shown and required only for **Tenant**; picked by name | The tenant the user names |

### Scope guide (§1, §1.2, §3.3.2, §6.2)

| The role is for… | Scope | Notes |
|---|---|---|
| Work in the Portal's admin screens (Admin › Roles, Admin › Users), or everywhere | **Platform** | The Portal counts only platform roles (§1.2, §3.3.2) |
| One app, all its tenants | **App** | Needs an app. Counts only when a request names that app and no tenant; given through a group, it counts the same way (§3.3.2) |
| One app, one tenant | **Tenant** | Needs an app and a tenant. A group's tenant roles never count; assign it to users directly (§3.3.2) |

If the role is meant for Portal admin work, say in the plain-words line that it must stay **Platform** because the Portal's admin screens count only platform roles.

### Permissions

- **Least privilege.** Draft only the Object Type + Action pairs the described job needs, each with Effect **Allow**, each with a plain-words meaning. "Read-only" / "view-only" means **List** and **View** actions only.
- Draft only pairs from the catalogue below. A pair the platform never checks (e.g. Role + View) does nothing; leave it out.
- **Deny**: never add one unless asked. With no matching rule a request is already refused (§3.3.3), so Deny is only for carving an exception out of a broader Allow (e.g. **User** + **All** Allow, then **User** + **Delete** Deny). Flag every Deny the user asks for with ⚠️ and one line on what it blocks: a Deny also overrides an equally specific Allow from the user's other roles (§3.3.3).
- **`*` (All)**: flag every **All** the user asks for with ⚠️ and what it covers ("every action on users, including delete"). Prefer listing the actions.
- Where either of two permissions is enough, draft the narrower one (e.g. assign roles to users: **User Role** + **Create**, not **User** + **Create**).

**Object Type labels** (§1.2.4). The dialog list shows a label and stores an object type. Always write the label in the draft and tell the user to pick it from the list, because typed text is stored exactly as typed (typing `Role Permission` stores `Role Permission`, not `role-permission`):

| List label | Object type stored |
|---|---|
| All | `*` |
| User | `user` |
| Role | `role` |
| User Role | `user-role` |
| Tenant User | `tenant-user` |
| Role Permission | `role-permission` |
| User Permission | `user-permission` |
| Acl | `acl` |
| Group | `group` |
| Group Role | `group-role` |
| User Group | `user-group` |

Actions: **All** (`*`), **Create**, **View**, **List**, **Change**, **Delete**, then other actions used elsewhere on the platform (§1.2.4).

**Permission catalogue** (what each pair lets someone do; Portal screens from §1.2, the rest from the §10 endpoint index):

| Object Type | Action | Code | What it lets them do |
|---|---|---|---|
| Role | List | `role.list` | See the list of roles (open **Admin › Roles**; the role list in a user's **Assign Role**) |
| Role | Create | `role.create` | Create roles |
| Role | Delete | `role.delete` | Save changes to a role (**Edit**). Yes, editing needs Delete, not Change (§1.2) |
| Role | Change | `role.change` | Disable and enable roles |
| Role Permission | View | `role-permission.view` | See a role's permissions (the **Permissions** tab) |
| Role Permission | Create | `role-permission.create` | Add permissions to a role (**Assign Permission**) |
| Role Permission | Delete | `role-permission.delete` | Remove permissions from a role |
| User Role | List | `user-role.list` | See who has a role (the role's **Users** tab) |
| User Role | Create | `user-role.create` | Assign roles to users |
| User Role | Delete | `user-role.delete` | Remove a role from a user |
| User | List | `user.list` | See the list of users (open **Admin › Users**; search users in **Assign User**) |
| User | View | `user.view` | See a user's roles (the user's **Roles** tab) |
| User | Create | `user.create` | Add users; also assign roles to users |
| User | Change | `user.change` | Edit users |
| User | Delete | `user.delete` | Delete service accounts; also remove a role from a user |
| Tenant User | List | `tenant-user.list` | See a tenant's users (needed to pick users for a **Tenant** role in **Assign User**) |
| Tenant User | Create | `tenant-user.create` | Add users to a tenant |
| Tenant User | Delete | `tenant-user.delete` | Remove users from a tenant |
| User Permission | View | `user-permission.view` | See the permissions another user gets through their roles |
| Acl | List / Create / Change / Delete | `acl.list` … | See / grant / change / remove a role's folder access |
| Group | List / Create / Change | `group.list` … | See / create / edit groups |
| Group Role | List / Create / Delete | `group-role.list` … | See / assign / remove a group's roles |
| User Group | List / Create / Delete | `user-group.list` … | See / add / remove a group's members |

The doc lists only these object types. If the user wants permissions for something else on the platform (apps, data, files…), say this skill's list doesn't cover it, draft nothing for it, and tell them to pick the matching entry from the Portal's Object Type list themselves.

### The full-admin rule

Only when the user explicitly asks for full admin. Draft one row: Object Type **All**, Action **All**, Effect **Allow**, and put this under the table, quoted from the dialog (§1.2.4 step 7): ⚠️ *Granting All on object type and action field with Allow Effect will effectively give users full admin privileges. Other configured role permissions may be overridden by this rule.* Add: anyone holding it is permitted everything, even where a Deny applies (§3.3.3).

## The draft: one complete message

Send the draft and the Portal steps together, in this order. No approval round-trip, no "before you start" permission check, no user-assignment section, no "verify with the tool" step.

1. **Title + one plain line**: what the role lets people do, and in bold what they can't.
2. **Step 1: Create the role**: **Admin › Roles** → **Add New Role**, then a table that mirrors the dialog, `Field | Enter | Note`, one row per field with the drafted value: Code, Name, Description, System, Scope (+ App / Tenant rows only when the scope needs them). The Note cell holds that field's warning, or stays empty. Backticks for the Code value only (it must be typed exactly); Name and Description are plain text, because inline code renders red in some clients and looks like an error. After the table, as plain sentences: the button, the success message, and one line on the failure message.
3. **Step 2: Add the permissions**: the role's row → **Permissions** tab → **Assign Permission**, once per row; the Effect/pick-from-list warning; the table `# | Object Type | Action | Effect | What it lets them do`, rows numbered 1, 2, 3…; the success message and what the failure message means.
4. **Good to know**: one or two lines.

No checkboxes anywhere, in lists or in tables: they can't be ticked in chat and render as literal brackets inside tables.

Scope's Note always says "Can't be changed after saving". Add "The Portal's admin screens count only platform roles" only when the role is for Portal admin work. If the user picked an app or tenant and then chose Platform, note that they are discarded.

Template (fill from the rules above; drop the App/Tenant rows for Platform):

```
## <Role Name> role

<Plain line: what it lets them do.> **<What they can't do.>**

### Step 1: Create the role
Go to **Admin › Roles**, click **Add New Role** and fill in:

| Field | Enter | Note |
|---|---|---|
| Code | `<code>` | Lowercase letters, numbers, - and _ only |
| Name | <Name> | |
| Description | <one sentence> | |
| System | Pick your system | |
| Scope | **<Platform \| App \| Tenant>** | ⚠️ Can't be changed after saving.<+ platform-roles sentence, Portal admin roles only> |
| App | <app> | ← row only for App and Tenant |
| Tenant | <tenant> | ← row only for Tenant |

Click **Save Role**. You should see *Created successfully!*
If you see *Failed to create role* or *Failed to create Role*, the code is already taken in this scope (deleted roles count too) or your account can't create roles.

### Step 2: Add the permissions
Click the **<Role Name>** row, open the **Permissions** tab, and click **Assign Permission** once for each row below.
⚠️ **Effect** starts on **Deny**, so change it to **Allow** every time. Pick Object Type and Action from the list instead of typing them.

| # | Object Type | Action | Effect | What it lets them do |
|---|---|---|---|---|
| 1 | <label> | <action> | **Allow** | <plain words> |

After each one you should see *Permission assigned successfully*. If you see *An error occurred*, that permission is most likely already on the role, so skip it.

**Good to know:** removing a permission takes effect immediately and can't be undone. To switch one between Allow and Deny, remove it and add it again.
```

Field-level warnings to use when they apply: a user-supplied code with a period or capital letter → give the corrected code and say why; Scope **Platform** after picking an app/tenant → the app and tenant are discarded (§1.2.1). If the form refuses to save it shows `Please fix the form errors before submitting` next to the field's own message (e.g. `Code must contain only lowercase letters, numbers, hyphens, and underscores`).

Good-to-know extras (pick at most two): more than 25 permissions → the **Permissions** tab shows only the 25 most recently added (§1.2.4); a Deny or All row → its ⚠️ line; Tenant scope → assign it to users directly, not through a group (§3.3.2).

Worked example, for "a role for support staff who can look up users and see their roles, but not change anything":

```
## Support Viewer role

Lets support staff look up users and see their roles. **They can't create, change or remove anything.**

### Step 1: Create the role
Go to **Admin › Roles**, click **Add New Role** and fill in:

| Field | Enter | Note |
|---|---|---|
| Code | `support-viewer` | Lowercase letters, numbers, - and _ only |
| Name | Support Viewer | |
| Description | Looks up users and their roles. Read-only. | |
| System | Pick your system | |
| Scope | **Platform** | ⚠️ Can't be changed after saving. The Portal's admin screens count only platform roles |

Click **Save Role**. You should see *Created successfully!*
If you see *Failed to create Role*, the code is already taken (deleted roles count too) or your account can't create roles.

### Step 2: Add the permissions
Click the **Support Viewer** row, open the **Permissions** tab, and click **Assign Permission** once for each row below.
⚠️ **Effect** starts on **Deny**, so change it to **Allow** every time. Pick Object Type and Action from the list instead of typing them.

| # | Object Type | Action | Effect | What it lets them do |
|---|---|---|---|---|
| 1 | Role | List | **Allow** | See the list of roles |
| 2 | Role Permission | View | **Allow** | See a role's permissions |
| 3 | User Role | List | **Allow** | See who has a role |
| 4 | User | List | **Allow** | See the list of users |
| 5 | User | View | **Allow** | See a user's roles |

After each one you should see *Permission assigned successfully*. If you see *An error occurred*, that permission is already on the role, so skip it.

**Good to know:** removing a permission takes effect immediately and can't be undone. To switch one between Allow and Deny, remove it and add it again.
```

## Removing a permission: Portal steps (§1.2.4)

When the user asks to remove permissions, send these numbered steps. When several are removed, first list their codes in a short numbered list (1. `user.delete`, 2. `role.change`, …), then give the steps once:

```
### Remove <permission> from <Role Name>
1. Go to **Admin › Roles**, click the **<Role Name>** row and open the **Permissions** tab.
2. In the **<code>** row, click **⋮** and choose **Remove**.
   ⚠️ There's no confirmation: it's removed at once and permanently, and takes effect immediately.
3. You should see *Role permission was successfully deleted.*
   If you see *Failed to delete role permission*, it wasn't removed; your account may lack the permission to remove permissions.
```

The tab's **Code** column shows the stored code (e.g. `user.delete`), so name the row by its code. To change a permission's effect, remove it and add it again with the other effect (§1.2.4). Never point to the separate **Claims** page (`admin/claims`): creating or editing a claim there always fails (§1.2.4).

## Tool: `config-item_roles-permissions`

Read-only. Three reads of the caller's own data or of one role. Input `{ operation, args }`; `args` omitted = `{}`.

| Input | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string, enum `list_my_roles` \| `list_role_claims` \| `list_my_claims` | yes | none | Which read |
| `args.roleId` | string, UUID | for `list_role_claims` only | none | The role id. Not used by the other two |
| `args.page` | integer ≥ 0 | no | `0` | Zero-based page (§5.1) |
| `args.pageSize` | integer 1–100 | no | `25` | Rows per page (§5.1) |
| `args.sortModel` | array of `{ field, sort }`, `sort` `asc` \| `desc` | no | the operation's default sort | Applied in array order (§5.2) |
| `args.filterModel` | array of `{ field, operator, value? }` | no | none | All items must hold (AND). `operator`: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty` (§5.3) |

| `operation` | Returns | Permission checked | Rows | Default sort |
|---|---|---|---|---|
| `list_my_roles` | The caller's own direct role assignments (it looks up the caller's id, then that user's roles) | `user:view` | assignment rows (§6.4) | `createdAt` desc |
| `list_role_claims` | The permission rules of one role | `role-permission:view` | role-claim rows (§6.3) | `roleClaimCreatedAt` desc |
| `list_my_claims` | The claims of every role assigned directly to the caller, one row per assignment and claim | none | effective claim rows (§6.6) | `validFrom` desc |

There is no way to read another user's roles or claims (§1.1).

**Output.** The result is the raw API response (tools.json). Rows use camelCase keys (§6).
- `list_my_roles`, `list_role_claims`: `data` is the row array, plus `pagination` `{ page, page_size, total_records }` (§5.5).
- `list_my_claims`: the page is **inside** `data`: `data.rows` and `data.rowCount`, and there is **no** `pagination` object (§10.41).
- tools.json has no `outputSchema`; read the result before chaining a field out of it.

**Fields that matter** (sort and filter use these exact names; unknown names are skipped silently):
- `list_my_roles`: `roleId`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `roleTenantId`, `validFrom`, `validTo`. All fields: id, userId, username, displayName, email, identityLabel, roleId, roleCode, roleName, roleScope, roleSystemSlug, roleAppSlug, roleTenantId, assignmentAppSlug, assignmentTenantId, validFrom, validTo, createdAt, createdBy, createdByIdentity, modifiedAt, modifiedBy, modifiedByIdentity, assignmentInfo.
- `list_role_claims`: `claimCode` (`<object_type>.<action>`; the action is the part after the period, there is no action field), `claimEffect` (`allow` \| `deny`), `claimObjectType`, `claimDescription`, `roleClaimIsDeleted`. All fields: id, roleId, roleCode, roleName, roleScope, roleAppSlug, roleSystemSlug, roleTenantId, roleDescription, roleInfo, claimId, claimCode, claimScope, claimType, claimEffect, claimDescription, claimObjectType, claimObject, claimCodeCompat, roleClaimVersion, roleClaimIsDeleted, roleClaimDeletedAt, roleClaimCreatedAt, roleClaimCreatedBy, roleClaimModifiedAt, roleClaimModifiedBy, createdByIdentity, modifiedByIdentity.
- `list_my_claims`: `roleId`, `roleCode`, `roleName`, `claimCode`, `claimEffect`, `validTo`. All fields: userId, username, displayName, email, identityLabel, roleId, roleCode, roleName, roleScope, roleSystemSlug, roleAppSlug, assignmentAppSlug, assignmentTenantId, validFrom, validTo, roleClaimId, claimCode, claimScope, claimType, claimEffect, claimDescription, claimCreatedAt, claimCreatedBy, claimCreatedByIdentity.

**What the rows include** (§10.15, §10.22, §10.41):
- `list_my_roles` and `list_my_claims` include removed and expired assignments and deleted roles. An expired one shows `validTo` in the past (compare with now); a removed one or a deleted role carries no marker. Roles held through groups are not included.
- `list_role_claims` includes revoked claims: filter `roleClaimIsDeleted` `equals` `false` for the rules in force. An unknown `roleId` returns an empty list, not an error.
- `list_my_claims` also includes revoked claims, with no marker, and is not limited to an app or tenant. It is **not** the set of rules the platform applies to the caller (§10.41); say so when you answer "what can I do".

**Filter rules** (§5.4): `equals` is skipped when `value` is absent or null. `contains`, `startsWith`, `endsWith` are case-insensitive, need a string, and treat `%` and `_` as wildcards. On a UUID field, a partial UUID is matched as a substring. A `value` that can't be compared with the field's type fails the whole call.

**Errors → next action**

| Result | Meaning | Do |
|---|---|---|
| 403, body `{"error":"Authorization failed. You don't have access to perform this action."}` | The caller lacks `user:view` (`list_my_roles`) or `role-permission:view` (`list_role_claims`). `list_my_claims` never returns 403 | Say which permission is missing, in plain words. For `list_my_roles`, fall back to `list_my_claims` (it carries `roleId`, `roleCode`, `roleName`). For `list_role_claims`, ask the user to read the role's permissions from its **Permissions** tab and paste them |
| 401 `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`) | The signed-in account isn't a registered Pivotly user (§3.2) | Tell the user; stop |
| 400 `Invalid UUID` | `roleId` isn't a valid UUID | Ask for the correct role id |
| 500 `Failed to fetch roles by user` / `Failed to fetch role claims by role ID` / `Failed to fetch user role claims by user ID` | The read failed, e.g. a filter value of the wrong type (§5.4) | Fix or drop the filter and retry once; otherwise show the message |
| 500 `Failed to check authorization via …` | The permission check failed, e.g. a malformed tenant id in the request context (§3.3.4) | Show the message; don't retry blindly |

**Examples**

```json
{ "operation": "list_my_roles", "args": { "pageSize": 100 } }
{ "operation": "list_role_claims", "args": { "roleId": "7c1e4a9b-2f3d-4b6a-8e5c-9d0f1a2b3c45", "pageSize": 100, "filterModel": [ { "field": "roleClaimIsDeleted", "operator": "equals", "value": false } ] } }
{ "operation": "list_my_claims", "args": { "pageSize": 100, "sortModel": [ { "field": "validFrom", "sort": "desc" }, { "field": "roleClaimId", "sort": "asc" } ] } }
```

A `list_role_claims` row, key part: `"claimCode": "user.list", "claimEffect": "allow", "claimObjectType": "user", "roleClaimIsDeleted": false`.

Page until done: for the first two, while `(page + 1) * page_size < total_records`; for `list_my_claims`, while rows so far `< data.rowCount`. Sort `list_my_claims` by `validFrom` then `roleClaimId` for a stable order across pages (§10.41).

## Workflows

**Draft a new role**
1. If the purpose is unclear, ask one short question. Otherwise go on.
2. Pick the scope (scope guide), draft Code, Name, Description, System.
3. Pick the permission pairs from the catalogue; least privilege; flag any Deny or All.
4. Send the one complete message (template). Done; nothing to confirm.

**Draft a role "like X, but …"** (e.g. "like Finance Admin but read-only")
1. Find X's `roleId`: `list_my_roles` with `filterModel` `[{"field":"roleName","operator":"contains","value":"<X>"}]` (or `roleCode`). On 403, try `list_my_claims` with the same filter. If the caller doesn't hold X, ask the user for X's role id.
2. `list_role_claims` with that `roleId`, `pageSize` 100, filter `roleClaimIsDeleted` `equals` `false`. Page until done.
3. Turn each `claimCode` into Object Type label + Action: split at the period, map the object type back with the label table, capitalise the action (`list` → **List**). An object type not in the label table was typed by hand: show it exactly and tell the user to type it exactly.
4. Apply the change the user asked for. For "read-only": keep Allow rows whose action is `list` or `view`; replace an Allow with action `*` by **List** + **View** for that object type when the catalogue has them; drop create, change and delete; never carry over `*.*`. Show any Deny rows from X with ⚠️ and ask nothing: keep them only if they still make sense, and say which you dropped.
5. Send the one complete message for the new role. Mention in the plain line that it is based on X.
If step 2 returns 403, ask the user to paste the **Code** and **Effect** columns from X's **Permissions** tab (it shows at most the 25 most recently added, and also shows permissions revoked outside the Portal, §1.2.4), then continue from step 3.

**"Which roles do I have?"**
`list_my_roles` (`pageSize` 100). Report name, code and scope per role. Leave out rows whose `validTo` is in the past, or list them as expired. Say that roles through groups aren't shown and that a removed assignment can't be told apart in this list. On 403, use `list_my_claims` and group its rows by `roleId`.

**"What permissions does role X have?"**
Get the `roleId` as above, then `list_role_claims` with the `roleClaimIsDeleted` filter. Present each rule as Object Type label + Action + Effect + what it lets them do (catalogue). Flag `*` and Deny rules.

**"What am I allowed to do?"**
`list_my_claims` (`pageSize` 100, stable sort). Drop rows with `validTo` in the past. Group by role, translate each code with the catalogue. Say that this is a list of the rules on your directly assigned roles, not the platform's final answer: it can include revoked rules and removed assignments, and leaves out roles through groups (§10.41). In the Portal only platform roles count (§1.2).

**Remove a permission**
Send the removal steps. If the user names a role but not the codes, offer `list_role_claims` to list them first.

## User phrasing → action

| User says | Do |
|---|---|
| "create / set up / I need a role for …", "give X view-only access" | Draft a new role → one complete message |
| "make a role like X but read-only / without delete" | Draft a role like X |
| "what can role X do", "show X's permissions" | `list_role_claims` (after finding `roleId`) |
| "which roles do I have", "am I an admin" | `list_my_roles` (fallback `list_my_claims`) |
| "what am I allowed to do", "my permissions" | `list_my_claims`, with the not-the-final-answer note |
| "remove / take away permission Y from X" | Removal steps |
| "change Allow to Deny" | Removal steps + one Assign Permission row with the new effect |
| "full admin role", "give them everything" | Full-admin rule only if they explicitly ask for full admin; with the warning |
| "edit / rename a role", "disable / enable a role", "assign X to Sam", "remove Sam from X" | One line: not covered by this skill; it's done in the Portal |
| "do it for me", "create it via the API" | You can't change anything; give the Portal steps |
| "why can't I open Admin › Roles" | Needs `role:list` on a **platform** role (§1.2) |

## Pitfalls

- **Dialog defaults are All / All / Deny** (§1.2.4). Clicking **Assign Permission** without changing them stores a `*.*` Deny, which can also cancel a user's platform-administrator status (§3.3.3). That's why every draft carries the Effect warning and says to pick both fields.
- **Effect can't be switched in place.** A role holds one permission per code, whatever the effect; adding the same code again fails with `An error occurred` (§1.2.4, §10.23). Remove, then add.
- **Removal is immediate and permanent**, with no confirmation (§1.2.4).
- **Codes of deleted roles stay taken**, and **Admin › Roles** lists deleted roles with nothing marking them (§1.2.1).
- **A new role has no permissions** until Step 2 is done (§1.2.1).
- **The Permissions tab shows at most 25**, most recent first, and shows permissions revoked outside the Portal like active ones (§1.2.4). The tool's `roleClaimIsDeleted` filter is the reliable view.
- **Editing a role needs Role + Delete**, not Change; disabling and enabling need Role + Change (§1.2).
- **Group-held roles**: a group's tenant roles never count; a group's app roles count only without a tenant in the request (§3.3.2).

**Not documented (gaps)**, so don't guess:
- The tool has no `outputSchema` or `annotations` in tools.json; its read-only nature comes from its description and §1.1. Read each result before relying on its shape, especially `list_my_roles`, whose result the doc describes only as §6.4 rows.
- Whether the MCP server sends an app context with each call is not stated; tools.json mentions only the tenant (`x-tenant-id`). Without an app context only platform roles count toward the 403 check (§3.3.2).
- Where the Portal shows a role's id is not documented; the user may not be able to supply a `roleId`. Use the tool or the pasted Permissions tab instead.
- Object types other than the eleven in the label table, and the "other actions used elsewhere on the platform", are not listed or explained here.
- The list of systems is not documented: always "pick your system" unless the user names one.
