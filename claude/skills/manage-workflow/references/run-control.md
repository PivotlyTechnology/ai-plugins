How `test_step`, `cancel_run` and `retry_run` really behave on the current engine, and the workarounds still needed (a sandbox run, a stop switch); read it whenever the user wants to test a step, stop a run, or run one again.

# Testing a step, stopping a run, running again

First verified on the dev tenant on 2026-10-28; the plain operations were rechecked on 2026-11-17. Each run, test or retry here is optional and gets its own card (SKILL.md: running is optional).

## What the plain operations do today

| Operation | What happens (dev, 2026-11-17) | So |
|---|---|---|
| `test_step` | Works. It runs one step through the engine, stores nothing, and answers HTTP 200 with `result`, `output`, `error` and `config_resolved`, among others. A failed step is `result: "failed"`, still HTTP 200. When the step-test service isn't configured or doesn't answer, the call fails with 503 or 504 | Use it, one card per step. On 503 or 504, use the sandbox run below |
| `cancel_run` on a run that is executing | Answers `complete` / `canceled` at once, but the run keeps going: its writes and sends continue, and its result is overwritten when it ends (it ended `success`) | A cancel only marks the record. Tell the user the work may continue. For long or looping runs, build the stop switch below beforehand |
| `cancel_run` on a run that never started | Works (`complete` / `canceled`; 2026-10-28) | — |
| `retry_run` | Works. It starts a new run that the engine picks up. The run executes the workflow's **current** publication, not the version the original run used, and re-sends the original run's input | Use it, saying which version runs (below) |

**Status while running:** `get_run` shows `pending` for the whole time a run executes (confirmed 2026-11-17). To tell "waiting" from "running", look at `step_logs`: entries appear and loop iterations grow while it runs. Report "running" when they do.

## Test one step: the sandbox run

Use this when `test_step` is unavailable (503 or 504), or when the step's place in the flow matters: its edges, its On error setting, a loop around it. A step test runs the step alone and shows none of these. The sandbox runs the step for real (the same side effects as a step test) in a small companion workflow, so the real workflow and its publication are untouched.

1. **Read** the workflow (`get_by_slug`) and pick the step under test. If it is nested (inside a loop or branch), take the parent step with its whole subtree, or wrap the step in a `foreach` over a one-item list.
2. **Find what it reads.** List every `${<id>…}` reference in the step's `config`. Each `<id>` is an upstream step to mock.
3. **Mock each upstream step under the same id**, so the references resolve unchanged:
   - output is an object → a `variable` `initialize` step whose `variables` is that object (`${<id>.field}` and `${<id>}` both work; never `${<id>.data.field}`, which is empty on a variable step);
   - output is a list or anything else → a `compose` step whose `expression` is a **text** Python literal, e.g. `"${[{'id': 999, 'title': 'sample'}]}"`. Write `True`, `False`, `None` (not `true`, `false`, `null`). ⚠️ A non-text `expression` (a raw JSON list or object) crashes the whole run with `'list' object has no attribute 'find'`;
   - for `${item}` / `${index}`: put the step inside a `foreach` over a one-item list of the sample item.
   Ask the user for a realistic sample, or take it from a past run's `get_run` output.
4. **Save the sandbox** as a separate workflow `<slug>-steptest` (one per workflow; reuse it by `update` next time): the mock steps first (one start step, the others chained), then the step under test, same `defaults` and connections as the original. Card: create (or update) → publish → run, each confirmed, saying the step really executes.
5. **Read the result** with `get_run`: the step's `result_data.output` is what the real step returns; on failure, `result_meta_data.error_message`. Explain it, propose the fix in the real workflow, and offer to rerun the sandbox after the change.
6. **Clean up** anything the step wrote (sample records), with the user's OK. **Keep the sandbox workflow** for the next test: never delete it as cleanup. A delete is permanent (the workflow and its publication go, and its slug can never be used again), so it happens only when the user asks for it, after the double confirmation in SKILL.md. Its only trigger is manual, so it never runs by itself.

Verified: a sandbox with a mocked list upstream ran the real `foreach` → `pivotly_data` `upsert` and returned the saved record.

## Stop a run that is executing: the stop switch

`cancel_run` can't stop an executing run: on 2026-11-17 the engine went on to the end, and the run's `canceled` turned into `success`. Turning the workflow off (`update` with `enabled: false`) doesn't stop it either: it only makes webhooks refuse new runs. Every run ends by itself within 30 minutes. For workflows that loop or run long, build a stop switch in **before** it's needed:

1. Choose a flag the user can set without editing the workflow, e.g. a record in a domain they can write (`source` = `stop-<workflow slug>`).
2. In each loop round, first read the flag (`pivotly_data` `read` with that filter, `limit` 1), then `variable` `set` `stop` = `${len(steps['<read step id>'])}`.
3. Make the loop condition check it: `do_while` `condition` `${var.n < 100 and var.stop == 0}`. For a `foreach`, put the work inside a `condition` on `${var.stop == 0}`.
4. To stop: the user (or you, with their OK) adds the flag record; the loop finishes the round in progress and exits; the run ends `success`. Afterwards delete the flag, or the next run stops at once.

Verified: a flag added during round 3 ended the loop after round 5 of 8 (`rounds=5 stopped=1`).

## Run a failed run again

`retry_run` works (2026-11-17). Before its card, tell the user:

- **It runs the current publication.** If the workflow was changed and published since the failed run, the retry runs the new version, not the one that failed.
- **It re-sends the original run's input:** a webhook caller's payload, or the input the run was started with.
- **Every step runs again from the start.** Writes and sends that succeeded the first time happen again.

`run` (its own card) also executes the current publication, but with only the input you send it. Use it when the user wants a fresh run rather than a repeat.
