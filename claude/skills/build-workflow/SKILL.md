---
name: build-workflow
description: "Coordinates one Pivotly workflow build from a description: intake questions, a Markdown plan file with a planned workflow preview, checks that run nothing, a save and a publish with webhook and schedule triggers held off until the tests pass, then switch-on and a Portal hand-off. Every write and every run goes through manage-workflow, one approved card per call. Step tests and one full run happen only when the user chooses them, each on its own card; when running workflows from Claude is turned off it hands over a Portal test sheet instead. A one-step change, a run outside a build and show-me requests go to manage-workflow. Use it whenever someone wants a workflow or an automation planned and built end to end, even without naming Pivotly, e.g. build me a workflow that…, automate: when a deal closes, post to Teams, plan a workflow from this spec, continue the workflow build."
category: core
---

```skill
category: core
```

# Build a workflow

`§` numbers cite the Workflow API reference (internal, not shipped with this skill); `F…` and `P…` are this skill's own policies. manage-workflow's rules are named by what they are, never by its ids.

## What this skill does

A workflow is a config item of `item_type` `workflow` whose `cfg_data` holds `triggers` and `steps` (§1). Saving changes the draft; nothing runs from the draft until a publish freezes it into a numbered publication, which every run, webhook call and schedule fire uses (§1, §9.1). This skill is a **coordinator** for **one workflow per build**, new or a change to one the user names (F1):

1. intake and read-only inventory (W0, W1);
2. a Markdown **plan file** with the planned workflow preview (W2, F3);
3. checks that run nothing (W3, P5);
4. a save with triggers off (W4), the testing question (W5), optional step tests (W6), fixes (W7);
5. a publish with triggers still off (W8), an optional full run (W9);
6. switch-on and the Portal hand-off (W10, P9, P11).

**Load manage-workflow first** and follow it for every `config-item_workflow` write and execution: its `validate_schema` step, its Review card with the workflow preview, its warning lines and its error table (P2). This skill says *what* to configure; manage-workflow's Building steps turn the plan into `cfg_data`, and this skill never authors `cfg_data` beyond what P6 checks (P2).

## Safety and gates

- **One card per call (P2).** Every workflow write (`create`, `update`, `publish`) and every execution (`test_step`, `run`, `retry_run`, `execute_operation`) is one call on its own manage-workflow card. Never a chain, never a batch, never a save and a publish on one approval. "Build it and turn it on" said in one breath is still separate cards.
- **Nothing runs by default (P3).** The default path is W0–W5, W8 and, once the user confirms the Portal tests, W10: no `test_step`, `run`, `retry_run` or `execute_operation`. A step test or a full run happens only on the user's own choice (W5, or a later request), one card each. Never run because a check passed; never run again unasked.
- **Saving is not publishing (§8.5, §9.1).** A save writes the draft only; a publish creates a new publication every time, even when nothing changed (§9.1). Report the save, then offer the publish; the publish card shows what was saved (draft version, triggers off).
- **Triggers off until the tests are confirmed (P9).** Webhook and schedule triggers are saved and published with `enabled: false` (W4, W7, W8). W9 never comes before W8. W10 switches them on only after the user confirms the tests; never unasked.
- **Nothing before the plan is approved (P2).** Approving the plan writes nothing and runs nothing (F3).
- **Related items only on a yes (F1).** A missing domain, script, prompt or data view is offered, never created automatically; its own skill creates it with its own cards.
- **Never claim a Portal step done (P11).** Connections, secrets, Run As delegation, data access and Portal tests are the user's; list them, never mark them done.
- **Never advance a phase unasked.** No phase starts before the one before it is done (F4). After each ✔ card, report the result, update the plan, and stop.
- **Never retry a failed call unasked (F6).**
- **No credentials** in a plan, a Test Input or a run's `input` (P4, §10.1); an `engine_request.url` is never shown or reconstructed (it is always `"[redacted]"`).
- **A Pivotly data or ingest step holds the record's own values only (P8 item 6):** no `_expands` or `_parameters` in its `pd_data` / `pi_record_data`, and a write as another user or a rule-set skip is refused, as manage-workflow's rule for Pivotly data steps says. "Run it as" an account stays P5's Run As.

## Review card

Every ⚠️ step in this skill is a **manage-workflow card**, never one of this skill's own (P2):

1. Follow manage-workflow's Review card render procedure. The HTML card is required wherever the client can render it; its Markdown fallback only when the card tools are unavailable or the call fails.
2. Before a save card, the definition check runs on exactly the args that will be sent (`validate_schema`, only if the live tool lists it; see `references/checks.md`).
3. Add this skill's lines to the card: the W3 result in the save card's settings line (P5); "Triggers stay off until you confirm the tests" on the save and publish cards (P9); the test target for a step that writes or sends (P9); "The steps you tested that write will write again" on a run card (P3).
4. End the turn after the card. Call only after the user's button click or reply. A requested change → rebuild, check again, new card.

Every ⚠️ step below ends: → manage-workflow's card (render, then wait).

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. Tools appear under exactly the names below (no server prefix).
- Reading the connector catalog needs `workflow.create` or `workflow.edit`; a save `workflow.create` / `workflow.edit`; a publish `workflow.publish`; a run and a step test `workflow.execute` (§3.3). A missing one answers 403 `You do not have the <code> permission.` (§3.3): report it, never work around it.
- A publish checks `default_run_as_username` against the publisher; Run As delegation is a Portal step (§6.3, P11).

## Tools this skill calls itself (reads only)

| Tool · operation | Args | Gives |
|---|---|---|
| `config-item_workflow` `get_by_slug` | `slug` | the workflow to change (its `id`, `version` and `cfgData`: reads spell it `cfgData`, saves `cfg_data`), or 404: no visible workflow has the slug (§8.2, §3.4) |
| `config-item_workflow` `get_publication` | `slug` | `data` null = never published; else `version` (publication number) and `source_cfg_version` (§9.2) |
| `config-item_workflow` `list_runs` / `get_run` / `get_run_logs` | `slug` (+ `page`, `limit`) / `slug`, `id` / `executionId` | runs newest first; one run with its `step_logs` tree; flat step logs (§10.2, §10.3, §10.12) |
| `config-item_workflow` `list_connectors` / `get_connector` | — / `name` | active connectors; one connector with its active `operations` (§10.7, §10.11) |
| `config-item_workflow` `get_operation_schema` / `get_operation` | `connectorName`, `operationName` | the operation's input `fields` (`field_slug`, `source.location`); its `output_schema` and `error_code_slugs` (§10.8, §10.9) |
| `config-item_workflow` `validate_schema` | `validate_schema_as` + the exact `create` / `update` args | the save's own checks, nothing written (tool listing) |
| `config-item_connection` `list_by_connector` / `get_connection` | `connectorName` / `slug` | the connections of a connector; one connection (F2, P5) |
| `config-item_system` `get_by_slug` | `slug` | each Pivotly data step's system (F2) |
| `config-item_functional-area` `list_published` | — | published area codes for the folder question (§6.1) |
| `config-item_domain`, `config-item_script`, `config-item_data-view`, `operation_prompt` `get_by_slug` | `slug` | a related item: exists or not (F1) |

Their writes belong to their own skills (F1). Read the envelope's `status` and `error`, not only the HTTP status (§4.4). Output shapes not listed here are undocumented in the tool listing: read the result before chaining.

## Pipeline

| # | Phase | Asks | Calls | Card | Stops after |
|---|---|---|---|---|---|
| W0 | Intake | one message of constrained choices (F2) | — | — | the answer |
| W1 | Inventory | at most one follow-up (F2) | reads only | — | the answer |
| W2 | Plan | approve or change | — (plan file + planned preview, F3) | — | approval |
| W3 | Checks, nothing run | — | P5's reads and rules | — | — |
| W4 | Save | — | manage-workflow `create` (or `update`), triggers off (P9) | ⚠️ preview open, W3 result in its settings line → render, then wait | ✔ |
| W5 | How far to test | one question (F7) | — | — | the answer |
| W6 | Step tests (optional) | — | `test_step`, one per chosen step, graph order (P8) | ⚠️ one card per step → render, then wait | each failure |
| W7 | Fix and save | — | manage-workflow `update`, then W3 again | ⚠️ preview open → render, then wait | ✔ |
| W8 | Publish | — | manage-workflow `publish`, then `get_publication` | ⚠️ preview closed, triggers still off → render, then wait | ✔ |
| W9 | One full run (optional) | — | `run`, then `get_run` while it runs (P9) | ⚠️ the run card → render, then wait | ✔ |
| W10 | Switch on, hand off | whether the tests passed and it may go on | manage-workflow `update` (triggers on), then `publish` (P9); hand-off (P11) | ⚠️ update, then ⚠️ publish, each → render, then wait | end |

- Never skip W3. A write never follows another write without its own card. W7 only when a check or a test calls for a change (F4).
- After each ✔: update the plan's Build status and re-deliver the plan (F3), then STOP until the user answers.
- Read `references/build-order.md` before W0: every phase in full, intake, inventory, the plan file, triggers, resume (F5) and errors (F6).

## Checks (W3)

Eight checks, all reads and rules, no approval: definition (`validate_schema`), catalog (`get_operation_schema`), connections (`list_by_connector`), graph (P6), mapping (P8 item 2), the connector cards' output shapes and traps, related items (P5), Run As: blank, or a named service account warned about before the save card (P5 item 8).
Report each result and what wasn't checked (live data, access at run time, connector behaviour) in the plan's Checks table and the save card's settings line (P5).
Read `references/checks.md` for each check, the graph rules and the mapping procedure.

## Testing (W5)

Ask one constrained question after the save, never preselected, never answered by the plan approval (F7):

| Option | What happens |
|---|---|
| **No run** | the Portal test sheet (P4); the only option when running is off |
| **Test chosen steps** | the steps P8 item 4 picks, named; the rest mocked |
| **One full run as well** | after the publish, triggers off (P9) |

**Recommend** (P8 item 4): test the steps whose output later steps map from (usually the reads at the start) and every catalog-only connector; mock writes and sends unless the user wants them run; recommend one full run only when control flow matters (loops, conditions, failure paths, On error, Retries). An earlier answer never carries over (F5).
**Running off** (P4): the live tool lacks `test_step` or `run`, or a call is refused because running workflows is turned off → say P4's message once, offer only "No run", retry nothing. Not the same: 403 `ACCESS_DENIED`; a 503 or 504 from a step test; an unknown operation after a plugin update (the check-version skill).
Read `references/testing.md` for step tests, the full run and the Portal test sheet, and `references/mapping.md` for where each `${…}` value comes from and how it is marked.

## Hand-offs

| Skill | What goes there |
|---|---|
| manage-workflow | every workflow write and execution in a build (P2); outside a build: a one-step change, a run, a retry, "show me" (P1) |
| manage-domain | a related domain, on the user's yes (F1) |
| manage-script, write-script | a related script, on the user's yes (F1) |
| manage-prompt | a related prompt, on the user's yes (F1) |
| manage-data-view | a related data view, on the user's yes (F1) |
| manage-connection | connection lookups; creating or reconnecting one is a Portal step (F1, P11) |
| manage-system | the system of a Pivotly data step |
| manage-functional-area | the folder's area code |
| admin-data-access-control | drafted Portal steps: data access for the run's account in a system (P11) |
| manage-variables-secrets | drafted Portal steps: secrets, allowed secrets, verifier secrets (P11) |

Say in one line when a request goes to another skill (P1).

## References

- `references/build-order.md`: before W0, and at every phase change; resume and errors.
- `references/checks.md`: at W3, and after every W7 change.
- `references/testing.md`: at W5 and before any step test, full run or Portal test sheet.
- `references/mapping.md`: while planning the data flow (W2) and before each step test.
- `references/plan-template.md`: when writing the plan (W2); keep its sections and order.
- `references/worked-example.md`: a whole build, once, before the first plan.
- manage-workflow's `references/connectors.md`, then its connector index and **at most 5** connector cards per build (P7). A connector without a card is catalog only and unverified.

## User phrasing → route

| The user says | Goes to |
|---|---|
| "build me a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build" | this skill (W0, or F5 to continue) |
| inside a build: "just check it, don't run anything", "test the steps", "run it once", "turn it on" | this skill (W5, W6, W9, W10) |
| "create a workflow called X" with its steps given, "add a step", "change this step", "make it retry" | manage-workflow |
| "test the load-orders step", "run it", "retry that run", "stop that run", "publish it", "turn it off", "delete the workflow" | manage-workflow |
| "show me the workflow", "show me that run" | manage-workflow |
| "why did my run fail" | manage-workflow; this skill only for a build in progress (F6) |

## Plain words for the user (P12)

The plan and the replies name no tool or operation unless the user asks. A connector's operation in the plan's steps table is fine: it is what the Portal shows. Portal buttons are in **bold** (**Execute step**, **Test step**). Gaps are open points, never guesses; a check only the user can make is a Portal test, not an open point (P13).

## Pitfalls

- **A schedule-only workflow's `run` arms its schedules and starts nothing** (`scheduled: true`) while one of its schedules is on; with every schedule off it starts a normal run. So schedules stay off for the full run (§10.1, P9). If `scheduled: true` comes back, nothing ran: say so, never run again unasked.
- **A run's `success` doesn't mean every step succeeded** (P10): read the step log tree; call out "success with failed steps". Never count a retried step's attempts: only the last is recorded (P10).
- **An unknown name in `${…}` resolves to empty, with no error** (P6), but a field read on a text output fails with `expression_error`: read it whole, as `${<id>}` (P6). A step test's `config_resolved` shows the empty value (P8).
- **Only the first start step runs, and `switch` never routes** (P6; how the engine applies `runAfter` is not documented, §6.4.1).
- **A step test runs the step alone**, without its edges, On error, Retries or loop: control flow shows only in a full run (P8, §10.15).
- **A failed step test is still HTTP 200**: only `data.result` `"failed"` says so (§10.15).
- **A run without input has no trigger data** (§6.7, P8); a schedule fire never has any (§6.5.3).
- **A `foreach` over a `${…}` expression that gives an empty list fails**: guard it with a condition (P6).
- **A default Run As names a service account, never a person** (§6.3, P5 item 8): "run it as me" leaves `default_run_as_username` blank, so runs act as whoever starts them (§10.1). A person's username, the user's own included, fails the save with `RUN_AS_USERNAME_NOT_FOUND` (§6.3).
- **`enabled: false` goes on the trigger object**: an `enabled` inside a schedule trigger's `config` is dropped at save (§6.5.3). Keep trigger ids stable across saves: schedules are matched by trigger id (§6.5.1).
- **The save checks top-level steps only**; nested steps are stored as sent (§6.4). On a Pivotly connector step, `config` keys that aren't catalog fields at their location are removed silently (§6.4).
