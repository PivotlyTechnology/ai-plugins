# Build order

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Every ⚠️ is one manage-workflow card for one call (P2).

## Phases

| # | Phase | Asks the user | Reads / calls | Writes (skill) | Card | Stops after |
|---|---|---|---|---|---|---|
| W0 | Intake | one message (F2) | — | — | — | the answer |
| W1 | Inventory | at most one follow-up (F2) | reads only (F2) | — | — | the answer |
| W2 | Plan | approve or change | — | the plan file and the planned preview, nothing on the platform (F3) | — | approval |
| W3 | Checks, nothing run | — | P5's reads and rules | — | — | no stop: W4 |
| W4 | Save | — | `validate_schema` | `create` (or `update` for a change), webhook and schedule triggers off (manage-workflow, P9) | ⚠️ preview open, the W3 result in its settings line, the triggers-off line | ✔ |
| W5 | How far to test | one question (F7) | — | — | — | the answer |
| W6 | Step tests (optional) | — | — | `test_step`, one per chosen step, in graph order (manage-workflow, P8) | ⚠️ one card per step | each failure |
| W7 | Fix and save | — | then W3 again | `update` (manage-workflow) | ⚠️ preview open | ✔ |
| W8 | Publish | — | then `get_publication` | `publish` (manage-workflow) | ⚠️ preview closed, triggers still off | ✔ |
| W9 | One full run (optional) | — | `get_run` while it runs | `run` (manage-workflow, P9) | ⚠️ the run card | ✔ |
| W10 | Switch on, hand off | whether the tests passed and it may go on | — | `update` (triggers on, test targets swapped for the real ones), then `publish` (manage-workflow, P9); the hand-off (P11) | ⚠️ update, then ⚠️ publish | the end |

- **Nothing runs by default (P3).** The default path is W0–W5, then W8 and, once the user confirms the Portal tests, W10: no `test_step`, `run`, `retry_run` or `execute_operation`. A step test or a full run only on the user's own choice, one card each; never because a check passed, never again unasked.
- Never skip W3: it runs after the plan is approved, and again after every W7 change. W7 only when a check or a test calls for a change. W9 never comes before W8. No phase starts before the one before it is done (F4). A user who wants it live at once says so; W10 then follows W8, still one card per call.
- A write never follows another write without its own card; W10's `update` and `publish` are two cards (P2).
- Report each ✔ from the result, not from the call: the save, its draft `version` and `meta.scheduleSync` (§10.1, §6.2.5); the publish, `data.version` (the publication number), confirmed with `get_publication` (`workflow.md` §9.1, §9.2). Then update the plan's Build status, re-deliver it and stop (F3).

## Intake

W0 is one message. Ask only what the request leaves open; give each as constrained choices with one marked (Recommended) (F2).

| Question | Choices | Recommend |
|---|---|---|
| How it starts | Manual start · Webhook (its methods; a verifier from §6.2.4: `bamboohr`, `intercom`, `todoist`, `mautic`, `easyparser`, `telegram`, `discord`, `redis`, `mailchimp`, `trello`, `baserow` or `x`, or signed-in callers) · Schedule (cadence; time zone, `UTC` by default, §6.2.5) | what the connectors allow: a connector's own subscription operations, or their lack, decide it (P7) |
| The systems | what is read, written or sent in each | — |
| On failure, per connector step | stop · continue · retry ×N · an alert path | the user's call; On error and Retries exist on connector steps only (P6). A Code Script step: never retry ×N, its own errors fail the same way every time (P14) |
| Trigger data sample | for a webhook or a manual start (P8) | never a credential in it (P4) |
| The folder | a published functional-area code from `list_published`, or none (manage-workflow's folder question, §10.1) | an unpublished code fails the save |
| Run As | blank: runs act as whoever starts them ("run it as me" means this) · a service account the user names exactly and confirms is one (`workflow-definition.md` §6.8.4, `workflow.md` §10.1) | blank; never guessed, never a person's username (P5 item 8) |
| Test target | for each step that writes or sends: a test channel, a test table | always one while testing (P9) |
| Python, when the request says "Python" without saying how (P14 item 1) | Code Script steps, one per visible stage, each with its own status, log and failure path · a saved script with imports, for code reused inside one job (manage-script and write-script, a related item on the user's yes, F1) · Pivotly Script steps, for scripts saved and published on their own | Code Script steps, for stages of one workflow |

- A webhook's verifier needs a secret allowed for this workflow: a Portal step (§6.2.4, P11).
- A schedule fire carries no trigger data, and a manual run carries only its `input` (§6.7).

## Inventory

W1 is reads only, no card, in this order (F2):

1. manage-workflow's `references/connectors.md`, its connector index, then **at most 5** connector cards per build (P7). A connector without a card is catalog only: its steps are "unverified", the catalog is its only source, and one cheap read is recommended as a step test. A card fact marked "not verified on dev" stays unverified until a test confirms it. A card's traps feed W3 (check 6); its error rows explain a failed step. manage-workflow's Code Script card counts toward the 5 (P14).
2. The catalog for each planned operation: `list_connectors`, `get_connector` (`name`; its `operations[].name`), `get_operation_schema` (`connectorName`, `operationName`; its `fields[]`: `field_slug`, `source.location`, `runtime_schema.location`, `semantic_type`, `requiredGroups`), then the connector card. Never plan a connector, operation or field the catalog doesn't list. These are reads, no approval; `execute_operation` is not a read: it runs the operation for real, so it is an execution with its own card, only when the user chooses it (P3).
3. The connections for each connector: `config-item_connection` `list_by_connector` (`connectorName`), under every connector name the card lists.
4. The slug: `get_by_slug`; when the user gives a name, not a slug, `list` with its `search` first (F1). Not found means no visible workflow has it (`workflow.md` §8.2, §3.4); the slug can still be taken by another item type or a deleted item (§10.1), which only the save reveals (another item type: 400 `22023`; another workflow, live or deleted: 409 `23505`; §11.4). Found means a "change": the plan shows **before → after** for every value that changes (F1).
5. Each Pivotly data step's system: `config-item_system` `get_by_slug`.
6. Related items (a domain, a script, a prompt, a data view): their tools' `get_by_slug`, and whether each is published where the step needs it (F1).

**The follow-up**, at most one message, for what the reads turned up (F2):
- several connections for a connector: which one; none: a Portal step (P11);
- a missing related item: create it through its own skill, with its own cards (Recommended), or name an existing one. Only on the user's yes (F1); on a no, it goes under "You do in the Portal", and the build goes on only with the steps that don't need it, or waits;
- ids only the user has (a channel, a pipeline). A real lookup instead (for example listing channels) is an `execute_operation`: one card each (P3);
- a named Run As account the user hasn't called a service account is asked about here, or at the latest before the save card (P5 item 8).

## The plan file

- Written from `references/plan-template.md`, its sections and order kept, as `<slug>-workflow-plan.md`, and delivered with the host's file delivery (F3).
- The slug suits the run routes: `^[a-z][a-z0-9_-]{0,99}$` (tool listing; `workflow.md` §6.1).
- Single source of truth: after every call, update Build status, the data-flow marks and Tests; re-deliver it at each stop and at the end.
- The planned workflow preview comes with it: manage-workflow's workflow preview of the planned `cfg_data`, noted "planned (not saved)". Drawing it writes nothing.
- Nothing before the plan is approved: the user approves it before W3, and approving it writes nothing and runs nothing (P2, F3).
- The plan says *what* to configure; this skill's authoring rules (`references/authoring.md`) turn it into the `cfg_data` manage-workflow's card checks and sends (P2).
- Plain words: no tool or operation named unless the user asks; Portal buttons in **bold**; gaps are open points, never guesses (P12, P13).

## Triggers during the build

P9 holds webhook and schedule triggers off until the user confirms the tests.

| Trigger | Held off by | Platform fact | Goes on |
|---|---|---|---|
| Webhook | the trigger's `enabled: false` in the W4, W7 and W8 saves and publish | serves calls only when `enabled` is truthy (§6.2.1, §6.2.2). Calls with a Bearer token or client credentials read the **draft's** triggers, signature-verified calls the **publication's** (`workflow.md` §6.5.2) | W10: `update` with `enabled: true`, then `publish` straight after |
| Schedule | the trigger's `enabled: false`, on the trigger object | the schedule sync reads the trigger's own `enabled`; an `enabled` inside `config` is dropped when the save rebuilds the config. The sync writes the schedule with the trigger's `enabled`, and a disabled schedule doesn't fire (§6.2.5). With every schedule off, `run` starts a normal run (§6.2.2) | W10: armed at the save, so the publish follows straight after |
| Manual start | nothing to hold off | a run starts only when someone asks for one (§6.2.2) | — |

- The save and publish cards carry "Triggers stay off until you confirm the tests" (P9).
- Keep trigger ids stable across saves: a trigger without an id gets a new one on every save, and schedules are matched by trigger id (§6.2.1, §6.2.5).
- No temporary Manual start is added for the full run.
- W10 switches on only on the user's word: in the no-run path once the user says the Portal tests passed; after a full run it follows the run view. One `update`, then one `publish`, each on its own card.
- Never switch on unasked (P9).

## Resume

After an interruption, a compaction or a stop on an error (F5):

1. Re-read the plan file and the live state: `get_by_slug` (the draft `version`), `get_publication` (`source_cfg_version`: does the publication match the draft, `workflow.md` §9.2), `list_runs`.
2. Mark what is saved, published, tested and run; show what remains.
3. Continue from the first unfinished phase. Never repeat a finished write, test or run.
4. A passed step test stays valid until that step, or an output path it reads, changes.
5. Ask W5 again for what remains: an earlier choice never carries over.

"continue the workflow build" routes here.

## Errors

On a failed call (F6):

1. Follow manage-workflow's error table for the error.
2. Record the failure in the plan's Build status.
3. Show what is saved and what is published (`get_by_slug`, `get_publication`), and the proposed fix.
4. Wait. Never retry unasked.

- A step that fails its test three times: stop testing it, record its last error as an open point, and give its Portal test sheet entry instead (F6).
- Read the envelope's `status` and `error`, not only the HTTP status (`workflow.md` §4.4): a failed step test is still HTTP 200 with `data.result` `"failed"` (`workflow.md` §10.15), and a run's start answers HTTP 200 whatever its envelope `status` when it succeeds, and for its 422 and 429 refusals (`workflow.md` §4.4, §10.1).
- A refusal because running workflows is turned off is not an error to fix: follow P4 (`references/testing.md`, When running is off). A 403 `ACCESS_DENIED`, `You do not have the workflow.execute permission.`, a step test's 503 or 504, or an unknown operation after a plugin update is not that.
