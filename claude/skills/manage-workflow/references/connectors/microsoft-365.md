# Microsoft 365 connectors

Shared notes for the Microsoft 365 connectors `outlook_work`, `teams`, `sharepoint`, `onedrive` and `excel_business`; each has its own card. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required for each (`config.connection`); look it up with `list_by_connector` under the connector's own name, and for `outlook_work` also under `outlook_work_connector` |
| Auth | Microsoft OAuth (MSAL); scopes per connector (each card). `excel_business` isn't in a step guide yet |
| Live status | `sharepoint` `search_sites` and `list_libraries` and `outlook_work` `list_folders` verified on dev 2026-10-26/28; `teams` `list_teams` and `onedrive` `list_files` failed there on expired dev connections; `excel_business` catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Members

| Member | Card |
|---|---|
| `outlook_work` | `outlook-work.md` |
| `teams` | `teams.md` |
| `sharepoint` | `sharepoint.md` |
| `onedrive` | `onedrive.md` |
| `excel_business` | `excel-business.md` |

## Inputs and outputs

- **Lists** arrive as Microsoft Graph's `{ value: [...] }`: reference an item as `${<id>.value[0].id}` (verified 2026-10-26/28 on `sharepoint` and `outlook_work`).
- **Single items** (`sharepoint` `get_item`, `outlook_work` `get_message`) are the object itself, with no `value` (Graph's API; not verified on dev).
- **Ids** come from an earlier list step: for example a site's `${<search>.value[0].id}` from `sharepoint` `search_sites` becomes `path.site_id`.
- **Paging** (Graph's API; not verified on dev): a long list carries `@odata.nextLink`. No operation of `outlook_work`, `teams`, `sharepoint` or `onedrive` takes that link (catalog), so only the first page is reachable; `query.$top` sets its size where offered.

## Traps

- `outlook_work`: Core 00282 added `Mail.ReadWrite`; `teams`: Core 00282 added `Channel.Create`. Connections made before it lack the scope: the connection's owner reconnects it in the Portal.
- `outlook_work`, `onedrive` and `teams` act as the account that made the connection (`/me/…` addresses; Teams' own description), so the connection decides whose mail, files and chats are read or changed.
- Mail, chats and files are other people's data: read only what the user asked for.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `AADSTS7000119: Client application 'Pivotly - Outlook Work Connector' … is not allowed to be used by tenant …` (on the Microsoft sign-in page while creating a connection, not in a run) | That Microsoft tenant doesn't allow the connector's app (seen on dev 2026-10-26/28) | A tenant admin allows the app, or connect an account from a tenant that does. Not fixable in the workflow |
