---
name: manage-connection
description: Find, list, inspect and explain Pivotly connections (saved links to outside systems such as a database, a mail server, an API that takes a key, or a service someone signed in to) through the read-only MCP tool config-item_connection, never showing credentials, and give Portal steps for every change. Use it whenever someone asks about a connection, a conn- slug or what is hooked up to an outside service, even without naming Pivotly, e.g. which connections do we have, is our HubSpot connected, show me conn-postgres-orders-db, who connected the OneDrive account, is the mail server connection still active, why is my connection list empty, why does it say [redacted], add a Postgres connection, reconnect Slack, change a connection's password, disable or delete that connection.
category: core
---

```skill
category: core
```

# Pivotly connections

Read connections with the tool; send the user to the Portal for every change. `§` numbers cite the internal API reference this skill was written from. It is not shipped, and you don't need it. Sections marked **Portal** describe the Portal's screens, not the API.

## Safety policy

- **Read-only.** `config-item_connection` has no operation that creates, changes, tests, disables or deletes a connection, so no call needs a confirmation. For a change, give the Portal steps below. Never say or imply that you made a change.
- **Never ask for, accept, repeat or show a credential**: password, API key, token, client secret, private key. Users type secrets only into the Portal's own fields, never into the chat. If one is pasted here, don't repeat it or use it; say so, and suggest replacing it at the service because it is now in the chat.
- **Never try to recover a `[redacted]` value**: not by guessing, not through filters or sorting, not by asking the user for it, not through another tool. Say that the tool hides it, and stop there.
- **Report only what a read returned.** After the user makes a change in the Portal, read the connection again and report what it shows.

## Mental model

- A **connection** is a saved link between Pivotly and an external system. Workflows and other features refer to it by its `slug`, normally `conn-<connector>-<name or account>`.
- It is a config item of type `connection`: the usual fields (`id`, `slug`, `name`, `enabled`, `version`, …) plus a settings object, `cfgData`, that says which **connector** it belongs to (`cfgData.connectorName`) and how to reach the system.
- The platform's own connection flows keep credentials in a separate credential store. No operation of this tool reads that store.
- Connections have no publish step: a connection can be used as soon as it is saved. "Is it published?" → that doesn't apply; look at `enabled`.
- Results are not limited to what the caller created, nor to a tenant. A connection someone made by signing in is visible to everyone who passes the access checks (§3.5).

**Two families of reads, two access rules:**

| Family | Operations | Returns | Access |
|---|---|---|---|
| Config item reads | `filter`, `get_by_slug`, `get`, `list` | The whole config item, `cfgData` included | Decided for each connection |
| Connection reads | `get_connection`, `list_by_connector` | Six-field summary, no `enabled` | `workflow.view` |

The two can disagree about the same connection. A 403 from one operation says nothing about the others: report it for that operation only.

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in to it.
- The tenant comes from the MCP request's own headers. Headers are not tool inputs: never put a tenant, app slug or token in `args`.

## Access rules

**`filter`, `list`, `get_by_slug`, `get` (§3.4).** The first rule that gives an answer decides:

1. **A grant** on the connection, or on a published functional area that contains it, that allows or denies viewing. An allow for editing also allows viewing. A grant on the connection beats one on an area, a nearer area beats a farther one, and deny wins a tie.
2. **A restriction.** With no grant, a *restricted* connection is refused. It is restricted when its own `aclRequired` is `true`, or when a restricted functional area covers it.
3. **The permission** `connection.view`. These also give it: `connection.edit`, `connection.*`, `*.view`, `*.edit`, `*.*`.

`connection.list` has **no effect**: there is no separate list permission.

**`get_connection`, `list_by_connector` (§3.3).** Both need `workflow.view` (also given by `workflow.edit`, `workflow.*`, `*.view`, `*.edit`, `*.*`) and don't check `connection.view`. `get_connection` also refuses a restricted connection the caller cannot view. `list_by_connector` **includes** restricted ones.

Permissions count only from the caller's platform roles: roles assigned without an app or a tenant.

| What the caller can't view | Result |
|---|---|
| `filter`, `list` | Left out; still `200`. **An empty list can mean no access.** |
| `get_by_slug`, `get`: restricted | `403` `ACCESS_DENIED` |
| `get_by_slug`, `get`: not restricted | `404`, the same as a missing connection |
| `get_connection`: no `workflow.view`, or restricted | `403` |
| `list_by_connector`: no `workflow.view` | `403` |

## config-item_connection

Input is `{ operation, args }`. `operation` is required. Each operation takes only the `args` listed for it. All operations are read-only and safe to repeat. The listing has no output schema: the results below follow the API reference, and `cfgData` is cleaned as described under "What `cfgData` shows".

| Operation | Use it to |
|---|---|
| `list` | Browse, search, sort, page and count. The default choice |
| `filter` | Match columns exactly; read a slug longer than 100 characters |
| `get_by_slug` | Read one connection in full, with what the caller may do |
| `get` | The same, by `id` |
| `get_connection` | Get one connection's short summary |
| `list_by_connector` | List the enabled connections of one connector |

### `list`

| `args` | Type | Default | Notes |
|---|---|---|---|
| `page` | integer ≥ 0 | 0 | **Starts at 0** |
| `pageSize` | integer 1–100 | 25 | |
| `fetchType` | `list` \| `paginated` | `paginated` | `list` returns every match at once; `page` and `pageSize` are then checked but not sent |
| `search` | string | | Text in `name` or `slug`, any letter case |
| `slugContains` | string | | Text in `slug`, any letter case |
| `area` | string | | One functional area, by exact area code; areas below it are not included |
| `unclassified` | boolean | off | `true`: only connections in no functional area |
| `include_locked` | boolean | off | `true`: also return restricted connections the caller can't view, as locked rows |
| `sortModel` | array of `{ field, sort }` | `createdAt` descending | `sort`: `asc` \| `desc` |
| `filterModel` | object or array | | See "Filters and sorting" |

All filters combine with AND. The result is `data` (an array of config items) and `pagination` `{ page, page_size, total_records }`; `page` and `page_size` are `null` with `fetchType: "list"`. `total_records` counts what the caller can view, plus locked rows when `include_locked` is on. A page past the end gives an empty `data` and still the count.

```json
{ "operation": "list", "args": { "search": "orders", "sortModel": [{ "field": "slug", "sort": "asc" }] } }
```

### `filter`

| `args` | Type | Notes |
|---|---|---|
| `itemType` | `"connection"` | **Required** |
| `slug`, `name`, `description`, `fullPath` | string | Exact, case-sensitive |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | A full UUID; anything else gives `500`. `parentItemId` is not useful here: it is always `null` |
| `version`, `depth` | number | A whole number |
| `enabled` | boolean | `true`: active connections only |
| `isDeleted` | boolean | `true` always gives an empty list |
| `page` | integer | **Starts at 1** (default 1), although the schema accepts 0 |
| `limit` | integer ≤ 100 | Default 25. Send 1 to 100 |
| `include_locked` | boolean | As for `list`, but a filter on any column other than `name` or `slug` leaves every locked row out |

Filters combine with AND. The result is `data` only: no total, and no guaranteed order, so paging can repeat or miss a row. To walk through everything, use `list`.

```json
{ "operation": "filter", "args": { "itemType": "connection", "slug": "conn-postgres-orders-db" } }
```

### `get_by_slug` and `get`

| Operation | `args` | Notes |
|---|---|---|
| `get_by_slug` | `slug` (string, required) | 1 to 100 characters, exact and case-sensitive |
| `get` | `id` (string, required) | A UUID. The tool refuses anything else before any call |

The result is `data`, one config item, with `published_area` (always `null` for a connection) and `access`. A disabled connection is returned with `enabled: false`.

```json
{ "operation": "get_by_slug", "args": { "slug": "conn-hubspot-ops-example-com" } }
```

### `get_connection`

`args`: `slug` (string, required, 1 to 100 characters, case-sensitive). The result is `data.connection`: `id`, `slug`, `name`, and from `cfgData`, when present, `connectorName`, `userEmail`, `connectedAt`. It also returns a disabled connection **with nothing to show that it is disabled**; use `get_by_slug` for that.

```json
{ "operation": "get_connection", "args": { "slug": "conn-hubspot-ops-example-com" } }
```

### `list_by_connector`

`args`: `connectorName` (string, required, 1 to 100 characters, exact and **case-sensitive**). The result is `data.connections`, an array of the same six-field summary, newest `connectedAt` first. Enabled connections only, restricted ones included, no paging. An unknown connector name gives an empty array, not an error.

```json
{ "operation": "list_by_connector", "args": { "connectorName": "hubspot" } }
```

## Filters and sorting (`list`)

- **Send the models as JSON structures, not as JSON text.** The tool encodes them.
- **Fields**, for both models: `itemType`, `name`, `description`, `slug`, `fullPath`, `createdByIdentity`, `modifiedByIdentity`, `id`, `parentItemId`, `createdBy`, `modifiedBy`, `version`, `depth`, `isDeleted`, `enabled`, `aclRequired`, `createdAt`, `modifiedAt`, `deletedAt`, `area`. Any other field is refused, `cfgData` and its keys included.
- **`filterModel`** is `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }`, or a bare array of items. Each item is `{ field, operator, value }`. Both logic operators are `and` (default) or `or`. `quickFilterValues` is an array of words to look for in `name`, `slug`, `description` and `fullPath`.

| Operators | `value` |
|---|---|
| `contains`, `doesNotContain`, `startsWith`, `endsWith` | A string; any letter case |
| `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=` | One string, number or boolean |
| `>`, `after`, `>=`, `onOrAfter`, `<`, `before`, `<=`, `onOrBefore` | One number or date string |
| `isAnyOf` | A non-empty array of strings or of numbers |
| `isEmpty`, `isNotEmpty` | None |

- **Boolean fields** (`enabled`, `aclRequired`, `isDeleted`) need a JSON boolean: `{ "field": "enabled", "operator": "is", "value": true }`. Text such as `"true"` is refused.
- **`%` and `_` are wildcards** in `search`, `slugContains`, the quick filter and the text operators. Put a backslash before one to match it literally.
- **By area:** use the `area` argument, and `unclassified: true` for no area. A `filterModel` item on `area` compares the text of the whole list.
- **Rows with no value** never match `doesNotEqual`, `not`, `!=` or `doesNotContain`. To include them, add an `isEmpty` item and join with `or`.
- **A value of the wrong kind for the field** (a word on a number or date field, or part of a UUID with `isAnyOf`) gives `500`.
- **To page safely**, sort by `slug`, which is unique, and raise `page` until you have `total_records` rows.

## Reading a config item

| Field | Meaning |
|---|---|
| `name`, `description` | Display name and free text. Several kinds get a standard description, such as `OAuth connection for hubspot` |
| `slug` | Identifier. Unique across all config items. Don't work out the connector from it; read `cfgData.connectorName` |
| `enabled` | Whether the connection is active. See "Disabled and removed connections" |
| `version` | Goes up by 1 on every save |
| `createdAt`, `modifiedAt` | When it was created and last saved |
| `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity` | **Not who connected.** Connections made through the platform's connection flows are saved as the built-in administrator account, labelled `admin` unless renamed |
| `area` | Codes of its functional areas; `[]` when none |
| `aclRequired` | `true` when the connection itself is restricted. An area can restrict it while this is `false` |
| `isDeleted`, `deletedAt` | Always `false` and `null`: deleted connections are never returned |

**`access`** (`get_by_slug` and `get` only): `acl_required` (restricted, by itself or by an area), `can_view`, `can_edit`, `can_delete`, `can_manage` (manage who has access), `can_execute`, `can_publish`. The last two are usually `false` for connections; that is not a fault.

**Locked rows** (`filter` and `list` with `include_locked: true`) have another shape: `id`, `slug`, `name`, `item_type`, `area`, `access: { "can_view": false }`. Say "restricted: you can't open it". Such a row has no `enabled` and no `cfgData`, so never call it active or name its connector. In `list`, a filter item on anything but `name`, `slug` or `area` leaves locked rows out.

### Disabled and removed connections (§6.4)

| What happened | `filter`, `list` | `get_by_slug`, `get` | `get_connection` | `list_by_connector` |
|---|---|---|---|---|
| Deleted as a config item (what the Portal's **Delete** does) | Gone | `404` | `404` | Gone |
| Disabled | `enabled: false` | `enabled: false` | Returned, nothing shows it | Left out |
| Removed through its connector, or disconnected by the user who signed in | `enabled: false` | `enabled: false` | Returned, nothing shows it | Left out |

- The last two look exactly alike. Say "it is disabled, or it was removed through its connector by a direct API call; the read can't tell which". No Portal screen does that kind of removal, so a connection handled only in the Portal was disabled.
- When the user signs in to the same account again, a connection that is only `enabled: false` becomes active again with the same `id` and `slug`. After a real delete, signing in again creates a new connection: same `slug`, new `id`.
- No operation lists deleted connections.

## What `cfgData` shows

The tool shows only documented settings. It leaves out `secret_key`, and any other value reads `[redacted]`. `[redacted]` means "hidden because it isn't a known plain setting", not "broken" and not necessarily "a secret". A masked object keeps its key names, with each value reading `[redacted]`; an array is masked whole.

`cfgData` is never validated: any key can be missing or have an unexpected type. Show the settings that answer the question, not the whole object. Very long numbers (16 digits or more) come back as text.

**On every kind:** `connectorName`; `connectedAt` (when it was connected, updated on reconnect); `editedAt` (last in-place edit, if any); `name` (a copy kept in the settings, which can differ from the item's own `name`: use the item's).

| Kind | How to recognise it | Other settings it can show | Kept in the credential store, never shown |
|---|---|---|---|
| Signed in to a service (OAuth) | `userEmail`, and no `authType` or `auth_type` | See the next table | Access token, refresh token, own app's client secret |
| Database | `connectorName` contains `postgres`, `mysql`, `mssql`, `sqlserver`, `oracle`, `sqlite` or `redis` | `port`, `ssl` | Host, database name, user name, password, CA certificate |
| API key or other credentials | `authType` = `api_key` | `bot_id`, `bot_username` (Telegram, Discord); `twilio_account_name`, `twilio_account_type`, `twilio_account_status` | Everything the user typed, the service's address included |
| Pivotly | `connectorName` = `pivotly` | None | Client id, client secret |
| SyteLine | `baseUrl` and `config`, no `authType` | `baseUrl` (server), `config` (configuration name) | User name, password |
| Cosential | `authType` = `cosential` | `baseUrl`, `firmId` | User name, password, API key |
| Mail server (SMTP) | `authType` = `smtp` | `host`, `port`, `secure` (TLS from the start) | User name, password |
| Outlook, SharePoint or Microsoft Entra ID, app-only | `connectorName` = `outlook_work`, `sharepoint` or `microsoft_entra`, with `auth_type` = `oauth2_client_credentials` | `tenant_id` (the Microsoft Entra tenant, not a Pivotly one), `client_id`, `mailbox`, `scope` | Client secret |
| ServiceNow, app credentials | `connectorName` = `servicenow`, with `auth_type` = `oauth2_client_credentials` | `client_id`, `instance_url`, `token_url`, `authorization_url` | Client secret |
| Zoom, server-to-server | `auth_type` = `zoom_account_credentials` | `client_id`, `account_id`, `token_url`, `base_url` | Client secret |
| DocuSign, JWT | `auth_type` = `oauth2_jwt_bearer` | `environment` (`demo`, `prod`), `integration_key` (a client id, not a secret), `user_id`, `account_id`, `scope` | Private key |
| QuickBooks Online, app credentials | `auth_type` = `oauth2_refresh_token` | `api_environment` (`sandbox`, `production`), `client_id`, `realm_id` (company id), `redirect_uri`, `instance_url` | Client secret, tokens |
| Workday, app credentials | `auth_type` = `workday_refresh_token` | `client_id`, `token_url`, `base_url`, `custom_report_base_url` | Client secret, tokens |

`authType` and `auth_type` are two different keys; each connection has one of them or neither.

**Settings of a signed-in (OAuth) connection.** Only `userEmail` is always written.

| Key | Meaning |
|---|---|
| `userEmail` | Who signed in. **Not always an email**, see below |
| `scope` | The access the service granted, as scopes |
| `instance_url` | The service's API address for this account (for example Salesforce, Zoho) |
| `allow_writes` | Whether the connection may write, for connectors that ask |
| `oauth_app`, `oauth_client_id` | `own`, and that app's client id, when the user signed in with their own OAuth app |
| `token_type`, `slack_team_id` | Slack: connected as `bot` or `user`; workspace id |
| `shop_domain`, `company_domain` | Shopify store; BambooHR company |
| `workspace_id`, `region` | Intercom workspace; region `us`, `eu` or `au` |
| `guild_id`, `guild_name` | Discord server |
| `realm_id`, `api_environment` | QuickBooks Online company; `sandbox` or `production` |
| `account_id`, `base_uri`, `environment` | DocuSign account, API address, `demo` or `prod` |
| `account_identifier`, `accounts_server` | Snowflake account; Zoho's regional sign-in server |

**What `userEmail` can hold:** normally the account's email. X gives the handle, `@<username>`. GitLab gives the user name when it shows no email. WhatsApp Business gives the account's name when there is no email, and two accounts can share a name. Shopify and BambooHR give the Pivotly user's email. When the service gives nothing, it is the Pivotly user's email or a placeholder ending in `@unknown.local`. Call it "the account", not "the email", unless it plainly is one.

## Workflows

**Find a connection**
1. `list` with `search` (a word from the name, service or account), sorted by `slug`.
2. Several matches → show name, slug, `cfgData.connectorName` and active or not, and ask which one.
3. None → "Why is it empty".

**Explain one connection**
1. `get_by_slug`. Only an id → `get`. A slug over 100 characters → `filter` with `slug`.
2. Recognise the kind from the table above.
3. Answer in plain words: what it connects to, the account or server if shown, active or not, when it was connected and last edited, and what the caller may do (`access`). Say what isn't shown instead of leaving a gap: for a database, "the server, database and user name are stored with the credentials, so I can't see which server it points to".

**List one service's connections**
1. `list_by_connector` with the exact `connectorName`.
2. Empty → the name may be spelled differently, or they may all be disabled. `list` with `search`, and read `cfgData.connectorName` on the matches.
3. `403` → this caller lacks `workflow.view`. `list` with `search` may still work, since it uses the other access rule.

**Who connected this?**
1. `get_by_slug` → `cfgData.userEmail`, with `connectedAt`. That is the account that signed in, the closest thing to an owner.
2. No `userEmail` → "Pivotly doesn't record who typed in the credentials for this kind of connection." Don't offer `createdBy` or `createdByIdentity` as the answer.

**Is it active?**
1. `get_by_slug` → `enabled`. Never answer this from `get_connection`.
2. `true` → "It's active in Pivotly." That doesn't prove the stored credentials still work: this tool can't test a connection.
3. `false` → "Disabled and removed connections".
4. All active ones → `list` with the `enabled` `is` `true` item, or `filter` with `enabled: true`.

**Why is it empty, or why is one missing?**
1. Check the request: spelling, filters that are too narrow, `page` 0 against 1, letter case of `connectorName` or a slug.
2. Repeat the `list` with `include_locked: true` and only `search`, `slugContains` or `area`. Locked rows → they exist but are restricted for this user.
3. Still empty → either there are none, or the user lacks `connection.view`. **The read can't tell these apart, so say both.** An administrator can check the user's access.

**Count, or list what is in use**
1. Count: `list` with `pageSize: 1` → `pagination.total_records`. Say "that you can view".
2. By connector: walk every page sorted by `slug` and group by `cfgData.connectorName`. No operation groups or filters by connector across all connections.

**The user wants a change**
1. Find the connection first (not for a new one), so the steps name the right one. Check `access.can_edit` or `access.can_delete` when it helps.
2. Give the matching Portal steps below. Never collect secret values for them.
3. Before a disable or delete: say that workflows refer to the connection by its `slug`, and that this tool can't list which workflows use it.
4. When the user says it's done, read it again. An edit raises `version` and updates `modifiedAt`. A deleted connection gives `404`. You can't confirm that a new password is right.

## Changing connections in the Portal

**Portal.** Everything in this section describes the Portal's screens; labels are the ones the user sees. Open **Admin › Connections** in the left menu. The list has a **Status** column (ACTIVE or INACTIVE). If a label or button isn't there, tell the user to follow what the form shows, or to ask an administrator. The permissions that exist for changes are `connection.create`, `connection.edit`, `connection.delete` and `connection.manage`; which one each Portal screen asks for is not documented.

### Create
1. **Admin › Connections** → **Add New**.
2. Type a name in the **Name** field at the top. The editor's own Save button stays disabled for a new connection; that is normal.
3. Pick the service in **Connector**.
4. Fill in what the form asks for:

   | Kind | Fields |
   |---|---|
   | Postgres, MySQL, SQL Server, Oracle | **Host**, **Port**, **Database** (Oracle: **Database (SID/Service Name)**), **Username**, **Password**, **SSL** or **Encrypt** |
   | SyteLine | **Base URL**, **Configuration**, **Username**, **Password** |
   | Cosential | **Base URL**, **Firm ID**, **Username**, **Password**, **API Key** |
   | API key | **API Key / Token** |
   | SMTP (mail server) | **SMTP Host**, **Port** (587 by default), **Use TLS (secure)**, **Username**, **Password** |
   | Pivotly | **Client ID** and **Client Secret** of the Pivotly Service Account |
   | Outlook (work), SharePoint | **Authentication**: **Sign in with Microsoft**, or app-only (**App-only (service mailbox)** for Outlook, **App-only (application access)** for SharePoint). App-only asks for **Tenant ID**, **Client ID**, **Client Secret**, plus **Mailbox** for Outlook. **Scope** is shown but fixed |
   | Sign-in services (Google Drive, OneDrive, HubSpot, Salesforce, Teams, Outlook personal, Procore and similar) | Mostly none. Slack: as the bot or as the user. Shopify: the store address. BambooHR: the company. Some ask whether the connection may write, or for the client id of the user's own OAuth app |
   | Microsoft Entra ID, ServiceNow, Zoom, DocuSign, QuickBooks Online, Workday with app credentials | Not recorded here: follow the labels the form shows |

5. Click **Create Connection**. For Postgres, MySQL, SQL Server and Oracle the Portal first opens the database ("Verifying connection…"); if that fails, it shows an error and creates nothing. Success reads "Connection created successfully".

**Sign-in (OAuth) services** show **Connect with \<service\>** instead of **Create Connection**. It opens the service's sign-in window, and the connection is saved as soon as the user allows access. Its name is generated: `<connector> - <account>`, with a suffix such as `(user)` or `(<store>)` after the connector in some cases. Everyone who passes the access checks can see it, not only the person who signed in: say so before someone connects a personal account.

If a **Configure \<service\> OAuth** dialog appears, the service's OAuth app isn't set up yet. That is an administrator's task (**Client ID**, **Client Secret**, **Authorization URL**, **Token URL**, **Redirect URI**, then **Save and continue**). The same settings are under **Admin › OAuth Apps**.

A workflow step's connection picker can also create a connection inline, with the same fields.

### Edit, or replace a password or key
1. In the row's menu, **Edit** → panel **Connection Details**.
2. **Connection Name** and **Description** can be changed. **Slug** and **Connector** can't: for another connector, create a new connection.
3. Secret fields are blank ("Leave blank to keep current"). Blank keeps the stored value; typing replaces it.
4. **Save Changes**. The four database kinds are verified again first.

A signed-in connection shows **Connected · \<email\>**, and its credentials can't be edited: use **Reconnect / Reauthorize**. An API key connection that stores an access token or a refresh token also counts as signed in and can't be edited (Intercom is the exception).

### Reconnect
**Edit** → **Reconnect / Reauthorize**, then sign in **to the same account**. This makes it active again if it was disabled, resets `connectedAt`, and keeps the name, slug and description. The slug is built from the account, so signing in with another account doesn't refresh this one.

### Test
There is no test button in the connection editor. Postgres, MySQL, SQL Server and Oracle are tested when the user clicks **Create Connection** or **Save Changes**. The Portal doesn't test other kinds when they are saved.

### Disable or re-enable
**Edit** → **Edit Properties** → untick **Is Active** and save. Tick it to re-enable. The header shows **Status: Enabled / Disabled**. Suggest this over deleting when the user may want the connection back.

### Delete
In the row's menu, **Delete**, then confirm. **It is permanent:** the connection is gone for good, and no read returns it afterwards.

## User phrasing → call

| User says | Do |
|---|---|
| "What connections do we have?" | `list`, sorted by `slug` |
| "Show me conn-postgres-orders-db" | `get_by_slug` |
| "Do we have HubSpot connected?" | `list_by_connector` `hubspot`; empty or 403 → `list` with `search` |
| "Which slug do I use in my workflow?" | `list_by_connector` → `slug` (active ones only) |
| "Which ones are switched off?" | `list` with item `enabled` `is` `false` |
| "Is it still active?" | `get_by_slug` → `enabled` |
| "Is it working?", "test it" | Can't be tested here: give `enabled`, then Portal "Test" |
| "Who connected this?" | `get_by_slug` → `cfgData.userEmail` |
| "When was it last changed?" | `get_by_slug` → `modifiedAt`, `cfgData.editedAt`, `cfgData.connectedAt` |
| "Connections in the finance area" | `list` with `area: "finance"` |
| "Connections with no area" | `list` with `unclassified: true` |
| "Is there anything I can't see?" | `list` with `include_locked: true`; shows restricted ones only |
| "Can I edit this one?" | `get_by_slug` → `access.can_edit` |
| "Which database server does it use?" | Not shown: kept with the credentials. The connection's **Edit** screen shows its settings |
| "What's the password?", "show the redacted value" | Refuse: credentials are never shown; a new one can be typed in the Portal |
| "Find the connection I deleted" | Never listed. Check for a disabled one; otherwise it must be created again |
| "Create / rename / reconnect / disable / delete it" | Portal steps |

## Errors → next action

Match on status and `error_code`, not on the message text.

| Error | Meaning | Do |
|---|---|---|
| The tool refuses the input | An argument is unknown, missing or of the wrong type: text for a boolean, text on a boolean field, a model sent as JSON text, `cfgData` or another unlisted field, an item whose `value` doesn't fit its operator, an `id` on `get` that isn't a UUID | Fix the arguments and call again. Nothing was read |
| `400` | Bad value, such as `page: 0` on `filter`. `details` may name it | Fix and call again |
| `401` | The sign-in is missing, invalid or expired | Ask the user to sign in to the Pivotly MCP server again |
| `401` `Authenticated user was not found in IAM` | The sign-in belongs to no Pivotly user | Send them to an administrator |
| `403` `ACCESS_DENIED` | The connection is restricted for this user | Say it exists but is restricted. From `meta.restricted_by`, name the area (`kind: "area"`) or say the connection itself is restricted (`kind: "item"`), and name the `managing_roles`: those roles can give access. Ignore `meta.function` |
| `403` `You do not have the workflow.view permission.` | Only `get_connection` and `list_by_connector` need it | Try `get_by_slug` or `list` |
| `404` on `get_by_slug`, `get` | No such connection, deleted, **or not viewable by this user** | Say all three are possible. Check the spelling with `list` |
| `404` `Config item type mismatch: expected connection, got <type> not found` | The id belongs to another config item type | Tell the user which type |
| `404` `Connection '<slug>' not found` | `get_connection`: no such slug, or deleted | Check the spelling |
| `500` | Often a bad value: on `filter`, an `id`, `createdBy`, `modifiedBy` or `parentItemId` that isn't a UUID; on `list`, a wrong kind of value in `filterModel` | Check the inputs and fix them; don't repeat the same call. If they are right, try once more, then report it. A `500` on every call can be a bad tenant header in the MCP setup, which isn't a tool input |

How the MCP client displays an error is not documented: read what comes back.

## Pitfalls

- **Paging differs:** `list` starts at page 0 with `pageSize`; `filter` starts at page 1 with `limit`.
- **An empty list is not proof** that nothing exists, and a `404` is not proof that a connection was deleted.
- **`get_connection` and `list_by_connector` never show `enabled`.** The first includes disabled connections; the second leaves them out.
- **No search inside `cfgData`.** `search: "ops@example.com"` finds a connection only when its name or slug contains that text. In slugs, `@` and `.` become `-`.
- **`connectedAt` is not a health check.** It is when someone last connected, not when the connection last worked.
- **A summary isn't a licence to see more.** `list_by_connector` can list a restricted connection that `get_by_slug` refuses. Report both as they are.
- **Not documented:** what happens to a workflow when its connection is disabled or deleted. Say so if asked.
