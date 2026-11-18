# Pivotly Ingest (`pivotly_ingest`)

Creates an ingest batch, stages records into it and loads it, for bulk loads into a Pivotly domain. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection |
| Live status | `create_ingest_batch` tried on dev 2026-10-26/28 (it always failed on a missing `ingest_path`); `stage_ingest_record` and `execute_ingest_batch` never reached; the catalog has changed since and wasn't rechecked |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`create_ingest_batch`:** `ingest_type`, `ingest_mode`, `ingest_path` (`direct` or `staged`), `domain`, `system`, `reference_id`; optional `id`, `tenant_id` and `data`.
- **`stage_ingest_record`:** `ingest_batch_id`, and the record in `_data`.
- **`execute_ingest_batch`:** `ingest_batch_id`.
- **Outputs:** never seen.

## Traps

- ⚠️ Unusable on dev (2026-10-26/28): `ingest_type` had to be `file` or `job` (the catalog's hint `api` was refused), and every call then failed on `ingest_path`, which no catalog field supplied then. The current catalog has a required `ingest_path` (`direct` / `staged`), not yet tried.
- Until a step test passes, load records with a Pivotly Data upsert step inside a for-each loop (`pivotly-data.md`).

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `null value in column "ingest_path" …` | No `ingest_path` reached the batch (2026-10-26/28, before the catalog had a field for it) | Set `ingest_path` and test once; otherwise use Pivotly Data upserts |
