# Testing

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Nothing runs by default (P3): every step test and the full run follow the user's own choice, one manage-workflow card per call.

## The testing choice

W5 is one constrained question, asked after the save card succeeded, never preselected, never answered by the plan approval (F7). Its options, exactly these, each naming what it runs:
- **No run:** the Portal test sheet; then W8, and W10 once the user says the Portal tests passed. The only option when running is off (P4).
- **Test chosen steps: `<id>`, `<id>`:** the steps P8 item 4 picks, named; the rest mocked.
- **One full run as well: `<id>`, `<id>`, then the publish, then one full run:** W6 for those same step tests (one card each), then W8, then W9 with triggers off (P9). Never straight to W8 while it names step tests, whether the user clicked it or said "the recommended one" (Cowork, 2026-11-27). When P8 item 4 picks no step: "no step tests: the publish, then one full run".

The recommendation (P8 item 4):
- test the steps whose output later steps map from (usually the reads at the start);
- test every catalog-only connector, with one cheap read (P7);
- mock writes and sends unless the user wants them run;
- recommend one full run only when control flow matters: loops, conditions, failure paths, On error, Retries (then P9), or when two or more Code Script steps hand data to each other, because only a run proves the hand-offs (P14 item 4);
- test each Code Script step whose script reads an upstream output (P14 item 4).

The option marked (Recommended) does exactly what the recommendation names: its step tests and, when one is recommended, the full run. The plan's How far line records the choice with its steps. The user can still ask for a test or a run at any later phase, each with its own card. An earlier answer never carries over: after a resume, ask again for what remains (F5).

## Step tests

W6, in graph order, nested steps after their parent (P8 item 1). Before each one:
- One card per step test, never a batch: beyond the HTTP method, no step can reliably be called read-only (P3).
- A step that writes or sends: say the call is real (`workflow.md` §10.15: nothing is written to the platform, but the step's own calls are real) and offer a sample output instead, marked "mocked". If it runs, it uses the test target (P9).

**The call**, on manage-workflow's step-test card (P2): `test_step` with
- `slug`: the workflow slug (`^[a-z0-9_-]+$`, 1–100 characters);
- `step`: the step as built, `{ connector, operation, id?, connection?, config? }`; only the step itself runs, its nested child steps aren't needed;
- `payload`: the step's **Test Input**, in the Portal's shape: `trigger_data` (the intake sample), each upstream step's output under its step id, `item` and `index` inside a loop, `var` for variables. The same JSON goes in the Portal test sheet. The top-level `input_data`, `steps`, `variables`, `item` and `index` are optional too: the Portal doesn't send them, and what the engine does with them isn't determinable (⚠️, `workflow.md` §10.15);
- `timeout_s`: always sent, **20 at most**; the API takes above 0 and at most 300 (default 60). It limits the test; it isn't a Code Script step's own `config.timeout_s`, which comes back unchanged in `config_resolved` (P14 item 4).

**Reading the answer** (`workflow.md` §10.15):
- `data.result` `"failed"` means the step failed, although the call is HTTP 200; then read `data.error` (`message`, `code`, `detail.body`).
- `data.output`: kept only for the next tests. An excerpt of at most 200 characters goes in the plan's Step tests table, with nothing that looks like a credential.
- `data.config_resolved` against the `config` sent: a value that came out empty is a mapping mistake (P6), and so is an `expression_error` on a field of a text output (read it whole, `${<id>}`). Name it against its data-flow row, fix it (W7), and test again. A loop's `item` that comes out empty may be the test, not the mapping: say so, and leave it to the full run.
- `data.engine_request`: report its `method`, `status` and `duration_ms`; its `url` is always `"[redacted]"`, never shown, guessed or reconstructed.
- After a pass, mark every `${…}` that reads this output "step test <date>".
- An upstream step that writes or sends and wasn't run gets a sample output (its card's output shape, or from the user), marked "mocked".
- A step tested alone runs without its edges, On error, Retries or loop: control flow shows only in a full run.
- **A Code Script step** (P14 item 4, dev 2026-11-27): the test answers `data.result` `"success"` with the script's `result` as `data.output`, as a run would; what it printed is `data.attempts[0].meta.stdout` / `stderr`; `data.config_resolved` holds its whole script and every resolved input, so the plan copies neither (an input that came out `null` is named against its data-flow row). The script really runs, but saves nothing. Its own error (a Python error, a result that isn't JSON, a timeout) is fixed in the script (W7), never retried (P19), and never run again (manage-workflow's rule).

**Three rounds at most** per step test (F6). After the third failure: stop testing that step, record its last error as an open point, and give its Portal test sheet entry instead.

Errors (`workflow.md` §10.15): 400, the engine refused the step as sent (`details` holds its detail): fix and test again. 503, the step test service isn't configured or the engine is unreachable; 504, no answer within `timeout_s` plus 5 s; both: the Portal test sheet for steps, while a full run may still work (P4), never manage-workflow's sandbox run, which would add a second workflow (F1). 403 `You do not have the workflow.execute permission.` (`workflow.md` §3.3): report it.

**`downstream call failed: portal_unreachable` after about 30 s** (P8 item 1, 2026-11-27): the MCP server waits 30 s for each call, while the API waits `timeout_s` plus 5 s (65 s by default); manage-workflow's step-test rule says the same. Say "the step test didn't answer in time; nothing was saved"; a step that writes or sends may still have done so: say that too. It counts as one of the three rounds. Never test again on your own: offer one new card for the same step while it has a round left, otherwise its Portal test sheet entry. A step that needs more than 20 s goes to the Portal test sheet or the full run. Inside a build, these replace manage-workflow's sandbox run (F1: one workflow per build).

## The full run

W9, only on the user's W5 choice (or a later request), only after the publish card succeeded (P9).
- **Triggers stay off.** With every schedule off, `run` starts a normal run, because a workflow is schedule-only only while a schedule is on (§6.2.2). No temporary Manual start is added.
- **Before the card:** sends go to the test target (P9); a step that writes and was tested writes again, and the run card says so (P3); a manual run reads `${trigger_data.<key>}` only from `run`'s `input`, so when the live tool's `run` takes no `input`, say before the card that the run has no trigger data (P8 item 5, §6.7).
- **The call**, on manage-workflow's run card: `run` with `slug` and `input` (the trigger data object; never credentials; the tool refuses the keys `_meta`, `max_steps` and `run_as_id` in it). It runs the current publication.
- **The answer** is HTTP 200: read the envelope (`workflow.md` §4.4, §10.1). `status` 202 with `data.execution_id` and `status` `running`, or `complete` with `result`; when it waited and the run finished `success` with a recorded reply, the envelope `status` is the reply's `statusCode` (else 200) and `data` is the recorded reply object (whether a run records a reply is ⚠️ engine, `workflow.md` §10.1). `data.scheduled: true` means nothing ran, only schedules were armed: say so, and never run again unasked (P9). Envelope `status` 429 `Concurrent execution limit reached`: 3 runs already waiting or processing (`workflow.md` §6.6); 409 `NOT_PUBLISHED`: no publication yet (`workflow.md` §10.1).
- **Follow it** as manage-workflow says: `get_run` (`slug`, `id`) while it runs; a workflow run stays `pending` until it completes (`workflow.md` §10.2). Terminal: `status` `complete` with `result` `success`, `warning`, `error`, `skipped`, `cleared` or `canceled` (`workflow.md` §10.1).
- **The run view** (P10): manage-workflow's run view when the run completes, and once mid-run when a step has already failed. Built from `step_logs` (`workflow.md` §10.3): each node's `step_id`, `result`, `result_data`; loops' `iterations`; conditions' `evaluated_branch`. Call out "success with failed steps": a run's `success` doesn't mean every step succeeded. Explain each failed step from its connector card's error rows (P7). A step missing from the logs never ran. No report counts attempts: never say how many attempts a retried step made or how many failed; only the last attempt is recorded. The run view flags "stderr present" on a Code Script step; a run that passed with unexpected stderr is noted in the plan (P14 item 4).
- **Record it** in the plan's Full run table (run id, publication, result, failed steps), then W10. After a full run the skill proposed, the Full run table and the reply may hold an excerpt of at most 200 characters of the final step's output, with nothing that looks like a credential (P14 item 5).

## When running is off

**Detect it** (P4): the live tool listing lacks `test_step` or `run`, or a call is refused because running workflows is turned off.

**Not the same:** 403 `ACCESS_DENIED`, or `You do not have the workflow.execute permission.` (a missing permission, `workflow.md` §3.3); a 503 or 504 from a step test (503: the step test service isn't configured or the engine is unreachable; 504: no answer within `timeout_s` plus 5 s; both: the Portal test sheet for steps, while a full run may still work, `workflow.md` §10.15); an unknown operation after a plugin update (the check-version skill). A refusal because running is off is not an error to fix.

**Then** (P4):
1. Mark running off for the rest of the conversation.
2. Retry nothing, and try no other execution operation.
3. Say once, in these words: "Running workflows from Claude is turned off here, so I checked the workflow without running it. To try a step, open the workflow in the Portal, right-click the step, choose Execute step, and paste the Test Input below."
4. W5 offers only "No run". The build goes on: save, publish with triggers off (P9), the Portal test sheet, and W10 once the user says the Portal tests passed.

## The Portal test sheet

For every step not tested here, so for every step when running is off, in the plan's section 7 (P4, P8 item 3).
- **Order:** graph order, nested steps after their parent. Steps that write or send come last, with the test target.
- **Each entry:** what the step does; its HTTP method, or "may write"; a ready Test Input.
- **Test Input keys:** `trigger_data`, each upstream step's output under its step id, `item` inside a loop, `var` for variables: the keys the Portal's Test Input reads (the Portal sends it as the step test's `payload`, `workflow.md` §10.15).
- **Values:** from step tests, else the cards' output shapes, else the intake sample. A value nobody knows is a named placeholder (`<a deal id>`). Never a credential.
- **Pasted outputs:** an output the user pastes back replaces that path's mark with "Portal test <date>", and feeds the next entry.

In the Portal, open the workflow, right-click the step, choose **Execute step**, paste the Test Input in the **Test Input** tab, click **Test step** (P12). The plan's section 7 carries the same steps, ending "Go in this order; paste each output back here to use it for the next step."

The Portal tests stay the user's: listed under "You do in the Portal", never reported done (P11).
