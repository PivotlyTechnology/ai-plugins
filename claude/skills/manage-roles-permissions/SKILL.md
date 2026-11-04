---
name: manage-roles-permissions
description: Draft Pivotly roles and the permissions (claims) under them with ready-to-follow Portal steps in one message, turn a draft into a fillable PDF request for someone with Portal access, explain how roles relate to permissions, users, groups, tenants, ACL grants and included roles, and read your own roles and permissions or one role's permissions through the read-only MCP tool config-item_roles-permissions. Use it whenever someone talks about Pivotly roles, permissions, claims or access, even without naming Pivotly, e.g. draft a role for invoice approvers, what permissions should a support agent role have, how do I create a role in the Portal, send this role to my admin as a PDF, what roles do I have, what am I allowed to do, what does this role grant, what is an included role, allow vs deny.
category: core
---

```skill
category: core
```

# Pivotly roles and permissions

This skill does three things:

1. **Draft** a role and the permissions (claims) it should hold, with the Portal steps to create them, in one complete message.
2. **Explain** what a role is for and how it relates to permissions, permission codes, users, groups, tenants, ACL grants and included roles.
3. **Read** the caller's own roles and permissions, or one role's permissions, with the read-only tool `config-item_roles-permissions`.

`§` numbers cite the internal Roles & Permissions API reference (revision 2026-10-30). That document is not shipped with this plugin: never tell the user to open it. Everything needed is in this skill.

## Safety policy

- **The tool only reads.** `config-item_roles-permissions` has three read operations and nothing else. Every change (creating a role, adding or removing a permission, including a role, an ACL grant) is made by the user in the Portal. Never claim to have changed anything, and never look for another tool or an API call to make a change.
- **Where the Portal can't do it** (disable or enable a role, erase a group's role, delete a group; §1.1), say so and point the user to a platform administrator. Don't describe API calls instead.
- **A draft is one message, sent straight away.** No approval round-trip before the steps, no "before you start" permission pre-check, no verify step with the read-only tool afterwards, and no user or group assignment steps in the draft.
- **No `- [ ]` checklists** anywhere in replies: they can't be ticked in chat and print as raw text inside tables. Use numbered steps and tables.
- **Never invent a Portal host.** Screen links are built only from `portal_url` (see "Portal address") or from an address the user gives.
- **A PDF follows the same rules** (P6). A PDF or Markdown handoff of a draft (see "Share as PDF") carries the draft's values and this policy: no assignment steps, no pre-check, no verify step, no API routes, no invented host.
- No confirmation gates or review cards apply: nothing this skill calls changes data.

## Mental model (§1, §1.1, §6)

| Concept | Plain words |
| --- | --- |
| Permission (claim) | One **object type** plus one **action**, with an **effect** of `allow` or `deny`, written `object_type.action` (e.g. `user.create`). `*` in either part means "any" (§6.3). The Portal says "permissions", and "claims" on one older screen. |
| Permission code | An entry in the catalogue of `object_type.action` pairs the platform knows (§6.4). A platform role picks from the platform catalogue; an `app` or `tenant` role from the codes its app declares. Listing a code grants nothing; adding it to a role does. |
| Role | A named set of permissions. On its own it does nothing: it grants access only once it holds permissions and is given to someone (§1.1). |
| Role scope | `platform` (applies everywhere), `app` (belongs to one app), `tenant` (belongs to one app and one tenant) (§6.2, §7.1). |
| Role assignment | Gives a role to a user, optionally limited to a tenant and a validity window (§6.5). |
| Group | A named set of users. A role assigned to a group reaches every member (§6.9–§6.11). |
| Tenant membership | Records that a user belongs to a tenant. It grants no role by itself; a `tenant` role is assigned for that tenant (§6.6). |
| ACL grant | An access grant held by a role on one folder, one configuration item or one functional area, with per-action `allow` / `deny` (`view`, `execute`, `edit`, `publish`, `delete`, `manage`), or a folder `permissionLevel` (`no_access`, `read`, `edit`, `write`, `admin`) (§6.8, §7.4–§7.6). Other features use these grants to decide access to that resource. |
| Included role | A role can include other roles; inclusion is transitive (§6.12). The Portal shows what the role would grant with them (**Inherited From Role**), but **permission checks do not follow inclusion yet** (§3.3, §14 note 2): someone who needs an included role's permission now needs that role assigned directly. |

**How a check is decided (§3.3).** Of the permissions that count and match the request, only the most specific decide: a named object type beats `*`, then a named action beats `*`. Among those, `deny` refuses, otherwise `allow` permits; no match refuses. Exception: anyone allowed `*` / `*` passes every check, even where a more specific `deny` exists. A disabled role grants nothing (§3.3, §10.11).

**Which roles count (§3.3).** Roles assigned directly or through a group, inside their validity window and not removed. A request's app and tenant select them: with no app named, only `platform` roles assigned with no app and no tenant count; `app` and `tenant` roles count only for requests naming their app (and tenant). Permissions given directly to a user or group (without a role) count regardless.

**Object types are spelled literally (§3.2).** `-` and `_` are different characters: `role-permission` and `role_permission` are two object types. A role that must pass both needs both spellings, or a wildcard (§14 note 3).

Explaining: answer from this section in plain words, keep the doc's terms (role, permission, permission code, role assignment, group, tenant membership, ACL grant, included role), and cite `§` numbers only if the user wants detail. No tool call is needed to explain.

## Portal address

Call `pivotly_server_info` once per conversation, before the first Portal link, and take `portal_url` (the Portal web app address, no trailing slash). Don't mention the call.

- `portal_url` present → build every screen link from it.
- Absent → ask the user once for their Portal address; reuse the answer. Until they give one, give the side-navigation path only. Never guess a host.

Role Administration links (§1.1; use exactly these paths and parameters):

| Opens | Link |
| --- | --- |
| Platform roles | `<portal_url>/admin/roles` |
| An application's roles | `<portal_url>/admin/roles?scope=app&app=<app slug>` |
| One platform role, one tab | `<portal_url>/admin/roles?role=<role id>&tab=<tab>` |
| One app or tenant role, one tab | `<portal_url>/admin/roles?scope=app&app=<app slug>&role=<role id>&tab=<tab>` |

- `<tab>` is `permissions`, `included`, `access_control` or `users`; a missing or unknown `tab` opens **Users**. `scope=app` selects **App Roles**; any other value, or none, selects **Platform Roles**.
- Use `role=` only when the role id is known (from a tool result or the user). It opens the role only if it is among the roles loaded for that scope and application (the first 50 by code, plus pages **Load more** adds); otherwise the first role in the list opens, so tell the user to check the role name shown.
- The Portal reads these parameters when it opens and never changes the address itself, so the address bar does not show the id of a role clicked in the list.
- There is no tenant parameter: for a `tenant` role, the user picks the **Tenant** filter on the screen.
- Fallback path: **System → Admin → Roles**, then **Platform Roles** or **App Roles** (pick the **Application**). Other screens: **Users** `<portal_url>/admin/users` (**System → Admin → Users**), **Groups** `<portal_url>/admin/groups` (**System → Admin → Groups**), **Platform Permissions** `<portal_url>/admin/platform-permissions` (**System → Admin → Platform Permissions**, the read-only catalogue), **Tenants** `<portal_url>/configurations/tenant` (**System → Admin → Tenants**).

## Workflow: draft a role and its permissions

1. Work out from the request: what the role is for, its scope (platform, or an app, optionally one tenant), and the permissions it needs. Ask only for what you can't reasonably infer (typically the app slug for an app role), in one question, then draft. Don't ask the user to approve the plan.
2. Get `portal_url` (see "Portal address").
3. Send **one message** in this order, filled from the tables below. Backticks only around the Role Code value (inline code renders red in some clients): write Portal labels in **bold**, Portal messages in plain quotes, and object types, actions and URLs as plain text.

**Message layout:**

> **{Role Name}** (role code `{code}`)
>
> {2–4 plain sentences: what the role is for; that it grants access through the permissions below once it is given to users (directly or through a group); its scope and what that means; any included roles, with the note that permission checks don't follow inclusion yet.}
>
> **1. Open Role Administration:** {full link from "Portal address"} (or **System → Admin → Roles** → {**Platform Roles** / **App Roles**, then **Application**}).
>
> **2. Create the role:** press **Add Role**, fill in the form, then press **Create Role**.
>
> | Field | Enter | Note |
> | --- | --- | --- |
> | **Role Code** | `{code}` | {notes and warnings for this field} |
> | … one row per field of the Role form … | | |
>
> {⚠️ warning that belongs to the save button, if any.} The Portal shows "Created successfully!".
>
> **3. Add the permissions:** click the role in the list, open the **Permissions** tab, and in the {**Platform Permission Catalog** / **Application Permission Catalog**} press **● Allow** or **● Deny** on each code below. After each one the Portal shows "Added {code} ({effect}) to {role code}".
>
> | # | Object Type | Action | Effect | What it lets them do |
> | --- | --- | --- | --- | --- |
> | 1 | {object type} | {action} | {Allow / Deny} | {plain words} {⚠️ warning for this row, if any} |
>
> {Fallback paragraph (Assign Permission dialog), then any permission warnings that apply to the whole step.}
>
> {Step 4 only when the draft includes included roles: see "Optional steps".}
>
> Can't make this change yourself? Ask me for a PDF to send to someone who can.

End every draft with that last line, as written (P2).

**Role form rows (§1.1 Role form, §6.2).** One row per field, in this order. Put each warning in the Note of the field it concerns.

| Field | What to enter | Notes and warnings to carry |
| --- | --- | --- |
| **Role Code** | A lowercase code, e.g. `invoice.approver` | Required. "Use a lowercase code: letters, numbers, “.”, “-” or “_”, starting with a letter." (the Portal lowercases what is typed). Read-only after creating. ⚠️ Must be unique in its scope (platform roles; within the app; within the app and tenant), and codes of deleted roles count, so a code once used can't be reused there (§6.2, §14 note 8). |
| **Role Name** | Display name | Required ("Role Name is required."). |
| **Description** | One sentence on what the role is for | Required when creating ("Description is required."). |
| **Scope** | **Platform** or **App** | Fixed after creating. A tenant role is **App** plus one **Tenant**. Fixed to **App** when **Add Role** is pressed in **App Roles** with an application chosen. |
| **App slug** | The app's slug (App only) | Required for **App** ("Choose the role’s application."); read-only after creating; set automatically when **Add Role** is pressed in **App Roles** with an application chosen. Leave out (or "none") for **Platform**. |
| **Tenant** | "App-level role · all tenants", or one tenant | Platform roles show "Platform role · no tenant". When the **App Roles** list's **Tenant** filter is one tenant, only tenants can be chosen ("Choose a tenant for the tenant-specific app role."). From **Platform Roles**, switching **Scope** to **App** and picking an app with several tenants offers "App-level role · all tenants" or one tenant ("Choose a tenant…"). |

Save-button warnings for step 2 (§1.1, §3.2):
- Saving needs `role` / `create`, and on the admin screens it counts only from a `platform` role assigned with no app and no tenant (or given directly): app and tenant roles don't count there. Without it the Portal shows "Failed to create Role".
- A code already used in that scope also fails ("Failed to create role" from the server).
- When a form check fails, the field shows its message and the Portal shows "Please fix the form errors before submitting".

**Permissions table (§1.1, §6.3, §6.4).** One row per permission.
- Object Type and Action: write them exactly as the catalogue spells them. For the platform's own administration permissions use the pairs under "Permission reference". For an app's own permissions you can't see the app's catalogue: propose the pair, and add the note "check this code is in the catalog" to that row.
- Effect: `allow` grants; `deny` blocks the same pair even if another role allows it (at the same specificity; §3.3). Use Deny only when the user wants an explicit block.
- What it lets them do: plain words from the permission reference or the user's intent; never invent behaviour for an unknown code. Say "as the app defines it" when unsure.

Row warnings, at the row they concern:
- A row with Object Type `*` and Action `*` and Effect Allow: quote the Portal's own warning, "Granting All on object type and action field with Allow Effect will effectively give users full admin privileges. Other configured role permissions may be overridden by this rule."
- A `-` versus `_` spelling that matters (e.g. `role-permission` and `role_permission`): say both are needed (§3.2).
- A row granting an administration permission in an `app` or `tenant` role: the admin screens don't count app or tenant roles (§1.1), so it won't work there.

Step-wide warnings for step 3:
- Adding needs `role-permission` / `create` (a platform role, as above). On failure the Portal shows the server's message, else "Failed to create permission".
- A role holds one permission per object type and action (§6.3): adding the same pair again is refused.
- The effect can't be edited later ("Remove and re-add the permission to change its effect"): remove with the row's **×** button (no confirmation; "Removed {code} from {role code}"), then add it again with the other effect.
- Seeing the catalogue needs `role-permission` / `view` and `role_permission` / `view`.

Fallback paragraph (Assign Permission dialog), always included, short: "If the catalog can't be shown, a notice with **Add permission** appears: it opens **Assign Permission**. Enter **Object Type** and **Action** (no periods), set **Effect**, add a **Description**, press **Assign Permission**; the Portal shows "Permission assigned successfully"." Then the warning "⚠️ **Effect** starts at deny: switch it to allow for each Allow row." On failure that dialog always shows "An error occurred".

**Optional steps** (only when the user asks for them):

| Ask | Portal steps (§1.1) | Success message | Warnings |
| --- | --- | --- | --- |
| Include other roles | **Included Roles** tab (`tab=included`) → **Add Role** → **Include Role**: choose an **Eligible Role**, press **Include Role** | "Included {included code} in {role code}." | Permission checks don't follow inclusion yet (§14 note 2). **Add Role** shows only with `role` / `manage` in the role's app and tenant. Allowed: a `platform` role includes `platform` roles; an `app` role also `app` roles of its app; a `tenant` role also `tenant` roles of its app and tenant (§6.12). Messages: "Can't add {included code}: it already includes {role code}, which would make a loop.", "Can't add this role: it belongs to a different app or tenant.", "This role is already included.", "You don't have permission to change included roles." |
| ACL grants | **Access Control** tab (`tab=access_control`) → **Add ACL Grant**: **Target Type** **Configuration Item**, **Area** or **File / Folder**, press **Add Grant** | "Added folder ACL grant", or "Saved {n} configuration item ACL grant(s)" / "Saved {n} Functional Area ACL grant(s)" | Needs `acl` / `manage`. **Configuration Item** / **Area**: **Action effects** for view, execute, edit, publish, delete, manage start at Allow (view, execute) or Unset; at least one must be Allow or Deny ("Set at least one Allow or Deny effect."). **File / Folder**: **Target UUID** and **Permission Level** (default read). If **Add Grant** is disabled for **Configuration Item** and **Area**, this server doesn't offer those grants yet. |
| Edit the role later | Pencil button next to the role's name (`Edit {code}`) → **Edit Role** → **Save Role** | "Saved successfully!" | Needs `role` / `delete` (the server checks delete for an edit, §3.2). Code, scope, app and tenant can't change. |
| Disable or enable a role | Not available in the Portal | — | Ask a platform administrator. |

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

- **When** (P1): only when the user asks ("share this", "make it a PDF", "send this to my admin"). When the user reports the Portal refused a step, answer it, then offer the PDF in one line, once. Never check the user's permissions first.
- **Same values** (P3): the spec is built from the draft in the conversation. Asked before there is a draft → the draft and the PDF in one reply.
- **Requester** (P4): what the user said; otherwise the PDF keeps an empty **Requested by** field. Never ask just for the PDF.
- **Where, fallbacks, one script** (P7–P9): in `references/share-as-pdf.md`. The script and that file are the same in `manage-data-access-control` and `manage-variables-secrets`.

What fills the spec here:

| Spec part | From this skill |
| --- | --- |
| `area` | "Roles & permissions" |
| `ref` | The Role Code |
| `title`, `subtitle` | "Create the {Role Name} role"; facts: the role code, the scope in words (platform role; app role in {app}; tenant role in {app} for {tenant}), the tenants, the number of permissions |
| `who_can` | "Someone who can create roles in the Portal" |
| At a glance | Intro: what the role is for, and "Giving the role to users or groups is not part of this request." Table **Permission** (`code`) · **Effect** (`effect`) · **What it lets them do**: one row per permission, then one per included role or ACL grant drafted (§1.1, §6.3) |
| You'll need | `role` / `create` and `role-permission` / `create`, from a `platform` role assigned with no app and no tenant (app and tenant roles don't count on the admin screens); `role-permission` / `view` and `role_permission` / `view` to see the catalogue; `role` / `manage` for included roles and `acl` / `manage` for ACL grants, when drafted ("Permission reference", §1.1, §3.2) |
| Not in the Portal | Only what the draft says the Portal can't do: disable or enable a role, erase a group's role, delete a group (§1.1). Never a user or group assignment (P6) |
| Steps | **Open Role Administration:** `link` the Role Administration path (no host), `menu` the fallback path.<br>**Create the role:** `fields` the Role form rows (Role Code and App slug `code`; Scope and Tenant `choice`), each ⚠️ as that row's `warning`; the save-button warnings in `watch_out`; `expect` "Created successfully!".<br>**Add the permissions:** `table` **#** (`num`) · **Object Type** (`code`) · **Action** (`code`) · **Effect** (`effect`) · **What it lets them do**; `expect` the "Added {code} ({effect}) to {role code}" message filled in for row 1, e.g. `{"when": "After each press, e.g. row 1", "message": "Added invoice.view (allow) to invoice.approver"}`, the effect in lower case as the Portal sends it (`allow` or `deny`, §10.27), never a `{placeholder}`; the step-wide warnings in `watch_out`; the Assign Permission fallback paragraph, with its Effect warning, as `small_print`.<br>Then each optional step drafted, from "Optional steps" |
| If something fails | "Failed to create Role" or "Failed to create role" (missing `role` / `create`, or a used code); "Please fix the form errors before submitting"; "Failed to create permission", or the server's message; "An error occurred" (Assign Permission); the messages of each optional step drafted (§1.1, §6.2) |
| `changes_example` | "a different role code" |

In the spec, codes use the `code` style: the draft's backtick rule is about chat and doesn't apply to the PDF. A secret, a token or a password never goes in it (P5).

## Tool: `config-item_roles-permissions`

Read-only (§10 index: no side effects); no confirmation needed. Input `{ operation, args }`; `args` may be omitted (= `{}`). Unknown keys in `args` or at the top level are refused by the tool. Results are the raw API response. The tenant comes from the MCP request's `x-tenant-id` header, which is not a tool input; the tool has no app input.

| Operation | Purpose | Permission needed (§3.2) | Paging result |
| --- | --- | --- | --- |
| `list_my_roles` | The caller's direct role assignments (§10.47 then §10.19). Takes no user id. | `user` / `view` | `data` array + `pagination` (`page`, `page_size`, `total_records`) |
| `list_role_claims` | One role's permissions (§10.26). | `role-permission` / `view` | `data` array + `pagination` |
| `list_my_claims` | The permissions the caller holds through direct role assignments (§10.48). | none | `data.rows` + `data.rowCount`, no `pagination` |

**Inputs (`args`)**

| Name | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `roleId` | string (UUID) | `list_role_claims` only | — | The role's id. Sources: `roleId` in a `list_my_roles` or `list_my_claims` row, a `<role id>` the user gives. No operation lists roles in general, so for a role the caller doesn't hold, ask the user for its id. |
| `page` | integer ≥ 0 | no | `0` | 0-based. |
| `pageSize` | integer 1–100 | no | `25` | Use `100` when the user wants everything; page on while rows remain. |
| `sortModel` | array of `{ field, sort }` | no | per operation (below) | `sort`: `asc` or `desc`. `field` must be a row field of that operation in exact case. Sent JSON-encoded by the tool. An item with an unknown field is skipped. |
| `filterModel` | array of `{ field, operator, value? }` | no | none | `operator`: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty` (`value` unused for the last two). `value`: string, number, boolean or null. All items must match. `contains` / `startsWith` / `endsWith` are case-insensitive; `%` and `_` are wildcards, `\` escapes. A value the field can't be compared with fails the read with HTTP 500 (§5.3). |

Default sort: `list_my_roles` `createdAt` desc; `list_role_claims` `roleClaimCreatedAt` desc; `list_my_claims` `validFrom` desc.

**Row fields that matter** (full field lists are in the tool's `sortModel` description)

| Operation | Fields to use (§6.3, §6.5, §6.7) |
| --- | --- |
| `list_my_roles` | `roleId`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `roleTenantId`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo` (`null` = no end), `id` (the assignment) |
| `list_role_claims` | `claimCode` (`object_type.action`; one stored as `all` reads `*.*`), `claimObjectType`, `claimEffect`, `claimDescription`, `roleClaimIsDeleted`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `roleTenantId` |
| `list_my_claims` | `roleId`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `claimCode`, `claimEffect`, `claimDescription`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo` |

Label fields (`identityLabel`, `createdByIdentity`, …) are often just a user id as text and are not kept current (§6, §14 note 13): don't present them as names.

**Errors → next action**

| Result | Meaning | Do |
| --- | --- | --- |
| HTTP 403, body `{ "error": "Authorization failed. ..." }` | Missing the permission above. `app` and `tenant` roles count only for requests that name their app (§3.3), so usually only `platform` roles help here. | Say which permission is missing, in plain words. For "my roles", offer `list_my_claims` (needs none; its rows also name each role). Don't retry. |
| HTTP 401 (`Missing bearer token`, `Token validation failed`, …; `meta.code` `USER_NOT_IN_IAM`) | Sign-in problem, or the user isn't a platform user. | Report it; ask the user to reconnect. Don't retry. |
| `list_my_roles` returns the `/v3/me` failure | The profile read failed, so no assignment read was made. | Report the message. |
| HTTP 400 with `details` (`Invalid UUID`, `Too big: expected number to be <=100`, …) | A bad argument. | Fix the argument and call again. |
| HTTP 500 `Failed to fetch roles by user` / `Failed to fetch role claims by role ID` / `Failed to fetch user role claims by user ID` | The read failed, including a filter value the field can't be compared with. | Drop or fix the filter and try once more; otherwise report. |
| `list_role_claims` returns `data: []` | No role has this id, or it has no permissions. | Say so; check the id with the user. |

**Example**

```json
{ "operation": "list_role_claims",
  "args": { "roleId": "5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d", "pageSize": 100,
            "filterModel": [ { "field": "roleClaimIsDeleted", "operator": "equals", "value": false } ] } }
```
→ `data`: rows such as `{ "claimCode": "user.create", "claimEffect": "allow", "roleCode": "sales.manager", … }`, `pagination.total_records`.

## Workflows: reading

**"What roles do I have?"**
1. `list_my_roles` with `{ "pageSize": 100 }`.
2. Show role name, code, scope (and app / tenant), and validity. Mark a row whose `validTo` is in the past as expired.
3. Say plainly: the list holds direct assignments only (roles from groups are not listed), and it includes removed assignments with nothing marking them (§6.5, §14 note 5), so a role listed here may no longer be active.
4. 403 → see Errors; offer `list_my_claims`.

**"What can I do?" / "What permissions do I have?"**
1. `list_my_claims` with `{ "pageSize": 100 }`; page on while `rows` is shorter than `rowCount`.
2. Group by role; per permission show `claimCode` in plain words and its effect.
3. Say: these rows come from direct role assignments only (not groups, not included roles, not permissions given directly), include removed and expired ones, and describe what is recorded, not what a permission check would decide (§6.7). Explain specificity and `deny` from the Mental model when it matters.

**"What does role X grant?"**
1. Find the role id: from `roleId` in `list_my_roles` / `list_my_claims` rows (filter `roleCode` `equals` the code), or ask the user for it.
2. `list_role_claims` with that `roleId`, `pageSize` 100, and `filterModel` `roleClaimIsDeleted` `equals` `false` (removed permissions are otherwise listed too).
3. Show each permission in plain words with its effect. Say that permissions from included roles are not in this list; the role's **Permissions** tab shows them under **Inherited From Role** (link with `tab=permissions`).

**"Why can't I …?"** Read `list_my_claims`, then explain with the Mental model: missing pair, a `deny` at the same or higher specificity, an `app` / `tenant` role that doesn't count on that request, a role reached only through inclusion, or an expired assignment. Don't run a "pre-check" for a draft.

## Permission reference (§3.2, §1.1)

Platform administration pairs, for permission tables and for "who can do what" warnings:

| Portal action | Server checks |
| --- | --- |
| See roles | `role` / `list` |
| Create a role | `role` / `create` |
| Edit a role | `role` / `delete` |
| See a role's permissions | `role-permission` / `view` and `role_permission` / `view`; inherited ones also `role` / `view` |
| Add / remove a permission | `role-permission` / `create` / `delete` |
| See / change included roles | `role` / `view` / `manage` |
| See / add, change, remove ACL grants | `acl` / `view` / `manage` |
| See a role's users | `user-role` / `list` |
| Assign / remove a user on a role | `user` or `user-role` / `create` / `delete` |
| See / create / edit users; delete a service account | `user` / `list`, `create`, `change`, `delete` |
| See a user's roles / permissions | `user` / `view`; `user-permission` / `view` |
| See / create / edit groups | `group` / `list`, `create`, `change` |
| A group's roles | `group-role` / `list`, `create`, `delete` |
| A group's members | `user-group` / `list`, `create`, `delete` |
| A tenant's members | `tenant-user` / `list`, `create`, `delete` |
| See the permission-code catalogue | `permission_code` / `view` |
| Everything | `*` / `*` allow |

**Add New User** and **Add New Group** also ask first for the plural `users` / `create` or `groups` / `create`, so a role meant for that needs both spellings, or the wildcard (§1.1).

## User phrasing → action

| User says | Do |
| --- | --- |
| "draft a role for approvers", "set up a role that can …", "what should a support role have" | Draft workflow (one message) |
| "how do I create a role / add a permission in the Portal" | Draft workflow, or the matching row of the Portal steps |
| "share this", "make it a PDF", "send this to my admin", "I can't create roles myself" | Share as PDF; with no draft yet, the draft and the PDF in one reply (P1, P3) |
| "the Portal says "Failed to create Role"", "I got a 403" | Explain the message from the draft's warnings, then one line offering the PDF, once (P1) |
| "what is a role / claim / included role", "allow vs deny", "how do groups get roles" | Explain from the Mental model; no tool call |
| "what roles do I have", "am I an admin" | `list_my_roles` |
| "what can I do", "my permissions", "my claims" | `list_my_claims` |
| "what does role X grant", "permissions on this role" | `list_role_claims` (role id first) |
| "create / delete / disable this role for me", "add this permission" | Explain the tool can't change anything; give the Portal steps (or point to a platform administrator where the Portal can't) |

## Pitfalls

- The draft's role code can't be changed after creating, and a used code (even of a deleted role) can't be reused in that scope (§6.2, §14 note 8).
- The **Assign Permission** dialog starts **Effect** at deny (§1.1).
- Included roles show in the Portal but don't grant anything at check time yet (§14 note 2).
- App and tenant roles don't count on the admin screens (§1.1); administration permissions belong in a `platform` role.
- `role-permission` and `role_permission` are different object types (§3.2, §14 note 3).
- Role-assignment and permission reads include removed and expired records (§14 note 5); `list_role_claims` rows carry `roleClaimIsDeleted`, assignment rows carry no removed flag.
- Removing a permission or a user from a role in the Portal has no confirmation (§1.1).
- `list_my_claims` covers direct assignments only; group roles are invisible to all three operations.
- Tool spelling vs doc: the tool's operations are `list_my_roles`, `list_role_claims`, `list_my_claims`; the doc names the same reads §10.19 (after §10.47), §10.26 and §10.48. Field names are the same camelCase in both.
- Output shapes are not in the tool listing (no output schema); the shapes above come from the reference doc (§6.3, §6.5, §6.7). Read the actual result before relying on a field.
