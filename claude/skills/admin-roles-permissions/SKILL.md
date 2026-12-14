---
name: admin-roles-permissions
description: Read your own Pivotly roles and permissions and the permissions a role grants through the MCP tool admin_roles-permissions, explain how roles, permission codes, the platform and app catalogs, users, groups, tenants, included roles and ACL grants fit together, and turn every role change into a step-by-step Portal walkthrough that can also become a fillable PDF request for someone with Portal access. Roles are never changed through the tool. Use it whenever someone asks about Pivotly roles, permissions or access, even without naming Pivotly, e.g. what roles do I have, which permissions do I have, what does this role grant, why can't I approve orders, what does role_permission.manage do, make an approver role for the order desk app, add orders.approve to that role, I can't create roles myself so make it a PDF for my admin.
category: core
---

```skill
category: core
```

# Pivotly roles and permissions

This skill does three things:

1. **Answers questions** with the three reads of `admin_roles-permissions`: the caller's own roles, the caller's own permissions, and the permissions one role grants.
2. **Explains** how roles, permission codes, the two catalogs, users, groups, tenants, included roles and ACL grants fit together.
3. **Drafts every role change as a Portal walkthrough** in chat, which the user can then take as a fillable PDF (or a Markdown file).

`§` numbers cite the Pivotly Roles & Permissions reference (`doc_revision` 2026-12-11-r3). That reference is internal and is **not shipped** with this skill. Everything needed is written here. `P1`–`P9` are this skill's own policies. Where a line mixes the two, the `§` part is a platform fact and the `P` part is a skill rule.

## Safety policy

- **The tool only reads.** `admin_roles-permissions` is read-only (`readOnlyHint: true`, `idempotentHint: true`). Its three operations run without asking first. Nothing in this skill writes, so there is no Review card and no approval step.
- **Never change roles through MCP, an API or a script.** Roles, permissions, assignments, groups and ACL grants are changed in the Portal's admin screens (§1.1). Every change the user asks for becomes a Portal draft (see "Portal drafts"). Never offer an API call, a script or a request body instead.
- **No user or group assignment steps.** A draft never tells anyone to give a role to a user or a group. If the user asks for that, say in one line that drafts don't cover giving roles to people, and that a Portal administrator does it.
- **No permission pre-check.** Don't read the user's permissions before drafting, and don't put a "before you start" or "check you have…" step in a draft.
- **No verify step.** Don't end a draft with "then check with the tool", and don't call the tool afterwards to confirm a change.
- **No approval round-trip.** When the user asks for a change, write the full draft at once, in one message. Don't ask "shall I draft it?" first. Ask a question only when a value only the user knows is missing (for example the app slug).
- **No secrets, API routes or invented hosts** in a draft, a PDF or a Markdown handoff. Screen links use `pivotly_server_info`'s `portal_url` only. Without it, give the menu path only.
- **The PDF follows the same rules as the draft** (P6): no assignment step, no pre-check, no verify step, no API route, no invented host.
- **No draft or publish stage.** Roles have no authoring or publish lifecycle (§8, §9). A Portal save takes effect when it succeeds.

## Mental model

Access in Pivotly is built from these parts (§1):

| Part | What it is |
|---|---|
| **User** | A person or a service account, with an id (UUID), username, display name, email and status (`active`, `disabled`, `pending`, `locked`) (§6.1, §7.3). |
| **Role** | A named set of permissions with a **scope**: `platform` (applies everywhere), `app` (one app, by its app slug) or `tenant` (one app and one tenant). The role code starts with `platform_`, `app_` or `app_tenant_` (§6.2.1). A role can be disabled and enabled (§10.11, §10.12). |
| **Permission code** (claim) | `<object_type>.<action>`, for example `role.edit`, `workflow.execute`, `app.access`, with an effect `allow` or `deny`. Either part may be `*` (§6.4). A role holds codes through **role permissions** (§6.5). |
| **Two catalogs** | The **platform catalog** (fixed by the platform) feeds platform roles. The **app catalog** (the app's own `security.permission_codes`: entries `{ code, description, enabled }`, with `app.access` and one `<page_slug>.view` per page) feeds that app's app and tenant roles (§6.4). |
| **Role inclusion** | A role can include other roles. It inherits their permissions **and their data groups**, all the way down. A platform role includes platform roles only; an app or tenant role includes roles of the same app (and tenant) only; no cycles (§6.11). |
| **Assignment** | A user holds a role through a direct assignment, or through a **group** that holds it. Each has a validity window (`validFrom`, `validTo`; null `validTo` = no end) (§6.3, §6.9). |
| **ACL grant** | A role's grant on a folder, a configuration item or a Functional Area, with per-action effects for `view`, `execute`, `edit`, `publish`, `delete`, `manage` (`allow`, `deny` or not set). Folder grants use a level instead: `no_access`, `read`, `edit`, `write`, `admin` (§6.7, §7.5). **ACL Manage on an app** lets an app administrator manage that app's own roles without the permission code (§3.3). |
| **Tenant membership** | Which tenants a user belongs to (§6.10). |

These are identity-and-access records, not configuration items: none has an `item_type` (§1). Data groups (what a role may read and write in domain data) belong to data access control, not here; this skill only says that included roles pass them on (§1, §6.11).

### How one permission code is decided (§3.5, §6.4)

1. Pool the permission rows of every role that counts (assigned, through a group, or included).
2. Keep the rows that match: object part equal to the object or `*`, action part equal to the action or `*`.
3. Look at the most specific level that has a match: `<object>.<action>`, then `<object>.*`, then `*.<action>`, then `*.*`. At that level any `deny` refuses; otherwise an `allow` passes. No matching row → refused.

- An `edit` allow also counts as a `view` allow at its level; a `view` deny also counts as an `edit` deny.
- `*.*` allow passes every code except `acl.override`, unless a more specific row denies it. `acl.override` is decided only by rows that name `acl.override` itself.
- When a screen or route accepts several codes, one passing is enough (§3.2).
- Disabled roles grant nothing. Disabling a role ends its live assignments and inclusions (§3.5, §10.11).
- Permissions count only through a role that counts; nothing is held outside a role (§3.5).

### Which roles count (§3.5)

It depends on the app and tenant the caller acts in (the `x-app-slug` and `x-tenant-id` headers), the role's scope, and the app and tenant of the assignment (`assignmentAppSlug`, `assignmentTenantId`).

| Acting in | Platform role | App role of app A | Tenant role of app A, tenant T |
|---|---|---|---|
| no app (tenant or not) | counts when assigned with no app and no tenant | doesn't count | doesn't count |
| app A, no tenant | counts when assigned with no app and no tenant | counts when assigned with no tenant (and app A or no app) | doesn't count |
| app A and tenant T | counts when assigned with no app and no tenant | counts when assigned with tenant T (and app A or no app) | counts when assigned with tenant T (and app A or no app) |

- A group's platform roles count everywhere; a group's app roles count only in their app with no tenant; a group's tenant roles never count.
- **The Portal's admin screens act with no app and no tenant on most calls**, so on those screens only platform roles assigned with no app and no tenant count (§3.5). This is why an app role holding `role.create` doesn't let someone create roles on the Roles screen.

### Standard roles (§6.2.2, §6.2.3)

| Code | Holds |
|---|---|
| `platform_admin` | `*.*` (every permission). Built in: can't be disabled. |
| `platform_super_admin` | `acl.override` and `acl.manage`; includes `platform_admin`. The only seeded role with `acl.override`. Built in. |
| `platform_user` | `platform.access`. |
| `platform_viewer` | `*.view`, `*.list`; includes `platform_user`. |
| `platform_developer` | Authoring and publish codes; includes `platform_viewer`. |
| `platform_operator` | Execute and monitoring codes; includes `platform_viewer`. |
| `platform_security_admin` | User, group, role and ACL codes; includes `platform_viewer`. |
| `platform_data_access_admin` | Data group codes; includes `platform_viewer`. |

A new app gets two starter app roles: `app_<app>_user` (`app.access`, given to the app's creator) and `app_<app>_admin` (`app.access` plus an ACL grant allowing all six actions on the app; given to nobody). `<app>` is the app slug without a leading `app-`, hyphens turned into underscores: `app-order-desk` → `app_order_desk_user` (§6.2.3).

### Who may change what (§3.4, §6.4)

| Change | Needs |
|---|---|
| Create or edit a role | `role.create` / `role.edit`. The route checks the code first; the platform's own check after it also accepts ACL Manage on the role's app (§10.9, §10.10) |
| Disable or enable a role | `role.edit` in the role's own context (no ACL Manage alternative) |
| Add or remove a role's permission | `role_permission.create` / `role_permission.delete` in the role's scope, or ACL Manage on the role's app. For a **restricted** app (its ACL is required, or it has restricted Functional Areas) only ACL Manage on the app passes |
| A platform code on an app or tenant role | `role_permission.manage` at platform level, else `Platform permissions can't be added to an app role. Ask a platform administrator.` (§14 notes this refusal may be reverted later) |
| A permission on `acl.override` | `acl.override`. Nobody can remove the last holder (`LAST_ACL_OVERRIDE_HOLDER`) |
| Include a role | `role.manage` at platform level or in the containing role's app or tenant (§10.47) |
| ACL grant on an item or area | `acl.manage`, or a Manage grant on the target; on a restricted item or area, a Manage grant on it or `acl.override` (§10.31) |

What an app or tenant role may receive (§6.4): an **enabled** code of its app's catalog; `app.access` when the catalog lists it enabled; an app-only wildcard such as `bid_level.*` (no catalog check); a platform code only as above. Anything else: `400` `INVALID_CODE`.

## Prerequisites

- The user is signed in to the Pivotly MCP server. The tool acts as the signed-in caller. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs.
- `list_my_roles` needs `user.view`. `list_role_claims` needs `role_permission.view`, or ACL Manage on the role's app. `list_my_claims` needs no permission.
- For draft links: `pivotly_server_info` (no inputs). Its `portal_url` is the Portal address with no trailing slash; it is absent when not set.

## admin_roles-permissions

`admin_roles-permissions` · read the caller's own roles and permissions, and one role's permissions · side effects: none (read-only, idempotent). Results are the raw API response.

| Input | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string | yes | — | `list_my_roles` \| `list_role_claims` \| `list_my_claims` |
| `args` | object | no | `{}` | The fields below. Unknown keys are refused by the tool. |
| `args.roleId` | string (UUID) | `list_role_claims`: yes | — | The role's id. |
| `args.page` | integer ≥ 0 | no | `0` | Zero-based page. |
| `args.pageSize` | integer 1–100 | no | `25` | Rows per page. |
| `args.sortModel` | array of `{ field, sort }` | no | the list's default order | `sort`: `asc` \| `desc`. Applied in order. |
| `args.filterModel` | array of `{ field, operator, value? }` | no | none | `operator`: `equals` \| `contains` \| `startsWith` \| `endsWith` \| `isEmpty` \| `isNotEmpty`. `value`: string, number, boolean or null; none for `isEmpty` / `isNotEmpty`. Combined with AND. |

The tool sends `sortModel` and `filterModel` JSON-encoded; pass them as arrays. Their `field` must be one of that list's row fields, exact case (below). The tool accepts every field of all three lists, but the server skips a field its list doesn't have (§5), so a wrong field silently does nothing.

| Operation | Returns | Default order |
|---|---|---|
| `list_my_roles` | The caller's **directly** assigned roles, live and valid now. `data` = assignment rows, with `pagination` (§6.3, §10.19) | `createdAt` descending |
| `list_role_claims` | The permissions written on one role, **removed ones included**. `data` = role permission rows, with `pagination` (§6.5, §10.26) | `roleClaimCreatedAt` descending |
| `list_my_claims` | The caller's own **direct** permissions: those of roles assigned directly and valid now. `data` = `{ rows, rowCount }`, no `pagination` (§6.6, §10.50) | `validFrom` descending |

### list_my_roles

- **How it works:** it first reads the caller's own profile (§10.49). If that read fails or has no usable `data.id`, that response comes back and nothing else is read. Otherwise it lists that user's roles.
- **Not listed:** roles reached through a group or an included role (§10.19). Say so when answering "what roles do I have".
- **Row fields** (§6.3): `id` (assignment id), `userId`, `username`, `displayName`, `email`, `identityLabel`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleSystemSlug`, `roleAppSlug`, `roleTenantId`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo`, `assignmentInfo`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`.
- **Fields that matter:** `roleId` (feeds `list_role_claims`), `roleCode`, `roleName`, `roleScope`, `assignmentAppSlug` / `assignmentTenantId` (decide where the role counts), `validTo`.
- **Errors:** `403` `You do not have the user.view permission.` → the caller lacks `user.view`; offer `list_my_claims`, which needs no permission. `500` `Failed to fetch roles by user` → report it; ask before trying again.

```json
{ "operation": "list_my_roles", "args": { "pageSize": 100 } }
```

### list_role_claims

- **Where `roleId` comes from:** `roleId` in a `list_my_roles` or `list_my_claims` row; the `role=` part of a Portal Roles link (`/admin/roles?…&role=<role id>`, §1.1); or the user. No operation finds a role id from a role code or name: ask the user for the id (open the role in the Portal and copy `role=` from the address).
- **Live permissions only:** filter `roleClaimIsDeleted` `equals` `false`. Without it, removed permissions are listed too (§10.26).
- **Not listed:** permissions the role inherits from included roles (§10.26). The Portal's **Permissions** tab shows them greyed, with an **Inherited From Role** column (§1.1).
- **Row fields** (§6.5): `id`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `roleSystemSlug`, `roleTenantId`, `roleDescription`, `roleInfo`, `claimId` (same as `id`), `claimCode`, `claimScope`, `claimType`, `claimEffect`, `claimDescription`, `claimObjectType`, `claimObject`, `claimCodeCompat`, `roleClaimVersion`, `roleClaimIsDeleted`, `roleClaimDeletedAt`, `roleClaimCreatedAt`, `roleClaimCreatedBy`, `roleClaimModifiedAt`, `roleClaimModifiedBy`, `createdByIdentity`, `modifiedByIdentity`.
- **Fields that matter:** `claimCode`, `claimEffect`, `claimDescription`, `roleClaimIsDeleted`.
- **Errors:** `400` `Invalid UUID` → the id isn't a UUID; ask for the right one. `403` `You do not have the role_permission.view permission.` → the caller lacks `role_permission.view` and ACL Manage on the role's app. `500` `Failed to fetch role claims by role ID` → report it; ask before trying again. What an id with no role returns is not documented: an empty list doesn't prove the role exists.

```json
{ "operation": "list_role_claims", "args": { "roleId": "0193f1c0-1111-7222-8333-444455556666", "filterModel": [{ "field": "roleClaimIsDeleted", "operator": "equals", "value": false }] } }
```

Key part of a row: `"claimCode": "orders.approve", "claimEffect": "allow", "claimDescription": "Approve orders", "roleClaimIsDeleted": false`.

### list_my_claims

- **Not listed:** permissions reached through groups or included roles (§10.50, §14). So a missing code here doesn't prove the user lacks it.
- **Row fields** (§6.6): `userId`, `username`, `displayName`, `email`, `identityLabel`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleSystemSlug`, `roleAppSlug`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo`, `roleClaimId`, `claimCode`, `claimScope`, `claimType`, `claimEffect`, `claimDescription`, `claimCreatedAt`, `claimCreatedBy`, `claimCreatedByIdentity`.
- **Fields that matter:** `claimCode`, `claimEffect`, `roleCode` (which role gives it), `assignmentAppSlug` / `assignmentTenantId`.
- **Paging:** `page` and `pageSize` apply, but the result has no `pagination`. Whether `rowCount` counts every matching row or only this page is not documented: when `rows` holds `pageSize` rows, read the next page.
- **Errors:** `400` `Too big: expected number to be <=100` → use a `pageSize` of 100 or less. `500` `Failed to fetch user role claims by user ID` → report it; ask before trying again.

```json
{ "operation": "list_my_claims", "args": { "pageSize": 100, "filterModel": [{ "field": "claimCode", "operator": "startsWith", "value": "role" }] } }
```

### Errors on every operation (§3.1, §4.2)

| Status | Message | Do |
|---|---|---|
| 401 | `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed` | The sign-in failed or expired. Ask the user to sign in to the Pivotly server again. |
| 401 | `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`) | The sign-in is valid but no Pivotly user matches it. A platform administrator must add the user. |
| 400 | `Invalid UUID`, `Too small: …`, `Too big: …` (in `details`) | Fix the argument the message names. |

If the tool refuses an argument itself (an unknown key, or a value outside its enum), fix the input and call again.

## Shared mechanics

- **Envelope** (§4.1, §4.2): success `{ data, meta, status, error: false, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`.
- **Two naming styles.** Rows and the `args` fields are camelCase (`pageSize`, `roleClaimIsDeleted`); the `pagination` object is snake_case: `page`, `page_size`, `total_records` (rows matching the filters) (§4.1, §5).
- **Filters** (§5): `equals` is an exact match, except on an id (UUID) field, where a value that isn't a full UUID matches ids containing it; a `null` value is ignored. `contains`, `startsWith`, `endsWith` are case-insensitive and take strings only; in `contains`, `%` and `_` act as wildcards. These three lists have no date operators.
- **Malformed sort or filter is ignored as a whole** by the server (§5). The tool checks their shape first, so this shows up only as a wrong `field`, which is skipped.

## Answering questions

| Question | Do |
|---|---|
| "What roles do I have?" | `list_my_roles`. List each role's name, code and scope, and where it applies (`assignmentAppSlug`, `assignmentTenantId`). Add that roles through groups or included roles aren't shown. |
| "What permissions do I have?" / "Do I have X?" | `list_my_claims` (filter `claimCode` when asking about one code). Apply "How one permission code is decided". If the code isn't there, say the direct roles don't give it, and that groups and included roles may still give it; this tool can't show those. |
| "What does role X grant?" | `list_role_claims` with its `roleId` and `roleClaimIsDeleted` `equals` `false`. Add that inherited permissions aren't listed. |
| "What does `<code>` mean?" / "How do roles, groups and tenants relate?" | Answer from "Mental model". No tool call. |
| "Why can't I…?" | Explain from "Who may change what" and "Which roles count". Read the user's permissions only if they ask you to. |

Write answers in plain words; show codes exactly as the rows spell them.

## Portal drafts

Every role change becomes a draft: a Portal walkthrough the user (or someone else) follows. Before the first draft in a conversation, call `pivotly_server_info` and take `portal_url`. Then write the whole draft in **one message**, in this order:

1. **A plain-words summary**: two or three sentences on what will change and why, and the role's scope in words (platform role; app role in {app}; tenant role in {app} for {tenant}).
2. **The screen link**: `<portal_url>/admin/roles`, with `?scope=app&app=<app slug>` for an app or tenant role (§1.1). Add `&role=<role id>&tab=permissions` (or `included`, `access_control`) when the role already exists and its id is known. Always give the menu path too: **Platform › Admin › Roles**, list **Platform Roles** or **App Roles**. No `portal_url` → the menu path only. Never invent a host.
3. **Numbered steps**, each with what to press in bold, a table where there are values, warnings at the exact field, and the expected success message.
4. **The closing question** (P2), as the last line, exactly: "Want this as a PDF to hand to someone who can make the change? If a PDF can't be made, you'll get a Markdown file instead."

Formatting (decided by the user):

- Portal labels in **bold**, Portal messages in *italics*, both spelled as below.
- **Backticks only for the Code value** (the Role Code's **Enter** cell). Inline code shows red in some clients. Everything else is plain text, permission codes included.
- No `- [ ]` checklists, and no `[ ]` in tables: they can't be ticked in chat and show as raw text.
- No steps for giving the role to users or groups, no "before you start" check, no verify step (Safety policy).
- Fill in every value. If one is unknown (for example the app slug or the tenant), ask for it first, then write the draft.

### Step: Create the role (§1.1, §6.2.1, §10.9)

Press **Add Role** (form title **Add Role**). Fill in, then press **Create Role**.

| Field | Enter | Note |
|---|---|---|
| Role Code | the code without its prefix, in backticks | The form adds the scope prefix itself (platform_, app_ or app_tenant_) and shows the full code under the field. ⚠️ Lowercase letters, numbers and underscores only. Typing the prefix gives *The prefix <prefix> is already added. Type only the rest.* The code must be unique in its scope, removed roles included. |
| Role Name | the name | Required (*Role Name is required.*). |
| Description | the description | Required for a new role (*Description is required.*). |
| Scope | **Platform**, **App** or **Tenant** | The option names follow the form's scope messages (*App is required when Scope is "App"*, §10.9). |
| App slug | the app slug | App and tenant roles only (*Choose the role’s application.*). Leave empty for a platform role. |
| Tenant | the tenant | Tenant roles only (*Choose a tenant for the tenant-specific app role.*). |

- Expect *Created successfully!*; the form closes. Then open the new role in the list.
- Other Role Code refusals shown before sending: *Use underscores instead of hyphens.*, *Spaces aren’t allowed. Use underscores.*, *Use lowercase letters only.*, *Only lowercase letters, numbers and underscores are allowed.* While the code breaks the rule, or is empty, **Create Role** stays disabled.
- A field rule failing (an empty Role Name) shows *Please fix the form errors before submitting*.
- A refused save keeps the form open and shows the server's message (*Failed to create Role* when it carries none): *You do not have the role.create permission.* (missing `role.create` from a platform role), *role.create in the caller's session scope, or ACL manage on the app that owns the role, is required*, or a message naming an internal unique index (the code is taken in that scope).

### Step: Add the permissions (§1.1, §6.4, §10.27)

On the role's **Permissions** tab, switch to **Add permissions**. A platform role shows the **Platform Permission Catalog**; an app or tenant role shows the **Permission Catalog**, with the tabs **App permissions** and **Platform permissions**. Find each code and press **● Allow** or **● Deny** in its **Add to Role** column.

| # | Object Type | Action | Effect | What it lets them do |
|---|---|---|---|---|
| 1 | orders | approve | Allow | Approve orders |

- "What it lets them do" comes from the user's request or the catalog's description. Never guess what an app's own code does; write "as the app's catalog describes it".
- Expect, after each press: *Added <code> (<effect>) to <role code>*, filled in for each row, with the effect in lower case (*Added orders.approve (allow) to app_order_desk_approver*). A code already on the role shows **Assigned: Allow** or **Assigned: Deny**; one only inherited shows **Inherited from <role code>**.
- ⚠️ On **Platform permissions**, a person without `role_permission.manage` at platform level sees **Locked**, and the platform refuses: *Platform permissions can't be added to an app role. Ask a platform administrator.*
- ⚠️ An effect can't be changed in place: remove the permission (**×**, removed for good) and add it again.
- ⚠️ For a role of a restricted app, only ACL Manage on the app lets the permissions be added (§3.4).
- A code missing from an app's catalog: the **Assign Permission** dialog (from the Permissions tab) adds it. Its **Catalog** choice is **App** or **Platform** (**Platform (locked)** without `role_permission.manage`, note *Platform needs role_permission.manage.*); then **Object Type**, the action, **Effect** and **Description**; submit **Assign Permission**. With **App**, a code not yet in the app's Permission Codes is added there too: *Permission assigned successfully. <code> was also added to the app's Permission Codes.* The doc doesn't name the button that opens this dialog.
- A refused add shows the server's message (*Failed to create permission* when it carries none). In the Assign Permission dialog, a `409` reads *<code> is already assigned to this role.*, and an `ACCESS_DENIED` refusal on an app or tenant role with **App** shows inside the dialog (title *You can’t assign this permission* over a one-sentence message).

### Optional steps (only when the request has them)

| Step | Where and what | Watch out |
|---|---|---|
| **Include roles** (§1.1, §6.11, §10.47) | **Included Roles** tab → **Add Role** → **Include Role** dialog → pick the **Eligible Role** (*No compatible roles* when none fits). The success message is not documented. | Needs `role.manage` at platform level or in the role's own app or tenant. A platform role includes platform roles only; an app or tenant role, roles of the same app (and tenant). Refusals: *This role is already included*, *The included role already contains the containing role*, *You can't assign <role name> yet. It gives access to <n> restricted items you don't manage.*, *Only a super admin can give someone <role name>, because it can change access to restricted items.* |
| **ACL grants** (§1.1, §6.7, §10.31) | **Access Control** tab → **Add ACL Grant** → **Target Type** (*Functional Area*, *Configuration item*, *File or Folder Path*), **Permission Level**, **Target UUID**. The success message is not documented. | Needs `acl.manage`, or a Manage grant on the target; on a restricted item or area, a Manage grant on it or `acl.override`. Refusal: *acl.manage or a manage grant is required (the manage grant or acl.override for a restricted item or area)*. |
| **Edit the role** (§1.1, §10.10) | Open the role's form (title **Edit Role**), change the fields, press **Save Role**. Expect *Saved successfully!* The doc doesn't name the button that opens the form. | The prefix isn't checked again on a code change. The two built-in administrator roles: *Built-in role: the code and scope can’t change.* A refused save shows the first `details` text, else the server's message. |
| **Remove a permission** (§1.1) | **Permissions** tab → **×** on the permission. Expect *Removed <code> from <role code>*. | Removed for good. For `acl.override` it first asks *Remove acl.override from <role code>?* and then only marks it removed. |
| **Disable or enable** (§1.1, §10.11) | **Disable** / **Enable** → confirm *Disable <code>?* | Needs `role.edit` in the role's own context. Disabling ends every live assignment and inclusion of the role. `platform_admin` and `platform_super_admin` can't be disabled. |

- **Data groups** of a role (the **Data Groups** tab) belong to data access control; this skill doesn't draft them (§1.1).
- **Not in the Portal:** the Groups screen can't erase a group's role or delete a group (§1.1). Say so in the draft when the request needs it; never write it as a step.

### Example draft (the shape to follow)

> **Order approver role for Order Desk.** This creates an app role for the app app-order-desk that lets people approve orders. It has one permission. Giving the role to users or groups is not part of this.
>
> Screen: <portal_url>/admin/roles?scope=app&app=app-order-desk (menu **Platform › Admin › Roles**, list **App Roles**)
>
> **1. Create the role.** Press **Add Role**, fill in the form, then press **Create Role**.
>
> | Field | Enter | Note |
> |---|---|---|
> | Role Code | `order_desk_approver` | The form adds app_ itself; full code app_order_desk_approver. ⚠️ Underscores, not hyphens. |
> | Role Name | Order approver | Required. |
> | Description | Approves orders | Required. |
> | Scope | **App** | |
> | App slug | app-order-desk | |
>
> You should see *Created successfully!*
>
> **2. Add the permission.** Open app_order_desk_approver → **Permissions** → **Add permissions** → **App permissions**, and press **● Allow** on the row.
>
> | # | Object Type | Action | Effect | What it lets them do |
> |---|---|---|---|---|
> | 1 | orders | approve | Allow | Approve orders |
>
> You should see *Added orders.approve (allow) to app_order_desk_approver*.
>
> Want this as a PDF to hand to someone who can make the change? If a PDF can't be made, you'll get a Markdown file instead.

(`<portal_url>` stands for the value from `pivotly_server_info`; write the real value in a draft.)

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

- Make it only when the user asks (share, PDF, send to my admin, can't do it myself, or yes to the closing question), and offer it once in one line when the user reports a Portal refusal (P1). Never check the user's permissions first (P1).
- The spec takes the draft's values unchanged; asked before there is a draft, send the draft and the PDF in the same reply (P3). **Requested by** is what the user said about themselves, else left empty; never ask just for it (P4). No secret values (P5). The same rules as the draft (P6). Where the file goes (P7) and the Markdown fallback (P8) are in the reference file; the procedure lives there only (P9).

What fills each part of the spec for this skill (every value from the draft in the conversation, P3):

| Spec part | From | Sources |
|---|---|---|
| `area` | "Roles & permissions" | — |
| `ref` | The Role Code | §1.1 Role form |
| `title`, `subtitle` | "Create the {Role Name} role"; facts: the role code, the scope in words (platform role, app role in {app}, tenant role in {app} for {tenant}), the tenants, the number of permissions | §6.2 |
| `who_can` | "Someone who can create roles in the Portal" | §1.1 |
| At a glance (`glance`) | Intro: what the role is for, and "Giving the role to users or groups is not part of this request." Table **Permission** (`code`) · **Effect** (`effect`) · **What it lets them do**: one row per permission, then one per included role or ACL grant the draft has | §1.1, §6.5 · P6 |
| You'll need (`needs`) | From the skill's permission reference ("Who may change what"): `role` / `create` and `role_permission` / `create`, from a `platform` role assigned with no app and no tenant (the Portal's admin screens send neither `x-app-slug` nor `x-tenant-id` on most calls, so app and tenant roles don't count there, §3.5); `role_permission` / `view` to see the role's catalogue; `role_permission` / `manage` at platform level when the draft adds a platform code to an app or tenant role; `role` / `manage` for included roles and `acl` / `manage` for ACL grants, when the draft has them; for a role of a restricted app (its ACL is required, or it has restricted Functional Areas), a permission code isn't enough to add its permissions: only ACL Manage on the app passes the platform's check (§3.4, §10.27); for an ACL grant on a restricted item or area, a Manage grant on it or `acl.override` (§10.31) | §1.1, §3.2, §3.4, §3.5, §10.27, §10.31 |
| Not in the Portal (`not_in_portal`) | Only what the draft says the Portal can't do: erase a group's role, delete a group. Never a user or group assignment: it stays out of the PDF as it stays out of the draft | §1.1 · P6 |
| `steps` | The draft's steps, in order: **Open the Roles screen:** `link` `/admin/roles` (with §1.1's query parameters when the draft names the app), `menu` **Platform › Admin › Roles**; **Create the role:** `fields` the Role form rows (Role Code and App slug `code`, Scope and Tenant `choice`), each ⚠️ as that row's `warning`, the save-button warnings in `watch_out`, `expect` "Created successfully!"; **Add the permissions:** `table` **#** (`num`) · **Object Type** (`code`) · **Action** (`code`) · **Effect** (`effect`) · **What it lets them do**; `expect` the Portal's "Added {code} ({effect}) to {role code}" filled in for row 1, e.g. `{"when": "After each press, e.g. row 1", "message": "Added orders.approve (allow) to app_order_desk_approver"}`, with the effect in lower case as the Portal sends it (`allow` or `deny`, §10.27), never a `{placeholder}`; the step-wide warnings in `watch_out`; the Assign Permission dialog paragraph (from the Permissions tab; for an app or tenant role, its **Catalog** choice of **App** or **Platform**, **Platform (locked)** without `role_permission.manage`) as `small_print`; each optional step drafted, from the optional steps table | §1.1, §3.2, §6.5 |
| If something fails (`fails`) | On the Role form, a Role Code refusal of §1.1 (shown before sending) and "Please fix the form errors before submitting" (a field rule, such as an empty Role Name); a refused save shows the server's message in an error notice ("Failed to create Role" when it carries none), for example `You do not have the role.create permission.` (missing `role` / `create`) or a message naming an internal unique index (the code is taken in that scope); on the Permissions tab, the server's message ("Failed to create permission" when it carries none); in the Assign Permission dialog, an `ACCESS_DENIED` refusal for an app or tenant role with the **App** catalog shows inside the dialog (the first sentence of the server's message as the title and the rest under it, or *You can’t assign this permission* over a one-sentence message); any other refusal shows the server's message ("Failed to create permission" when it carries none), and a `409` reads "<code> is already assigned to this role."; the messages of each optional step drafted | §1.1, §6.2, §10.9 |
| `changes_example` | "a different role code" | — |

In the spec, codes use the `code` style. The draft's backtick rule is about red inline code in chat and doesn't apply to the PDF.

## User phrasing → action

| User says | Do |
|---|---|
| "what roles do I have", "am I an admin" | `admin_roles-permissions` `list_my_roles` |
| "what can I do", "do I have role.create", "my permissions" | `admin_roles-permissions` `list_my_claims` (filter `claimCode`) |
| "what does this role grant", "show the permissions of role <id>" | `admin_roles-permissions` `list_role_claims` with `roleId`, `roleClaimIsDeleted` `equals` `false` |
| "what's the difference between an app role and a tenant role", "what does acl.override do", "how do groups work" | Explain from "Mental model"; no call |
| "make a role for order approvers", "create an app role with orders.approve", "add a permission to this role", "include the viewer role", "disable that role" | A Portal draft, in one message, ending with the P2 closing question |
| "give Jane this role", "add the group to the role" | One line: drafts don't cover giving roles to users or groups; a Portal administrator does that |
| "share this", "make it a PDF", "send this to my admin", "I can't create roles myself" | Share as PDF (the draft too, in the same reply, when there is none yet) (P1, P3) |
| "the Portal says "Failed to create Role"", "I got a 403" | Explain the message from the draft's warnings, plus one line offering the PDF, once (P1) |
| "is my roles list complete?" | Say what the reads leave out: roles and permissions through groups and included roles |

## Pitfalls

- **Direct only.** `list_my_roles` and `list_my_claims` show only direct assignments that are live and valid now. Groups and included roles can add roles and permissions these reads don't show (§10.19, §10.50, §14). Never tell a user they lack a permission on this evidence alone.
- **Removed permissions.** `list_role_claims` includes removed rows; filter `roleClaimIsDeleted` `equals` `false` (§10.26, §14).
- **Inherited permissions.** `list_role_claims` shows only what is written on the role, not what included roles bring (§10.26).
- **Where a role counts.** A role in the list may not count where the user acts: an app role counts only in its app, and on the Portal's admin screens only platform roles assigned with no app and no tenant count (§3.5).
- **Wrong sort or filter field.** The server skips a field its list doesn't have, with no error (§5).
- **`rowCount`** of `list_my_claims` is not documented as a total.
- **Role codes** are unique in their scope, removed roles included; a taken code fails with a message naming an internal index (§6.2.1).
- **Platform codes on app roles** need `role_permission.manage` at platform level today; §14 says this refusal may be reverted later. Don't promise it either way.
- **Groups screen quirk.** **Add New Group** first checks the code `groups.create`, which no catalog code is named, so in practice only a wildcard allow such as `*.*` or `*.create` gets past it; the save itself checks `group.create` (§1.1). Its **Remove** actions only mark the group's role or membership removed (§1.1).
- **Naming layers.** Request fields and rows are camelCase (`pageSize`); the `pagination` object is snake_case (`page_size`, `total_records`). Keep each as written.
