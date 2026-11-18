# Pivotly Workflow (`pivotly_workflow`)

Starts a run of another workflow, reads a run's status, or retries a run. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection. The called run acts as the calling run's Run As account, else the called workflow's default Run As account, else the calling run's initiator (API contract) |
| Live status | `run_workflow` and `get_run_status` verified on dev 2026-10-26/28; `retry_run` catalog only; run input through this step not checked (the 2026-11-17 recheck skipped it) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`run_workflow`:** `workflowSlug`; `input {}`; `waitForCompletion` (default `true`); `timeoutMs` (1,000–180,000; default 60,000). The called run reads its input as `${trigger_data.<key>}` (API contract).
- **`run_workflow` output:** `{ execution_id, status, result, message }`. When the called run is still going at `timeoutMs`, `status` is `running` and there's no `result` (API contract): read it later with `get_run_status`.
- **`get_run_status`:** `workflowSlug`, `executionId` (e.g. `${<id>.execution_id}`). Output: the run record, with its `snapshot`.
- **`retry_run`:** `workflowSlug`, `executionId`. It calls the same retry route as the MCP tool, which runs the workflow's current publication, not the failed run's (2026-11-17).

## Traps

- The called workflow runs its current publication; without one, the call is refused (`NOT_PUBLISHED`).
- Nesting is capped at 5 runs by default (platform setting `workflow.max_call_depth`), and a workflow already in the chain, itself included, can't be called again (API contract).
- At most 3 runs of one workflow may be waiting or running at once; a 4th call is refused, not queued (API contract, default setting).
- A workflow whose triggers are all schedules isn't run: the call arms its schedules instead (API contract).
- The depth, cycle and concurrency refusals come back as HTTP 200, with status 422 or 429 inside the answer (API contract). How the step reports them wasn't seen on dev: check `${<id>.result}` before relying on the call.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `Recursion depth <N> exceeded.` (`RECURSION_DEPTH_EXCEEDED`) | The call chain already holds `<N>` runs (default 5). API contract; not seen on dev | Flatten the chain |
| `Workflow '<slug>' is already in the active call chain.` (`SELF_OR_CYCLIC_CALL`) | The workflow calls itself, directly or through others. API contract; not seen on dev | Remove the cycle |
