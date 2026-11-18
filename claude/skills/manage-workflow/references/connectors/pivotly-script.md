# Pivotly Script (`pivotly_script`)

Runs a saved Pivotly Python script by its slug and returns the script job's result. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection. Whose access the run uses: `connectors.md`, Before any step |
| Live status | `run` verified on dev 2026-10-26/28 (output; the parameters didn't arrive); `parseOutputJson` catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`run`:** the script's slug in `path.ps_script_slug`; parameters as `body [{ name, value, data_type }]`.
- **Output:** `{ job_id, status, result, result_data: { output } }`. The script's output is `${<id>.result_data.output}`.
- `parseOutputJson` (default `false`): catalog only.

## Traps

- ⚠️ Parameters sent in `body` didn't reach the script's `declare_param` (2026-10-26/28). The catalog's runtime location for them, `param_inputs`, wasn't tried. Use a parameterless script, or one that reads what it needs itself.
- The catalog gives each of the three fields two locations: the slug `path` / `scriptSlug`, the parameters `body` / `param_inputs`, `parseOutputJson` `flat` / `parseOutputJson`. `path.ps_script_slug` is the one that ran.
- The step's `job_id` couldn't be read back with the Pivotly Jobs connector's get-by-id (`Job not found`, 2026-10-26/28): read the result from this step's output.

## Errors

- None known.
