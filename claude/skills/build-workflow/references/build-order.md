# Build order

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Every ⚠️ is one manage-workflow card for one call (P2).

## Phases

| # | Phase | Asks the user | Reads | Writes or runs (through manage-workflow) | Card | Stops after |
| --- | --- | --- | --- | --- | --- | --- |
| W0 | Intake | one message of constrained choices (F2) | — | — | — | the answer |
| W1 | Inventory | at most one follow-up (F2) | Inventory's six reads, below | — | — | the answer |
| W2 | Plan | approve or change | — | the plan file and the planned preview; nothing on the platform (F3) | — | the approval |
| W3 | Checks, nothing run | — | P5's reads and rules | — | — | no stop: go on to W4 |
| W4 | Save | — | — | `create` (or `update` for a change), webhook and schedule triggers off (P9) | ⚠️ preview open, the W3 result in its settings line, the triggers-off line | ✔ |
| W5 | How far to test | one question (F7) | — | — | — | the answer |
| W6 | Step tests (optional) | — | — | `test_step`, one per chosen step, in graph order (P8) | ⚠️ one card per step | each failure |
| W7 | Fix and save | — | W3 again | `update` | ⚠️ preview open | ✔ |
| W8 | Publish | — | `get_publication` | `publish` | ⚠️ preview closed, triggers still off (the triggers-off line) | ✔ |
| W9 | One full run (optional) | — | `get_run` while it runs | `run` (P9) | ⚠️ the run card | ✔ |
| W10 | Switch on, hand off | whether the tests passed and it may go on | — | `update` (triggers on, test targets swapped for the real ones), then `publish` (P9); the hand-off (P11) | ⚠️ update, then ⚠️ publish | the end |

- Never skip W3: it runs after the plan is approved, and again after every W7 change. W7 only when a check or a test calls for a change. W9 never comes before W8. No phase starts before the one before it is done (F4). A user who wants it live at once says so; W10 then follows W8, still one card per call.
- A write never follows another write without its own card; W10's `update` and `publish` are two cards (P2).
- **The default path runs nothing** (P3): W0–W5, then W8 and, once the user confirms the Portal tests, W10. It holds no `test_step`, `run`, `retry_run` or `execute_operation`.
- After each ✔: report the result, update the plan's Build status and re-deliver the plan (F3), then STOP until the user answers.
- Report each ✔ from the result, not from the call: the save from its draft `version` and `meta.scheduleSync` (§10.1, §6.2.6); the publish from `data.version` (the publication number), confirmed with `get_publication` (`workflow.md` §9.1, §9.2).

## Intake

W0 is one message. Ask only what the request leaves open; give each as constrained choices with one marked (Recommended) (F2).

| Question | Choices | Recommend |
| --- | --- | --- |
| How it starts | Manual start · Webhook: its methods, and a verifier (§6.2.4: `bamboohr`, `intercom`, `todoist`, `mautic`, `easyparser`, `telegram`, `discord`, `redis`, `mailchimp`, `trello`, `baserow`, `retell_ai`, `zoom`, `whatsapp_business`, `vercel` or `x`) or signed-in callers (§6.2.3) · Schedule: cadence, time zone (`UTC` by default, §6.2.6) | what the connectors allow: a connector's own subscription operations, or their lack, decide it (P7) |
| The systems | what is read, written or sent in each | — |
| On failure, per connector step | stop · continue · retry ×N · an alert path | the user's call; On error and Retries go on connector steps only (P6, P19). A Code Script step: never retry ×N, since its own errors fail the same way every time (P14) |
| A sample of the trigger data | for a webhook or a manual start (P8) | never a credential in it (P4) |
| The folder | a published functional-area code from `list_published`, or none (manage-workflow's folder question, §10.1) | an unpublished code fails the save |
| Run As | blank, so runs act as whoever starts them ("run it as me" means this) · a service account the user names exactly and confirms is one (§6.8, `workflow.md` §10.1) | blank; never guessed, never a person's username (P5 item 8) |
| A test target | for each step that writes or sends: a test channel, a test table | always one while testing (P9) |
| Python, when the request says "Python" without saying how | Code Script steps, one per visible stage, each with its own status and log · a saved script with imports, for code reused inside one job (manage-script and write-script, a related item on the user's yes, F1) · Pivotly Script steps, for scripts saved and published on their own | Code Script steps, for stages of one workflow (P14 item 1) |

- A webhook's verifier needs a secret allowed for this workflow: a Portal step (§6.2.4, P11).
- A schedule fire carries no trigger data, and a manual run carries only its `input` (§6.7).
- No stop-switch question here: that is a W2 plan line, only in P27's cases.

## Inventory

W1 is reads only, no card, in this order (F2):
1. manage-workflow's `references/connectors.md`, its connector index, then **at most 5** connector cards per build (P7). A connector without a card is catalog only: its steps are "unverified", the catalog is its only source, and one cheap read is recommended as a step test. A card fact marked "not verified on dev" stays unverified until a test confirms it. Its traps feed W3 (check 6), its error rows explain a failed step. manage-workflow's Code Script card counts toward the 5 (P14).
2. The catalog for each planned operation: `list_connectors`, `get_connector` (`name`; its `operations[].name`), `get_operation_schema` (`connectorName`, `operationName`; its `fields[]` (`field_slug`, `source.location`, `runtime_schema.location`, `semantic_type`) and its `requiredGroups`), then the connector card. Never plan a connector, operation or field the catalog doesn't list. Reads, no approval. `execute_operation` is not a read: it runs the operation for real, an execution with its own card, only on the user's choice (P3).
3. The connections for each connector: `config-item_connection` `list_by_connector` (`connectorName`), under every connector name the card lists.
4. The slug: `get_by_slug`; for a name, not a slug, `list` with its `search` first (F1). Not found: no workflow has it, or the caller can't view it and it isn't restricted; a restricted one the caller can't view answers 403 `ACCESS_DENIED` `You don't have access to this item.` (`workflow.md` §8.2, §3.3). The slug can still be taken by another item type or a deleted item (§10.1), which only the save reveals (another item type: 400 `22023`; a workflow, or a deleted item of any type: 409 `23505`; §11). Found: a "change", and the plan shows **before → after** for every value that changes.
5. Each Pivotly data step's system: `config-item_system` `get_by_slug`.
6. Related items (a domain, a script, a prompt, a data view): their tools' `get_by_slug`, and whether each is published where the step needs it (F1).

**The follow-up:** at most one message (F2), for what the reads turned up:
- several connections for a connector: which one; none: a Portal step (P11);
- a missing related item: its own skill creates it, with its own cards (Recommended), or the user names an existing one (F1). On a no, it goes under "You do in the Portal", and the build goes on only with the steps that don't need it, or waits;
- ids only the user has (a channel, a pipeline). A real lookup instead (listing channels, say) is an `execute_operation`: one card each (P3);
- a named Run As account the user hasn't called a service account: ask here, or at the latest before the save card (P5 item 8).

## The plan file

- Written from `references/plan-template.md`, its sections and order kept, as `<slug>-workflow-plan.md`, and delivered with the host's file delivery (F3).
- The slug suits the run routes: `^[a-z][a-z0-9_-]{0,99}$` (tool listing; `workflow.md` §6.1). Best, one that also clears the Portal's pattern: a lowercase letter, then lowercase letters, digits and single hyphens, not ending with a hyphen (§14).
- The single source of truth: after every call, update Build status, the data-flow marks and Tests; re-deliver it at each stop and at the end.
- With it, the planned workflow preview: manage-workflow's workflow preview of the planned `cfg_data`, noted "planned (not saved)". Drawing it writes nothing.
- Nothing before the plan is approved (P2): the user approves it before W3. Approving it writes nothing and runs nothing (F3).
- The plan says what to configure; this skill's authoring rules (`references/authoring.md`) turn it into the `cfg_data` manage-workflow's card sends (P2).
- Plain words: no tool or operation names unless the user asks (a connector's operation in the steps table is fine); gaps are open points, never guesses (P12, P13).

## Triggers during the build

P9 holds webhook and schedule triggers off until the user confirms the tests.

| Trigger | Held off by | Platform fact | Goes on |
| --- | --- | --- | --- |
| Webhook | `enabled: false` in the W4, W7 and W8 saves and publish | served only while `enabled` is truthy (§6.2.1, §6.2.3); Bearer-token and client-credential calls read the **draft's** triggers, signature-verified ones the **publication's** (`workflow.md` §10.14) | W10: `update` with `enabled: true`, then `publish` straight after |
| Schedule | `enabled: false` on the trigger object | the sync reads the trigger's own `enabled` (one inside `config` is dropped by the rebuild) and writes the schedule with it; a disabled schedule doesn't fire (§6.2.6); with every schedule off, `run` starts a normal run (`workflow.md` §6.5.3) | W10: the schedule is armed at the save, so the publish follows straight after |
| Manual start | nothing to hold off | a run starts only when someone asks for one (§6.2.2) | — |

- The save and publish cards carry "Triggers stay off until you confirm the tests".
- Keep trigger ids stable across saves: a trigger without an id gets a new one on every save, and schedules are matched by trigger id (§6.2.1, §6.2.6).
- No temporary Manual start is added for the full run.
- W10 asks whether the tests passed and it may go on (no-run path: once the user says the Portal tests passed; else after the run view). Its publish card, for a signed webhook or a schedule, carries manage-workflow's line on who those runs act as; a later 409 "no owner" is handled by manage-workflow's error table.
- Never switch on unasked (P9).

## Resume

After an interruption, a compaction or a stop on an error (F5):
1. Re-read the plan file and the live state: `get_by_slug` (the draft `version`), `get_publication` (`source_cfg_version`: does the publication match the draft, `workflow.md` §9.2), `list_runs`.
2. Mark what is saved, published, tested and run; show what remains.
3. Continue from the first unfinished phase. Never repeat a finished write, test or run.
4. A passed step test stays valid until that step, or an output path it reads, changes.
5. Ask W5 again for what remains: an earlier choice never carries over.

## Errors

On a failed call (F6):
1. Follow manage-workflow's error table for the error.
2. Record the failure in the plan's Build status.
3. Show what is saved and what is published (`get_by_slug`, `get_publication`), and the proposed fix.
4. Wait. Never retry unasked.

- Three failed step tests of one step: stop testing it, record its last error as an open point, and give its Portal test sheet entry instead (F6).
- Read the envelope's `status` and `error`, not only the HTTP status (`workflow.md` §4.4): a failed step test is still HTTP 200 (`workflow.md` §10.16), with `data.result` `"failed"` (seen on dev, 2026-11-17: manage-workflow's step-test facts), and a run's start answers HTTP 200 when it succeeds and for its 422 and 429 refusals, whatever its envelope `status` (`workflow.md` §10.1).
- A refusal because running is off is no error to fix: `references/testing.md` (P4).
