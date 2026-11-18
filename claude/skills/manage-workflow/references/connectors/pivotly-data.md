# Pivotly Data (`pivotly_data`)

Reads, inserts, updates, upserts and deletes records of a published Pivotly domain, and saves a file to a record. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection. Whose access the step uses: `connectors.md`, Before any step |
| Live status | verified on dev 2026-10-26/28 (`read`, `insert`, `upsert`, `update`, `delete`, `hard_delete`, `save_attachment`); `egress` refused for system `core`, catalog only otherwise |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`read`:** `domain`, `system`, `filters {}` (equality; numbers as number or text; `${…}` allowed), `limit` (more than the catalog's 10,000 is accepted), `offset`, `sort_col` + `sort_dir` (`asc` / `desc`), `select_cols` (a list or a `${…}` list; system columns are always added).
- **`read` output:** a list of rows (`id`, the attributes, `version`, `last_tx_id`, `created_by`, …), `[]` when nothing matches. Use `${<id>[0].<attribute>}`, or `${<id>}` as a loop's `items`.
- **`insert`:** `domain`, `system`, `data {}`, optional `source_record_ref`. Output: the record, with its `core_record_id`.
- **`update` / `upsert` / `delete` / `hard_delete`:** as `insert`, plus one of `core_record_id` or `source_record_ref`. `update` takes only the changed attributes in `data`. Output: the record (`delete`: `is_deleted: true`).
- **`latency`:** the catalog now offers `sync` / `async` (default `sync`). On dev (2026-10-26/28) `asynchronous` and `batch` were queued: the output is `{}` and the record appears a few seconds later, so read it back in a later run, not the next step. `synchronous`, `realtime`, `near-real-time`, other values and no value ran at once. Whether `async` queues wasn't checked.
- **`save_attachment`:** `domain`, `core_record_id`, `filename`, `content_base64`, `content_type`; no `system`. Output: `{ fileId, coreRecordId, message }`.
- **`egress`:** `domain`, `system`, `limit`.
- `tenant_id`, `expands`, `max_expand_items` and `max_depth`: catalog only.

## Traps

- ⚠️ `record_status` is ignored: `all`, `deleted` and any other value return the same rows (2026-10-26/28).
- ⚠️ On system `core`, `upsert` by `source_record_ref` never matches: every run inserts a new copy (2026-10-26/28). Source references are kept per outside system, so ingest under a non-core system's slug.
- `save_attachment` needs `core_record_id` (its address uses it), although the catalog marks it optional.
- `delete` and `hard_delete` change data that apps and people rely on: plan them only when the user asks.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `pivotly_data.insert returned HTTP 409` + `Record already exists for the unique value` | The record repeats a unique attribute | Use `upsert`, or read first |
| `pivotly_data.<operation> returned HTTP 4xx/5xx` + `READ_ACCESS_DENIED` or `upsert requires insert and update access` | The step's identity has no grant in that `system` (`connectors.md`, Before any step) | Use system `core`, or have an admin grant access in that system; don't widen access for a test |
| `… reserved for the Pivotly Portal … Pick a non-core system` | `egress` on system `core` | Pick a non-core system |
