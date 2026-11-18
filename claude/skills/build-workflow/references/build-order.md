# Build order

`§` cites the Workflow API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. Every ⚠️ is one manage-workflow card for one call (P2).

## Phases

| # | Asks the user | Reads | Writes or runs (skill) | Card | Stops after |
|---|---|---|---|---|---|
| W0 Intake | one message of constrained choices, only for what the request leaves open (F2) | — | — | — | the answer |
| W1 Inventory | at most one follow-up message (F2) | connector notes and ≤5 cards (P7), catalog, connections, slug, systems, related items | — | — | the answer |
| W2 Plan | approve or change the plan | — | the plan file and the planned preview (F3); nothing on the platform | — | approval |
| W3 Checks | — | P5's reads and rules (`references/checks.md`) | nothing | — | — (go on to W4) |
| W4 Save | — | — | `create`, or `update` for a change (manage-workflow); webhook and schedule triggers `enabled: false` (P9) | ⚠️ preview open; W3 result in the settings line; triggers-off line | ✔ |
| W5 How far to test | one question (F7) | — | — | — | the answer |
| W6 Step tests | — | — | `test_step`, one per chosen step, in graph order (manage-workflow; P3, P8) | ⚠️ one card per step | each failure |
| W7 Fix and save | — | — | `update` (manage-workflow), then W3 again | ⚠️ preview open | ✔ |
| W8 Publish | — | `get_publication` after it | `publish` (manage-workflow); triggers still off | ⚠️ preview closed; triggers-off line | ✔ |
| W9 Full run | — | `get_run` while it runs | `run` (manage-workflow), only on the user's W5 choice, after W8 (P9) | ⚠️ the run card | ✔ |
| W10 Switch on, hand off | whether the tests passed and it may go on (P9) | — | `update` with triggers `enabled: true` and test targets swapped for real ones, then `publish` (manage-workflow); the hand-off (P11) | ⚠️ update, then ⚠️ publish | end |

- Never skip W3; no phase starts before the one before it is done; a write never follows another write without its own card; W9 never before W8 (F4).
- **Default path** (P3, F4): W0–W5, then W8, and W10 once the user says the Portal tests passed. It holds no `test_step`, `run`, `retry_run` or `execute_operation`.
- **A user who wants it live at once** says so; W10 then follows W8, still one card per call (P9).
- **Report each ✔ from the result**, not from the call: the save's draft `version` and `meta.scheduleSync` (§8.5, §6.5.3); the publish's `data.version` (publication number), confirmed with `get_publication` (§9.1, §9.2).

## Intake

W0 is one message. Ask only what the request leaves open; give each as constrained choices with one marked (Recommended) (F2).

| Question | Choices | Recommend |
|---|---|---|
| How it starts | Manual start · Webhook (methods; verifier `bamboohr`, `intercom`, `mailchimp` or `telegram`, §6.5.2, or signed-in callers, §10.13) · Schedule (cadence; time zone, `UTC` by default, §6.5.3) | what the connectors allow: a connector's own subscription operations, or their lack, decide it (P7) |
| Systems | what is read, written or sent in each | — (from the request) |
| On failure, per connector step | stop · continue · retry ×N · an alert path (P6) | the user's call; On error and Retries exist on connector steps only (P6) |
| Sample trigger data | a JSON sample, for a webhook or a manual start (P8) | never a credential in it (P4) |
| Folder | a published functional-area code from `config-item_functional-area` `list_published`, or none (manage-workflow's folder question; §6.1) | — (an unpublished code fails the save, §6.1) |
| Run As | blank, so runs act as whoever starts them ("run it as me" means this) · a service account the user names exactly and confirms is one (§6.3, §10.1) | never guessed, never a person's username (P5 item 8) |
| Test target, per step that writes or sends | a test channel, a test table (P9) | always a test target while testing |

- A webhook's verifier needs a secret allowed for this workflow (§6.5.2): a Portal step (P11).
- A schedule fire carries no trigger data (§6.5.3, §6.7); a manual run carries only its `input` (§6.7).

## Inventory

W1 is reads only, no card, in this order (F2):

1. manage-workflow's `references/connectors.md`, then its connector index, then **at most 5** connector cards (P7). A connector without a card is catalog only: its steps are "unverified", and one cheap read is recommended as a step test (P7, P8 item 4).
2. The catalog for each planned operation: `list_connectors`, `get_connector` (`name`), `get_operation_schema` (`connectorName`, `operationName`) (§10.7, §10.11, §10.8). Never plan a connector, operation or field the catalog doesn't list (P7).
3. Connections for each connector: `config-item_connection` `list_by_connector` (`connectorName`), under every connector name the card lists (F2).
4. The slug: `config-item_workflow` `get_by_slug`. Not found = no visible workflow has it (§8.2, §3.4); the slug can still be taken by another item type or a deleted item (§6.1), which only the save reveals (409 `23505`, §11.3). Found = a "change": the plan shows **before → after** for every value that changes (F2).
5. Each Pivotly data step's system: `config-item_system` `get_by_slug` (F2).
6. Related items (a domain, a script, a prompt, a data view): their tools' `get_by_slug`, and whether they are published where the step needs it (F1).

**One follow-up message**, at most, for what the reads turned up (F2):
- several connections for a connector: which one;
- none: a Portal step (P11);
- a missing related item: create it through its own skill, with its own cards (Recommended), or name an existing one (F1). On a no, it goes under "You do in the Portal", and the build goes on only with the steps that don't need it, or waits (F1);
- ids only the user has (a channel, a pipeline). A real lookup instead (for example listing channels) is an `execute_operation`: one card each (P3).

## The plan file

- Written from `references/plan-template.md`, sections and order kept, as `<slug>-workflow-plan.md`, and delivered with the host's file delivery (F3).
- The slug suits the run routes: `^[a-z][a-z0-9_-]{0,99}$` (tool listing; §6.1).
- **Single source of truth:** after every call update Build status, the data-flow marks and Tests; re-deliver it at each stop and at the end (F3).
- **The planned workflow preview** comes with it: manage-workflow's workflow preview of the planned `cfg_data`, noted "planned (not saved)". Drawing it writes nothing (F3).
- The user approves the plan before W3. Approving writes nothing and runs nothing (F3, P2, P3).
- It says what to configure; manage-workflow's Building steps turn it into `cfg_data` (P2).
- Plain words: no tool or operation names unless asked; a connector's operation in the steps table is fine (P12).

## Triggers during the build

P9 holds webhook and schedule triggers off until the user confirms the tests.

| Trigger | Held off by | Platform fact | Goes on |
|---|---|---|---|
| Webhook | the trigger's `enabled: false` in the W4, W7 and W8 saves and publish | a webhook trigger serves calls only when `enabled` is truthy (§6.5, §6.5.2); calls with a Bearer token or client credentials read the **draft's** triggers, signature-verified calls the **publication's** (§6.5.2) | W10: `update` with `enabled: true`, then `publish` straight after |
| Schedule | the trigger's `enabled: false`, on the trigger object (an `enabled` inside `config` is dropped by the rebuild, §6.5.3) | the save's schedule sync writes the schedule with the trigger's `enabled`; a disabled schedule doesn't fire (§6.5.3); with every schedule off, `run` starts a normal run (§10.1) | W10: the schedule is armed at the save (§6.5.3), so the publish follows straight after |
| Manual start | nothing to hold off | a run starts only when someone asks for one (§10.1) | — |

- The save and publish cards carry the line "Triggers stay off until you confirm the tests" (P9).
- Keep trigger ids stable across saves: a trigger without an id gets a new one on every save, and schedules are matched by trigger id (§6.5.1, §6.5.3).
- No temporary Manual start is added for the full run (P9).
- Never switch on unasked (P9).

## Resume

After an interruption, a compaction or a stop on an error (F5):

1. Re-read the plan file and the live state: `get_by_slug` (draft `version`), `get_publication` (`source_cfg_version`: does the publication match the draft, §9.2), `list_runs`.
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

- A step that fails its test three times: stop testing it, record its last error as an open point, and give its Portal test sheet entry instead (F6).
- A failed step test is still HTTP 200 with `data.result` `"failed"` (§10.15); a run's start answer is HTTP 200 whatever the envelope `status` (§4.4, §10.1).
- A refusal because running is turned off is not an error to fix: `references/testing.md`, "When running is off" (P4).
