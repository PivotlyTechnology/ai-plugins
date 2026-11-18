# OneDrive (`onedrive`)

Lists, searches, creates, moves, renames, shares and deletes files and folders in the connected account's own OneDrive (Microsoft Graph). Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `onedrive` |
| Auth | Microsoft OAuth (MSAL), 3 scopes |
| Live status | `list_files` tried on dev 2026-10-26/28 (the dev connection's grant had expired: `AADSTS50173`); the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- Shared Microsoft notes (results, paging, re-consent): `microsoft-365.md`.
- **`list_files`:** `path.folder_id` (catalog default `root`).
- **`search_files`:** the search text in `path.query` (the catalog puts it inside the address), optional `query.$top`.
- **`get_my_drive`**, and **`get_item`** with `path.item_id`.
- **`create_folder` / `create_empty_file`:** `path.parent_id` (catalog default `root`), `body.name`, `body.conflict_behavior` (`fail` by default, or `rename` / `replace`).
- **`move_item`:** `body.target_folder_id`, optional `body.new_name`. **`rename_item`:** the new name as `body`.
- **`create_sharing_link`:** `body.type` (`view` by default, or `edit`), optional `body.scope` (`anonymous`, `organization` or `users`) and `body.expirationDateTime`.
- **Outputs** (Graph's API; not verified on dev): a list is `{ value: [...] }`; an item has `id`, `name`, `size`, `webUrl` and a `folder` or `file` member; a sharing link is `{ id, link: { type, scope, webUrl } }`, so `${<id>.link.webUrl}`.

## Traps

- Every address is the connected account's own drive (`/me/drive/…`): the connection decides whose files these are.
- ⚠️ `upload_file` is a `GET` in the catalog, to an item address whose `path.uploaded_item_id` is optional; `path.parent_id` and `path.file_name` aren't in that address, and the content goes in `body.file_content`. Never run on dev. **Don't use it to upload a file**: use Pivotly file transfer (`operation_files`) or another operation. If the user insists, test it with a small file first.
- `create_sharing_link` hands out access: ask before creating a link, and before choosing `edit` or `anonymous`.
- `delete_item` deletes from the person's drive: confirm with the user first.

## Errors

- None known.
