How to test one step, stop a run that is already executing, and run a failed run again, using workarounds verified live while `test_step`, `cancel_run` and `retry_run` don't work on the current engine; read it whenever the user wants to test a step, stop a run, or retry one.

# Testing a step, stopping a run, running again

Verified on the dev tenant on 2026-10-28. Recheck the plain operations first (`test_step`, `cancel_run`, `retry_run`): if one works again, use it and tell the user these workarounds are no longer needed.

## Why the plain operations fail today

| Operation | What happens | Cause |
|---|---|---|
| `test_step` | Until 2026-11-04: `404` with the bare message `not found`, for every workflow and step (the Portal's step **Test** button too). The step test then moved to a new step-test service, and the tool follows it; not yet rechecked live | Old: the workflow engine had no step-test route in this deployment. New: when the step-test service isn't configured or doesn't answer, the call fails with 503 or 504: use the sandbox run below |
| `cancel_run` on a run that is executing | Answers `complete` / `canceled` at once, but the run keeps going and later ends `success` | A run stays `pending` while it executes (the engine never sets `processing`), so the cancel takes the "not started" path and only marks the record. The engine doesn't see it and overwrites the result when it finishes |
| `cancel_run` on a run that never started | Works (`complete` / `canceled`) | — |
| `retry_run` | Creates a new run that stays `pending` forever (`workflow_version` `null`, no steps) | It creates the run the old way, without a publication or the marker the engine claims runs by. Only `run` starts runs the engine picks up |

**Status while running:** `get_run` shows `pending` for the whole time a run executes. To tell "waiting" from "running", look at `step_logs`: entries appear and loop iterations grow while it runs. Report "running" when they do.

## Test one step: the sandbox run

Use this instead of `test_step`. It runs the step for real (same side effects as a step test) in a small companion workflow, so the real workflow and its publication are untouched.

1. **Read** the workflow (`get_by_slug`) and pick the step under test. If it is nested (inside a loop or branch), take the parent step with its whole subtree, or wrap the step in a `foreach` over a one-item list.
2. **Find what it reads.** List every `${<id>…}` reference in the step's `config`. Each `<id>` is an upstream step to mock.
3. **Mock each upstream step under the same id**, so the references resolve unchanged:
   - output is an object → a `variable` `initialize` step whose `variables` is that object (`${<id>.field}` and `${<id>}` both work);
   - output is a list or anything else → a `compose` step whose `expression` is a **text** Python literal, e.g. `"${[{'id': 999, 'title': 'sample'}]}"`. Write `True`, `False`, `None` (not `true`, `false`, `null`). ⚠️ A non-text `expression` (a raw JSON list or object) crashes the whole run with `'list' object has no attribute 'find'`;
   - for `${item}` / `${index}`: put the step inside a `foreach` over a one-item list of the sample item.
   Ask the user for a realistic sample, or take it from a past run's `get_run` output.
4. **Save the sandbox** as a separate workflow `<slug>-steptest` (one per workflow; reuse it by `update` next time): the mock steps first (one start step, the others chained), then the step under test, same `defaults` and connections as the original. Card: create (or update) → publish → run, each confirmed, saying the step really executes.
5. **Read the result** with `get_run`: the step's `result_data.output` is what the real step returns; on failure, `result_meta_data.error_message`. Explain it, propose the fix in the real workflow, and offer to rerun the sandbox after the change.
6. **Clean up** anything the step wrote (sample records), with the user's OK. **Keep the sandbox workflow** for the next test: never delete it as cleanup. A delete is permanent (the workflow and its publication go, and its slug can never be used again), so it happens only when the user asks for it, after the double confirmation in SKILL.md. Its only trigger is manual, so it never runs by itself.

Verified: a sandbox with a mocked list upstream ran the real `foreach` → `pivotly_data` `upsert` and returned the saved record.

## Stop a run that is executing: the stop switch

`cancel_run` can't stop an executing run, and turning the workflow off (`update` with `enabled: false`) doesn't either: it only makes webhooks refuse new runs. Every run ends by itself within 30 minutes. For workflows that loop or run long, build a stop switch in **before** it's needed:

1. Choose a flag the user can set without editing the workflow, e.g. a record in a domain they can write (`source` = `stop-<workflow slug>`).
2. In each loop round, first read the flag (`pivotly_data` `read` with that filter, `limit` 1), then `variable` `set` `stop` = `${len(steps['<read step id>'])}`.
3. Make the loop condition check it: `do_while` `condition` `${var.n < 100 and var.stop == 0}`. For a `foreach`, put the work inside a `condition` on `${var.stop == 0}`.
4. To stop: the user (or you, with their OK) adds the flag record; the loop finishes the round in progress and exits; the run ends `success`. Afterwards delete the flag, or the next run stops at once.

Verified: a flag added during round 3 ended the loop after round 5 of 8 (`rounds=5 stopped=1`).

## Run a failed run again

`retry_run` doesn't start anything. Use `run` instead (its own card): it executes the **current** publication. Tell the user the difference:

- Manual runs have no trigger data, so `run` is equivalent to a retry.
- Webhook runs carry the caller's payload, which `run` can't resend: ask the user to resend it from the calling system.
- If a `retry_run` was already made, it sits `pending` and counts toward the 3-run limit: `cancel_run` it (that works on a run that never started).
