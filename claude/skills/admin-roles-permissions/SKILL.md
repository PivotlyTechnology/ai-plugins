---
name: admin-roles-permissions
description: Answer questions about Pivotly roles and permissions with the read-only MCP tool admin_roles-permissions (your own roles, your own permissions, the permissions a role grants), explain how roles, permission codes, catalogs, users, groups, tenants, included roles and ACL grants fit together, and walk through every role change as Portal steps in chat, which can also become a fillable PDF request for someone with Portal access. Use it whenever someone asks about Pivotly roles, permissions, claims or access, even without naming Pivotly, e.g. what roles do I have, what can I do in Pivotly, what does this role allow, what does role_permission.manage mean, create an approver role for the order desk app, add orders.approve to a role, include the viewer role in my role, give a role manage on a Functional Area, the Portal says Failed to create Role, make it a PDF for my admin.
category: core
---

```skill
category: core
```

# Pivotly roles and permissions

This skill does three things:

1. Answers questions with the three reads of the MCP tool `admin_roles-permissions`: the caller's own roles, the caller's own permissions, and the permissions of one role.
2. Explains roles and permissions: scopes, permission codes, the two catalogs, users, groups, tenants, included roles, ACL grants and the **Data Groups** tab.
3. Turns every change into a **Portal walkthrough** in chat (the *draft*), and, on request, into a fillable PDF for someone who can make the change.

`§` numbers cite the Pivotly Roles & Permissions reference doc (revision 2026-12-11-r3). That doc is internal and is not shipped with this skill: never point the user to it. `P1`…`P9` are this skill's own decided rules, not platform facts.

## Safety policy

- **The tool only reads.** Roles, permissions, assignments, groups and ACL grants are changed in the Portal, never through MCP. Never call an API, run a script or use another tool to make a change, even if the user asks. Every change is a Portal walkthrough (see "Portal walkthroughs").
- **Only the caller's own access.** Never list users, and never read or show another user's roles or permissions. The tool can't, and no other route is tried. Asked about someone else: say this skill shows only the user's own roles and permissions and the permissions of a role; offer to explain how roles work.
- **No assignment drafts.** Never draft giving a role to a user or a group, removing it, or adding a user to a group (the role's **Users** tab, the **Groups** screen). You may explain what assignments are (see "Concepts").
- **No permission pre-check.** Never call a read to check the user's permissions before drafting, and never put a "before you start" check in a draft.
- **No verify step.** The walkthrough ends with the expected Portal messages and the closing question; no "check it worked" step after it.
- **Formatting.** Numbered steps and tables only; never `- [ ]` checklists (boxes can't be ticked in chat, and `[ ]` in a table shows as raw text). Backticks only for code values (role codes, permission codes, slugs, ids, typed values). Portal labels in **bold**, Portal messages in *italics*.
- **No hosts invented.** Portal links use `portal_url` from `pivotly_server_info` only. Without it, give the menu path alone.
- **The PDF follows the same rules as the draft (P6).**
- The reads need no confirmation. Nothing is written, so there is no review card.

## Mental model

- A **role** is a named set of **permissions**, with a **scope**: `platform` (applies everywhere), `app` (one app, by app slug) or `tenant` (one app and one tenant) (§1, §7.1).
- A **permission** (also called a claim) is a code `<object_type>.<action>` with an effect `allow` or `deny`, held by a role (§1, §6.4).
- Users get roles by **assignment**: directly, or through a **group** that holds the role. Every assignment has a validity window (`validFrom`, `validTo`) (§1, §6.3).
- A role can **include** other roles and then carries their permissions and data groups (§6.11).
- A role can hold **ACL grants** on a folder, a configuration item or a Functional Area (§6.7).
- None of these are configuration items: no `item_type`, no draft or publish. A change in the Portal takes effect when it is saved (§1, §8, §9).

## Concepts (for explanations)

### Roles and scope (§6.2, §6.2.1, §7.1)

| Scope | Code prefix | Belongs to | Draws permissions from |
|---|---|---|---|
| `platform` | `platform_` | the whole platform | the platform catalog |
| `app` | `app_` | one app (`appSlug`) | that app's catalog |
| `tenant` | `app_tenant_` | one app and one tenant (`tenantId`) | that app's catalog |

- Role codes use lowercase letters, digits and underscores, and start with the scope prefix. A code is unique: once among platform roles, once per app, once per (app, tenant). Deleted roles still count.
- A role can be **disabled** and **enabled**. A disabled role grants nothing; disabling it ends every live assignment of it (users, groups, inclusion in other roles), and enabling it reopens them to their earlier end date. The two built-in administrator roles can't be disabled (§3.5, §10.11, §10.12).

**Standard roles** (seeded platform roles, §6.2.2):

| Code | Holds |
|---|---|
| `platform_admin` | `*.*` (every permission). Built in. |
| `platform_super_admin` | `acl.override` and `acl.manage`; includes `platform_admin`. The only seeded role with `acl.override`. Built in. |
| `platform_user` | `platform.access` |
| `platform_viewer` | `*.view`, `*.list`; includes `platform_user` |
| `platform_developer` | authoring and publish codes; includes `platform_viewer`; its seeded data group reads and writes all non-restricted domains |
| `platform_operator` | execute and monitoring codes; includes `platform_viewer`; its seeded data group reads all non-restricted domains |
| `platform_security_admin` | user, group, role and ACL codes; includes `platform_viewer` |
| `platform_data_access_admin` | data group codes; includes `platform_viewer` |

**Starter roles of a new app** (§6.2.3): creating an app adds `app_<app>_user` (`app.access`, given to the app's creator) and `app_<app>_admin` (`app.access` plus an ACL grant on the app with all six actions allowed, given to nobody). `<app>` is the app slug without a leading `app-`, hyphens turned into underscores (`app-order-desk` → `app_order_desk_user`). New app pages add `<page_slug>.view` to both.

### Permission codes and how a code is decided (§3.5, §6.4)

- Either part of a code may be `*`. For one code, the platform pools the permission rows of every role that counts and keeps the matching ones. The most specific level wins: `<object>.<action>`, then `<object>.*`, then `*.<action>`, then `*.*`. At that level any `deny` refuses, otherwise an `allow` passes. No matching row: refused.
- An `edit` allow also counts as `view` allow; a `view` deny also counts as `edit` deny.
- Examples: `*.*` allow + `role.delete` deny → `role.delete` refused, everything else passes. `role.*` deny + `role.view` allow → `role.view` passes, `role.edit` refused.
- `acl.override` is decided only by rows that name `acl.override` itself; `*.*`, `acl.*` and `*.override` don't touch it.
- Special codes (§7.6): `acl.override` (change ACL grants of restricted items; protected), `acl.manage`, `app.access` (enter an app), `<page_slug>.view` (open an app page), `platform.access`.

### The two catalogs, and what a role may receive (§6.4)

| Catalog | What it is | Used by |
|---|---|---|
| **Platform catalog** | Fixed list of every platform permission code with object type, action and description (Portal: **Platform permissions** screen) | platform roles |
| **App catalog** | The app's own `security.permission_codes` list: entries `{ code, description, enabled }`, including `app.access` and one `<page_slug>.view` per page | app and tenant roles of that app |

| Role scope | Code | Allowed |
|---|---|---|
| `platform` | any | yes |
| `app` / `tenant` | a platform code: a code of the platform catalog, any code whose object part is `*` (`*.*`, `*.execute`), or action `*` on a platform object type (`workflow.*`) | only for someone holding `role_permission.manage` at platform level, even when the app's catalog lists it |
| `app` / `tenant` | `app.access` | yes when the app's catalog lists it enabled |
| `app` / `tenant` | an app-only wildcard: action `*` on an object type that isn't `*` or a platform object type (`bid_level.*`) | yes |
| `app` / `tenant` | any other code | only an **enabled** entry of the app's catalog |

The refusal of platform codes on app roles is planned to be reverted in a later platform version (§14); don't promise it either way.

### Users, assignments, groups and tenants (§1, §3.5, §6.3, §6.9, §6.10)

- A **user** is a person or a service account.
- A **user-role assignment** gives a user a role, with a window: `validFrom` defaults to the save time, `validTo` null means no end. One user holds the same role once at a time. Windows can't be edited: remove and add again (§14).
- A **group** holds roles; its members get them. A group's platform roles count everywhere; its app roles only when acting in that app with no tenant; its tenant roles never count.
- **Tenant membership** says which tenants a user belongs to.
- **Which roles count** depends on the context the request is made in (app and tenant), on the role's scope and on the assignment's app and tenant. In short: a platform role counts when assigned with no app and no tenant; an app role counts when acting in its app; a tenant role counts only when acting in its app and tenant. The Portal's admin screens send no app or tenant on most calls, so there mainly **platform** roles count (§3.5, "What the Portal sends").
- A permission that isn't on a role that counts never counts.

### Included roles (§6.11)

- The containing role inherits **everything** the included roles carry: their permissions **and their data groups**, at any depth. Only links that are live and valid now count, and they count in permission checks too.
- A platform role includes platform roles only; an app or tenant role includes roles of the same app (and tenant) only. No cycles. A role is included once at a time.

### ACL grants (§1, §6.7, §7.5)

- A role can hold a grant on a **folder** (a level: `no_access`, `read`, `edit`, `write`, `admin`), a **configuration item** or a **Functional Area** (per-action effects `allow`, `deny` or not set on `view`, `execute`, `edit`, `publish`, `delete`, `manage`).
- A Functional Area row in the Portal is two grants (the area's configuration item, and inside the area); the Portal sets or removes both in one go.
- One live grant per role and target.
- **ACL Manage on an app** (`manage: allow` on the app's configuration item) lets an app administrator manage that app's roles without the permission codes (§3.3).
- **Restricted** items (ACL required, or an app with restricted Functional Areas): only Manage on them, or `acl.override`, lets someone change their grants or give a role that reaches them. The platform never leaves a restricted item with no role holding Manage (§3.4, §6.8).

### The Data Groups tab (§1, §1.1)

Data groups decide what a role may read and write in domain data. The role's **Data Groups** tab lists them (**Data Group**, **Description**, **Valid From**, **Valid To**) with **Assign Data Group** and **Remove Data Group**. They belong to data access control, not to this skill: for data group questions or changes, use the `admin-data-access-control` skill when it is installed. This skill only says that included roles pass their data groups on.

## Permission reference

What each Portal action needs, for explaining a refusal and for the PDF's **You'll need** (§3.2–§3.5, §10). Codes count from a **platform** role assigned with no app and no tenant, because the Portal sends no app or tenant on most of these calls (§3.5); app and tenant roles don't count there.

| Portal action | Needs |
|---|---|
| See the Roles list | `role.list` |
| Create a role | `role.create`; for an app or tenant role, ACL Manage on the app also passes the platform's second check. For a restricted app, only ACL Manage on the app. |
| Edit a role | `role.edit`, or ACL Manage on the role's app (not when the scope, app or tenant changes) |
| Disable or enable a role | `role.edit` in the role's own context; ACL Manage is not an alternative |
| See the role's catalog (**Add permissions**) | `role_permission.view`, or ACL Manage on the role's app |
| See inherited permissions | `role.view` |
| Add a permission | `role_permission.create`, or ACL Manage on the role's app; a platform code on an app or tenant role also needs `role_permission.manage` at platform level; `acl.override` needs `acl.override` |
| Remove a permission | `role_permission.delete`, or ACL Manage on the role's app; `acl.override` needs `acl.override` |
| See included roles | `role.view`, or ACL Manage on the role's app |
| Include or remove an included role | `role.manage` at platform level or in the containing role's own app or tenant |
| See ACL grants | `acl.view` |
| Add, change or remove a folder grant | `acl.manage` |
| Add, change or remove a configuration item or area grant | `acl.manage`, or Manage on the target; on a restricted target, Manage on it or `acl.override` |
| See the Platform permissions screen | `permission_code.view` |

## The tool: `admin_roles-permissions`

Read-only (`readOnlyHint: true`), idempotent. Input `{ operation, args }`. Clients see it under exactly this name. The tenant comes from the MCP request's `x-tenant-id` header; headers are not tool inputs.

| Operation | What it returns | When |
|---|---|---|
| `list_my_roles` | The caller's own directly assigned roles, live and valid now (§10.49 then §10.19) | "what roles do I have" |
| `list_role_claims` | The permissions written on one role, removed ones included (§10.26) | "what does this role allow" |
| `list_my_claims` | The caller's own permissions from directly assigned roles, valid now (§10.50) | "what can I do", "do I have X" |

### Inputs

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string: `list_my_roles` \| `list_role_claims` \| `list_my_claims` | yes | | |
| `args` | object | no | `{}` | Unknown keys are refused by the tool |
| `args.roleId` | string (UUID) | for `list_role_claims` | | The role's id. Sources: `roleId` from a `list_my_roles` or `list_my_claims` row, or a UUID the user gives (for example the `role=` value of a Roles screen link). There is no lookup by role code. |
| `args.page` | integer ≥ 0 | no | `0` | Zero-based |
| `args.pageSize` | integer 1–100 | no | `25` | |
| `args.sortModel` | array of `{ field, sort }` | no | the list's default order | `sort`: `asc` \| `desc`; applied in order |
| `args.filterModel` | array of `{ field, operator, value? }` | no | | AND-combined. `operator`: `equals` \| `contains` \| `startsWith` \| `endsWith` \| `isEmpty` \| `isNotEmpty` (no date operators). `value`: string, number, boolean or null; none for `isEmpty` / `isNotEmpty` |

`sortModel` and `filterModel` are arrays here; the tool JSON-encodes them. `field` must be a row field of that operation's list, exact case:

| Operation | Row fields (sort and filter) | Default order |
|---|---|---|
| `list_my_roles` | `id` (the assignment id), `userId`, `username`, `displayName`, `email`, `identityLabel`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleSystemSlug`, `roleAppSlug`, `roleTenantId`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo`, `assignmentInfo`, audit fields | `createdAt` descending |
| `list_role_claims` | `id`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `roleSystemSlug`, `roleTenantId`, `roleDescription`, `roleInfo`, `claimId`, `claimCode`, `claimScope`, `claimType`, `claimEffect`, `claimDescription`, `claimObjectType`, `claimObject`, `claimCodeCompat`, `roleClaimVersion`, `roleClaimIsDeleted`, `roleClaimDeletedAt`, `roleClaimCreatedAt`, `roleClaimCreatedBy`, `roleClaimModifiedAt`, `roleClaimModifiedBy`, `createdByIdentity`, `modifiedByIdentity` | `roleClaimCreatedAt` descending |
| `list_my_claims` | `userId`, `username`, `displayName`, `email`, `identityLabel`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleSystemSlug`, `roleAppSlug`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo`, `roleClaimId`, `claimCode`, `claimScope`, `claimType`, `claimEffect`, `claimDescription`, `claimCreatedAt`, `claimCreatedBy`, `claimCreatedByIdentity` | `validFrom` descending |

Filter rules (§5): `equals` on an id field with a partial UUID matches ids containing it; `contains`, `startsWith`, `endsWith` are case-insensitive and take strings only; in `contains`, `%` and `_` act as wildcards. A field the list doesn't have is skipped by the server.

### Output

The tool returns the raw API response (§4.1): `{ data, meta, status, error, … }`. The listing has no output schema; these shapes come from the doc.

| Operation | `data` | Paging |
|---|---|---|
| `list_my_roles` | array of assignment rows (fields above) | `pagination`: `page`, `page_size`, `total_records` |
| `list_role_claims` | array of role permission rows | `pagination` as above |
| `list_my_claims` | `{ rows, rowCount }` | no `pagination`; use `rowCount` |

- Fields that matter: `roleId` (feeds `list_role_claims`), `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `assignmentAppSlug`, `assignmentTenantId`, `validTo`; `claimCode`, `claimEffect`, `claimDescription`, `roleClaimIsDeleted`.
- Naming is mixed and kept as the API sends it: camelCase rows and query fields, snake_case `pagination` keys (`page_size`, `total_records`).
- `list_my_roles` first reads the caller's profile (`GET /v3/me`, §10.49) to get their user id. If that read fails, its response comes back as the error result. If it succeeds but has no usable `data.id`, its response comes back as is, not flagged as an error, with no roles call made: `data` is then a profile object, not an array. When `data` is an object rather than an array, read it as "couldn't find your user id". Never read it as "you have no roles", and don't read profile fields as roles. Offer `list_my_claims` instead.
- When `total_records` (or `rowCount`) is larger than the rows shown, page with `page` before saying "all".

### Errors → next action

| Seen | Operation | Meaning | Do |
|---|---|---|---|
| `You do not have the user.view permission.` (403) | `list_my_roles` | Reading assignments needs `user.view`, even for the caller's own (§10.19) | Say so. Offer `list_my_claims` (no permission needed); it shows each role that has at least one permission (`roleCode`, `roleName`), but not roles with none. |
| `You do not have the role_permission.view permission.` (403) | `list_role_claims` | Needs `role_permission.view`, or ACL Manage on the role's app (§10.26) | Say so; don't retry. |
| `Invalid UUID` (400) | `list_role_claims` | `roleId` isn't a UUID | Ask for the role's id |
| `Too big: expected number to be <=100` (400) | any | `pageSize` over 100 | Use ≤ 100 and page |
| `Missing bearer token`, `Token validation failed`, other 401s | any | Sign-in problem (§3.1) | Ask the user to sign in to the Pivotly connector again |
| `Authenticated user was not found in IAM` (401, `meta.code` `USER_NOT_IN_IAM`) | any | Valid sign-in, but no Pivotly user matches it | Tell the user their sign-in matches no Pivotly user |
| `Failed to fetch roles by user`, `Failed to fetch role claims by role ID`, `Failed to fetch user role claims by user ID` (500) | each | The list could not be read | Report it; retry once only if the user asks |
| a schema error from the tool (unknown key, bad operator) | any | The tool checks inputs before sending | Fix the call; never report it as a server problem |

A `roleId` that names no role: the result is not documented (most likely an empty list). Never read an empty list as "the role has no permissions" without saying the id may be wrong.

### Examples

```json
{ "operation": "list_my_roles", "args": { "pageSize": 100, "sortModel": [{ "field": "roleCode", "sort": "asc" }] } }
```

```json
{ "operation": "list_role_claims", "args": { "roleId": "0193f1c0-1111-7222-8333-444455556666", "filterModel": [{ "field": "roleClaimIsDeleted", "operator": "equals", "value": false }], "sortModel": [{ "field": "claimCode", "sort": "asc" }] } }
```

```json
{ "operation": "list_my_claims", "args": { "filterModel": [{ "field": "claimCode", "operator": "startsWith", "value": "role." }] } }
```

A `list_role_claims` row, shortened: `{ "claimId": "0193f1c0-2222-7333-8444-555566667777", "claimCode": "orders.approve", "claimEffect": "allow", "claimDescription": "Approve orders", "roleCode": "app_order_desk_approver", "roleClaimIsDeleted": false }`.

## Answering questions

| Question | Do |
|---|---|
| What roles do I have? | `list_my_roles` (`pageSize` 100). Show code, name, scope, app, assignment app and tenant, and end date. Say these are **direct** assignments valid now; roles through groups or included roles are not listed (§10.19). |
| What can I do? / Do I have X? | `list_my_claims`. Group by role. Apply the rule in "How a code is decided". Say the list covers **direct** roles only (§10.50, §14): a code missing here may still come through a group or an included role, so never conclude "you can't". Note that app and tenant roles count only in their own app and tenant context. |
| What does role X allow? | Get its `roleId` (from `list_my_roles` when it is the user's role; otherwise ask for the id). `list_role_claims` with `roleClaimIsDeleted` `equals` `false`. Say that permissions inherited from included roles are not in this list; the Portal shows them greyed on the role's **Permissions** tab with **Inherited From Role**. |
| What does code X mean? / How do roles work? | Explain from "Concepts". Never invent a catalog description you haven't seen in a row. |
| Someone else's roles or permissions | Decline (Safety policy). |

## Portal walkthroughs

Every change goes to the Portal: create or edit a role, add or remove permissions, included roles, ACL grants, disable or enable. The draft is **one message**, laid out in this order:

1. **The screen link**, first line: `Open: <portal_url>/admin/roles?…`, with `portal_url` from `pivotly_server_info` (call it once, silently, when the conversation doesn't have it yet). Next line, the menu path as a fallback: **Platform › Admin › Roles**. No `portal_url` → the menu path alone; never invent a host (P6).
2. **Summary**: one to three plain sentences on what the change does.
3. **Numbered steps**, each with what to press, then its tables:
   - a **role-details table** (**Field** | **Enter** | **Note**) for the Role form;
   - a **numbered permissions table** (**#** | **Object Type** | **Action** | **Effect** | **What it lets them do**);
   - other tables an optional step needs.
4. **Warnings** at the exact field: in that row's **Note** with ⚠️, or under the step it belongs to. No general warning block.
5. **Expected messages** after each step, filled in with real values, never `{placeholders}`.
6. **Last line**, the closing question (P2), exactly: "Want this as a PDF to hand to someone who can make the change? If a PDF can't be made, you'll get a Markdown file instead."

Only drafts end with that question: not explanations, reads or "not available" answers (P2). Resolve unknown values (app slug, tenant, effect) by asking before writing the draft, so the draft holds real values. The role's id for the link comes from `list_my_roles` or the user; without it, leave `role=` out and tell the user to pick the role in the list (filter box *Filter app name or role code…*).

### The Roles screen link (§1.1)

`/admin/roles` reads four query parameters:

| Parameter | Value |
|---|---|
| `scope` | `app` opens **App Roles**; anything else, or none, opens **Platform Roles** |
| `app` | the app slug whose roles **App Roles** lists |
| `role` | the id of the role to open (when it isn't in the list shown, the first role opens) |
| `tab` | `permissions`, `included`, `access_control`, `data_groups` or `users`; anything else, or none, opens **Users** |

Examples: a new platform role → `/admin/roles`; a new app role → `/admin/roles?scope=app&app=app-order-desk`; a role's permissions → `/admin/roles?scope=app&app=app-order-desk&role=0193f1c0-1111-7222-8333-444455556666&tab=permissions`. Which list shows tenant roles is not documented; use `scope=app&app=<app slug>` and say so.

### Step: create the role (§1.1, §6.2.1, §10.9)

Press **Add Role** (form title **Add Role**), fill in, press **Create Role** (*Saving...* while sending).

| Field | Enter | Note |
|---|---|---|
| **Role Code** | only the part after the prefix, e.g. `order_desk_approver` | The form adds `platform_`, `app_` or `app_tenant_` itself; the help shows the full code (`app_order_desk_approver`). ⚠️ Lowercase letters, numbers and underscores only; must be unique in its scope, deleted roles included. |
| **Role Name** | e.g. Order approver | Required (*Role Name is required.*) |
| **Description** | e.g. Approves orders | Required for a new role (*Description is required.*) |
| **Scope** | **App** | **Platform**, **App** or **Tenant** |
| **App slug** | `app-order-desk` | App and Tenant scope only (*Choose the role’s application.*) |
| **Tenant** | the tenant | Tenant scope only (*Choose a tenant for the tenant-specific app role.*) |

- Warnings at **Role Code**: the form refuses before sending with *Use underscores instead of hyphens.*, *Spaces aren’t allowed. Use underscores.*, *Use lowercase letters only.*, *Only lowercase letters, numbers and underscores are allowed.* or *The prefix <prefix> is already added. Type only the rest.*; while the code breaks the rule, or is empty, **Create Role** stays disabled.
- Warning at **Create Role**: an empty required field shows its error and *Please fix the form errors before submitting*.
- Expect: *Created successfully!* (the form closes). A new role is enabled, with no permissions, grants or assignments.

### Step: edit the role (§1.1, §10.10)

Open the role's form (title **Edit Role**; the button that opens it isn't named in the source), change fields, press **Save Role**. Expect *Saved successfully!*.

- **Role Code** help reads *You can change the code. Lowercase letters, numbers and underscores only; the prefix isn’t checked again.*
- ⚠️ The two built-in administrator roles: *Built-in role: the code and scope can’t change.*
- ⚠️ Changing **Scope**, **App slug** or **Tenant** can't be done with ACL Manage on the app alone; it needs `role.edit`.
- A refused save shows the first server detail, else its message.

### Step: add permissions (§1.1, §6.4, §10.27)

Open the role, tab **Permissions**, view **Add permissions**. The catalog shown: **Platform Permission Catalog** (platform role) or **Permission Catalog** with tabs **App permissions** and **Platform permissions** (app or tenant role). For each row, press **● Allow** or **● Deny** in the **Add to Role** column.

| # | Object Type | Action | Effect | What it lets them do |
|---|---|---|---|---|
| 1 | `orders` | `approve` | Allow | Approve orders |

- Expect after each press, filled in for row 1: *Added orders.approve (allow) to app_order_desk_approver* (effect in lower case, `allow` or `deny`).
- A code already on the role shows **Assigned: Allow** or **Assigned: Deny**; one only inherited shows **Inherited from <role code>**.
- ⚠️ App or tenant role, **Platform permissions** tab: without `role_permission.manage` the row shows **Locked**; a platform code on an app role is refused with *Platform permissions can't be added to an app role. Ask a platform administrator.*
- ⚠️ App or tenant role: only enabled codes of the app's catalog (plus app-only wildcards). Another code is refused (`INVALID_CODE`).
- ⚠️ `acl.override` needs `acl.override`.
- ⚠️ An effect can't be changed in place: remove the permission and add it again.
- A code missing from the catalog: the **Assign Permission** dialog on the **Permissions** tab takes **Object Type** (*Type an object type, or * for all*), an action (*Select or type action*), **Effect** and **Description**, then **Assign Permission**; success *Permission assigned successfully*. For an app or tenant role it has a **Catalog** choice, **App** or **Platform** (**Platform (locked)** without `role_permission.manage`, note *Platform needs role_permission.manage.*). With **App**, a code not yet in the app's Permission Codes is added to them: success *Permission assigned successfully. <code> was also added to the app's Permission Codes.* A `409` reads *<code> is already assigned to this role.* The button that opens this dialog is not named in the source.

### Step: remove a permission (§1.1, §10.28)

Tab **Permissions**, view **Assigned (N)**, press **×** on the permission. Expect *Removed <code> from <role code>* (filled in).

- ⚠️ **×** removes it for good, so the same code can be added again later.
- ⚠️ For `acl.override` it first asks *Remove acl.override from <role code>?*, then only marks it removed; it needs `acl.override`, and the last person holding `acl.override` can't lose it.
- Inherited permissions (greyed) can't be removed here: remove them on the role they come from, or remove the inclusion.

### Optional steps

Draft each only when the change needs it.

| Step | Where and what to press | Warnings | Expect |
|---|---|---|---|
| Include a role (§1.1, §6.11, §10.47) | Tab **Included Roles** → **Add Role** → dialog **Include Role**, pick the **Eligible Role** (*No compatible roles* when none fits) | ⚠️ Everyone with this role also gets the included role's permissions **and data groups**. Same-scope rules apply, no cycles (*The included role already contains the containing role*), a disabled role can't be included. A role carrying `acl.override` needs `acl.override` (*Only a super admin can give someone <role name>, because it can change access to restricted items.*). A role reaching restricted items you don't manage is refused in the dialog with the item list (*You can't assign <role name> yet. It gives access to <n> restricted items you don't manage.*) | Success message not documented; the role appears in the tab's list |
| Remove an included role (§10.48) | Tab **Included Roles** → **Remove Included Role** on its row | ⚠️ Holders of this role lose what the included role gave them. `acl.override` rules as above | Not documented |
| Add an ACL grant (§1.1, §6.7, §10.31, §10.32) | Tab **Access Control** → **Add ACL Grant** → **Target Type** (*Functional Area*, *Configuration item*, *File or Folder Path*), **Permission Level**, **Target UUID** | ⚠️ One live grant per role and target; to change one, edit it. A Functional Area must be published and active. A disabled role can't get grants. A change that would leave a restricted item with no role holding Manage is refused. What the dialog offers for each target type beyond these fields is not documented | Not documented |
| Change or remove an ACL grant (§10.34, §10.35) | Tab **Access Control**, on the grant's row (a Functional Area row is set or removed in one go) | ⚠️ Removing the last Manage on a restricted item is refused | Not documented |
| Disable or enable the role (§1.1, §10.11, §10.12) | **Disable** / **Enable**, confirm *Disable <code>?* | ⚠️ Disabling ends every live assignment of the role (users, groups, inclusion in other roles); enabling reopens them. Built-in administrator roles can't be disabled. The last `acl.override` holder can't be cut off | Not documented |

Group, user and data group changes are not drafted here (Safety policy; data groups: `admin-data-access-control` skill).

### Example draft (shape only)

> Open: <portal_url>/admin/roles?scope=app&app=app-order-desk
> Or use the menu: **Platform › Admin › Roles**, list **App Roles**
>
> This creates an app role for Order Desk that lets its holders approve orders.
>
> **1. Create the role.** Press **Add Role**, fill in, press **Create Role**.
> (role-details table) → Expect *Created successfully!*
>
> **2. Add the permissions.** Open `app_order_desk_approver`, tab **Permissions**, view **Add permissions**, tab **App permissions**; press the effect in **Add to Role** for each row.
> (permissions table, warnings) → After each press, e.g. row 1: *Added orders.approve (allow) to app_order_desk_approver*
>
> Want this as a PDF to hand to someone who can make the change? If a PDF can't be made, you'll get a Markdown file instead.

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

- When (P1): only when the user asks ("share", "PDF", "send this to my admin", "I can't do this myself") or says yes to the closing question (P2). When the user reports a Portal refusal, answer it and offer the PDF in one line, once. Never check the user's permissions first.
- Values (P3): from the draft already in the conversation, unchanged. Asked before a draft exists → send the draft and the PDF in the same reply.
- Requester (P4): what the user said about themselves; otherwise **Requested by** stays an empty field. Never ask just for the PDF.
- Secrets (P5): never in the spec, PDF or Markdown.
- Rules (P6): no assignment step, no permission pre-check, no verify step, no API routes; screen links only from `portal_url`.
- Where (P7): `/mnt/user-data/outputs/` when it exists, else the current working folder; file `<ref>-portal-request-<YYYY-MM-DD>.pdf`.
- Fallbacks (P8): no reportlab, no Python or no code execution → the same handoff as Markdown in the same reply, in a `<details>` section, with one line on getting the PDF; install nothing without a yes.
- One procedure, one script (P9): the procedure is only in the reference file.

What fills the spec for this skill (P3):

| Spec part | From |
|---|---|
| `area` | "Roles & permissions" |
| `ref` | The Role Code |
| `title`, `subtitle` | "Create the {Role Name} role" (or the action drafted); facts: the role code, the scope in words (platform role, app role in {app}, tenant role in {app} for {tenant}), the tenants, the number of permissions |
| `who_can` | "Someone who can create roles in the Portal" |
| `glance` | Intro: what the role is for, and "Giving the role to users or groups is not part of this request." Table **Permission** (`code` style) · **Effect** (`effect` style) · **What it lets them do**: one row per permission, then one per included role or ACL grant the draft has |
| `needs` | From "Permission reference": `role.create` and `role_permission.create`, from a platform role assigned with no app and no tenant (app and tenant roles don't count on these screens, §3.5); `role_permission.view` to see the role's catalog; `role_permission.manage` at platform level when the draft adds a platform code to an app or tenant role; `role.manage` for included roles and `acl.manage` for ACL grants, when the draft has them |
| `not_in_portal` | Only what the draft says the Portal can't do: erase a group's role, delete a group. Never a user or group assignment |
| `steps` | The draft's steps in order: **Open the Roles screen** (`link` `/admin/roles` with the draft's query parameters, `menu` **Platform › Admin › Roles**); **Create the role** (`fields`: the Role form rows, Role Code and App slug `code`, Scope and Tenant `choice`, each ⚠️ as that row's `warning`, the button warnings in `watch_out`, `expect` "Created successfully!"); **Add the permissions** (`table` **#** `num` · **Object Type** `code` · **Action** `code` · **Effect** `effect` · **What it lets them do**; `expect` `{"when": "After each press, e.g. row 1", "message": "Added orders.approve (allow) to app_order_desk_approver"}` filled from the draft, effect in lower case, never a `{placeholder}`; step warnings in `watch_out`; the Assign Permission dialog paragraph, with its **Catalog** choice and **Platform (locked)**, as `small_print`); then each optional step drafted |
| `fails` | Role form: a Role Code refusal (shown before sending) and *Please fix the form errors before submitting*; a refused save shows the server's message (*Failed to create Role* when there is none), e.g. `You do not have the role.create permission.` (missing `role.create`) or a message naming an internal unique index (the code is taken in that scope). Permissions tab: the server's message (*Failed to create permission* when there is none). Assign Permission dialog: an `ACCESS_DENIED` refusal for an app or tenant role with the **App** catalog shows inside the dialog (first sentence as title, the rest under it, or *You can’t assign this permission* over a one-sentence message); any other refusal shows the server's message; a `409` reads *<code> is already assigned to this role.* Plus the messages of each optional step drafted |
| `changes_example` | "a different role code" |

In the spec, codes use the `code` style; the chat backtick rule doesn't apply to the PDF.

## Portal messages → explanation

When the user reports one of these, explain it from this table, then offer the PDF in one line, once (P1).

| The Portal shows | Meaning | Do |
|---|---|---|
| *Failed to create Role* | The save was refused and the server gave no message | Ask what else the screen showed; usually a missing `role.create` or a taken code |
| *You do not have the role.create permission.* (or another code) | The user's platform roles lack that code (§3.2) | Name who can do it ("Permission reference"); offer the PDF |
| a message naming an internal unique index | The role code is taken in that scope, deleted roles included (§6.2.1) | Choose another code |
| *role.create in the caller's session scope, or ACL manage on the app that owns the role, is required* | The platform's second check failed; for a restricted app only ACL Manage on the app passes (§3.4) | Someone with ACL Manage on the app, or `role.create`, must do it |
| *Platform permissions can't be added to an app role. Ask a platform administrator.* | Platform code on an app or tenant role without `role_permission.manage` at platform level (§6.4) | A platform administrator adds it, or use an app catalog code |
| *An app or tenant role may only receive enabled codes of the owning app's security.permission_codes* | The code isn't an enabled app catalog entry (§6.4) | Use an enabled code, or add it to the app's catalog first (Assign Permission with **App** does this) |
| *<code> is already assigned to this role.* | The role already holds it | Nothing to add; to change the effect, remove and add again |
| *The included role already contains the containing role* | Inclusion would make a cycle (§6.11) | Pick another role |
| *Incompatible role scopes* | Scope rule for inclusion (§6.11) | Include a role of the same scope family |
| *Role '<code>' is disabled and cannot be assigned* | The role to include is disabled | Enable it first |
| *Only a super admin can give someone <role name>, because it can change access to restricted items.* | The role carries `acl.override` (§6.8) | Only an `acl.override` holder can do it |
| *You can't assign <role name> yet. It gives access to <n> restricted items you don't manage.* | The role reaches restricted items (§6.8) | Someone with Manage on each listed item, or `acl.override` |
| *An active grant for this role and target already exists; update it by id* | One grant per role and target (§10.31) | Edit the existing grant |
| *This change would leave the restricted item <item> with no role holding ACL manage on it; grant manage to another role first* | Last-manager rule (§3.4) | Grant Manage to another role first |
| *The grant's role must be a live role; this role is disabled* | Disabled role | Enable it first |
| *Role '<code>' cannot be disabled* | A built-in administrator role | Not possible |
| *Role '<code>' cannot be disabled: nobody would hold acl.override* / *This change would leave no person holding acl.override* | Last `acl.override` holder (§3.4) | Give `acl.override` to someone else first |
| a 403, *Request failed with status code 403*, a missing button | A permission is missing | Explain with "Permission reference"; never check the user's permissions first |

## User phrasing → action

| User says | Action |
|---|---|
| "what roles do I have", "am I an admin" | `list_my_roles` |
| "what can I do", "do I have publish rights", "my permissions" | `list_my_claims` |
| "what does this role allow", "permissions of app_order_desk_approver" | `list_role_claims` with its `roleId` (live rows only) |
| "what does acl.override mean", "how do roles work", "what's the Data Groups tab" | Explain from "Concepts" |
| "create an approver role", "add orders.approve to my role", "remove a permission", "include the viewer role", "give the role manage on a Functional Area", "disable this role" | Portal walkthrough (one message, ending with the P2 question) |
| "give Jane this role", "add me to the finance group" | Decline the draft; explain assignments in general (Safety policy) |
| "what roles does Jane have" | Decline: own roles only |
| "share this", "make it a PDF", "send this to my admin", "I can't create roles myself" | Share as PDF; with no draft yet, the draft too, in the same reply (P1, P3) |
| "the Portal says Failed to create Role", "I got a 403" | Explain from "Portal messages", plus one line offering the PDF, once (P1) |

## Pitfalls

- **Direct only.** `list_my_roles` and `list_my_claims` cover direct assignments valid now. Groups and included roles are invisible to this tool (§10.19, §10.50, §14).
- **`list_my_roles` needs `user.view`** (§10.19); `list_my_claims` needs nothing.
- **Removed rows.** `list_role_claims` returns removed permissions too; filter `roleClaimIsDeleted` `equals` `false` unless the user asks for history (§10.26, §14).
- **Inherited permissions** of a role aren't in `list_role_claims`; only the Portal's **Permissions** tab shows them.
- **Context matters.** A held code may not count in a given screen: the Portal's admin screens count only platform roles assigned with no app and no tenant (§3.5).
- **Layers differ.** The server ignores a malformed `sortModel` / `filterModel` as a whole and skips unknown fields (§5); the tool instead refuses bad shapes and unknown keys before sending.
- **No role lookup.** The tool can't list roles or find one by code; get the id from the user's own roles or from the user.
