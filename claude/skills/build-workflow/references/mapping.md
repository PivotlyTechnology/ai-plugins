# Data mapping

`§` cites the Workflow API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Every `${…}` in the plan has a source, a place in graph order and a mark in the plan's Data flow table (P8).

## Expression rules

(P6, the rules manage-workflow states, rechecked on dev 2026-11-17. The doc leaves the expression syntax to the engine: §6.7, §14.)

| Rule | Write | Never |
|---|---|---|
| Python semantics | `${len(find-deals.results) > 0}`, `${not check}` | a JavaScript ternary |
| A step's output | `${<id>.field}` | a `.data.` level |
| A list element | `${<id>.results[0]}` | a `.0` index |
| Unknown names, missing keys | resolve to empty, **with no error**: check every name | — |
| A text output (for example an `http` step's page) | read it whole: `${<id>}` | a field read on it (`${<id>.body}`): the step fails with `expression_error` |
| Loop values | `${item}`, `${index}` only inside a loop | outside a loop |
| Trigger data | `${trigger_data.<key>}` only with a trigger that carries data (below) | with a schedule |
| An `http` request step | its output is the response body itself | — |

## Where values come from

(P8 item 5, §6.7.)

| Source | How a step reads it | Notes |
|---|---|---|
| Webhook run | `${trigger_data.body.<key>}`; also `query`, `headers`, `path_segments` | the trigger data is `{ method, content_type, headers, body, query, path, path_segments, timestamp, auth_context }`; signature and credential headers are removed from it (§6.5.2, §10.13) |
| Manual run | `${trigger_data.<key>}` | only when the run carries input: `run`'s `input`, minus the control keys `_meta`, `max_steps`, `run_as_id` (§6.7, §10.1). A run from the Portal's Run button carries none (§6.7). When the live tool's `run` takes no `input`, say so before the run card (P8 item 5) |
| Schedule run | — | no trigger data (§6.5.3, §6.7) |
| Retry | as the original run | the original run's trigger data (§6.7) |
| An upstream step | `${<id>.<path>}` | the path from its connector card's output shape, the catalog's `output_schema` (`get_operation`, §10.9), or a step test's output |
| A built-in step | as the built-ins card says | manage-workflow's built-ins card gives the built-in steps' outputs (P8 item 2) |
| A loop | `${item}`, `${index}` | inside the loop's `actions` only (P6) |
| Variables | `${var.<name>}`; a `variable` step's id stands for `var` (P8 item 5, the built-ins card) | `cfg_data.variables` is copied into each run when it starts (§6.6); in a Test Input, variables go under `var` (P8 item 5) |

**Pivotly data and ingest steps** (P8 item 6; manage-workflow's rule for Pivotly data steps; the tool checks the same fields): a Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` map the record's own fields only. The plan never adds `_expands` or `_parameters`, never builds a `${…}` expression meant to produce them, and gives each related record its own step. A request to write as another user or to skip rule sets is refused as that rule says; "run it as" an account stays P5's Run As.

## With step tests

(P8 item 1, §10.15. The calls themselves: `references/testing.md`.)

1. Test in graph order, so each upstream output exists before its readers are tested.
2. Build each step's Test Input as `payload`: `trigger_data` (the intake sample), each upstream step's output under its step id, `item` and `index` inside a loop, `var` for variables.
3. An upstream step that writes or sends and wasn't run: a sample output from its card's output shape, or from the user, marked "mocked".
4. After a pass: keep the output for the next tests only; an excerpt of at most 200 characters, with nothing that looks like a credential, goes in the plan; every `${…}` that reads it is marked "step test <date>".
5. Compare `config_resolved` with the `config` sent. An empty value is a mapping mistake (P6), and so is an `expression_error` on a field of a text output: name it against its data-flow row, fix it (W7) and test again. An empty loop `item` may be the test, not the mapping: say so, and leave it to the full run.
6. Control flow (edges, On error, Retries, loops) shows only in a full run.

## Without step tests

(P8 item 2, P7; at W3, `references/checks.md`, "The mapping check".)

- An output path that matches its connector card's output shape: "card shape".
- The card marks that shape "not verified on dev": "card shape (unverified)", until a test confirms it (P7).
- A connector with no card: "catalog only (unchecked)"; the catalog is the only source, and one cheap read is recommended as a step test (P7, P8 item 4).
- Built-in steps: their outputs from manage-workflow's built-ins card.
- Trigger data: checked against the trigger kind (above).

## The marks

The Data flow table's "Checked by" column; every row has one (P8, F3):

| Mark | When |
|---|---|
| `step test <date>` | the path was read from a passed step test's output (W6) |
| `Portal test <date>` | the user pasted a Portal step test's output back (P8 item 3) |
| `mocked` | the upstream step writes or sends and wasn't run; a sample stands in (P8 item 1) |
| `card shape` | the path matches its connector card's output shape (P8 item 2) |
| `card shape (unverified)` | it matches, but the card marks that shape not verified on dev (P7) |
| `catalog only (unchecked)` | the connector has no card (P7) |

A later test replaces a mark. A passed step test stays valid until that step, or an output path it reads, changes (F5); then W3 checks the path again.
