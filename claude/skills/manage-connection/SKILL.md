---
name: manage-connection
description: Look up Pivotly connections (config items of item type connection that record how the platform signs in to an outside system such as a database, an API, a mail server, Microsoft 365 or an OAuth account) through the read-only Pivotly MCP tool config-item_connection, with credentials never shown, and give Portal steps for every change. Use it whenever someone asks about a Pivotly connection, a conn- slug or the connections of a connector, even without naming Pivotly, e.g. which connections do we have, show me conn-mysql-reporting-db, what HubSpot connections exist, which connections are active, who connected OneDrive, why does a value say [redacted], I can list connections but not open one, Connection not found, how do I create, reconnect, disable or delete a connection.
category: core
---

```skill
category: core
```

# Pivotly connections

This skill reads Pivotly connections with the MCP tool `config-item_connection` and explains how to change them in the Portal. `§` numbers cite the internal connection API reference (revision 2026-11-11). That doc is not shipped with this plugin; everything needed is in this file. "Portal guide" marks guidance taken from the Portal itself (as of 2026-10-21).

## Safety policy

- **Read-only.** Every operation of `config-item_connection` reads. None creates, changes, tests, reconnects, disables or deletes a connection, and connections have no publish step (§9). Never say a connection was changed. For any change, give the Portal steps in "Changing connections in the Portal" and let the user do it there.
- **No writes without an explicit yes.** Nothing in this skill writes, so there is no confirmation card. If a user asks you to make a change, explain that this tool cannot, and give the Portal steps. Never look for another way to write a connection.
- **Credentials never pass through the chat.** Never ask for, accept, repeat or show a password, client secret, API key, token or any other credential. Users type secrets only into the Portal's own fields (Portal guide). If a user pastes one, don't repeat it, tell them it belongs only in the Portal field, and suggest they treat it as exposed.
- **Redacted stays redacted.** On `filter`, `get_by_slug`, `get` and `list` the tool returns `cfgData` with `secret_key` dropped, the scalar values of 19 kept keys, and every other value shown as `"[redacted]"` (see "What comes back"). Never try to recover a hidden value: not by guessing, not by filtering or sorting, not through another tool. Credentials are never part of any response (§1, §6.2).
- **Visibility differs by read.** The list reads and the summary reads return connections that `get` / `get_by_slug` hide from the same caller (§3.5). Don't treat "it was listed" as "you may open it", and never present a restricted connection's details as something the caller was granted.

## Mental model

- A **connection** is a config item (item type `connection`) holding how the platform signs in to an outside system: a database, an API, a mail server, a Microsoft 365 tenant, an OAuth account (§1).
- It is identified by `id` (UUID) and `slug` (unique across all config items). Platform flows write slugs as `conn-<connector>-<title>`, all lowercase (§7).
- `cfgData` holds only **non-secret settings**: which connector it belongs to (`connectorName`), when it was connected (`connectedAt`), and kind-specific settings such as a port or a mailbox (§6.2). Credentials are kept apart and never returned.
- Two families of reads, with **different permissions** (§3.3):
  - full item reads (`filter`, `list`, `get_by_slug`, `get`) under `connection.list` / `connection.view`;
  - summary reads (`get_connection`, `list_by_connector`) under `workflow.view`.
- Lifecycle: created in the Portal (form or OAuth sign-in) → edited → disabled or deleted. There is no draft or publish stage (§9). The Portal's delete sets `enabled` to `false`; the connection stays readable (§14).

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. The tool is `config-item_connection` (clients may show it with a server prefix).
- The tenant comes from the MCP request's `x-tenant-id` header. Request headers are not tool inputs (tool description). Whether an app (`x-app-slug`) is sent: not documented; it can change which role assignments count (§3.1).
- Permissions, written `<object type>.<action>` exactly as below (§3.3):

| Operation | Needs |
|---|---|
| `filter`, `list` | `connection.list` |
| `get_by_slug`, `get` | `connection.view`, plus per-item access when the item is restricted (§3.4) |
| `get_connection`, `list_by_connector` | `workflow.view` (no `connection` permission is checked) |

- Permission rules (§3.3): an allow on `edit` also grants `view`; a deny on `view` also blocks `edit`; nothing implies `list`, so `connection.list` must be granted itself or by a `*` rule. The most specific rule wins; between equally specific rules, deny wins.
- Actions are spelled `view`, `list`, `edit`, `execute`, `publish`, `delete`, `manage`, `create` (§6.4, §7). Never write `change` or `run` for an action.
- A 403 on one family says nothing about the other (tool description, §14).

## Tool `config-item_connection`

Input: `{ "operation": <one of six>, "args": { … } }`. `operation` is required; `args` omitted = `{}`. Unknown keys in `args` are rejected (`additionalProperties: false`). Side effects: none; every operation is read-only and idempotent (§8, §10). Annotations: none in the listing; the tool description states read-only.

| `operation` | § | REST endpoint | Required `args` | Returns |
|---|---|---|---|---|
| `filter` | §8.1 | `GET /v3/config-items?itemType=connection` | `itemType: "connection"` | Items matching equality filters, one page, unordered, no total |
| `get_by_slug` | §8.2 | `GET /v3/config-items/connection/by-slug/{slug}` | `slug` | One item plus `access` |
| `get` | §8.3 | `GET /v3/config-items/connection/{id}` | `id` (UUID) | One item plus `access` |
| `list` | §8.4 | `GET /v3/config-items/connection` | none | A page of items with `pagination.total_records` |
| `get_connection` | §10.1 | `GET /v3/connections/{slug}` | `slug` | A six-field summary |
| `list_by_connector` | §10.2 | `GET /v3/connections/connector/{connectorName}` | `connectorName` | Summaries of that connector's enabled connections |

**`args` properties** (names exactly as the schema has them):

| Property | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string, const `"connection"` | `filter` (required) | |
| `id` | string | `get` (required), `filter` | A UUID. A non-UUID fails with 500, not 400: check before calling. |
| `slug` | string | `get_by_slug`, `get_connection` (required), `filter` | 1–100 characters, exact and case-sensitive. |
| `connectorName` | string | `list_by_connector` (required) | 1–100 characters, compared exactly with `cfgData.connectorName`. |
| `version` | number | `filter` | Equality. Use a whole number. |
| `enabled` | boolean or string | `filter` | Send `true` / `false`. Other text goes to the database and can fail with 500. |
| `isDeleted` | boolean or string | `filter` | Same rule as `enabled`. |
| `name`, `description`, `fullPath` | string | `filter` | Equality, exact and case-sensitive. |
| `depth` | number | `filter` | Equality. Use a whole number. |
| `createdBy`, `modifiedBy`, `parentItemId` | string | `filter` | A UUID; a non-UUID fails with 500. |
| `page` | integer ≥ 0 | `filter`, `list` | `filter`: **1-based**, minimum 1, default 1. `list`: **0-based**, default 0. |
| `limit` | integer ≤ 100 | `filter` only | Default 25. `0` returns nothing; a negative value removes the row limit (page 1 only; page 2+ fails with 500). Don't send negatives. |
| `fetchType` | `"paginated"` \| `"list"` | `list` only | Default `paginated`. `list` returns every match; `page` and `pageSize` are ignored. |
| `pageSize` | integer 1–100 | `list` only | Default 25. |
| `sortModel` | array of `{ field, sort }` | `list` only | `sort`: `asc` \| `desc`. Applied in order; none → `createdAt` descending. |
| `filterModel` | object `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` or a bare array of items | `list` only | Item: `{ field, operator, value? }`. See "Filtering `list`". |
| `slugContains` | string | `list` only | Slug contains the value, case-insensitive. |
| `search` | string | `list` only | Name **or** slug contains the value, case-insensitive. |

`sortModel` and `filterModel` are passed as structured values; the tool JSON-encodes them on the wire (REST doc: JSON text, §5.2). Their `field` must be one of: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. **`cfgData` is not accepted** by the tool, although the REST doc allows it (§5.4, §5.5).

**Output.** The result is the API response (§4.1 envelope: `data`, `meta`, `status`, `error`, plus `message` on `get_by_slug` and `pagination` on `list`), except that `cfgData` is redacted (tool description). No output schema is published: read what came back before chaining.

**Errors.** How the tool marks a failed call (for example `isError`) is not documented in the listing: surface the message, branch on HTTP status and `error_code`, never on wording (§14). Never retry unasked.

### `filter` (§8.1)

Use when the user knows an exact value: an exact name, slug, or `enabled` / `isDeleted` state. Text matches are exact and case-sensitive. No order, no total count, no sign that more rows exist beyond `limit` (§5.1, §8.1). Fields not in the inputs table (including `cfgData`, `area`, `aclRequired`, timestamps) cannot be filtered here.

```json
{ "operation": "filter", "args": { "itemType": "connection", "enabled": true, "isDeleted": false, "limit": 50 } }
```
→ `data`: array of items (shape below), without `access`. Disabled and deleted items are included unless filtered out.

### `get_by_slug` (§8.2)

Use to open one connection in full when the slug is known. Returns the item plus the caller's `access` block; `message` is `Config item retrieved successfully`. Disabled items are returned; items marked deleted are not.

```json
{ "operation": "get_by_slug", "args": { "slug": "conn-mysql-reporting-db" } }
```

### `get` (§8.3)

The same as `get_by_slug`, by `id`. Check that `id` is a UUID first. An id of a visible item of another type answers 404 `Config item type mismatch: expected connection, got <item type> not found`.

```json
{ "operation": "get", "args": { "id": "a3d9e5b0-1c2f-4f6e-8a7b-9c0d1e2f3a4b" } }
```

### `list` (§8.4)

Use to browse, search, sort and count. Default sort `createdAt` descending, no tie-breaker (items with equal values can repeat or be skipped across pages). `pagination` is `{ page, page_size, total_records }`; with `fetchType: "list"`, `page` and `page_size` are `null`. `total_records` is counted separately from the rows and can differ slightly (§8.4).

```json
{ "operation": "list", "args": { "search": "hubspot", "pageSize": 25,
  "sortModel": [{ "field": "name", "sort": "asc" }],
  "filterModel": { "items": [{ "field": "isDeleted", "operator": "is", "value": false },
                             { "field": "enabled", "operator": "is", "value": true }], "logicOperator": "and" } } }
```

### `get_connection` (§10.1)

Use for a quick summary under `workflow.view`, or when the user lacks `connection.view`. Returns `data: { success: true, connection: { id, slug, name, connectorName?, userEmail?, connectedAt? } }`; keys whose `cfgData` source is missing are absent. Disabled connections are returned; deleted ones answer 404 `Connection '<slug>' not found` (standard envelope, no `error_code`). No per-item access is applied.

```json
{ "operation": "get_connection", "args": { "slug": "conn-hubspot-jane-doe-example-com" } }
```

### `list_by_connector` (§10.2)

Use for "which connections does connector X have" and "who connected X". Returns `data: { success: true, connections: [ <summary> … ] }`: only **enabled**, not-deleted connections whose `cfgData.connectorName` equals the value exactly (case-sensitive). Ordered by `connectedAt` descending, connections without one first (§5.6). An unknown connector returns `[]`, not an error.

```json
{ "operation": "list_by_connector", "args": { "connectorName": "mysql" } }
```

## What comes back

**Item fields** (§6.1; `filter`, `list`, `get_by_slug`, `get`):

| Field | Meaning |
|---|---|
| `id`, `slug`, `name`, `description` | Identity. OAuth sign-ins are named `<connectorName> - <userEmail>` (or `<connectorName> (user) - …`, `<connectorName> (<store>) - …`). |
| `itemType` | Always `connection`. |
| `enabled` | `false` = disabled, or removed by the Portal's delete (§14). Left out of `list_by_connector`. |
| `isDeleted` | Marked deleted; no current flow sets it. Hidden by `get_by_slug`, `get`, `get_connection`, `list_by_connector`; still returned by `filter` and `list`. |
| `version` | `1` at creation, +1 on every save. |
| `fullPath`, `depth` | `fullPath` defaults to the slug; `depth` is 1 plus the `/` count. |
| `parentItemId` | Always `null` in responses. |
| `cfgData` | Non-secret settings, redacted by the tool (below). |
| `createdAt`, `modifiedAt`, `deletedAt` | ISO 8601 UTC. `deletedAt` is normally `null`. |
| `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity` | Platform flows save as the built-in administrator (`00000000-0000-7000-8000-a00000000001`, identity `admin` unless renamed), so these **do not** say who connected. For OAuth connections, `cfgData.userEmail` does (§14). |
| `area` | **Codes** of the functional areas the item is tagged with, for example `sales`. Never an area item's `fa-…` slug. Platform flows leave it `[]`. |
| `aclRequired` | `true` = restricted: `get` / `get_by_slug` also need an access-list allow for `view` (§3.4). |
| `access` | Only on `get_by_slug` and `get` (below). |

Name styles are mixed and must be kept as they are: item fields are camelCase (`aclRequired`), the `access` block and `pagination` are snake_case (`can_edit`, `total_records`), and `cfgData` mixes both (`connectorName`, `secret_key`, `auth_type`, `authType`).

**`cfgData` as the tool returns it** (on `filter`, `get_by_slug`, `get` and `list`; the summaries of `get_connection` and `list_by_connector` carry no `cfgData`). The REST reads return `cfgData` as stored, never validated (§6.2). The tool redacts it:
- **Kept, scalar values only** (string, number, boolean, null): `connectorName`, `connectedAt`, `userEmail`, `scope`, `instance_url`, `name`, `port`, `ssl`, `authType`, `auth_type`, `tenant_id`, `client_id`, `mailbox`, `baseUrl`, `config`, `firmId`, `host`, `secure`, `editedAt`. An object or array under one of these keys reads `"[redacted]"`.
- **Dropped:** `secret_key` (absent from the result).
- **Every other key:** its value, nested values included, reads `"[redacted]"`. That covers, among the §6.2 keys below, `token_type`, `slack_team_id`, `shop_domain`, `company_domain`, `accounts_server`, `account_id`, `environment`, `esign_base_url`, `platform_base_url`, `webforms_base_url`, `token_url`, `authorization_url`, `integration_key` and `user_id`, and any key an item saved another way carries.

Read it defensively: a kept key can still be missing, or `"[redacted]"` when its stored value is not a scalar.

| Kind (§6.2) | Fixed `connectorName` | Keys written besides `connectorName`, `connectedAt` |
|---|---|---|
| OAuth sign-in | the connector signed in to | `userEmail`; when available `scope`, `instance_url`, `token_type` (`bot` / `user`), `slack_team_id`, `shop_domain`, `company_domain`, `accounts_server`; DocuSign: `account_id`, `environment`, `esign_base_url`, `platform_base_url`, `webforms_base_url` |
| Database | the database connector | `name`, `port`, `ssl`. Host, database and user are not in `cfgData`. |
| API key | the connector | `authType` (`api_key` from the connection form) |
| Pivotly | `pivotly` | none |
| Outlook (app-only) | `outlook_work` | `auth_type` (`oauth2_client_credentials`), `tenant_id`, `client_id`, `mailbox`, `scope` |
| SharePoint (app-only) | `sharepoint` | `auth_type`, `tenant_id`, `client_id`, `scope` |
| ServiceNow (app-only) | `servicenow` | `auth_type`, `client_id`, `instance_url`, `token_url`, `authorization_url` |
| DocuSign (credentials) | `docusign` | `auth_type` (`oauth2_jwt_bearer`), `environment` (`demo` / `prod`), `integration_key`, `user_id`, `scope`, `account_id` |
| SyteLine | the connector | `name`, `baseUrl`, `config` |
| Cosential | `cosential` | `name`, `authType` (`cosential`), `baseUrl`, `firmId` |
| SMTP | the connector | `name`, `authType` (`smtp`), `host`, `port` (default `587`), `secure` |

After creation: a Portal edit sets `editedAt` and overwrites the edited keys (editing the name there changes `cfgData.name`, not the item's `name`); an OAuth re-sign-in resets `connectedAt` and sets `enabled` to `true`; a token refresh can update `instance_url` (§6.2).

**`access` block** (§6.4; the caller's own capabilities on this item):

| Field | Means |
|---|---|
| `acl_required` | The item's `aclRequired`. |
| `can_view` | Always `true` (otherwise the item is not returned). |
| `can_edit` | Holds `connection.edit` and, if restricted, an access-list allow for `edit`. |
| `can_execute`, `can_publish` | The same rule for `execute` / `publish`; only a `*` rule (for example `connection.*`) can grant them. |
| `can_delete` | The same rule for `delete`. |
| `can_manage` | Holds `acl.manage` and, if restricted, an allow for `manage`. Holding `edit` or having created the item does not count. |

Use it to tell the user what they could do in the Portal, for example "You can edit this connection but not delete it."

## Filtering `list`

- Operators (§5.3): `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value, case-insensitive); `isEmpty`, `isNotEmpty` (no value); `isAnyOf` (non-empty array); `equals`, `is`, `=`; `doesNotEqual`, `not`, `!=`; `>`, `after`; `>=`, `onOrAfter`; `<`, `before`; `<=`, `onOrBefore` (non-null scalar).
- An item whose value does not fit its operator is skipped by the server, so the result is **wider** than asked. Check each item before sending (§5.2, §8.4).
- A field that is `null` never matches a comparison operator, including `doesNotEqual`, nor `doesNotContain`.
- `%` and `_` are wildcards in `slugContains`, `search`, `quickFilterValues` and the text-pattern operators; `\` escapes them (`\_` for a literal underscore). An `endsWith` value ending in one `\` fails with 500.
- `quickFilterValues`: each non-blank term must appear in the name, slug, description or full path; `quickFilterLogicOperator` `and` (default) or `or`.
- Timestamps: compare with ISO 8601 text. A value the field cannot be compared with (text for `version`, a bad timestamp) fails with 500 `Failed to fetch config items`.
- `area`: text-pattern operators match the text form `{code1,code2}`; equality and `isAnyOf` need that exact form, for example `{sales}`, otherwise 500. Use area **codes**, never `fa-` slugs.
- On `id`, `createdBy`, `modifiedBy`, a partial UUID turns comparisons into case-insensitive "contains" / "does not contain".
- No way to filter or sort by connector through `list`: use `list_by_connector`, or `list` and read `cfgData.connectorName` from each item.

## Errors → next action

| Status | Code / message | Operations | Next action |
|---|---|---|---|
| 401 | `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed` | all | Sign-in problem: ask the user to reconnect the Pivotly server. Don't retry. |
| 401 | `USER_NOT_IN_IAM` (`meta.code`) | all | The signed-in account is not a user Pivotly knows. Tell the user and stop. |
| 403 | `Authorization failed. You don't have access to perform this action.` | all | Missing the family's permission (Prerequisites). Name it; try the other family if it answers the question. |
| 400 | `details[].code` `too_small` / `too_big` / `invalid_type` / `invalid_value` / `invalid_union`; `Schema validation error` | `filter`, `get_by_slug`, `list` | Fix the value named in `details[].field` (paging bounds, types) and call again. |
| 400 | `REQUIRED` (`error_code`) | `get_by_slug` | The slug was only spaces: ask for the slug. |
| 404 | `NOT_FOUND` (`error_code`) | `get_by_slug`, `get` | Missing, deleted, **or restricted and not visible to you** (§3.4). Say so without guessing which; offer `list` / `get_connection`. |
| 404 | `connection with slug "<slug>" not found` | `get_by_slug` | The slug had surrounding spaces: trim and retry once. |
| 404 | `Config item type mismatch: expected connection, got <item type> not found` | `get` | The id is another item type: tell the user which. |
| 404 | `Config item not found` | `get` | Removed between checks: re-list. |
| 404 | `Connection '<slug>' not found` | `get_connection` | No such slug or deleted. Check spelling and case; try `list` with `slugContains`. |
| 404 | `Route GET:<url> not found` | slug / id / connector reads | Value longer than 100 characters: use `filter` with `slug` or `list` with `slugContains` (§14). |
| 500 | `Failed to check authorization via …` | all | The permission check could not run (for example a tenant id that is not a UUID). Report it; don't retry. |
| 500 | `Failed to fetch config items by columns` / `Failed to fetch config items` | `filter` / `list` | A value the database cannot compare (non-UUID id, bad boolean text, fractional number, bad timestamp or area form). Fix the value. |
| 500 | `Internal server error` | all | Includes a non-UUID `id` on `get`. Check inputs; report otherwise. |

Several caller mistakes come back as 500, not 400 (§11): validate UUIDs, booleans and whole numbers before calling.

## Workflows

**Find a connection from a loose description.**
1. Exact slug known → `get_by_slug`. Otherwise `list` with `search` (name or slug, case-insensitive) or `slugContains`.
2. Several matches → show name, slug, `cfgData.connectorName`, `enabled` and let the user pick. Then `get_by_slug` for the full item.

**Show one connection.** `get_by_slug` (or `get` by id). Present name, slug, connector, enabled, connected at, the non-redacted settings, and what `access` allows. Mention values shown as `"[redacted]"` by key only. On 403 → try `get_connection` (needs `workflow.view`) and say only the summary is available.

**Which connections do we have / which are active.**
1. `list` with `filterModel` items `enabled is true` and `isDeleted is false`, `fetchType: "list"` for everything, or paginate with `pageSize`.
2. Report `pagination.total_records`. A connection removed in the Portal still exists with `enabled: false` (§14): say "disabled or removed", not "deleted".

**Connections of a connector / who connected X.**
1. Exact `connectorName` known (for example `mysql`, `hubspot`, `pivotly`, `outlook_work`) → `list_by_connector`. For OAuth connections each summary's `userEmail` is the signed-in account.
2. Unsure of the spelling → `list` with `search: "<service>"` (OAuth names start with the connector name), read `cfgData.connectorName`, then step 1.
3. `list_by_connector` leaves out disabled connections; to include them, use `list` and filter by `cfgData.connectorName` yourself.
4. `createdBy` / `createdByIdentity` show the platform administrator account, not the person: never present them as who connected.

**Why does a value say `[redacted]`.** The tool keeps only the scalar values of 19 non-secret `cfgData` keys (listed in "What comes back"), hides every other value, nested ones included, and drops `secret_key` (a reference to where credentials are stored, not a credential itself, §6.2). The values are not available through this skill. To see or change a setting, the user opens the connection in the Portal (non-secret fields are shown there; secret fields stay blank).

**"I can list it but can't open it."** Lists and summaries skip per-item access (§3.5); `get` / `get_by_slug` answer 404 `NOT_FOUND` for a restricted connection without a `view` grant. The user needs an access-list grant on the connection (or a functional area it is tagged with) from someone who can manage access on it (`can_manage`).

**Any change (create, edit, reconnect, test, disable, delete).** This tool can't. Give the matching steps from the next section, then offer to read the connection back afterwards to confirm (for example `enabled` after a disable, `connectedAt` after a reconnect).

## Changing connections in the Portal

Portal guide, as of 2026-10-21; labels may differ in other versions. Users type secrets only into these Portal fields, never into the chat.

**Where.** Left menu **Admin › Connections** opens the connections list, with a **Status** column (ACTIVE / INACTIVE). **Add New** opens the editor; a row's menu has **Edit** and **Delete**.

**Create.**
1. Type the name in the editor's **Name** field at the top (the editor's own Save stays disabled for a new connection; creation goes through the form below).
2. Pick the service in **Connector** ("Search connectors...").
3. Fill in what it asks for:

| Connector kind | Fields |
|---|---|
| Database (Postgres, MySQL, SQL Server, Oracle) | **Host**, **Port**, **Database** (Oracle: **Database (SID/Service Name)**), **Username**, **Password**, **SSL** or **Encrypt** |
| SyteLine | **Base URL**, **Configuration**, **Username**, **Password** |
| Cosential | **Base URL**, **Firm ID**, **Username**, **Password**, **API Key** |
| API key | **API Key / Token** |
| SMTP | **SMTP Host**, **Port** (587 by default; 587, 465 or 25), **Use TLS (secure)**, **Username**, **Password** |
| Pivotly | **Client ID** and **Client Secret** of the Pivotly Service Account |
| Outlook (work), SharePoint | **Authentication**: **Sign in with Microsoft** (OAuth) or app-only (**App-only (service mailbox)** / **App-only (application access)**) with **Tenant ID**, **Client ID**, **Client Secret**, plus **Mailbox** for Outlook. **Scope** is fixed. |
| OAuth services (Google Drive, OneDrive, HubSpot, Salesforce, Teams, Outlook personal, Procore and similar) | No fields: see "Connect by OAuth" |

4. Click **Create Connection**. Database connections are checked first ("Verifying connection…"); a failed check shows an error and creates nothing. Success shows "Connection created successfully".

**Connect by OAuth.** The form shows **Connect with \<service\>**; sign in and allow access, and the connection is saved, owned by that account and named `<connector> - <email>`. If a **Configure \<service\> OAuth** dialog appears, the service's OAuth app is not set up: that is an administrator task (also under **Admin › OAuth Apps**).

**Test.** No separate test button. Database connections are verified automatically on **Create Connection** and **Save Changes**; other kinds are not tested on save.

**Edit** (panel **Connection Details**). **Connection Name** and **Description** can change; **Slug** and **Connector** cannot (create a new connection for another connector). Secret fields stay blank ("Leave blank to keep current"): blank keeps the stored value, typing replaces it. **Save Changes** (databases are verified again). OAuth connections show **Connected · \<email\>** and can't be edited there: use **Reconnect / Reauthorize**.

**Disable.** **Edit Properties** → untick **Is Active** and save (tick to re-enable). The header shows **Status: Enabled / Disabled**.

**Delete.** Row menu **Delete** → confirm ("This action cannot be undone."). Afterwards the connection reads back with `enabled: false` (§14).

**Inside a workflow.** A workflow step's connection picker can create a connection inline with the same fields.

## User phrasing → call

| User says | Call |
|---|---|
| "which connections do we have?" | `list` (`fetchType: "list"` or paged) |
| "show me conn-mysql-reporting-db" | `get_by_slug` `{ slug }` |
| "open connection a3d9…" (a UUID) | `get` `{ id }` |
| "find the reporting DB connection" | `list` `{ search: "reporting" }` |
| "which connections are active?" | `list` with `enabled is true`, `isDeleted is false` |
| "what HubSpot / MySQL connections exist?", "who connected OneDrive?" | `list_by_connector` `{ connectorName }` (spelling unsure → `list` `search` first) |
| "is this connection disabled?" | `get_by_slug`, read `enabled` |
| "what can I do with this connection?" | `get_by_slug`, read `access` |
| "connections added this month" | `list` with `createdAt` `onOrAfter` an ISO date |
| "connections in the sales area" | `list` with `area` `equals` `"{sales}"` (area codes) |
| "what's the password / client secret?" | Refuse; credentials are never available. |
| "create / edit / reconnect / disable / delete a connection" | No call: Portal steps |

## Pitfalls

- **Two permission families** (§14): `connection.list` / `connection.view` vs `workflow.view`. A 403 on one says nothing about the other.
- **Lists ignore per-item access** (§3.5): restricted connections appear in `filter`, `list`, `get_connection` and `list_by_connector` but answer 404 on `get` / `get_by_slug`.
- **Removed is not deleted** (§14): the Portal's delete only sets `enabled` to `false`. To show live connections, filter `enabled` and `isDeleted`.
- **`list_by_connector` shows enabled connections only**; `get_connection` shows disabled ones too.
- **`filter` paging is 1-based** (`page`, `limit`); **`list` paging is 0-based** (`page`, `pageSize`). `filter` gives no order and no total: use `list` for counts.
- **No `cfgData` filtering or sorting in the tool**, unlike the REST doc's §5.5 `cfgData contains` trick: the tool rejects `cfgData` as a field so hidden values can't be inferred.
- **`cfgData` is not validated** (§14): keys depend on kind and later edits; any key can be missing or extra.
- **Who connected**: `createdBy` names the platform administrator account; use `cfgData.userEmail` for OAuth connections.
- **Slugs over 100 characters** can't be read by slug (§14): use `filter` `slug` or `list` `slugContains`.
- **Wildcards**: `_` in a slug search matches any character (`conn_` also matches `conn-`); escape with `\_`.
- **500 for caller mistakes** (§11): non-UUID ids, odd boolean text, fractional numbers, bad timestamps or `area` forms.
- **Messages**: several 404 messages end in a doubled "not found"; branch on status and `error_code` (§14).
- **Doc vs tool names**: the REST doc calls `filter` `list_by_columns` and `get` `get_by_id`; send the tool's names. `sortModel` / `filterModel` are JSON text in REST and structured values in the tool.
