# Inputs

How a script reads its parameters with `declare_param`, the type constants and conversions, and what the run must send (§3); read it whenever a script takes a parameter or fails with a `declare_param` message.

## Where the inputs come from

`declare_param` reads `PARAM_INPUTS`, which the Runner sets from the run's `parameters["param_inputs"]` only when that is a **non-empty list**. A script has no other way to read inputs.

| Started with | What is sent | What the script sees |
| --- | --- | --- |
| `config-item_script` `run` | `param_inputs: [{ "name", "data_type", "value", "description"? }]` | job parameters `{ "param_inputs": [...] }` |
| `config-item_script` `test_run` | `parameters: { "param_inputs": [{ "name", "data_type", "value" }] }` | `parameters` as sent (minus any top-level `secrets` key). Other keys reach only `JOB_PARAMS`, which a script cannot read. |

On `run`, the backend accepts `data_type` only as one of `array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean` (lower or upper case). **`file_storage_location` is refused on `run`** (400), so such a parameter can only be supplied through `test_run`.

Example `param_inputs` (show it this way in a confirmation):

```json
[
  {
    "name": "region",
    "data_type": "text",
    "value": "emea"
  },
  {
    "name": "limit",
    "data_type": "integer",
    "value": 50
  }
]
```

## `declare_param`

```text
declare_param(name: str, data_type: str) -> list | dict | str | int | float | bool
```

Import it with the constants: `from pivotly import declare_param, TEXT, INTEGER`. It checks in this order and raises at the first failure:

| Check | Raises |
| --- | --- |
| `name` is a non-empty string | `ValueError("Parameter name must be a non-empty string")` |
| `data_type` is a non-empty string | `ValueError("Data type must be a non-empty string")` |
| `data_type` (lower-cased, stripped) is a known type | `ValueError("Invalid data type '<t>'. Must be one of: <list>")` (list order varies) |
| `PARAM_INPUTS` is set (non-empty `param_inputs`) | `RuntimeError("param_inputs not available. Ensure job parameters include 'param_inputs' array.")` |
| it parses as JSON | `RuntimeError("Failed to parse PARAM_INPUTS: <detail>")` |
| it is a list | `RuntimeError("PARAM_INPUTS should be array, got <type>")` |
| an item has `"name" == name` (first match; case-sensitive) | `ValueError("Parameter '<name>' not found. Available: <names, or none>")` |
| the item has a `data_type` | `ValueError("Parameter '<name>' has no data_type in param_inputs")` |
| the item's `data_type` matches the requested one | `ValueError("Type mismatch for '<name>': expected '<requested>', got '<declared>'")` |
| the item has a `value` key | `ValueError("Parameter '<name>' has no 'value' in param_inputs")` |
| the value converts | `TypeError("Cannot convert parameter '<name>' to <data_type>: <detail>")` |

A non-string `data_type` in the item (e.g. `null`) raises `AttributeError`.

## Type matching

Both sides are lower-cased and stripped. Then `string` is treated as `text`, and `int` as `integer` — `int` only on the **sent** (declared) side; requesting `int` is invalid. So:

| Script requests | Sent `data_type` | Result |
| --- | --- | --- |
| `TEXT` or `STRING` | `text`, `TEXT`, `string`, `STRING` | match |
| `INTEGER` | `integer`, `INTEGER`, `int` | match |
| `INTEGER` | `number` or `float` | `Type mismatch` |
| `NUMBER` | `integer` | `Type mismatch` (no widening) |

Keep the two sides identical when you write both the code and the payload.

## Constants and conversions

The converter is chosen by the **requested** type.

| Constant | Value | Conversion | Conversion `<detail>` on failure |
| --- | --- | --- | --- |
| `ARRAY` | `"array"` | must already be a JSON array → `list` | `Expected array, got <type>` |
| `OBJECT` | `"object"` | must already be a JSON object → `dict` | `Expected object, got <type>` |
| `TEXT` | `"text"` | `null` → `""`; else `str(value)` | none |
| `STRING` | `"string"` | as `text` | none |
| `INTEGER` | `"integer"` | `int(value)`: `3.9` → `3`, `"42"` → `42` | boolean: `Cannot convert boolean to integer`; `"3.5"`, `"abc"`, `null` fail in `int()` |
| `FLOAT` | `"float"` | `float(value)` | boolean: `Cannot convert boolean to float`; non-numeric text or `null` fail |
| `NUMBER` | `"number"` | int or float as is; text without `.` → `int()`, with `.` → `float()` | boolean: `Boolean is not a number`; non-numeric text fails |
| `BOOLEAN` | `"boolean"` | boolean as is; text `true`/`1`/`yes`/`on` → `True`, `false`/`0`/`no`/`off`/`""` → `False` (case-insensitive, stripped); other non-text → `bool(value)` | other text: `Cannot convert '<value>' to boolean` |
| `FILE_STORAGE_LOCATION` | `"file_storage_location"` | `str(value).strip()`: a file storage location slug | `null`: `file_storage_location value is required, got None`; blank: `file_storage_location value is empty` |

## Example

Sent: `region` (`text`, `"emea"`) and `limit` (`integer`, `50`).

```python
import json
from pivotly import declare_param, TEXT, INTEGER

region = declare_param("region", TEXT)
limit = declare_param("limit", INTEGER)
print(json.dumps({"region": region, "limit": limit}))
```

## Tips

- The SDK has no optional parameter: a missing name raises `ValueError` (`Parameter '<name>' not found. ...`). If the user wants a default, that is an authoring choice: catch `ValueError` around that one `declare_param` call, re-raise when the message does not start with `Parameter '<name>' not found` (so a type mismatch still fails), and say so in the explanation. If `param_inputs` is empty, the `RuntimeError` above comes first.
- `declare_param` makes no network call and needs no token, so its position in the script does not matter for the 60-second window; read capabilities first anyway.
