# Outlook Work (`outlook_work`)

Reads, sends, moves, marks and deletes mail in the connected work or school account's own mailbox (Microsoft Graph). Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under both `outlook_work` and `outlook_work_connector` |
| Auth | Microsoft OAuth (MSAL), 4 scopes. Connections made before Core 00282 lack `Mail.ReadWrite` and must be reconnected |
| Live status | `list_folders` verified on dev 2026-10-26/28; the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- Shared Microsoft notes (results, paging, re-consent): `microsoft-365.md`.
- **`list_folders`:** connection only. Output: `{ value: [{ id, displayName, wellKnownName, … }] }` (2026-10-26/28).
- **`read_emails`:** optional `query.$filter`, `query.$orderby`, `query.$select`, `query.$top`.
- **One message:** `get_message`, `get_attachments`, `download_eml`, `mark_read`, `move_email` and `delete_message` take `path.messageId`, e.g. `${<read>.value[0].id}`. `mark_read`'s optional `isRead` (default `true`) is stored as `body`; `move_email`'s destination folder id (`destinationId`) is stored as `body`, e.g. a `list_folders` id.
- **`send_email`:** `body.ow_to`, `body.ow_subject`, `body.ow_body_html`; optional `body.ow_cc`, `body.ow_bcc`, `body.ow_importance` and `body.saveToSentItems`.
- **Outputs** (Graph's API; not verified on dev): `read_emails` is `{ value: [{ id, subject, from, receivedDateTime, … }] }`; `get_message` is the message, with its text in `${<id>.body.content}`; `send_email` answers with no body; `download_eml` is the raw message text.

## Traps

- Every address is the connected account's own mailbox (`/me/…`): the connection decides whose mail is read, and sent mail goes out in that person's name.
- The recipients (`body.ow_to`, `body.ow_cc`, `body.ow_bcc`) are text fields, not lists; how to give several recipients wasn't tested.
- `download_eml`'s `fileName` has no location in the catalog: leave it out.
- `delete_message` deletes mail: confirm with the user first.
- This is the way to send from a Microsoft 365 mailbox when SMTP AUTH is off (`email.md`).

## Errors

- None known.
