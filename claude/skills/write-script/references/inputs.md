# Inputs: `declare_param` (doc §3)

Read this when a script takes parameters, or when a run fails with a `declare_param` error (`param_inputs not available`, `Type mismatch`, `not found`). It covers the call, the nine types and how values are converted, every error, and how each kind of start sends the values.

## The call

```python
from pivotly import declare_param, TEXT, INTEGER, BOOLEAN

region = declare_param('region', TEXT)
limit = declare_param('limit', INTEGER)
dry_run = declare_param('dry_run', BOOLEAN)
```

`declare_param(name: str, data_type: str)` returns the value converted to the requested type. It is the only SDK function that reads the job's parameters. It:

1. checks `name` and `data_type`, then lower-cases and strips `data_type`;
2. reads `PARAM_INPUTS` (set by the Runner only when `param_inputs` is a **non-empty** list) and parses it as a JSON array;
3. takes the **first** entry whose `name` equals `name` exactly, case included;
4. compares that entry's `data_type`, lower-cased and stripped, with the requested type. `string` counts as `text`, and a **sent** `int` counts as `integer` (but see the rule below: always send `integer`);
5. converts `value` with the converter of the **requested** type.

A script that takes no parameters must not call `declare_param`: with no `param_inputs` at all, every call raises.

## The matching rule

The `data_type` the payload sends for a parameter must match the type the script passes to `declare_param`:

- `string` and `text` match each other;
- **always send `integer`, never `int`.** `declare_param` never accepts `int` as the requested type. As a sent type it passes only in the starts that don't check the types (`test_run`, an event rule, a report); `run`, a workflow's Pivotly Script step and a schedule refuse it with 400. So a payload with `int` passes its test run and then fails in the real one;
- every other pair must be identical. In particular `float` and `number` are **different** types: a parameter sent as `number` must be read with `NUMBER`, and one sent as `float` with `FLOAT`;
- `file_storage_location` has the same problem: it works in a test run, and `run` and schedules refuse it (see below).

When you write the script, also write down the exact `param_inputs` the caller must send, with each `data_type`.

## Types and conversion

Each type has a constant in `pivotly` whose value is the type name.

| Constant | Value | Conversion | Inner error |
|---|---|---|---|
| `ARRAY` | `'array'` | must already be a list; returned as is | `Expected array, got <type>` |
| `OBJECT` | `'object'` | must already be a dict; returned as is | `Expected object, got <type>` |
| `TEXT` | `'text'` | `None` becomes `''`; anything else `str(value)`. For a list or dict that is Python's text form, such as `{'a': 1}`, not JSON: declare those as `array` or `object` | none |
| `STRING` | `'string'` | same as `TEXT` | none |
| `INTEGER` | `'integer'` | `int(value)`; a bool is refused; `int('3.5')` fails; `int(3.9)` gives `3` | `Cannot convert boolean to integer`, or Python's `int()` message |
| `FLOAT` | `'float'` | `float(value)`; a bool is refused | `Cannot convert boolean to float`, or Python's `float()` message |
| `NUMBER` | `'number'` | a bool is refused; int or float returned as is; otherwise `int(value)` when `str(value)` has no `.`, else `float(value)` | `Boolean is not a number`, or Python's message |
| `BOOLEAN` | `'boolean'` | a bool as is; a string is lower-cased and stripped: `true`, `1`, `yes`, `on` give `True`; `false`, `0`, `no`, `off`, `''` give `False`; any other non-string gives `bool(value)` | `Cannot convert '<value>' to boolean` for any other string |
| `FILE_STORAGE_LOCATION` | `'file_storage_location'` | not `None`; `str(value).strip()`, not empty; a storage-location slug | `file_storage_location value is required, got None`, `file_storage_location value is empty` |

Every conversion error is `TypeError: Cannot convert parameter '<name>' to <data_type>: <inner message>`, with the type you asked for.

## Errors

| Exception and message | Cause | Fix |
|---|---|---|
| `ValueError: Parameter name must be a non-empty string` | empty or non-string `name` | pass the name |
| `ValueError: Data type must be a non-empty string` | empty or non-string `data_type` | pass a constant |
| `ValueError: Invalid data type '<t>'. Must be one of: <list>` | unknown type such as `int` or `list` passed to `declare_param` | use a constant from the table (the list order in the message isn't fixed) |
| `RuntimeError: param_inputs not available. Ensure job parameters include 'param_inputs' array.` | the run sent no `param_inputs`, or an empty list | send at least one parameter, or don't call `declare_param` in a script that takes none; for optional parameters, see below |
| `RuntimeError: Failed to parse PARAM_INPUTS: <error>` / `RuntimeError: PARAM_INPUTS should be array, got <type>` | the variable wasn't written by the Runner | run the script through the Runner |
| `ValueError: Parameter '<name>' not found. Available: <names or none>` | no entry has that exact name | fix the name in the script or in the caller's `param_inputs` |
| `ValueError: Parameter '<name>' has no data_type in param_inputs` | the entry's `data_type` is missing or empty | give every entry a `data_type` |
| `AttributeError: 'NoneType' object has no attribute 'lower'`, or the same for another type | the entry's `data_type` is `null`, a number or anything else that isn't text. Only a start that doesn't check the types lets this through | send `data_type` as text |
| `ValueError: Type mismatch for '<name>': expected '<requested>', got '<declared>'` | the sent type differs from the requested one (`string` shows as `text`) | read it with the sent type, or change the payload |
| `ValueError: Parameter '<name>' has no 'value' in param_inputs` | no `value` key | send a `value`, even `null` or `""` |
| `TypeError: Cannot convert parameter '<name>' to <type>: <inner>` | the value can't be converted | send a value of the right shape |

## Where `param_inputs` comes from

Each entry is `{name, value, data_type, description?}`.

| Start | Where the array goes |
|---|---|
| `config-item_script` `run` | `param_inputs` array in the body |
| `config-item_script` `test_run` | `parameters.param_inputs` (the `parameters` object is passed through unchecked) |
| a schedule | `parameters.param_inputs` (plus `parameters.max_retries`) |
| a workflow's Pivotly Script step | the step's parameters, sent as `param_inputs` to the `run` route |
| an event rule whose action starts a script | the rule's own `action.input.parameters.param_inputs`. **The event itself is not handed to the script;** with no list in the rule, every `declare_param` call fails |
| a report with a script data source | the parameters the report resolves for that source; `declare_param` works only when they hold a `param_inputs` list |

For `run`, a workflow's Pivotly Script step and schedules, the backend checks each entry before the script starts: `name` at least 1 character (else `Parameter name is required`), `value` any JSON, `data_type` one of `array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean`, all lower case or all upper case, `description` at most 500 characters; other keys are dropped. Any other `data_type` is a 400, for example `int`, `Integer` or `file_storage_location`. `test_run`, event rules and reports don't check; `declare_param` decides there. So write the payload to pass the strict check, always.

A `file_storage_location` therefore arrives only through `test_run`, an event rule or a report. How `run`, a workflow step or a schedule should send one is an open question (gap): until it's answered, read a storage location as `TEXT` in scripts meant for those.

Example `run` payload:

```json
{
  "param_inputs": [
    {"name": "region", "value": "emea", "data_type": "text"},
    {"name": "limit", "value": 500, "data_type": "integer"},
    {"name": "dry_run", "value": "yes", "data_type": "boolean"}
  ]
}
```

Example `test_run` `parameters`:

```json
{
  "param_inputs": [
    {"name": "region", "value": "emea", "data_type": "text"},
    {"name": "target", "value": "fsl-local", "data_type": "file_storage_location"}
  ]
}
```

The Runner adds `job_id` to the job's parameters, but no SDK function exposes it to the script.

## Optional parameters

`declare_param` takes no default. It raises `RuntimeError` when the run has no parameters at all, and `ValueError` when only this one is missing. A wrong type is a `ValueError` too, so test the text:

```python
from pivotly import declare_param, INTEGER

try:
    limit = declare_param('limit', INTEGER)
except (RuntimeError, ValueError) as err:
    if 'not available' not in str(err) and 'not found' not in str(err):
        raise   # sent, but with another type or without a value
    limit = 100
```

Say in the hand-over which parameters are optional, and what their default is.
