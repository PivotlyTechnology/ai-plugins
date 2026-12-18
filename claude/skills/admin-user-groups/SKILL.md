---
name: admin-user-groups
description: "Answer Pivotly user group questions with the read-only tool admin_user-groups (groups, the roles each group gives, the users in each group, and whether each link is in force now) and draft every change as Portal steps under Admin → Groups: create or edit a group, add or remove a member, assign or remove a role, and what to do when the Portal can't. The tool never changes anything. Use it whenever someone asks who is in a Pivotly group or what a group gives, even without saying user group, e.g. who is in order-approvers, which roles does the finance group give, is jane still in the approvers group, why does this user have the approver role, add jane to order-approvers, give the group the order approver role, remove bob from that group, delete the old contractors group."
category: core
---

```skill
category: core
```

# Pivotly user groups

Reads user groups with `admin_user-groups`, and writes every change as a **Portal draft**: numbered steps a person follows in the Pivotly Portal under **Admin → Groups**. The tool only reads; nothing in this skill creates, changes or deletes a group, a group role assignment or a membership.

`§` numbers cite the user groups Admin API reference (`doc_revision` 2026-12-18), which is internal and **not shipped** with this skill: never tell the user to open it.

## Safety policy

- **Read only.** Every `admin_user-groups` operation only reads (tool annotation `readOnlyHint: true`). Never create, change, delete or purge a group, an assignment or a membership through any tool, API call, `curl`, script or other route, even when the user asks you to "just do it". Every change is a person's Portal step (§1.1).
- **Never say a change was made.** A draft is a plan. Each draft says "Nothing has changed yet: someone does these steps in the Portal." Never report a draft as done, applied, saved, added or removed. After the user says they followed it, read back (Workflow 8) and report what the read shows, in the read's words ("the list shows jane as a member since …"), never "I added jane".
- **The user confirms every draft before anyone acts on it.** Each draft ends with the closing question (see "Portal drafts"). A change the user asks for at that point means a revised draft and the question again. The confirmation only settles the draft; it never lets you make the change.
- **Resolve gaps before the draft.** Ask for anything still unknown (which group, which user, which role) before writing it, so no draft carries a `<placeholder>` the user must invent. Reading the target group, its roles and its members to fill or check the draft is fine.
- **Say when the Portal can't do it.** Some changes are API-only (§1.1, "Not in the Portal" below). Say so plainly, give the Portal steps that come closest when there are any, and never send the API request yourself.
- **Access changes take effect at once.** Adding a member, assigning a role, removing either: the people affected gain or lose roles as soon as it is saved (§6.4, §10.11, §10.17). Every draft that changes who holds a role says so in its first line.
- **No review card.** This skill makes no write call, so it has no approval card and no ⚠️ write step.
- **No real hosts.** Screen links are `<portal_url>` + the screen path, with `portal_url` taken only from `pivotly_server_info`; without it, give the menu path alone.

## Mental model

- **Group** (§1, §6.1): a named set of users with an `id` (UUID), a `code`, a `name`, an optional `description`, an optional owning tenant (`tenantId`) and app (`appSlug`), and free-form `info`.
- **Group role assignment** (§6.2): a link from a group to a role, with a validity window (`validFrom`, `validTo`). While valid, every member of the group holds the role.
- **Membership** (§6.3): a link from a user to a group, with its own validity window. While valid, the user holds every role the group holds.
- **Who holds a role through a group** (§6.4): the membership is not deleted and valid now, **and** the assignment is not deleted and valid now, **and** the role is not deleted. **Whether the group itself is deleted plays no part**: a deleted group's members keep its roles until its assignments or memberships are removed, or the group is purged.
- **Valid now** (§6.4, §6.5): `validFrom` is `null` or not later than now, and `validTo` is `null` or later than now. Times are UTC, ending in `Z`.
- **Not config items** (§1): no `item_type`, no slug, nothing to publish. A change is live as soon as it is saved: there is no draft or publish stage on the platform.
- **A user group is not a data group.** Data groups (what a role may read and write in domain data) are a different thing (the doc's introduction). Roles themselves are read with `admin_roles-permissions` (for example `admin_roles-permissions` → `list_role_claims` with a `roleId` from a group role row).

## Prerequisites

- The Pivotly MCP server is connected. Clients see the tool as `admin_user-groups`.
- The tenant comes from the MCP request's `x-tenant-id` header; request headers are never tool inputs (tool description). The permission code is checked in that session scope (§3.2).
- Each read needs one permission code (§3.2): `list_groups` → `group.list`; `get_group` → `group.view`; `list_group_roles` → `group_role.list`; `get_group_role` → `group_role.view`; `list_group_members` → `user_group.list`; `get_group_member` → `user_group.view`.
- Before the first draft in a conversation, call `pivotly_server_info` (no arguments) once and keep its `portal_url` for screen links.

## Tool: `admin_user-groups`

Read-only, idempotent; no confirmation needed. Input `{ operation, args }`; `args` omitted = `{}`. Results are the raw API response: `{ data, meta, status, error }`, plus `pagination: { page, page_size, total_records }` on the three lists (§4, §5).

**Inputs** (mirror of the tool's `inputSchema`; unknown keys are refused)

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string enum | yes | — | One of the six operations below |
| `args.id` | string, UUID | `get_group`, `get_group_role`, `get_group_member` | — | `get_group`: the group id. `get_group_role`: an assignment `id` from `list_group_roles`. `get_group_member`: a membership `id` from `list_group_members` |
| `args.groupId` | string, UUID | `list_group_roles`, `get_group_role`, `list_group_members`, `get_group_member` | — | The group's `id` |
| `args.page` | integer ≥ 0 | no | `0` | Zero-based. A JSON number, never a string such as `"5"` |
| `args.pageSize` | integer 1–100 | no | `25` | A JSON number |
| `args.sortModel` | array of `{ field, sort: asc \| desc }` | no | `createdAt` descending | Structured array, in order; the tool JSON-encodes it. `field` = a key of that operation's row |
| `args.filterModel` | array of `{ field, operator, value? }` | no | — | Structured array, all entries combined with AND; the tool JSON-encodes it. `value`: string, number, boolean or `null` |

UUIDs: 8-4-4-4-12 hex, either letter case, version digit 1–8 and variant digit `8`, `9`, `a` or `b`; the nil UUID and the lower-case all-`f` UUID also pass (§4, tool description). Any other id, the upper-case all-`F` UUID included, is refused by the tool as invalid input before any call. Use full ids only.

**Operations**

| Operation | § | Required args | Optional args | Returns `data` |
|---|---|---|---|---|
| `list_groups` | §10.1 | — | `page`, `pageSize`, `sortModel`, `filterModel` | Group rows; **live groups only** |
| `get_group` | §10.2 | `id` | — | One group row; 404 for a deleted, purged or unknown id |
| `list_group_roles` | §10.7 | `groupId` | `page`, `pageSize`, `sortModel`, `filterModel` | The group's assignments that aren't deleted, **whatever their window**, also for a deleted group |
| `get_group_role` | §10.8 | `groupId`, `id` | — | One assignment row, only if it belongs to `groupId` |
| `list_group_members` | §10.13 | `groupId` | `page`, `pageSize`, `sortModel`, `filterModel` | The group's memberships that aren't deleted, **whatever their window**, also for a deleted group |
| `get_group_member` | §10.14 | `groupId`, `id` | — | One membership row, only if it belongs to `groupId` |

**Fields that matter**

- Group row (§6.1): `id` (→ `groupId`), `version`, `tenantId`, `appSlug`, `code`, `name` (`code` and `name` can be `null` on a group made by an API update with neither), `description`, `info`, `createdBy`, `createdByIdentity`, `createdAt`, `modifiedBy`, `modifiedByIdentity`, `modifiedAt`.
- Assignment row (§6.2): `id`, `version`, `groupId`, `roleId`, `validFrom`, `validTo`, `info`, `groupCode`, `groupName`, `roleCode`, `roleName`, and the audit fields.
- Membership row (§6.3): `id`, `version`, `userId`, `groupId`, `validFrom`, `validTo`, `info`, `userUsername`, `userDisplayName`, `userEmail`, `groupCode`, `groupName`, and the audit fields.
- `validFrom` `null` counts as already started; `validTo` `null` means no end (§6.2, §6.3).

**Where ids come from.** `groupId` / `get_group` `id`: `id` of a `list_groups` row (filter on `code` or `name`). Assignment `id`: `list_group_roles`. Membership `id`: `list_group_members`. No operation of this tool lists users or roles, or a user's groups.

**Errors → next action**

| Result | Meaning | Do |
|---|---|---|
| Refused by the tool as invalid input before any call (an id that isn't an accepted UUID, a filter `field` or `operator` not allowed for that operation, a range, an unknown key, a string `page`, or a filter entry that would match every row) | The args break the schema | Fix the args yourself and call again |
| 400 `Invalid UUID`, `Too small: expected number to be >=0`, `Too big: expected number to be <=100`, `Invalid input: expected int, received number`, `Schema validation error` | A path or query value breaks its rule (§4) | Fix the value; never retry unchanged |
| 401 `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed`; 401 `USER_NOT_IN_IAM` in `meta.code` | Sign-in problem (§3.1) | Tell the user to reconnect the Pivotly server; stop |
| 403 `You do not have the <code> permission.` | The user lacks that read permission (§3.2) | Name the missing code; carry on with what is readable. Drafts don't depend on it |
| HTTP 404 `Group not found` (body `status` is `500`) | Deleted, purged, unknown, or not a group (§10.2) | Re-find it with `list_groups`. A deleted group is not listed, but its `id` still works in `list_group_roles` / `list_group_members` |
| HTTP 404 `Group role assignment not found` / `User group membership not found` (body `status` `500`) | Deleted, or it belongs to another group (§10.8, §10.14) | Re-list that group's roles or members and take the `id` from there |
| 500 `Failed to fetch groups`, `Failed to fetch group by ID`, `Failed to fetch group roles`, `Failed to fetch group role by ID`, `Failed to fetch user groups`, `Failed to fetch user group by ID` | The read failed, often a filter `value` its column can't compare with (§5, §11) | Remove or fix the filter; ask before retrying |

Branch on the HTTP status and `message`, not on the body's `status` (§4).

**Example**

```json
{ "operation": "list_group_members", "args": { "groupId": "01a28684-9059-7c8b-9714-b9b4197cd41a", "filterModel": [ { "field": "userUsername", "operator": "equals", "value": "jane" } ] } }
```
→ `data[0]`: `id` `01a2868e-92b4-…`, `userDisplayName` `Jane Doe`, `validFrom` `2026-12-18T00:30:20.327Z`, `validTo` `null` (member from that time, no end); `pagination.total_records` `1` (§10.13).

## Shared mechanics

- **Spelling, kept as the source has it.** Inputs and row fields are camelCase (`groupId`, `pageSize`, `sortModel`, `filterModel`, `validFrom`, `userUsername`); the `pagination` keys are snake_case (`page_size`, `total_records`). Never convert.
- **Paging** (§5): `page` is 0-based, `pageSize` 1–100; `pagination.total_records` counts every row matching the filters. Page on while rows remain. The Portal's Members and Roles tabs show only the first 100 rows (§1.1), so for a bigger group the tool's answer is the complete one.
- **Sorting** (§5): `sortModel` entries in order; first = primary. No usable key → `createdAt` descending.
- **Filtering** (§5): `field` must be a key of **that** operation's row (§6.1 for `list_groups`, §6.2 for `list_group_roles`, §6.3 for `list_group_members`); use the same row keys in `sortModel`. Operators: `list_groups` takes `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; `list_group_roles` and `list_group_members` take only the first six. The tool checks the filter `field` and `operator` per operation before any call: a field from another row (for example `code` on `list_group_roles`) or a date operator on `list_group_roles` / `list_group_members` comes back as an invalid-input refusal (`args.filterModel.0.operator: Invalid option: expected one of …`) and nothing is sent. Fix the args and call again.
  - `equals`: exact; on an id field, a value that isn't a complete UUID matches ids containing it.
  - `contains`, `startsWith`, `endsWith`: case-insensitive; `%` and `_` in `value` act as wildcards, so `contains` `app_order` also matches `appXorder`. Use `equals` for an exact code.
  - `isEmpty` / `isNotEmpty`: null or empty; no `value`.
  - `after`, `before`, `onOrAfter`, `onOrBefore`: `>`, `<`, `>=`, `<=`; give an ISO date-time on a date field (`createdAt`, `modifiedAt`), or the read fails with 500.
- **The tool refuses match-all filters** before calling: `contains` / `startsWith` / `endsWith` with a value that isn't a string (missing included); `equals` and the date operators with a missing or `null` value (tool description).

## Read workflows

Reads need no confirmation. Explain results in plain words; keep the doc's terms (group, group role assignment, membership, validity window).

1. **Find a group.** `list_groups` with `filterModel` `[{"field":"code","operator":"equals","value":"<code>"}]` (or `contains` on `name`). Keep `id`. Two groups can share a code when neither has a `tenantId` (§6.1); if several rows come back, show `name`, `tenantId`, `createdAt` and ask which one.
2. **Group details.** `get_group` with `id`.
3. **Which roles does the group give?** `list_group_roles` with `groupId`. For each row say `roleName` (`roleCode`) and whether it is in force now, not started yet, or ended (Mental model, "Valid now"). Only rows in force now give the role.
4. **Who is in the group?** `list_group_members` with `groupId`. Per row: `userDisplayName`, `userUsername`, `userEmail`, and in force now / not started / ended. Page to the end for a full count.
5. **Is a user in the group?** `list_group_members` with `filterModel` on `userUsername`, `userEmail` or `userDisplayName` (`equals` or `contains`). No row → not a member (or the membership was removed).
6. **Why does a user hold a role?** Through a group when a membership of that user and an assignment of that role on the same group are both in force now (§6.4). Check with Workflows 3 and 5. This tool can't see whether the role itself is deleted, or roles held another way (directly, through role inclusion): say so rather than guess.
7. **Which groups is a user in / which groups give a role?** No operation answers this directly. Offer to check group by group: `list_groups`, then `list_group_members` (or `list_group_roles` with `roleCode` `equals`) per group. Say that deleted groups are not listed by `list_groups`, yet their members can still hold their roles (§6.4), so the answer can be incomplete.
8. **Check a change after the user made it.** Re-run the matching read (Workflow 3, 4 or 5) and report what it shows. A removed member or role no longer appears; an added one appears with `validFrom` about when it was saved. Never word this as your own action.

## Portal drafts

Every change is a draft of Portal steps on the **Groups** screen (§1.1). Fill values from the conversation and from reads of the target, and check the target first (the group exists, the member or role is or isn't already there).

**Message order (every draft):**
1. One line: what the change does and who gains or loses roles, then "Nothing has changed yet: someone does these steps in the Portal."
2. **Screen:** `<portal_url>/admin/groups` as a link, and **Admin → Groups** in bold. No `portal_url` → menu path only.
3. Numbered steps. Bold the Portal's labels. Fields as a **Field | Enter | Note** table. Warnings in their step.
4. **You'll see:** the success message when the doc gives one; otherwise "the doc doesn't give the Portal's success message".
5. **If it fails:** the refusals listed for that procedure, each with what to do. How the Portal displays a refusal is not documented; quote the platform's message.
6. **Needs:** the permission code and any platform check of §3.3 that applies.
7. The closing question, as written: "Is this the change you want? Please confirm before you or anyone follows these steps; nothing changes until someone does them in the Portal."

### Screen (§1.1)

- **The list**: menu **Admin → Groups**, route `/admin/groups`. A grid of live groups (**ID**, **Code**, **Name**, **Description**, **Created**), newest first. Without `group.list` it shows **You can’t see groups**.
- **Detail panel**: click a group's row. Tabs **Members** (**Username**, **Display Name**, **Email**, **Added**) and **Roles** (**Role Name**, **Role Code**, **Scope**; **Scope** always shows `-`). Each tab loads the first 100 rows only.

### Procedures

- **Create a group (§1.1, §6.1, §10.3).** **Add New Group** → dialog **Create New Group**: **Code** (required; lower-case letters, digits and single hyphens, `^[a-z0-9]+(?:-[a-z0-9]+)*$`, help text "Unique group code using lowercase letters, numbers, and hyphens, e.g. finance-group"), **Name** (required), **Description** → **Save Group**. Before drafting, run Workflow 1 on the code: the Portal can't set a tenant, so a second group with the same code and no tenant is accepted (§6.1); warn and suggest another code, or using the existing group. Fails: "You do not have enough permission" before the dialog opens: the Portal first checks `groups.create` (with an `s`), which only a wildcard allow such as `*.*` or `*.create` passes, so even a holder of `group.create` can be stopped here (§1.1); `You do not have the group.create permission.`; `code and name are required` (only spaces); `409` `23505` (the code is taken in the group's tenant, deleted groups included). Needs `group.create` (and, in practice, a wildcard allow). Then offer members and roles as separate drafts.
- **Edit a group (§1.1, §10.4).** Row action **Edit** → **Edit Group**, fields **Code**, **Name**, **Description** → **Save Group**. Warning: a **Description** left blank is not sent, so emptying the field keeps the stored description; clearing it is API-only. Fails: `You do not have the group.edit permission.`; `409` `23505` (new code taken in the same tenant). Needs `group.edit`.
- **Add a member (§1.1, §3.3, §10.15).** Open the group's detail panel → **Members** tab → **Add Member** → in **Select User** pick the user → **Add Member**. The membership starts now with no end; the user gains every role the group gives that is in force now, at once. Before drafting, run Workflow 5: a current or future membership is refused; an ended one is reopened from now (§10.15). Fails: `This user is already a member of this group` or `This user is already a member of this group from <YYYY-MM-DD HH:MI> UTC` (`DUPLICATE`); `Only a super admin can give someone <role name>, because it can change access to restricted items.` (a role the group gives carries `acl.override`; only a holder of `acl.override` can add members); `You can't assign <role name> yet. It gives access to <n> restricted items you don't manage.` (someone who manages those items must do it); `You do not have the user_group.create permission.` Needs `user_group.create`, plus §3.3 super-admin and restricted-items checks for the group's roles.
- **Remove a member (§1.1, §3.3, §10.17).** **Members** tab → the user's row → **Remove** → confirm. You'll see "Member removed from group successfully". The user loses the group's roles at once, unless they hold them another way. Adding them again later creates a new membership. Fails: `Only a super admin can remove someone from <role name>.`; `This change would leave no person holding acl.override` (`LAST_ACL_OVERRIDE_HOLDER`: nothing changes; another person must hold `acl.override` first); `User group '<id>' is already deleted`. Needs `user_group.delete`, plus the §3.3 super-admin and last-super-admin checks.
- **Assign a role (§1.1, §3.3, §10.9).** Detail panel → **Roles** tab → **Assign Role** → in **Select Role** pick the role → **Assign Role**. The assignment starts now with no end; every current member gains the role at once. Before drafting, run Workflow 3: a current or future assignment of that role is refused; an ended one is reopened from now (§10.9). Fails: `This group already has this role` or `This role is already assigned from <YYYY-MM-DD HH:MI> UTC` (`DUPLICATE`); `Role '<role code>' is disabled and cannot be assigned`; `role.manage in the caller's session scope, or ACL manage on the app that owns the role, is required`; `Only a super admin can give someone <role name>, because it can change access to restricted items.`; `You can't assign <role name> yet. It gives access to <n> restricted items you don't manage.`; `You do not have the group_role.create permission.` Needs `group_role.create`, plus `role.manage` at platform level (for an app or tenant role, ACL Manage on the role's app also counts; a restricted app needs ACL Manage on it) and the §3.3 super-admin and restricted-items checks.
- **Remove a role (§1.1, §3.3, §10.11).** **Roles** tab → the role's row → **Remove** → confirm. You'll see "Role removed from group successfully". Every member loses the role at once, unless they hold it another way. Fails: `role.manage in the caller's session scope, or ACL manage on the app that owns the role, is required`; `Only a super admin can remove someone from <role name>.`; `This change would leave no person holding acl.override` (`LAST_ACL_OVERRIDE_HOLDER`); `Group role '<id>' is already deleted`. Needs `group_role.delete`, plus the §3.3 role-management, super-admin and last-super-admin checks.

The text of the Remove confirmation dialogs and the success messages of **Save Group**, **Add Member** and **Assign Role** are not documented.

### Not in the Portal (§1.1)

The Groups screen can't do these. Say so, give the closest Portal draft when there is one, and name the API endpoint only as information for someone with API access and the permission. Never send it yourself.

| Change | API endpoint | What to tell the user |
|---|---|---|
| Delete a group | §10.5 `DELETE /v3/iam/groups/{id}` (`group.delete`) | **Deleting does not take access away**: members keep its roles (§6.4) and its code stays taken. To stop the group giving roles, draft **Remove a role** for each of its roles, or **Remove a member** for each member |
| Purge a group | §10.6 `DELETE /v3/iam/groups/{id}/purge` (`group.delete`) | Permanent: removes the group and every assignment and membership; members lose its roles at once; its code becomes free |
| Purge an assignment / a membership | §10.12, §10.18 (`group_role.delete`, `user_group.delete`) | Permanent removal with its history; the Portal's **Remove** is the usual way to end it |
| Change a window or `info` of an assignment or membership; set a window when adding | §10.10, §10.16; §10.9, §10.15 | The Portal always starts now with no end. To end access now, draft **Remove**; a future end date is API-only |
| Set a group's `tenantId`, `appSlug` or `info`; clear a description | §10.3, §10.4 | API-only |

### Example draft

> Add Jane Doe (`jane`) to **Order approvers** (`order-approvers`). She gains the role **Order approver** (`app_order_desk_approver`) at once. Nothing has changed yet: someone does these steps in the Portal.
>
> **Screen:** <portal_url>/admin/groups — **Admin → Groups**
>
> 1. Click the **Order approvers** row to open its detail panel, then open the **Members** tab.
> 2. Press **Add Member**.
>
> | Field | Enter | Note |
> |---|---|---|
> | **Select User** | Jane Doe | Membership starts now, no end date |
>
> 3. Press **Add Member**. **You'll see:** the doc doesn't give the Portal's success message; Jane appears in the **Members** list.
>
> **If it fails:** `This user is already a member of this group` → she already is; nothing to do. `Only a super admin can give someone <role name>…` → a role of this group carries `acl.override`; someone holding `acl.override` must add her.
> **Needs:** `user_group.create`.
>
> Is this the change you want? Please confirm before you or anyone follows these steps; nothing changes until someone does them in the Portal.

(Write `<portal_url>` as the real `portal_url` from `pivotly_server_info`.)

## User phrasing → action

| User says | Do |
|---|---|
| "what groups do we have", "find the approvers group" | `list_groups` (filter `code` / `name`) |
| "show me the order-approvers group" | Workflow 1, then `get_group` |
| "which roles does this group give", "what does finance get" | `list_group_roles` with `groupId`; mark each in force now or not |
| "who is in order-approvers", "list the members" | `list_group_members` with `groupId` |
| "is jane in this group", "is she still a member" | `list_group_members` filtered on `userUsername` / `userEmail` |
| "why does jane have the approver role" | Workflow 6 |
| "which groups is jane in", "which groups give this role" | Workflow 7, with its limits stated |
| "groups created since June" | `list_groups` with `createdAt` `onOrAfter` `2026-06-01T00:00:00Z` |
| "create a group for the finance team" | Draft **Create a group** |
| "rename the group", "change its code" | Draft **Edit a group** |
| "add jane to the group" | Draft **Add a member** |
| "remove bob from the group", "take him out" | Draft **Remove a member** |
| "give the group the approver role" | Draft **Assign a role** |
| "the group shouldn't give that role any more" | Draft **Remove a role** |
| "delete the contractors group", "get rid of it for good" | "Not in the Portal": delete / purge, plus the Remove drafts that actually take access away |
| "give jane access until March" | "Not in the Portal" (windows); offer **Add a member** now and **Remove a member** later |
| "I did it, check", "did that work" | Workflow 8 |

## Pitfalls

- **Deleted groups still give roles** (§6.4, §10.5). `list_groups` and `get_group` hide a deleted group, but its memberships and assignments still count. Revoking access means removing the links, not deleting the group.
- **Listed is not in force.** `list_group_roles` and `list_group_members` include links whose window hasn't started or has ended. Always check `validFrom` / `validTo` against now (UTC).
- **Empty list ≠ group exists.** `list_group_roles` / `list_group_members` with a `groupId` no group has return an empty list, not an error (§10.7, §10.13).
- **`get_group_role` and `get_group_member` check the group**; an assignment or membership of another group gives 404 (§10.8, §10.14). Take ids from that group's own list.
- **Not-found replies say `status: 500` in the body while the HTTP status is 404** (§4).
- **Filters are checked per operation.** A field from another row, or a date operator on `list_group_roles` / `list_group_members`, is refused by the tool as invalid input before any call; correct the args. `%` and `_` are wildcards in `contains` / `startsWith` / `endsWith` (§5).
- **Codes aren't unique without a tenant** (§6.1): two groups with no `tenantId` can share a code. Identify a group by `id`.
- **The Portal's Create check uses `groups.create`** (§1.1), which no catalog code matches; a user with `group.create` but no wildcard allow is turned away by the Portal ("You do not have enough permission"). Creating through the API is then the only route; say so, don't attempt it.
- **Portal tabs stop at 100 rows** (§1.1); the tool pages through everything.
- **Doc vs tool layer.** The REST API takes `sortModel` and `filterModel` as JSON strings (§5); the tool takes structured arrays and encodes them. `page` and `pageSize` must be JSON numbers.
