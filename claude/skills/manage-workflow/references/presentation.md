# Drawing a workflow and a run

How to draw a workflow (the workflow preview, P18) and a run (the run view, P19) from the four templates next to this file. `§` numbers cite the internal workflow API reference, which isn't shipped; `P` ids are the skill's policies.

## When and where

| What | When | Where |
|---|---|---|
| Workflow preview, open | Every `create` and `update` Review card, drawn from the exact `cfg_data` that card sends (P18) | In the HTML card: `<details class="rc-panel" open><summary>Workflow preview</summary>…</details>`, after the buttons and before "All settings" |
| Workflow preview, closed | The `publish` card, drawn from the saved draft it publishes (P18) | The same panel without `open` |
| Workflow preview, alone | "Show me the workflow", "what does it look like": no card, no buttons, no write. The saved draft (`get_by_slug`) by default; what is live only when the user asks for it (SKILL.md, Show me the workflow) | `show_widget`, title `preview_<slug>`, holding only the preview |
| Run view, while following a run | While the run is `pending`: one short line per `get_run` ("3 of 5 steps logged") and no widget. When it reaches `complete`: the run view, once. Mid-run: once more only when a step has already failed, so its error shows while the run goes on (P19) | `show_widget`, title `run_<slug>_<first 8 characters of the run id>`, with no buttons (it is a read) |
| Run view, on request | "Show me that run", "how did the last run go", "why did my run fail": `list_runs`, then `get_run`, then the run view, then the explanation (P19, P9) | As above |

- **The note at the top of a preview** says which version it shows: draft v{n} (published v{n}), draft v{n} (not published), or published v{n} (P18). The draft number is the item's `version`; the published one is `get_publication`'s `version` (§9.2).
- **As a file** (P18, P19): `workflow-preview-<slug>.html` or `run-<slug>-<first 8 characters of the run id>.html`, the whole template filled. Only when the user asks for one, or when the host has no widget tool but can deliver or write files. With a shell and a working folder, write it there and give the path. Never describe a picture the user can't open.
- **No widget and no file:** the text versions (Text fallbacks).

## Filling the templates

| Template | Used for |
|---|---|
| `references/workflow-preview.html` | The preview in a card panel, alone in a widget, or as a file |
| `references/workflow-preview.txt` | The preview as a text tree |
| `references/run-view.html` | The run view in a widget or as a file |
| `references/run-view.txt` | The run view as a text table |

The same rules hold for both HTML templates (P18 item 3, P19 item 3):
1. In a panel or a widget, copy only the part between the `preview:start` and `preview:end` comments. A file takes the whole template.
2. Keep the `<style>` block unchanged.
3. Repeat only the snippets the template's comments mark (a trigger, an edge, a step, an input, a case, a row), and fill only their `{…}` parts.
4. Escape `<` as `&lt;` and `&` as `&amp;` in every value.
5. Add no script, font, image or URL.

## The workflow preview

A simple vertical flow, not the Portal's canvas (P18 item 4):
- **Triggers:** one line each, in the card's plain words (P11): Manual start, Webhook with its methods, Schedule with its cadence and time zone, a verifier by its provider's name (P15). "Off" when the trigger's `enabled` is false.
- **Order:** top-level steps in `runAfter` order (§6.4). A step on an "on failure" edge sits right after its upstream step, indented. Nested steps sit in their loop's body or their branch's case, numbered n.1, n.2.
- **Each step:** number, id, connector · operation, a method badge, the connection slug, and its on error (P13).
  - The badge is the HTTP method the catalog gives the operation (`get_operation_schema`); for a generic HTTP request step, its own `config.method`; otherwise "may write".
  - On error is left out on the steps P13 says don't use it.
- **Inputs:** one line per `config` key holding a `${…}` or a value the user set: key ← value, cut at 80 characters. Each `${…}` names its source: a step id, trigger data, a variable, or the loop item. A key that could hold a credential shows `[hidden]` (P9).
- **Edges:** on success, on failure and either way (P14), each drawn its own way (the template's edge classes).
- **Loops:** their `items` and `maxIterations`, then the body (P18).
- **Branches:** a condition shows two cases, yes and no. A switch shows one case per value, then default, always with the P7 warning, whose text the template holds.
- **Data-flow table:** one row per referenced value: the value, where it comes from, where it goes.
- **Settings line:** Run As (P5), folder codes (P3), step budget (`max_steps`, 200 when absent, §6.6), and the draft and publication versions.
- **On an update card:** a "new" or "changed" chip on those steps; the note at the top names the removed steps.

## The run view

Always drawn from `get_run` (P19 item 4, §10.3):

| Shown | `get_run` field |
|---|---|
| Workflow name | `item_name` |
| Run | the first 8 characters of `id` |
| Publication | `workflow_version`, as "publication v{n}" (in `get_run` it is the publication number, §10.3) |
| Status · result | `status` and `result` (§7) |
| Started, ended, duration | `started_at`, `ended_at`, `duration` |
| Runs as | `run_as_identity`, else "the caller" |
| Rows | one per `step_logs` node in `step_order`, nested steps (`steps`, loop `iterations`) indented; then one "never ran" row per `snapshot` step missing from `step_logs` (P7) |
| Result word | the node's `result`: `success` ok, `warning` warning, `error` failed, `skipped` skipped, `canceled` canceled; a missing step: never ran; a node whose `status` is `running`: running |
| Start, took, bar | the node's `started_at` and `ended_at` against the run's, with a bar scaled to the run |
| Sub line | the node's `summary`, `iterations` and `evaluated_branch`; the step's on error and edges from `snapshot` |
| Error text | `result_meta_data.error_message`, its first 160 characters |
| Counts | ok, failed, skipped and never ran; warning and canceled only when not zero |

- **Alert, only when it applies:** a `result` of `success` with a failed step ("the run's result doesn't show them", P7, P14); a canceled run, whose work may continue (P8); a run still `pending` (these are the steps logged so far).
- **Skipped and never-ran rows** show "–" for start and duration, and no bar: skipped steps log negative durations (P7).
- **Sub line, only what applies:**
  - a step whose on error is retry: exactly "on error: retry ×N: only the last attempt is recorded" (P7). Never a count of attempts, and never a guess that it retried;
  - a loop: its iterations and failed iterations (`summary`, `iterations`);
  - a condition or a switch: the branch taken (`evaluated_branch`);
  - a skipped step: the edge it waited for (P14);
  - a failed step: its on error (P13).
- **Source rule:** use `get_run_logs` (§10.12) only when `get_run` fails, and then say the view has no nesting and no "never ran" rows.

## Never shown

In any view, card or explanation (P19 item 5):
- step outputs (`result_data`), unless the user asks; then an excerpt of at most 200 characters, with nothing that looks like a credential;
- `connector_request.values`;
- `trigger_data` values (their keys only, on request);
- `engine_request.url` (P6).

## Text fallbacks

- **When** (P18 item 5, P19 item 6): the Markdown fallback of a `create`, `update` or `publish` card; "show me the workflow" without a widget; the run view without a widget.
- **Shape:** one fenced `text` block, ASCII only, at most 60 lines of at most 100 characters.
- **Preview tree:** `references/workflow-preview.txt` holds the line shapes, the gutter (`|` on success, `!` on failure, `:` either way), the badges, values cut at 60 characters with each `${…}` and its source, and the legend line (keep only the markers used). No data-flow table.
- **Run table:** `references/run-view.txt` holds the line shapes, the marks `[ok]`, `[warn]`, `[FAIL]`, `[skip]` and `[..]`, the 20-character bar and the legend line.
- Both files end with worked examples: copy their shapes, never their content.

## Caps

They count steps, rows and lines, never bytes (P18 item 6, P19 item 7):

| View | Cap | Over it |
|---|---|---|
| Preview, HTML | 8 inputs per step | "and {n} more inputs" |
| Preview, HTML | 40 steps, or nesting deeper than 4 levels | step headers only, no input lists; at most 30 data-flow rows, then "and {n} more" |
| Preview, text | 60 lines | drop the inputs that hold plain values first (keep every `${…}`) |
| Preview, text | 40 steps, or deeper than 4 levels | one line per step: the row list in `workflow-preview.txt` |
| Run view, HTML | 60 rows | each loop becomes one row with its counts, plus every nested row that isn't ok |
| Run view, text | 60 lines | only the rows that aren't `[ok]`, then "{n} ok steps not shown" |
| Error text / output excerpt | 160 / 200 characters | cut |
