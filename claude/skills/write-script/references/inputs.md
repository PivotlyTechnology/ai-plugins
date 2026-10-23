How a script reads its parameters with `declare_param` and what payload a run must send (§3); read it whenever a script takes inputs or fails with a `declare_param` message.

# Inputs

## Where the values come from

`declare_param` reads `PARAM_INPUTS`, which the Runner sets from the run's `parameters["param_inputs"]` only when that is a **non-empty list**. Any other parameter key reaches only `JOB_PARAMS`, which a script cannot read.

| Started with (`config-item_script`) | Send | Notes |
| --- | --- | --- |
| `run` (published script) | `param_inputs`: `[{"name", "data_type", "value", "description"?}]` | The backend accepts `data_type` only as `array`, `object`, `text`, `string`, `integer`, `float`, `number` or `boolean` (lower or upper case). `file_storage_location` is refused (400). |
| `test_run` (code sent with the call) | `parameters`: `{"param_inputs": [{"name", "data_type", "value"}]}` | `parameters` is passed unchanged and not validated, so this is the only way to supply a `file_storage_location` parameter. |

No `param_inputs`, or an empty list, means every `declare_param` call fails with `param_inputs not available. ...`. A script with no inputs should not call `declare_param`.

## `declare_param`

```text
declare_param(name: str, data_type: str) -> list | dict | str | int | float | bool
```

Import it and the type constants from `pivotly`. Checks run in this order and stop at the first failure:

| Check | Raises |
| --- | --- |
| `name` is a non-empty string | `ValueError("Parameter name must be a non-empty string")` |
| `data_type` is a non-empty string | `ValueError("Data type must be a non-empty string")` |
| `data_type` (lower-cased, stripped) is one of `array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean`, `file_storage_location` | `ValueError("Invalid data type '<t>'. Must be one of: <list>")` (list order varies) |
| `PARAM_INPUTS` exists | `RuntimeError("param_inputs not available. Ensure job parameters include 'param_inputs' array.")` |
| it is valid JSON | `RuntimeError("Failed to parse PARAM_INPUTS: <detail>")` |
| it is a list | `RuntimeError("PARAM_INPUTS should be array, got <type>")` |
| an item has `"name"` equal to `name` (case-sensitive; first match wins) | `ValueError("Parameter '<name>' not found. Available: <names, or none>")` |
| that item has a non-empty `data_type` | `ValueError("Parameter '<name>' has no data_type in param_inputs")` |
| the item's `data_type` matches the requested one | `ValueError("Type mismatch for '<name>': expected '<requested>', got '<declared>'")` |
| the item has a `value` key | `ValueError("Parameter '<name>' has no 'value' in param_inputs")` |
| the value converts (below) | `TypeError("Cannot convert parameter '<name>' to <data_type>: <detail>")` |

A `data_type` in the item that is not a string (for example `null`) raises `AttributeError`.

## The matching rule

The payload's `data_type` and the type passed to `declare_param` must match after both are lower-cased and stripped, with two aliases:

- `string` is treated as `text` on both sides, so `declare_param("x", "string")` matches a payload `TEXT`.
- `int` is treated as `integer` on the **payload** side only; `declare_param("x", "int")` is invalid.

Everything else must be the same word: payload `number` does not match `declare_param(..., INTEGER)`, and payload `float` does not match `NUMBER`. When writing a script, propose the payload alongside it with the same type for every parameter.

## Type constants and conversions

The conversion follows the type requested in `declare_param`.

| Constant | Value | What `value` becomes | Conversion failures (`<detail>`) |
| --- | --- | --- | --- |
| `ARRAY` | `"array"` | Must already be a JSON array → `list` | `Expected array, got <type>` |
| `OBJECT` | `"object"` | Must already be a JSON object → `dict` | `Expected object, got <type>` |
| `TEXT` | `"text"` | `null` → `""`; else `str(value)` | none |
| `STRING` | `"string"` | Same as `TEXT` | none |
| `INTEGER` | `"integer"` | `int(value)`: `3.9` → `3`, `"42"` → `42` | a boolean: `Cannot convert boolean to integer`; `"3.5"`, `"abc"`, `null` fail in `int()` |
| `FLOAT` | `"float"` | `float(value)` | a boolean: `Cannot convert boolean to float`; non-numeric text or `null` |
| `NUMBER` | `"number"` | int or float kept; text without `.` → `int`, with `.` → `float` | a boolean: `Boolean is not a number`; non-numeric text |
| `BOOLEAN` | `"boolean"` | boolean kept; text `true`, `1`, `yes`, `on` → `True`; `false`, `0`, `no`, `off`, `""` → `False` (case-insensitive, stripped); any other non-text value → `bool(value)` | other text: `Cannot convert '<value>' to boolean` |
| `FILE_STORAGE_LOCATION` | `"file_storage_location"` | `str(value).strip()`: a file storage location slug | `null`: `file_storage_location value is required, got None`; blank: `file_storage_location value is empty` |

## Example

Payload for `run`: `[{"name": "region", "data_type": "text", "value": "emea"}, {"name": "limit", "data_type": "integer", "value": 50}]`. For `test_run`, wrap the same list as `{"param_inputs": [...]}`.

```python
import json
from pivotly import declare_param, TEXT, INTEGER

region = declare_param("region", TEXT)
limit = declare_param("limit", INTEGER)
print(json.dumps({"region": region, "limit": limit}))
```

To make an input optional, the SDK offers no default argument: catch the `ValueError` for a missing name only when the user wants that behaviour, and say so in the code.
