# Pivotly Files (`pivotly_files`)

Writes a file into Pivotly file storage from base64 content, and reads a file back as base64. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection |
| Live status | verified on dev 2026-10-26/28 (`write_file`, `read_file`) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`write_file`:** `folder_path`, `filename`, `content_base64`, `content_type` (default `application/octet-stream`). `storage_location`: catalog only.
- **`write_file` output:** `{ file_id, folder_id, folder_path, logical_name, size, mime_type, storage_location }`.
- **`read_file`:** `file_id` (e.g. `${<write>.file_id}`). Output: `{ file_id, logical_name, mime_type, size, content_base64 }`.

## Traps

- A filename already used in that folder fails the write: make names unique, for example with a date or an id from the run.
- `read_file`'s output holds the whole file as base64 in the run's step record: keep such files small, and don't echo the content.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `pivotly_files.write_file returned HTTP 4xx/5xx` + `File already exist in storage location folder` | The filename is taken in that folder | Use another filename |
