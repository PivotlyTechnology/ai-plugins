# Data mapping

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Every `${…}` in the plan has a source, a place in graph order and a mark in the plan's Data flow table (P8).

## Expression rules

P6; the platform resolves expressions only at run time (§6.7), so these rules come from dev.

| Rule | Write | Never |
|---|---|---|
| Python semantics | `${len(find-deals.results) > 0}`, `${not check}` | a JavaScript ternary `a ? b : c` |
| A step's output | `${<id>.field}` | a `.data.` level |
| A list element | `${<id>.results[0]}` | a `.0` index |
| Unknown names and missing keys | check every name: they resolve to empty, with no error | an unchecked name |
| A text output (an `http` step's page) | read whole, `${<id>}` | a field of it (`${<id>.body}` fails the step with `expression_error`) |
| Loop values | `${item}`, `${index}` inside a loop only | outside a loop |
| Trigger data | `${trigger_data.<key>}` only with a trigger that carries data | with a schedule |
| An `http` request step | its output is the response body itself: a JSON body's fields are `${<id>.field}`, a text body is `${<id>}` | a `data` wrapper |

Seen on dev (P15), rechecked 2026-11-17 unless marked:
- Python semantics (`'a' if x else 'b'`, `str()`, `len()`, `+` on strings); never a JavaScript ternary `a ? b : c` (a syntax error; in a `compose` step it ends the run).
- Always `${<id>.field}`, never `.data.` (empty on a `variable` step; an `http` request step's output is the body itself); `${<id>.field}` also works inside a larger expression: `${'c=' + <id>.field}`, `${len(<id>.list)}`.
- Indexes: `[0]`, not `.0`. `${<id>.list[0]}` works; `.0` resolves to empty. `${var.<name>}` and `${steps['<id>']['field']}` work.
- An unknown name or a missing key resolves to empty with no error, but a field read on a text output (`.body` on an `http` step's page) fails the step with `expression_error`: read a text output whole, as `${<id>}` (2026-11-18).
- `${trigger_data}` is `{}` on a run without input (P22).

Not rechecked (2026-10-26):
- `.toUpperCase()` works and `sum()` doesn't; `'n=' + 3` fails without `str()`; `@{…}` is accepted; quoted `true` / `false` become `True` / `False`.
- A `${…}` expression that gives an empty list came back as `None` where a `foreach` read it as its `items` (manage-workflow's built-ins card).

Not in general: a Code Script step's input that is one `${…}` keeps its type, `[]` and `{}` included, and a missing path arrives as `None` (dev, 2026-11-26; P15, P25).

## Where values come from

P8 item 5, §6.7:

| Source | How a step reads it | Notes |
|---|---|---|
| Webhook run | `${trigger_data.body.<key>}`; also `query`, `headers`, `path_segments` | trigger data is `{ method, content_type, headers, body, query, path, path_segments, timestamp, auth_context }`; signature and credential headers are removed (§6.7). Its `query` holds only `version`, `timeoutMs` and `crc_token`: other query parameters of a delivery don't reach the run (§14) |
| Manual run | `${trigger_data.<key>}`, only when the run carries input | `run`'s `input`, minus the control keys `_meta`, `max_steps`, `run_as_id` (§6.7). The Portal's Run button carries none. When the live tool's `run` takes no `input`, say so before the run card |
| Schedule run, retry, no input | none | a schedule run has no trigger data (§6.7); a retry gets the original run's trigger data; a run without input sees `${trigger_data}` as `{}` (P15); a workflow called by another workflow's Run Workflow step gets that step's input as its trigger data, the same way (P22) |
| An upstream step | `${<id>.<path>}` | the path from its connector card's output shape, the catalog's `output_schema` (`get_operation`, §10.5) or a step test's output |
| A built-in step | as manage-workflow's built-ins card says | — |
| A Code Script step | `${<id>.<key>}` for a key in its Publishes, `${<id>}` for all of it | its `result` is always an object (P14 items 1–2); below |
| A loop | `${item}`, `${index}` | inside the loop's `actions` only |
| Variables | `${var.<name>}` | a `variable` step's id stands for `var` (the built-ins card); `cfg_data.variables` is copied into each run when it starts (§6.8.1); in a Test Input, variables go under `var` |

**Pivotly data and ingest steps** (strict, P8 item 6, P24): a Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` map the record's own fields only. Never `_expands` or `_parameters`, in `config` or `configs`, nested steps included, and never a `${…}` expression meant to produce them; each related record gets its own step. The tool checks the same fields. A request to write as another user or to skip rule sets is refused, as manage-workflow's rule for Pivotly data steps says.

**Code Script steps** (P14, P25): each input in its Inputs ← source is typed: a literal, or exactly one `${…}`, which keeps its type. A secret comes in only as an input, `${secret:<slug>}`. Later steps read the keys its Publishes lists. A missing path arrives as `None`, with no error, so each script checks the inputs it needs.

## With step tests

P8 item 1, in W6:
1. Test in graph order, nested steps after their parent, so each upstream output exists before its readers are tested.
2. Send the step's Test Input as `payload` (`workflow.md` §10.15): `trigger_data` (the intake sample), each upstream step's output under its id, `item` and `index` inside a loop, `var` for variables; and `timeout_s`, 20 at most (the MCP server waits 30 s for each call; `portal_unreachable` after about 30 s means "the step test didn't answer in time; nothing was saved"; it counts as a round, and the step is never tested again unasked).
3. `data.result` `"failed"` at HTTP 200 means the step failed: read `data.error` (`message`, `code`, `detail.body`).
4. After a pass, keep the output only for the next tests; put an excerpt of at most 200 characters in the plan, with nothing that looks like a credential; mark every `${…}` that reads it "step test <date>".
5. Compare `config_resolved` with the `config` sent: a value that came out empty is a mapping mistake (P6), and so is an `expression_error` on a field of a text output. Name it against its data-flow row, fix it (W7), test again. A loop's `item` that comes out empty may be the test, not the mapping: say so, and leave it to the full run.
6. A Code Script step's answer: its printed text is in `attempts[0].meta`; `config_resolved` holds the whole script and the resolved inputs, so the plan copies neither.
7. An upstream step that writes or sends and wasn't run gets a sample output (its card's output shape, or from the user), marked "mocked".
8. A step tested alone runs without its edges, On error, Retries or loop: control flow shows only in a full run.

## Without step tests

P8 item 2, at W3:
- an output path that matches its card's output shape is "card shape", or "card shape (unverified)" when the card marks it not verified on dev;
- a catalog-only connector's outputs are "catalog only (unchecked)";
- a Code Script step's outputs are "script contract" when its script assigns that key in `result` (P14), and a mapping mistake when it doesn't;
- built-in steps' outputs come from manage-workflow's built-ins card;
- trigger data is checked against the trigger kind (P8 item 5).

## The marks

The plan's Data flow "Checked by" column: every row one (P8, F3).

| Mark | When |
|---|---|
| `step test <date>` | the path was read from a passed step test's output (W6) |
| `Portal test <date>` | the user pasted a Portal step test's output back (P8 item 3) |
| `mocked` | the upstream step writes or sends and wasn't run; a sample stands in (P8 item 1) |
| `card shape` | the path matches its connector card's output shape (P8 item 2) |
| `card shape (unverified)` | it matches, but the card marks that shape not verified on dev; it stays so until a test confirms it (P7) |
| `catalog only (unchecked)` | the connector has no card; one cheap read is recommended as a step test (P7, P8 item 4) |
| `script contract` | a key a Code Script step's own script assigns in its `result`, confirmed at W3 (P14); a key it doesn't assign is a mapping mistake |

A later test replaces a mark. A passed step test stays valid until that step, or an output path it reads, changes (F5); then W3 checks the path again.
