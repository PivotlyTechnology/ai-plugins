# Microsoft SharePoint (`sharepoint`)

Finds SharePoint sites, browses and organises their document libraries, and reads and writes list items (Microsoft Graph). Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `sharepoint` |
| Auth | Microsoft OAuth (MSAL), 3 scopes |
| Live status | `search_sites` and `list_libraries` verified on dev 2026-10-26/28; the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- Shared Microsoft notes (results, paging, re-consent): `microsoft-365.md`.
- **`search_sites`:** `query.search`. Output: `{ value: [{ id, name, webUrl, … }] }` (2026-10-26/28).
- **`list_libraries`:** `path.site_id` (e.g. `${<search>.value[0].id}`). Output: `{ value: [{ id, name, … }] }` (2026-10-26/28). It reads the site's drives, so a library's `id` is the `path.drive_id` of the file operations.
- **Files:** `list_items` (`path.folder_id`, optional `query.$top`), `get_item`, `create_folder` (`body.name`; `body.conflict_behavior` `fail` by default, or `rename` / `replace`), `move_item` (`body.target_folder_id`, optional `body.new_name`), `delete_item`.
- **Lists:** `list_lists` (optional `query.$filter`, `query.$top`) gives `path.list_id`; `list_list_items` also takes `query.$expand`; `create_list_item` takes the item's columns as `body`; `update_list_item` takes the changed columns as `body` (its address ends in `/fields`); `delete_list_item`.
- **Outputs** (Graph's API; not verified on dev): a drive item has `id`, `name`, `size`, `webUrl` and a `folder` or `file` member; a list item's columns sit in `fields`, which Graph returns only when `query.$expand` asks for `fields`.

## Traps

- ⚠️ `upload_file` is a `GET` in the catalog, to an item address whose `path.upload_item_id` is optional, with the file in `body` (`upload_file_name`, `upload_content_base64`, `upload_folder_id` or `upload_folder_path`, `upload_conflict_behavior`, default `rename`). Never run on dev. **Don't use it to upload a file**: use Pivotly file transfer (`operation_files`) or another operation. If the user insists, test it with a small file first.
- Whether `create_list_item` wraps its `body` in Graph's `fields` member itself wasn't tested: check with one step test.
- `delete_item` and `delete_list_item` remove content for everyone on the site: confirm with the user first.
- Read only what the user asked for: libraries and lists hold other people's work.

## Errors

- None known.
