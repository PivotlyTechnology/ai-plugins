# Built-in steps (`compose`, `logic`, `variable`)

Steps that compute a value (`compose`), branch and loop (`logic`), and keep run variables (`variable`). Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | none: the step has no connection field |
| Live status | verified on dev 2026-10-26/28 and rechecked 2026-11-17 (`compose` outputs and expressions, `variable` reads, `foreach`; `switch` still never routes) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`compose`:** `expression` is always text. Output is the value: `${…}` objects and lists keep their type, but text that looks like JSON or a number (`{"a": 1}`, `42`) stays text.
- **`variable` `initialize`:** `variables { name: value }` (objects and lists allowed) gives `{ name: value }`. Read a variable anywhere as `${var.name}` (nested: `${var.cfg['a']}`). A `variable` step's id stands for `var`, so `${<id>.name}` works too (2026-11-17).
- **`variable` `set` / `append_to_array` / `append_to_string`:** `field`, `value` (expressions allowed; lists and objects keep their type). `increment` / `decrement`: `field` only. All give `{ field: newValue }`.
- **`logic` `condition`:** `condition` (or `expression`) gives `{ result, branchStatus, expression }`. False is `false` (also as text), `0`, `""`, `None` and an unknown name. Branch statuses aren't enforced (2026-10-26): put each branch's steps inside the condition step (SKILL.md).
- **`logic` `do_while`:** `condition`, `maxIterations` (1–10,000; default 1,000) gives `{ results[] }`. It stops at `maxIterations` and still ends `success`.
- **`logic` `foreach`:** `items` is a step output (`${<id>}`), a literal list (`["a", "b"]`) or a `${…}` list; `maxIterations`. Gives `{ results[] }`. Inside, `${item}` and `${index}` are the innermost loop's.

## Traps

- ⚠️ `switch` never routes (rechecked 2026-11-17, also in the Portal's own shape), while a step test still reports `routing.taken`: use a chain of `condition` steps.
- ⚠️ `foreach` stops at `maxIterations` without a warning; only the summary's count shows the cut.
- ⚠️ `foreach` over a step output that is an empty list runs 0 times, but a `${…}` expression that gives an empty list fails (`resolved to NoneType None`). An object fails too.
- A failing step inside a `foreach` doesn't stop it: every iteration runs, the loop ends `error`, and a step gated "on success" after the loop still runs (2026-11-17). Don't gate on a loop's success.
- ⚠️ `increment` / `decrement` on a text variable silently replaces the text with `1`.
- ⚠️ An unknown name or a missing key resolves to empty with no error, but a field read on a text output fails the step with `expression_error` (2026-11-18, seen on an `http` step's page). A `compose` result that is text stays text, so read it whole, as `${<id>}`.
- These three take no On error or Retries. An expression error in a `compose` step ends the run, whatever its edges (2026-11-17).

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `'list' object has no attribute 'find'` | A `compose` `expression` holds a raw JSON list or object instead of text; it ends the run | Write it as one `${…}` expression, e.g. `${[{'a': 1}]}` |
