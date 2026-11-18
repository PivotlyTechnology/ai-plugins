# Testing

`§` cites the Workflow API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Nothing runs by default (P3): every step test and the full run follow the user's own choice, one manage-workflow card per call.

## The testing choice

W5 is one constrained question, asked after the save card succeeded, never preselected, never answered by the plan approval (F7):

| Option | What follows |
|---|---|
| **No run** | the Portal test sheet (below); then W8, and W10 once the user says the Portal tests passed. The only option when running is off (P4) |
| **Test chosen steps** | W6 for the steps named in the question; the others mocked (P8) |
| **One full run as well** | W6 if steps were also chosen, then W8, then W9 with triggers off (P9) |

**The recommendation** (P8 item 4):
- test the steps whose output later steps map from (usually the reads at the start);
- test every catalog-only connector, with one cheap read (P7);
- mock writes and sends unless the user wants them run;
- recommend one full run only when control flow matters: loops, conditions, failure paths, On error, Retries (then P9).

The user can still ask for a test or a run at any later phase, each with its own card (F7). After a resume, ask again for what remains (F5).

## Step tests

W6, in graph order, nested steps after their parent (P8 item 1). Before each one:

- **One card per step test**, never a batch: beyond the HTTP method, no step can reliably be called read-only (P3).
- **A step that writes or sends:** say the call is real (§10.15: nothing is written to the platform, but the step's own calls are real) and offer a sample output instead, marked "mocked" (P3, P8). If it runs, it uses the test target (P9).

The call (through manage-workflow's step-test card, P2): `config-item_workflow` `test_step` with
- `slug`: the workflow slug (`^[a-z0-9_-]+$`, 1–100 characters);
- `step`: the step as manage-workflow built it, `{ connector, operation, id?, connection?, config? }`; only the step itself runs, its nested child steps aren't needed (§10.15);
- `payload`: the step's **Test Input**, the Portal's shape (§10.15, P8 item 1): `trigger_data` (the intake sample), each upstream step's output under its step id, `item` and `index` inside a loop, `var` for variables. The same JSON goes in the Portal test sheet. The top-level `input_data`, `steps`, `item` and `index` args aren't used (P8);
- `timeout_s`: optional, above 0 and at most 300 (default 60).

Read the answer (§10.15):
- `data.result` `"failed"` means the step failed, **although the call is HTTP 200**; then `data.error` (`message`, `code`, `detail.body`).
- `data.output`: the step's output. Keep it only for the next tests; put an excerpt of at most 200 characters in the plan's Step tests table, with nothing that looks like a credential (P8 item 1).
- `data.config_resolved`: compare it with the `config` sent. A value that came out empty is a mapping mistake (P6), and so is an `expression_error` on a field of a text output, which is read whole as `${<id>}` (P6): name it against its data-flow row, fix it (W7), and test again. A loop's `item` that comes out empty may be the test, not the mapping: say so, and leave it to the full run (P8 item 1).
- `data.engine_request`: report its `method`, `status` and `duration_ms`. Its `url` is always `"[redacted]"`: never guess or show it.
- After a pass, mark every `${…}` that reads this output "step test <date>" (P8 item 1).
- An upstream step that writes or sends and wasn't run gets a sample output (its card's output shape, or from the user), marked "mocked" (P8 item 1).
- A step tested alone runs without its edges, On error, Retries or loop: control flow shows only in a full run (P8 item 1).
- **Three rounds at most** per step: after the third failure, stop testing it, record its last error as an open point, and give its Portal test sheet entry instead (F6).

Errors (§10.15): 400 = the engine refused the step as sent (`details` holds its detail): fix and test again; 503 = the step test service isn't configured or the engine is unreachable, 504 = no answer within `timeout_s` plus 5 s: the Portal test sheet for steps, while a full run may still work (P4); 403 `You do not have the workflow.execute permission.`: report it (§3.3).

## The full run

W9, only on the user's W5 choice (or a later request), only after the publish card succeeded (P9).

- **Triggers stay off.** With every schedule off, `run` starts a normal run, because a workflow is schedule-only only while a schedule is on (§10.1, P9). No temporary Manual start is added (P9).
- **Before the card:** sends go to the test target (P9); a step that writes and was tested writes again, and the run card says so (P3); a manual run reads `${trigger_data.<key>}` only from `run`'s `input`: when the live tool's `run` takes no `input`, say before the card that the run has no trigger data (P8 item 5, §6.7).
- **The call** (manage-workflow's run card): `run` with `slug`, and `input` (the trigger data object; never credentials; the keys `_meta`, `max_steps`, `run_as_id` are refused). It runs the current publication (§10.1).
- **The answer** is HTTP 200; read the envelope (§4.4, §10.1): `status` 202 with `data.execution_id` and `status` `running`, or `complete` with `result`. `data.scheduled: true` means nothing ran, only schedules were armed: say so, never run again unasked (P9). Envelope `status` 429 `Concurrent execution limit reached`: 3 runs already waiting or processing (§6.6); 409 `NOT_PUBLISHED`: no publication yet (§10.1).
- **Follow it** as manage-workflow says: `get_run` (`slug`, `id`) while it runs; a workflow run stays `pending` until it completes (§10.2). Terminal: `status` `complete` with `result` `success`, `warning`, `error`, `skipped`, `cleared` or `canceled` (§10.1).
- **The run view** (P10): manage-workflow's run view when the run completes, and once mid-run when a step has already failed. From `step_logs` (§10.3): each node's `step_id`, `result`, `result_data`; loops' `iterations`; conditions' `evaluated_branch`.
  - Call out "success with failed steps": a run's `success` doesn't mean every step succeeded (P10).
  - Explain each failed step from its connector card's error rows (P7, P10).
  - A step missing from the logs never ran (P10).
  - No report counts attempts: never say how many attempts a retried step made or how many failed; only the last attempt is recorded (P10).
- **Record it** in the plan's Full run table: run id, publication, result, failed steps (P10). Then W10 (P9).

## When running is off

**Detect it** (P4): the live tool listing lacks `test_step` or `run`, or a call is refused because running workflows is turned off.

**Not the same** (P4):
- 403 `ACCESS_DENIED`, or `You do not have the workflow.execute permission.`: a missing permission (§3.3);
- a 503 or 504 from a step test: the step test service is down; use the Portal test sheet for steps, while a full run may still work (§10.15);
- an unknown operation after a plugin update: the check-version skill.

**Then** (P4):
1. Mark running off for the rest of the conversation.
2. Retry nothing, and try no other execution operation.
3. Say once, in these words: "Running workflows from Claude is turned off here, so I checked the workflow without running it. To try a step, open the workflow in the Portal, right-click the step, choose Execute step, and paste the Test Input below."
4. W5 offers only "No run". The build goes on: save, publish with triggers off (P9), the Portal test sheet, and W10 once the user says the Portal tests passed.

## The Portal test sheet

For every step not tested here, so for every step when running is off (P4, P8 item 3), in the plan's section 7:

- **Order:** graph order, nested steps after their parent. Steps that write or send come last, with the test target.
- **Each entry:** what the step does; its HTTP method, or "may write"; a ready Test Input.
- **Test Input keys:** `trigger_data`, each upstream step's output under its step id, `item` inside a loop, `var` for variables: the keys the Portal's Test Input reads (P8 item 3; the Portal sends it as the step test's `payload`, §10.15).
- **Values:** from step tests, else the cards' output shapes, else the intake sample. A value nobody knows is a named placeholder (`<a deal id>`). Never a credential (P4).
- **Pasted outputs:** an output the user pastes back replaces that path's mark with "Portal test <date>", and feeds the next entry (P8 item 3).
- The instructions line (Portal buttons in **bold**): open the workflow, right-click the step, choose **Execute step**, paste the Test Input in the **Test Input** tab, click **Test step** (P12).
- The Portal tests are the user's: listed under "You do in the Portal", never reported done (P11).
