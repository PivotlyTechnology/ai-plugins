# Code Script (`code_script`)

Runs Python written in the step itself: the step's `inputs` go in, and the script's `result` becomes the step's output. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | none: the step has no connection field and signs in to nothing |
| Live status | `run` verified on dev 2026-11-26: a three-step chain, a middle-step failure, a result that isn't JSON, a 10 s timeout, a run past the HTTP wait. Step tests (`test_step`) verified 2026-11-27. Not tried: the 60 s default timeout, going over the memory cap, package installation |
| Checked against | Core `843e8d9` (2026-11-26), checked 2026-11-26 |

## Inputs and outputs

- **`run`:** `script` (required) holds the Python, `inputs` (optional) an object of named values, and `timeout_s` / `memory_mb` (optional) the limits. All four sit directly in `config` (`config.script`, `config.inputs`, …).
- **In the script:** `inputs` is a dict of the resolved values; assign the output to `result`. Nothing else is given: no ready Pivotly API client, no environment variables to rely on, no imports of other saved scripts.
- **Types are kept** (dev, 2026-11-26): an input that is exactly one `${…}` arrives with its JSON type: an object as `dict`, a list as `list` (an empty one as `[]`), an empty object as `{}`, numbers as `int` / `float`, `true` as `True`, null as `None`. A JSON literal in `inputs` keeps its type too. Text around a `${…}` (`"id=${a.id}"`) makes a string. `${<id>}` hands over a step's whole output.
- **A missing path is `None`, with no error** (`${a.no_such_key}`; `${trigger_data.<key>}` on a run without it). The script checks each input it needs: `if inputs.get("rows") is None: raise ValueError("rows is missing")`.
- **Output:** `result`, read downstream as `${<id>.<key>}`, or whole as `${<id>}`. It must be JSON-serializable. Give an object at every hand-off (`{"rows": [...], "count": 3}`): the catalog's output schema is an object.
- **Logs:** what the script prints goes to the step's log, never to its output. In `get_run`, a step's output is `result_data.output` and its log `result_data.logs` (`stdout`, `stderr`; no `logs` when nothing was printed). A step test has no `logs`: its printed text is in `attempts[0].meta.stdout` / `stderr` (dev, 2026-11-27).
- **Limits:** `timeout_s` is enforced: a step with `timeout_s: 10` was stopped at 10.04 s (dev, 2026-11-26). The default is 60 s (the platform's spec; not seen on dev). `memory_mb` caps the script's memory (its address space): 256 MiB by default, and `memory_mb: 128` gave 128 MiB (dev, 2026-11-26).
- **Secrets:** only through an input, as `"token": "${secret:<slug>}"`; never from an environment variable.
- **Packages:** prefer the standard library. The platform installs a missing package named by a plain `import`, slowly on a cold run (the platform's spec; not seen on dev).

## Traps

- ⚠️ On a timeout the step keeps no log at all, not even what it printed before (dev, 2026-11-26). Raise `timeout_s`, or split the work into steps.
- ⚠️ Runs record no error code and no "retryable" flag for these failures, only `error_message` (dev, 2026-11-26). A Python error, a result that isn't JSON and a timeout are the script's own and fail the same way every time, so a retry can't help: the fix to the script goes through build-workflow.
- `.data.` also resolves on a Code Script output (dev, 2026-11-26). Write `${<id>.field}` all the same, as for every step.
- In `get_run` and `get_run_logs`, a Code Script step has `step_name: null` and `connector_type: "action"`: take its name and connector from the run's `snapshot`.
- `test_step` answers like the run (`result: "success"`, the script's `result` as `output`; dev, 2026-11-27), but its `config_resolved` and `attempts[0].request.values` hold the whole script and every resolved input: never show them raw. Its own `timeout_s` (greater than 0, at most 300; default 60) limits the step test, not the step's `config.timeout_s`; send 20 at most, because the MCP server waits 30 s.
- A successor runs only when its `runAfter` names this step; the order in `steps[]` decides nothing.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `<ExceptionName>: <message>` (`ValueError: …`) | The script raised. The traceback is in `stderr` | Fix the script |
| `the script's 'result' is not JSON-serializable, so it cannot be the step's output: …` | `result` holds a set, a date or another value that isn't JSON | Convert it to lists, text and numbers |
| `the script ran longer than <n>s and was stopped` | `timeout_s` (or the default, 60 s per the platform's spec, unverified) ran out | Raise `timeout_s`, or split the work |
