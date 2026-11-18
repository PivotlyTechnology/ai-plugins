# Pivotly Prompt (`pivotly_prompt`)

Invokes a saved Pivotly prompt by its slug with variable values, and can wait for its answer. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection |
| Live status | `invoke` verified on dev 2026-10-26/28 (`promptSlug`, `variables`, `waitForCompletion`, `maxWaitMs`); `fileVariables` catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`invoke`:** `promptSlug`; `variables {}` (variable name to value; `${…}` allowed); `waitForCompletion` (default `true`); `maxWaitMs` (default 600,000).
- `fileVariables [{ name, content, fileName, mimeType }]`: catalog only.
- **Output:** `{ jobId, status, output, validation }`. The answer is `${<id>.output}`.

## Traps

- `maxWaitMs` defaults to 10 minutes per step, and a run has a deadline 30 minutes after it's created (API contract): keep long prompt steps few, or lower `maxWaitMs`.
- Whether `output` is filled when `waitForCompletion` is `false` wasn't checked: keep the default when a later step needs the answer.

## Errors

- None known.
