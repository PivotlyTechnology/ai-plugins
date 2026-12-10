# Data mapping

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Every `${…}` in the plan has a source, a place in graph order and a mark in the plan's Data flow table (P8).

## Expression rules

P6:

| Rule | Write | Never |
| --- | --- | --- |
| Python semantics | `${len(find-deals.results) > 0}`, `${not check}`, `'a' if x else 'b'` | a JavaScript ternary `a ? b : c` |
| A step's output | `${<id>.field}` | a `.data.` level |
| A list element | `${<id>.results[0]}` | a `.0` index |
| Unknown names and missing keys | names checked against the step ids | trusting them: they resolve to empty, with no error |
| A text output (an `http` step's page) | the whole output, `${<id>}` | a field of it (`${<id>.body}`): the step fails with `expression_error` |
| Loop values | `${item}`, `${index}` inside the loop | either outside a loop |
| Trigger data | `${trigger_data.<key>}` only with a trigger that carries data | with a schedule |
| An `http` request step | its output is the response body itself | a `data` wrapper |

Seen on dev (P15). An item still dated 2026-10-26 wasn't rechecked: recheck it before relying on it.
- Rechecked 2026-11-17 unless marked: Python semantics (`'a' if x else 'b'`, `str()`, `len()`, `+` on strings); never a JavaScript ternary `a ? b : c` (a syntax error; in a `compose` step it ends the run); always `${<id>.field}`, never `.data.` (empty on a `variable` step, whose id the engine reads as `var`; elsewhere at most an alias); `${<id>.field}` also works inside a larger expression (`${'c=' + <id>.field}`, `${len(<id>.list)}`); an `http` request step's output is the body itself, with no `data` wrapper: a JSON body's fields are `${<id>.field}`, a text body is `${<id>}`; indexes `[0]`, never `.0` (`.0` resolves to empty); `${var.<name>}` and `${steps['<id>']['field']}` work.
- An unknown name or a missing key resolves to empty with no error, but a field read on a text output (`.body` on an `http` step's page) fails the step with `expression_error`: read a text output whole, as `${<id>}` (2026-11-18).
- Not rechecked (2026-10-26): `.toUpperCase()` works and `sum()` doesn't; `'n=' + 3` fails without `str()`; `@{…}` is accepted; quoted `true` / `false` become `True` / `False`; a `${…}` that resolves to `None` (a missing key or path) fails as a `foreach`'s `items`, while a step output that is `[]` runs 0 times (2026-12-04).
- Not in general: a Code Script step's input that is one `${…}` keeps its type, `[]` and `{}` included, and a missing path arrives as `None` (dev, 2026-11-26; P25).

## Where values come from

P8 item 5:

| Source | How a step reads it | Notes |
| --- | --- | --- |
| Webhook run | `${trigger_data.body.<key>}`; also `query`, `headers`, `path_segments` | trigger data `{ method, content_type, headers, body, query, path, path_segments, timestamp, auth_context }`; signature and credential headers removed. `query` holds only `version` and `timeoutMs` (as numbers), `crc_token`, `hub.mode`, `hub.challenge` and `hub.verify_token`, when sent: other query parameters don't reach the run (§6.7) |
| Manual run | `${trigger_data.<key>}` | only when the run carries input: `run`'s `input`, minus `_meta`, `max_steps`, `run_as_id` (§6.7). The Portal's Run button carries none. When the live tool's `run` takes no `input`, say so before the run card |
| Schedule run, retry, no input | — | a schedule run has no trigger data (§6.7); a retry gets the original run's; a run without input sees `${trigger_data}` as `{}` (P15); a workflow called by another workflow's Run Workflow step gets that step's input as its trigger data (P22) |
| An upstream step | `${<id>.<path>}` | the path from its connector card's output shape, the catalog's `output_schema` (`get_operation`, §10.5) or a step test's output |
| A built-in step | as manage-workflow's built-ins card says | — |
| A Code Script step | `${<id>.<key>}` for a key in its Publishes, `${<id>}` for all of it | below |
| A loop | `${item}`, `${index}` | inside the loop's `actions` only |
| Variables | `${var.<name>}` | a `variable` step's id stands for `var` (the built-ins card); `cfg_data.variables` is copied into each run when it starts (§6.8); in a Test Input, variables go under `var` |
| A global variable | `${env:<name>}` | only when the user names a non-secret global variable; never a guessed name, never a secret. It resolves only in a workflow run, for global, active variables, and only when the run's identity (its Run As account, else whoever starts it) holds `variable.view`: say so in the plan and the hand-off (P11). A secret's name is refused (400 `Variable "<name>" is a secret; use ${secret:<name>}`), an unknown one too (404) (§6.7). Whether a step test resolves one isn't known (⚠️): check such a step in the full run |

**Pivotly data and ingest steps** (P8 item 6, P24): a Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` map the record's own fields only. The plan never adds `_expands` or `_parameters`, in `config` or `configs`, nested steps included, never builds a `${…}` expression meant to produce them, and gives each related record its own step. The tool checks the same fields. A request to write as another user or to skip rule sets is refused, as manage-workflow's rule for Pivotly data steps says; "run it as" an account is P5's Run As.

**Code Script steps** (P14 items 1–2): each input in its Inputs ← source is typed: a literal, or exactly one `${…}`, which keeps its type. A secret comes in only as an input, `${secret:<slug>}`. Later steps read the keys its Publishes lists; its `result` is always an object. A missing path arrives as `None`, with no error, so each script checks the inputs it needs.

## With step tests

P8 item 1, in this order:
1. Test in graph order, nested steps after their parent, so each upstream output exists before its readers are tested.
2. Each test sends `timeout_s`, 20 at most: the MCP server waits 30 s for each call. `portal_unreachable` after about 30 s means "the step test didn't answer in time; nothing was saved"; a step that writes or sends may still have done so. It counts as a round: offer one new card only while the step has a round left, else its Portal test sheet entry; never test again unasked (`references/testing.md`).
3. Each test sends the step's Test Input as `payload`: `trigger_data` (the intake sample), each upstream step's output under its id, `item` and `index` inside a loop, `var` for variables (§6.3.1, `workflow.md` §10.16).
4. `data.result` `"failed"` means the step failed, although the call is HTTP 200: read `data.error` (`message`, `code`, `detail.body`).
5. After a pass: keep the output only for the next tests; put an excerpt of at most 200 characters in the plan, with nothing that looks like a credential; mark every `${…}` that reads it "step test <date>".
6. Compare `config_resolved` with the `config` sent: a value that came out empty is a mapping mistake (P6), and so is an `expression_error` on a field of a text output. Name it against its data-flow row, fix it (W7), and test again. A loop's `item` that comes out empty may be the test, not the mapping: say so, and leave it to the full run.
7. An upstream step that writes or sends and wasn't run gets a sample output (from its card's output shape, or from the user), marked "mocked".
8. A step tested alone runs without its edges, On error, Retries or loop: control flow shows only in a full run.
9. A Code Script step: its `config_resolved` holds its whole script and every resolved input, so the plan copies neither; an input that came out `null` is named against its data-flow row (P14 item 4).

## Without step tests

P8 item 2, the marks W3 gives:
- an output path that matches its card's output shape is "card shape", or "card shape (unverified)" when the card marks it not verified on dev;
- a catalog-only connector's outputs are "catalog only (unchecked)";
- a Code Script step's outputs are "script contract" when its script assigns that key in `result`, and a mapping mistake when it doesn't (P14);
- built-in steps' outputs come from manage-workflow's built-ins card;
- trigger data is checked against the trigger kind.

## The marks

The plan's Data flow "Checked by" column; every row has one (P8, F3):

| Mark | When |
| --- | --- |
| `step test <date>` | the path was read from a passed step test's output (W6) |
| `Portal test <date>` | the user pasted a Portal step test's output back (P8 item 3) |
| `mocked` | the upstream step writes or sends and wasn't run; a sample stands in (P8 item 1) |
| `card shape` | the path matches its connector card's output shape (P8 item 2) |
| `card shape (unverified)` | it matches, but the card marks that shape not verified on dev; it stays so until a test confirms it (P7) |
| `catalog only (unchecked)` | the connector has no card; one cheap read is recommended as a step test (P7, P8 item 4) |
| `script contract` | a key a Code Script step's own script assigns in its `result`, confirmed at W3 (P14); a key it doesn't assign is a mapping mistake |

A later test replaces a mark. A passed step test stays valid until that step, or an output path it reads, changes (F5); then W3 checks the path again.
