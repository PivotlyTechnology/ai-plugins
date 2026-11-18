# Microsoft Teams (`teams`)

Lists teams, channels and messages, creates channels, and sends channel and chat messages as the connected user. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `teams` |
| Auth | Microsoft OAuth (MSAL), 9 scopes. Connections made before Core 00282 lack `Channel.Create` and must be reconnected |
| Live status | `list_teams` tried on dev 2026-10-26/28 (the dev connection's grant had expired: `AADSTS50173`); the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- Shared Microsoft notes (results, paging, re-consent): `microsoft-365.md`.
- **Ids:** `list_teams` gives the teams for `path.teamId`, `list_channels` the channels for `path.channelId`, and `get_or_create_chat` the chat for `path.chatId`.
- **Options:** `list_teams` takes `query.$select` and `query.$top`; `list_channels` `query.$filter` and `query.$top`; `list_channel_messages` `query.$orderby` and `query.$top`; `get_chat_messages` `query.$top`.
- **`create_channel`:** `body.displayName`, `body.description`.
- **`send_channel_message` / `send_chat_message`:** the message as `body` (a JSON field); its exact shape wasn't tested.
- **`get_or_create_chat`:** the other person as `body` (the catalog's `recipient`).
- **Outputs** (Graph's API; not verified on dev): lists are `{ value: [{ id, displayName, … }] }`; a sent message and a chat are the object itself, so `${<id>.id}`.

## Traps

- ⚠️ The catalog marks no field required, but the addresses need them: `path.teamId` for `create_channel`, `list_channels`, `list_channel_messages` and `send_channel_message` (plus `path.channelId` for the last two), and `path.chatId` for `get_chat_messages` and `send_chat_message`. A missing one fails with `endpoint_template placeholder(s) not supplied …`.
- Messages go out in the connected person's name: confirm the text and the channel or chat with the user before sending.
- Chats are private: read only what the user asked for.

## Errors

- None known.
