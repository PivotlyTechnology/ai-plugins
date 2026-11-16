# Inputs: `declare_param` and `param_inputs`

How a script reads the values a run is started with, the nine type constants, and the `param_inputs` payload to hand to the manage-script skill. Read it whenever a script takes parameters or fails in `declare_param` (§3).

## `declare_param`

```python
from pivotly import declare_param, TEXT

region = declare_param("region", TEXT)
```

**Signature:** `declare_param(name: str, data_type: str)`. Returns the run's value for `name`, converted to `data_type`. No REST call: it reads the `PARAM_INPUTS` environment variable on every call.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `name` | `str` | yes | Matched exactly, case-sensitive, against each entry's `name`. The first match wins. |
| `data_type` | `str` | yes | One of the nine constants below. Case and outer spaces are ignored. |

**Checks, in order** (the first that fails raises):

| # | Check | Error |
|---|---|---|
| 1 | `name` is a non-empty string | `ValueError: Parameter name must be a non-empty string` |
| 2 | `data_type` is a non-empty string | `ValueError: Data type must be a non-empty string` |
| 3 | `data_type` is one of the nine types | `ValueError: Invalid data type '<data_type>'. Must be one of: <list>` (list order varies) |
| 4 | `PARAM_INPUTS` is set | `RuntimeError: param_inputs not available. Ensure job parameters include 'param_inputs' array.` |
| 5 | it is valid JSON | `RuntimeError: Failed to parse PARAM_INPUTS: <detail>` |
| 6 | it is a JSON array | `RuntimeError: PARAM_INPUTS should be array, got <type>` |
| 7 | an entry has this `name` | `ValueError: Parameter '<name>' not found. Available: <names, or none>` |
| 8 | that entry has a `data_type` | `ValueError: Parameter '<name>' has no data_type in param_inputs` |
| 9 | the entry's type matches the requested one | `ValueError: Type mismatch for '<name>': expected '<requested>', got '<declared>'` |
| 10 | the entry has a `value` key | `ValueError: Parameter '<name>' has no 'value' in param_inputs` |
| 11 | the value converts | `TypeError: Cannot convert parameter '<name>' to <data_type>: <reason>` |

An entry whose `data_type` is not a string fails with a Python `AttributeError` before check 9.

## The type-matching rule

The `data_type` the payload sends for a parameter must match the type the script passes to `declare_param`:

1. Both sides are lowercased and stripped.
2. Two aliases apply on both sides: `string` = `text`, and `int` = `integer`.
3. Nothing else is aliased. A param sent as `number` must be read as `NUMBER`, not `INTEGER` or `FLOAT`; one sent as `float` must be read as `FLOAT`.
4. The error shows the aliased names: reading a `string` param as `INTEGER` gives `expected 'integer', got 'text'`.

So when you write the script and its payload together, use the same type on both sides: `declare_param("days", INTEGER)` ↔ `{"name": "days", "data_type": "integer", ...}`.

## Type constants and conversion

All nine are plain strings exported by `pivotly`. Conversion follows the type you request.

| Constant | Value | Returns | Conversion | `TypeError` reasons |
|---|---|---|---|---|
| `ARRAY` | `'array'` | `list` | The value must already be a JSON array. | `Expected array, got <type>` |
| `OBJECT` | `'object'` | `dict` | The value must already be a JSON object. | `Expected object, got <type>` |
| `TEXT` | `'text'` | `str` | `None` → `''`; anything else through `str()` (an object becomes its Python repr, not JSON). | none |
| `STRING` | `'string'` | `str` | Same as `TEXT`. | none |
| `INTEGER` | `'integer'` | `int` | `int(value)`: a float is cut (`3.9` → `3`); a string must be a whole number (`"7"`, not `"7.5"`); booleans refused. | `Cannot convert boolean to integer`, or Python's `int()` message |
| `FLOAT` | `'float'` | `float` | `float(value)`; booleans refused. | `Cannot convert boolean to float`, or Python's `float()` message |
| `NUMBER` | `'number'` | `int` or `float` | An `int` or `float` as is; a string with `.` through `float()`, otherwise `int()` (`"1e5"` fails); booleans refused. | `Boolean is not a number`, or Python's message |
| `BOOLEAN` | `'boolean'` | `bool` | A `bool` as is; strings `true`, `1`, `yes`, `on` / `false`, `0`, `no`, `off`, `''` (case-insensitive, stripped); anything else through `bool()`. | `Cannot convert '<value>' to boolean` |
| `FILE_STORAGE_LOCATION` | `'file_storage_location'` | `str` | Stringified and stripped; a storage location slug such as `fsl-local`. | `file_storage_location value is required, got None`, `file_storage_location value is empty` |

## Optional parameters

`declare_param` has no default. Catch its errors:

```python
from pivotly import declare_param, INTEGER

try:
    days = declare_param("days", INTEGER)
except (RuntimeError, ValueError):
    days = 7
```

`RuntimeError` covers a run with no params at all (check 4); `ValueError` a missing param (check 7). A wrong value still fails with `TypeError` (check 11), which is what you want.

## The `param_inputs` payload

The script never builds this; the run does. When you hand a script to the manage-script skill, hand over the payload too.

**For the `run` operation (and schedules):** a `param_inputs` list. Each item:

- `name`: a string of at least 1 character;
- `value`: any JSON value;
- `data_type`: `array`, `object`, `text`, `string`, `integer`, `float`, `number` or `boolean`, lower or UPPER case;
- `description`: optional, at most 500 characters.

```json
{
  "param_inputs": [
    { "name": "region", "data_type": "text", "value": "emea" },
    { "name": "days", "data_type": "integer", "value": 7 }
  ]
}
```

**For the `test_run` operation:** the list goes inside `parameters`, which is a free JSON object:

```json
{
  "parameters": {
    "param_inputs": [
      { "name": "region", "data_type": "text", "value": "emea" }
    ]
  }
}
```

**Consequences:**

- A run with no `param_inputs`, or an empty list, leaves `PARAM_INPUTS` unset: every `declare_param` raises the check-4 `RuntimeError`.
- `file_storage_location` and `int` are refused by `run` and schedules. Such params can only arrive through `test_run`. Prefer `text` / `integer` in scripts that will be run or scheduled (open question whether this is intended).
- UPPER-case types from `run` are fine; `declare_param` lowercases them.
- `test_run` does not check the items. A missing `value` or `data_type` shows up only when the script calls `declare_param` (checks 8 and 10).
- The script cannot read any other job parameter: `JOB_PARAMS` is set but no SDK function reads it, and `os` is blocked.
