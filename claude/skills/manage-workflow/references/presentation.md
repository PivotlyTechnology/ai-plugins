# Drawing workflows and runs

How to draw a workflow (the workflow preview, P18) and a run (the run view, P19) from the four templates next to this file. `§` numbers cite the internal workflow API reference, which isn't shipped; `P` ids are the skill's policies (SKILL.md opens with them).

## When and where

| What | When | Where |
|---|---|---|
| Preview, open | Every `create` and `update` Review card, drawn from the exact `cfg_data` that card sends | In the HTML card, `<details class="rc-panel" open><summary>Workflow preview</summary>…</details>`, after the buttons and before "All settings" |
| Preview, closed | The `publish` card, drawn from the saved draft it publishes | The same panel without `open` |
| Preview, alone | "Show me the workflow", "what does it look like": no card, no buttons, no write. The saved draft (`get_by_slug`) by default; what is live only when the user asks for it (SKILL.md, Show me the workflow) | `show_widget`, title `preview_<slug>`, holding only the preview |
| Run view, while following a run | While the run is `pending`: one short line per `get_run` ("3 of 5 steps logged"), no widget. When it reaches `complete`: the run view, once. Mid-run: once more only when a step has already failed, so its error shows while the run goes on | `show_widget`, title `run_<slug>_<first 8 characters of the run id>`, no buttons (it is a read) |
| Run view, on request | "Show me that run", "how did the last run go", "why did my run fail": `list_runs`, then `get_run`, then the run view, then the explanation (P19, P9; `connectors.md` for a step's error) | As above |

- **The note at the top of a preview** says which version it shows: draft v{n} (published v{n}), draft v{n} (not published), or published v{n}. The draft number is the item's `version`; the published one is `get_publication`'s `version` (§9.2).
- **As a file:** `workflow-preview-<slug>.html` or `run-<slug>-<first 8 characters of the run id>.html`, the whole template filled. Only when the user asks for one, or when the host has no widget tool but can deliver or write files. With a shell and a working folder, write it there and give the path. Never describe a picture the user can't open.
- **No widget and no file:** the text versions (Text fallbacks below).

## Filling the templates

| Template | For |
|---|---|
| `workflow-preview.html` | The preview in a card panel, alone in a widget, or as a file |
| `workflow-preview.txt` | The preview as a text tree |
| `run-view.html` | The run view in a widget or as a file |
| `run-view.txt` | The run view as a text table |

The same rules for both HTML templates (P18 item 3, P19 item 3):
1. In a panel or a widget, copy only the part between the `preview:start` and `preview:end` comments. A file takes the whole template.
2. Keep the `<style>` block unchanged.
3. Repeat only the snippets the template's comments mark (a trigger, an edge, a step, an input, a case, a row), and fill only their `{…}` parts.
4. Escape `<` as `&lt;` and `&` as `&amp;` in every value.
5. Add no script, font, image or URL.

## The workflow preview

A simple vertical flow, not the Portal's canvas: it draws no positions (P18, P23).
- **Triggers:** one line each, in the card's plain words (P11): Manual start, Webhook with its methods, Schedule with its cadence and time zone, a verifier by its provider's name (P15). "Off" when the trigger's `enabled` is false.
- **Order:** top-level steps in `runAfter` order (§6.4). A step on an "on failure" edge sits right after its upstream step, indented. Nested steps sit in their loop's body or their branch's case, numbered n.1, n.2.
- **Each step:** number, id, connector · operation, a method badge, the connection slug, and its on error (P13). The badge is the HTTP method the catalog gives the operation (`get_operation_schema`); for a generic HTTP request step (`http` · `request`), its own `config.method`; otherwise "may write". On error is left out on the steps that don't use it: `variable`, `compose`, `logic` and `http` `response` steps (P13, §6.4.2).
- **Inputs:** one line per `config` key holding a `${…}` or a value the user set: key ← value, cut at 80 characters. Each `${…}` names its source: a step id, trigger data, a variable, or the loop item. A key that could hold a credential shows `[hidden]` (P9).
- **A Code Script step** (P22): `script` shows as "Python, {n} lines", never its code; each `inputs` key is an input line of its own; `timeout_s` and `memory_mb` only when set. The script itself is in the card's "All settings" and JSON panels.
- **Edges:** on success, on failure and either way (P14), each drawn its own way (the template's edge classes).
- **Loops:** their `items` and `maxIterations`, then the body.
- **Branches:** a condition shows two cases, yes and no. A switch shows one case per value, then default, always with the P7 warning the template holds: "Switch steps don't route on dev today (P7): use a chain of conditions." (in the text tree: "WARNING: switch steps don't route on dev today (P7): use a chain of conditions.").
- **Data-flow table:** one row per referenced value: the value, where it comes from, where it goes.
- **Settings line:** Run As (P5), folder codes (P3), step budget (`max_steps`, 200 when absent, §6.2), and the draft and publication versions.
- **On an update card:** a "new" or "changed" chip on those steps; the note at the top names the removed steps.

## The run view

Always drawn from the lean `get_run` (§10.3; `workflow.tool.md` B2, P24): it needs no `include_outputs`.

| Shown | From |
|---|---|
| Workflow name | `item_name` |
| Run | The first 8 characters of `id` |
| Publication | `workflow_version`, as "publication v{n}" (in `get_run` it is the publication number) |
| Status · result | `status` and `result` (§7) |
| Started, ended, duration | `started_at`, `ended_at`, `duration` |
| Runs as | `run_as_identity`, else "the caller" |
| Rows | One per `step_logs` node in `step_order`, nested steps (`steps`, loop `iterations`) indented; then one "never ran" row per `snapshot` step missing from `step_logs` (P7) |
| More iterations | A loop whose `iterations_shown` is below `iterations_total` gets one more nested row, "… {n} more iterations", with its `iteration_results` counts (P24) |
| Each row's name and connector · operation | The `snapshot` step with the same `step_id`, never the log's own: step logs can carry `step_name: null` and `connector_type: "action"` (seen for Code Script steps; P19, P22; 2026-11-26) |
| Result word | The node's `result`: `success` ok, `warning` warning, `error` failed, `skipped` skipped, `canceled` canceled; a missing step never ran; a node whose `status` is `running`: running |
| Start, took, bar | The node's `started_at` and `ended_at` against the run's, with a bar scaled to the run |
| Error text | `result_meta_data.error_message`, its first 160 characters |
| Counts | ok, failed, skipped and never ran; warning and canceled only when not zero |

- **Alert, only when it applies:** a `result` of `success` with a failed step ("the run's result doesn't show them", P7, P14); a canceled run, whose work may continue (P8); a run still `pending` (these are the steps logged so far).
- **Skipped and never-ran rows** show "–" for start and duration, and no bar: skipped steps log negative durations (P7).
- **Sub line, only what applies:**
  - a step whose on error (from the `snapshot`) is retry: exactly "on error: retry ×N: only the last attempt is recorded" (P7, 2026-11-17; Cowork 2026-11-18). Never a count of attempts, and never a guess that it retried;
  - a loop: its iterations and failed iterations (`summary`, `iterations`, `iteration_results`);
  - a condition or a switch: the branch taken (`evaluated_branch`);
  - a skipped step: the edge it waited for, from the `snapshot` (P14); a failed step: its on error, from the `snapshot` (P13);
  - a Code Script step that wrote to stderr (`result_data_summary.members.logs.members.stderr.length` above 0, P24): "stderr present", as a flag only (P19, P22; 2026-11-26). Its text only when the user asks (one `get_run` whose `include_outputs` names that step, P24), cut at 160 characters, with nothing that looks like a credential. A run whose steps all succeeded but wrote to stderr is called out in the explanation: a test passes only without unexpected stderr (the platform's spec).
- **A cut error text:** an `error_message` over 1000 characters comes back cut, followed by `<key>_truncated` `{ cut_at, length }` (P24). The view's 160 characters are unaffected; an explanation drawn from more of it says the text was cut.
- **Source rule:** use `get_run_logs` (§10.13) only when `get_run` fails, and then say the view has no nesting and no "never ran" rows.

## Never shown

In any view, card or explanation (P19 item 5, P6, P17, P24):
- step outputs (`result_data`), unless the user asks: then an excerpt of at most 200 characters, with nothing that looks like a credential. **One exception (2026-11-26):** after a test run the skill itself proposed (P17), the explanation may show an excerpt of at most 200 characters of the final step's output (`result_data.output`), under the same rule, so the user sees the chain's result; every other output stays hidden. An output is read only through `include_outputs` naming its step (P24);
- the run's own `result_data` and Webhook Response reply (`response_data`), unless the user asks: then read with `include_outputs: true` (P24) and shown under the same excerpt rule;
- `connector_request.values`;
- `trigger_data` values (their keys on request);
- `engine_request.url` (P6);
- a Code Script step's `stderr` text, unasked: only the "stderr present" flag.

A step's size may be named from its summary ("2,000 rows, about 240 KB"); its values stay hidden (P24).

## Text fallbacks

- **When:** the Markdown fallback of a `create`, `update` or `publish` card; "show me the workflow" without a widget; the run view without a widget.
- **Shape:** one fenced `text` block, ASCII only, at most 60 lines of at most 100 characters.
- **Preview tree:** `workflow-preview.txt` holds the line shapes, the gutter (`|` on success, `!` on failure, `:` either way), the badges, values cut at 60 characters with each `${…}` and its source, and the legend line (keep only the markers used). No data-flow table.
- **Run table:** `run-view.txt` holds the line shapes, the marks `[ok]`, `[warn]`, `[FAIL]`, `[skip]` and `[..]`, the 20-character bar and the legend line.
- Both files end with worked examples: copy their shapes, never their content.

## Caps

They count steps, rows and lines, never bytes.

| Where | Over | Then |
|---|---|---|
| Preview, HTML | 8 inputs on a step | "and {n} more inputs" |
| Preview, HTML | 40 steps, or nesting deeper than 4 levels | Step headers only, no input lists; at most 30 data-flow rows, then "and {n} more" |
| Preview, text | 60 lines | Drop the inputs that hold plain values first (keep every `${…}`) |
| Preview, text | 40 steps, or deeper than 4 levels | One line per step: the row list in `workflow-preview.txt` |
| Run view, HTML | 60 rows | Each loop becomes one row with its counts, plus every nested row that isn't ok |
| Run view, text | 60 lines | Only the rows that aren't `[ok]`, then "{n} ok steps not shown" |
| Error text / `stderr` text / output excerpt | 160 / 160 / 200 characters | Cut |
