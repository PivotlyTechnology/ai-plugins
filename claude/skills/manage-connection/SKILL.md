---
name: manage-connection
description: Look up Pivotly connections (config items of item_type connection that hold how the platform signs in to an outside system such as a database, an API, a mail server, Microsoft 365 or an OAuth account) through the Pivotly MCP tool config-item_connection. Read-only, with credentials always hidden. Use it whenever someone asks about a Pivotly connection, a connection slug or the connections of a connector, even without naming Pivotly, e.g. which connections do we have, show me the conn-postgres-reporting-db connection, what Google Drive connections exist, which connections are active, who connected OneDrive, why does a value say [redacted], connection with slug not found, how do I create, connect, edit or delete a connection.
category: core
---

```skill
category: core
```

# Look up Pivotly connections

`§` numbers below cite the internal Connection API reference (revision 2026-10-20). That doc is **not shipped** with this plugin; everything needed to use the tool is in this file.

## Safety / policy

- **Read-only.** The tool `config-item_connection` only reads. Creating, editing, testing, connecting by OAuth (signing in to Google Drive, OneDrive, SharePoint and so on) and deleting a connection all happen in the Portal's **Connections** screen. When the user asks for any of these, say so plainly, point them there, and guide them with "Creating and editing connections in the Portal" below. Don't try another tool, endpoint or workaround to do it.
- **Never handle a credential.** Never ask for, accept, show, guess, reconstruct or try to recover a password, token, client secret or API key, not even "to check it". Credentials live in the platform's credential store and no operation here returns them.
- **Secrets go into the Portal, never into the chat.** When guiding a create or edit, tell the user to type passwords, secrets and keys only into the Portal's fields. If they paste one into the chat anyway, don't repeat it, store it or use it; ask them to enter it in the Portal instead.
- **Hidden on purpose.** In `cfgData`, a value shown as `"[redacted]"` and a missing `secret_key` are hidden deliberately by the tool. Report them as hidden; never treat them as data errors, and never look for the real value elsewhere.
- **No confirmation cards.** There are no write steps, so nothing here needs a confirmation. Just run the read and report the result.
- Never send or ask for tokens, the `Authorization` header, `x-tenant-id` or `x-app-slug`. Headers are not tool inputs.

## Mental model

- A **connection** is a config item (`item_type` `connection`) that stores how the platform signs in to one outside system. Workflows, file storage locations and other features point at a connection by its **slug** (§1).
- Every connection belongs to one **connector** (the integration, e.g. `postgres`, `sharepoint`, `pivotly`), named in `cfgData.connectorName`.
- Three parts: the item fields (`id`, `slug`, `name`, `enabled`, `isDeleted`, …), `cfgData` (non-secret settings such as host, port, tenant or client ids, or the signed-in user's email), and the credentials, which are never returned (§1, §6).
- You can list (`filter`, `list`), read one in full (`get_by_slug`, `get`), read a short summary of a live connection (`get_connection`), and list the live, enabled connections of one connector (`list_by_connector`).
- Identity: `id` (UUID) and `slug`. Slugs are unique across all config items. Connections created in the Portal have slugs like `conn-<connector>-<label>` (§7).
- Lifecycle: no publish step; a connection is in use as soon as it is saved. Deleting is a soft delete: the item stays readable through the generic reads with `isDeleted` `true` (§1, §14).

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The server sends the caller's credentials and takes the tenant from the MCP request's `x-tenant-id` header; neither is a tool input. A tenant value that is not a UUID makes every call fail before it is sent (`downstream call failed: invalid_tenant_id`).
- **Two claim families (§3.3):**
  - `filter`, `list` → `connection/list`; `get_by_slug`, `get` → `connection/view` (the generic reads);
  - `get_connection`, `list_by_connector` → `workflow/view`.
  - A 403 on one family says nothing about the other: try the other family before telling the user they can't see connections.
- The caller must exist as a platform user, otherwise every call fails with 401 `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`).

## config-item_connection

One tool, six read operations. Input is always `{ "operation": <name>, "args": { … } }`; `operation` is required, `args` defaults to `{}`, and unknown keys in `args` are rejected.

- `operation` enum: `filter` | `get_by_slug` | `get` | `list` | `get_connection` | `list_by_connector`.
- **Side effects:** none. All six are reads (§10, endpoint index).
- **Result:** the API response envelope (see Shared mechanics), with `cfgData` redacted by the tool. `outputSchema` is not in the tool listing; the shapes below come from the reference doc.
- **Errors over MCP:** the result text starts with `upstream_status: <HTTP code>`, then the response JSON; a failed call is flagged `isError`. A 403 comes back as received: the body `{ "error": "Authorization failed. You don't have access to perform this action." }`.
- **Input checked before the call:** the tool rejects bad input itself, naming the arg, before anything is sent (MCP invalid-params, or `invalid_input: …`). Examples: unknown `args` keys, out-of-range paging, `itemType` other than `"connection"`, a path value over 100 characters, a `sortModel` / `filterModel` field outside the allowed columns. Fix the arg and retry; nothing was called.

### filter — exact-match list (§8.1)

Every connection whose item columns equal all given values. Equality only, no sort order, no total count, soft-deleted and disabled connections included.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `itemType` | string, const `"connection"` | yes | — | |
| `id` | string | no | — | Exact match; must be a complete UUID, otherwise 500. |
| `slug` | string | no | — | Exact, case-sensitive. Works for slugs of any length. |
| `name` | string | no | — | Exact, case-sensitive. |
| `description` | string | no | — | Exact, case-sensitive. |
| `fullPath` | string | no | — | Exact, case-sensitive. |
| `version` | number | no | — | Exact. |
| `depth` | number | no | — | Exact. |
| `enabled` | boolean | no | — | Exact. |
| `isDeleted` | boolean | no | — | Send `false` to leave out soft-deleted connections. |
| `createdBy` | string | no | — | Exact; a complete UUID. |
| `modifiedBy` | string | no | — | Exact; a complete UUID. |
| `parentItemId` | string | no | — | Exact; a complete UUID. Responses always show `parentItemId` as `null`. |
| `page` | integer | no | `1` | **1-based**, ≥ 1. |
| `limit` | integer | no | `25` | ≤ 100; `0` returns `[]`; negative → 500. |

**Output:** `data` = array of item records (§6.1); no `pagination`. Use `id` or `slug` for the next call.

**Errors → next action:** 500 `Failed to fetch config items by columns` → a value the column can't compare (non-UUID id, non-integer `version`, negative `limit`); fix it. 403 → the user lacks `connection/list`; try `list_by_connector` (workflow family) if they know the connector.

Example: `{"operation":"filter","args":{"itemType":"connection","isDeleted":false,"enabled":true,"limit":50}}`

### get_by_slug — read one in full by slug (§8.2)

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `slug` | string | yes | — | 1–100 characters; exact, case-sensitive. |

**Output:** `data` = one item record, soft-deleted or disabled included; `message` `"Config item retrieved successfully"`.

**Errors → next action:** 404 `connection with slug "<slug>" not found` → no connection has that slug (the same 404 when the slug belongs to another item type); offer `list` with `search`. 403 → lacks `connection/view`; try `get_connection`.

Example: `{"operation":"get_by_slug","args":{"slug":"conn-postgres-reporting-db"}}`

### get — read one in full by id (§8.3)

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string | yes | — | 1–100 characters; must be a UUID to find anything. |

**Output:** `data` = one item record (no `message`).

**Errors → next action:** 404 `Config item not found` → wrong id; 404 `Config item type mismatch: expected connection, got <item type> not found` → the id belongs to another item type, stop; 500 `Failed to fetch config item` → the id is not a UUID, look it up with `filter` or `list`.

Example: `{"operation":"get","args":{"id":"0199b2c4-7b8c-7d9e-8f01-2b3c4d5e6f70"}}`

### list — paged, sortable, searchable list (§8.4)

Use it for "which connections do we have", substring search, sorting and totals. Soft-deleted and disabled connections included unless filtered.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `"paginated"` \| `"list"` | no | `paginated` | `list` returns every match; `page` / `pageSize` are still checked but not used. |
| `page` | integer | no | `0` | **0-based**, ≥ 0. |
| `pageSize` | integer | no | `25` | 1–100. |
| `sortModel` | array of `{ field, sort }` | no | `createdAt` newest first | `sort` is `asc` \| `desc`. Structures only (no JSON string); the tool encodes it. |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | — | Item = `{ field, operator, value? }`; logic operators `and` \| `or`, default `and`. Structures only. |
| `slugContains` | string | no | — | Case-insensitive substring of `slug`. |
| `search` | string | no | — | Case-insensitive substring of `name` or `slug`. |

- **Allowed `field` values** (sort and filter): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. **Never `cfgData`**: the tool refuses it.
- **Operators:** `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `doesNotEqual`, `is`, `not`, `isAnyOf`, `isEmpty`, `isNotEmpty`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore` (§5.2). `quickFilterValues` terms match `name`, `slug`, `description` or `fullPath`.

**Output:** `data` = array of item records; `pagination` `{ page, page_size, total_records }` (`page` and `page_size` are `null` with `fetchType` `list`).

**Errors → next action:** 400 `Too small…` / `Too big: expected number to be <=100` / `Invalid option: expected one of "list"|"paginated"` → fix the paging arg; 500 `Failed to fetch config items` → a filter value the column can't compare (e.g. text against `version`); fix it.

Example: `{"operation":"list","args":{"page":0,"pageSize":25,"slugContains":"postgres","sortModel":[{"field":"name","sort":"asc"}],"filterModel":{"items":[{"field":"isDeleted","operator":"is","value":false}]}}}`

### get_connection — short summary of one live connection (§10.1)

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `slug` | string | yes | — | At most 100 characters; exact, case-sensitive. An empty slug matches nothing (404). |

**Output:** `data` = `{ "success": true, "connection": { id, slug, name, connectorName?, userEmail?, connectedAt? } }` (§6.3). Keys with no stored value are left out; `userEmail` is present only for OAuth sign-in connections. Soft-deleted connections are not found; disabled ones are returned (the summary does not show `enabled`).

**Errors → next action:** 404 `Connection '<slug>' not found` → no live connection with that slug (it may be soft-deleted: check with `get_by_slug`). 403 → lacks `workflow/view`; try `get_by_slug`.

Example: `{"operation":"get_connection","args":{"slug":"conn-google-drive-jane-doe-example-com"}}`

### list_by_connector — live, enabled connections of one connector (§10.2)

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `connectorName` | string | yes | — | At most 100 characters; matched exactly and case-sensitively against `cfgData.connectorName`. |

**Output:** `data` = `{ "success": true, "connections": [ <summary>, … ] }`, newest `connectedAt` first (connections without it come first). Never paged. Only enabled, non-deleted connections, of every user. An unknown connector name returns `connections: []`, not an error.

**Errors → next action:** 403 → lacks `workflow/view`; use `list` with `filterModel` on `slug` (e.g. `startsWith` `conn-<connector>-`) or `quickFilterValues` instead.

Example: `{"operation":"list_by_connector","args":{"connectorName":"google_drive"}}`

## Shared mechanics

- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details? }`. A 400 from the API lists problems in `details[]` as `{ field, message, code }`. A 403 is not an envelope: `{ "error": "<text>" }` (§4).
- **Item record (§6.1):** `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.
- **Mixed name styles (copied as the API spells them):**
  - item fields and query args are camelCase (`isDeleted`, `pageSize`, `slugContains`);
  - `pagination` keys are snake_case (`page_size`, `total_records`);
  - `cfgData` keys mix both (`connectorName`, `connectedAt` next to `instance_url`, `tenant_id`, `client_id`, `auth_type`).
- **What `cfgData` can show** (the tool's redaction, every operation):
  - these keys keep their value when it is a plain string, number, boolean or null: `connectorName`, `connectedAt`, `userEmail`, `scope`, `instance_url`, `name`, `port`, `ssl`, `authType`, `auth_type`, `tenant_id`, `client_id`, `mailbox`, `baseUrl`, `config`, `firmId`, `host`, `secure`, `editedAt`;
  - `secret_key` (the name of the credential-store entry) is always removed;
  - any other key appears with the value `"[redacted]"`. An object under an allowed key keeps its key names with `"[redacted]"` values, and a list there becomes `"[redacted]"`.
- **Plain words for `cfgData`** (§6.2):

  | Key | Say |
  |---|---|
  | `connectorName` | connector |
  | `connectedAt` | connected at |
  | `userEmail` | signed in as (OAuth connections) |
  | `host` / `port` | server / port |
  | `ssl` / `secure` | uses TLS |
  | `tenant_id` / `client_id` | Microsoft directory id / app id |
  | `mailbox` | mailbox the connection acts for |
  | `authType` / `auth_type` | sign-in kind (`api_key`, `cosential`, `smtp` / `oauth2_client_credentials`) |
  | `editedAt` | last edited at |

- **Paging:** `filter` uses 1-based `page` + `limit`; `list` uses 0-based `page` + `pageSize`. `%` and `_` act as wildcards in `contains`-style filters, `quickFilterValues`, `slugContains` and `search`.

## Workflows

**Find a connection the user names loosely.** `list` with `search` (name or slug), `filterModel` `isDeleted` `is` `false`. One match → `get_by_slug` for the full record. Several → show `name`, `slug`, `cfgData.connectorName`, and ask which.

**"Which connections are active?"** `list` with `filterModel` items `isDeleted` `is` `false` and `enabled` `is` `true` (or `filter` with `isDeleted` `false`, `enabled` `true`). Report `name`, connector and `connectedAt`. Never count soft-deleted ones as active.

**Connections of one connector** ("what Google Drive connections exist"). `list_by_connector` with the connector name (it returns only live, enabled ones). On a 403, use `list` with `slugContains` set to the connector part of the slug (e.g. `google-drive`) plus `isDeleted` `is` `false`.

**"Who connected OneDrive?"** `list_by_connector` `onedrive`, then report each `userEmail` and `connectedAt`.

**Explain a hidden value.** If the user asks why a value says `"[redacted]"` or where `secret_key` went: it is hidden on purpose, and credentials and non-standard settings are never shown. For anything they need to change or check, point them to the Portal's Connections screen.

**Create, edit, test, connect or delete.** Not possible here. Say the tool is read-only, point to the Portal's Connections screen, and walk the user through the matching steps in "Creating and editing connections in the Portal". You may first look up the connection, so the user knows which one to open there. Remind them to type secrets only into the Portal.

## Creating and editing connections in the Portal

Guidance for users who want to make a change. You only explain the steps; the user does them in the Portal. The labels below are the ones the Portal shows.

**Where:** **Admin › Connections** in the left menu. This opens the connections list, where **Status** shows ACTIVE or INACTIVE, **Add New** starts a new connection, and each row's menu has **Edit** and **Delete**.

**Create a connection**
1. **Add New**, then type the connection's name in the **Name** field at the top of the editor. The editor's own Save button stays off for a new connection; the panel below creates it.
2. In **Create Connection**, pick the service in **Connector** ("Search connectors...").
3. Fill in what that connector asks for. Remind the user to type secrets only here, never in the chat:

   | Connector | Fields |
   |---|---|
   | Database (Postgres, MySQL, SQL Server, Oracle) | **Host**, **Port**, **Database** (Oracle: **Database (SID/Service Name)**), **Username**, **Password**, **SSL** or **Encrypt** |
   | SyteLine | **Base URL**, **Configuration**, **Username**, **Password** |
   | Cosential | **Base URL**, **Firm ID**, **Username**, **Password**, **API Key** |
   | API key services | **API Key / Token** |
   | SMTP (mail server) | **SMTP Host**, **Port** (587 by default; 465 and 25 also common), **Use TLS (secure)**, **Username**, **Password** |
   | Pivotly | **Client ID**, **Client Secret** of the Pivotly Service Account |
   | Outlook (work), SharePoint | **Authentication**: **Sign in with Microsoft** (OAuth, below) or app-only (**App-only (service mailbox)** for Outlook, **App-only (application access)** for SharePoint) with **Tenant ID**, **Client ID**, **Client Secret**, plus **Mailbox** for Outlook; **Scope** is fixed |
   | OAuth services (Google Drive, OneDrive, HubSpot, Salesforce, Teams, Procore, …) | no fields; see "Connect by OAuth" |

4. Click **Create Connection**. For Postgres, MySQL, SQL Server and Oracle, the Portal first tests that it can open the database ("Verifying connection…"); if the test fails, nothing is created. Success shows "Connection created successfully".

**Connect by OAuth**
- Click **Connect with \<service\>**, sign in, and allow access. The connection is saved at once, belongs to the signed-in account, and is named `<connector> - <email>`.
- If a **Configure \<service\> OAuth** dialog appears instead, the service's OAuth app isn't set up yet. That is an administrator task, also found under **Admin › OAuth Apps**.

**Test**
- There is no separate test button.
- Database connections (Postgres, MySQL, SQL Server, Oracle) are tested automatically on **Create Connection** and **Save Changes**. Other kinds aren't tested when saved.
- To see the current state, read the connection with this skill: `enabled`, `isDeleted`, `connectedAt`.

**Edit a connection** (row menu → **Edit**, panel **Connection Details**)
- **Connection Name** and **Description** can be changed.
- **Slug** and **Connector** can't. To use another connector, create a new connection.
- Secret fields stay blank ("Leave blank to keep current"): leave them blank to keep the stored value, or type a new one to replace it. Then **Save Changes**; database connections are tested again first.
- OAuth connections show **Connected · \<email\>** and can't be edited. **Reconnect / Reauthorize** signs in again to refresh access.

**Disable or delete**
- **Disable:** **Edit Properties** in the editor has an **Is Active** checkbox. Untick it and save to disable the connection, tick it to re-enable. The header shows **Status: Enabled / Disabled**.
- **Delete:** row menu → **Delete**, then confirm. The dialog says it can't be undone. Afterwards this skill's generic reads still return the connection with `isDeleted` `true`.

**Inside a workflow:** a workflow step's connection picker can also create a connection, with the same fields.

## User phrasing → call

| User says | Call |
|---|---|
| "which connections do we have" | `list` with `filterModel` `isDeleted` `is` `false` |
| "show me conn-postgres-reporting-db" | `get_by_slug` `{ "slug": "conn-postgres-reporting-db" }` |
| "our reporting database connection" | `list` `{ "search": "reporting" }`, then `get_by_slug` |
| "what Google Drive connections exist" | `list_by_connector` `{ "connectorName": "google_drive" }` |
| "which connections are active" | `filter` `{ "itemType": "connection", "isDeleted": false, "enabled": true }` |
| "is the SMTP connection still there" | `list` `{ "slugContains": "smtp" }`, check `isDeleted` and `enabled` |
| "deleted connections" | `filter` `{ "itemType": "connection", "isDeleted": true }` |
| "what's its password / token" | refuse: credentials are never shown; point to the Portal's Connections screen |
| "here is the password, set it up for me" | don't repeat or use it; ask the user to enter it in the Portal, then guide them ("Creating and editing connections in the Portal") |
| "how do I create / edit / test / delete a connection", "connect OneDrive" | not available here: guide them through "Creating and editing connections in the Portal" |

## Pitfalls

- **Soft-deleted connections are returned by `filter`, `get_by_slug`, `get` and `list`.** Always check `isDeleted`, and filter it out (`isDeleted` `false`) for "current" or "active" questions. `get_connection` hides soft-deleted ones; `list_by_connector` hides soft-deleted and disabled ones (§14).
- **`parentItemId` always comes back `null`**, even when a parent reference is stored (§6.1). Don't report it as "no parent".
- **A slug over 100 characters can't be read by path** (`get_by_slug`, `get_connection` refuse it). Read it with `filter` `{ "slug": … }` or `list`. Stored slugs can be up to 128 characters (§6.1).
- **No `cfgData` filtering or sorting.** `list` refuses `cfgData` as a field (the API itself would accept it; the tool does not). Use `slugContains`, `search`, `quickFilterValues` or the item columns.
- **Claim families are separate.** A 403 from a generic read doesn't mean `get_connection` / `list_by_connector` will fail, and vice versa (§3.3).
- **`[redacted]` is not an error.** Report the key as hidden. A value that looks secret but sits under an allowed key (for example `config`) is shown because the platform stores it as a plain setting.
- **Results are not scoped to the caller** (§3.5). `list_by_connector` and the generic lists include other users' OAuth connections and their `userEmail`. Show only what the user asked for.
- **Disabled vs deleted.** `enabled` `false` and `isDeleted` `true` are different states. `get_connection` returns a disabled connection without saying it is disabled; use `get_by_slug` to see `enabled`.
- **Values that fail with 500, not 400:** a non-UUID `id` (filter or `get`), a non-integer `version` / `depth`, a negative `limit`, or a filter value of the wrong type (§8.1, §8.3, §8.4). Fix the value; don't retry unchanged.
- **The `id` in `get` must belong to a connection.** An id of another item type gives the "type mismatch" 404.
