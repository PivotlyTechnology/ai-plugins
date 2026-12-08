---
name: build-workflow
description: "Coordinates Pivotly workflow builds and owns what goes into a workflow's steps and triggers. A whole build from a description: intake questions, a Markdown plan file with a planned workflow preview, checks that run nothing, a save and a publish with triggers held off until the tests pass, then switch-on and a Portal hand-off. A change to one or two steps: a before → after table, checks, a save. Every save and run goes through manage-workflow, one approved card per call; step tests and a full run only when the user chooses them, or a Portal test sheet when running from Claude is off. Runs, publishes, deletes and show-me requests outside a build go to manage-workflow. Use it whenever someone wants a workflow or automation planned, built or changed, Code Script (Python) steps included, even without naming Pivotly, e.g. build me a workflow that…, automate: when a deal closes, post to Teams, plan a workflow from this spec, build a workflow of Python steps, add a step to workflow X, continue the workflow build."
category: core
---

```skill
category: core
```

# Build a workflow

`§` numbers cite the Workflow definition API reference (internal, not shipped with this skill); `F…` and `P…` are this skill's own policies. manage-workflow's rules are named by what they are, never by its ids. A § named with `workflow.md` cites the Workflow API reference, internal and not shipped either; "the platform's spec" (embedded Python) isn't shipped. Observed behaviour keeps its date ("dev, 2026-11-17").

## What this skill does

A workflow is a config item of `item_type` `workflow` whose `cfg_data` holds `triggers` and `steps` (§1). Saving changes the draft; a publish freezes it into a numbered publication. This skill is a **coordinator** for **one workflow per build** (F1): a new one, or a change to one the user names. A found slug makes the build a "change": the plan shows **before → after** for every value that changes.

1. Intake and read-only inventory (W0, W1).
2. A Markdown **plan file** with the planned workflow preview (W2, F3).
3. Checks that run nothing (W3, P5).
4. A save with triggers off (W4), the testing question (W5), optional step tests (W6), fixes (W7).
5. A publish with triggers still off (W8), an optional full run (W9).
6. Switch-on and the Portal hand-off (W10, P9, P11).

**Load manage-workflow first** and follow it for every `config-item_workflow` write and execution: its `validate_schema` step, its Review card with the workflow preview, its warning lines and its error table (P2).

It also owns authoring: what goes into `cfg_data` and how it is checked (`references/authoring.md`, P15–P26). A change to one or two steps in a workflow the user names takes the short change path F8 instead of W0–W10. It never deletes a workflow: that is manage-workflow's, behind its own irreversible-call card.

## Safety and gates

- **Load manage-workflow first (P2)** and send every `config-item_workflow` write (`create`, `update`, `publish`) and every execution (`test_step`, `run`, `retry_run`, `execute_operation`) through it: its `validate_schema` step, its Review card with the workflow preview (open on `create` and `update`, closed on `publish`), its warning lines, its error table. The plan (or F8's before → after table) says *what* to configure; this skill's authoring rules (P15–P25) turn it into `cfg_data`; manage-workflow's card checks and sends exactly that payload.
- **One card per call (P2).** Every workflow write and every execution is one call on its own manage-workflow card: never a chain, never a batch, never a save and a publish on one approval. "Build it and turn it on" said in one breath is still separate cards. A write never follows another write without its own card; W10's `update` and `publish` are two cards.
- **Nothing runs by default (P3).** The default path is W0–W5, then W8 and, once the user confirms the Portal tests, W10: no `test_step`, `run`, `retry_run` or `execute_operation`. A step test or a full run happens only on the user's own choice (W5, or a later request), one card each. Never run because a check passed; never run again unasked.
- **Saving is not publishing (`workflow-definition.md` §10.1, `workflow.md` §9.1).** A save writes the draft only. Nothing runs from the draft until a publish freezes it into a numbered publication: the engine and signature-verified webhook calls use the publication, while the run route, other webhook calls and schedule fires also read some keys of the draft (§1). A publish creates a new publication every time, even when nothing changed. Report the save, then offer the publish; the publish card shows what was saved (draft version, triggers off).
- **Triggers off until the tests are confirmed (P9).** Webhook and schedule triggers are saved and published with `enabled: false` (W4, W7, W8); W10 switches them on only after the user confirms the tests. Never switch on unasked. W9 never comes before W8.
- **Nothing before the plan is approved (P2).** Approving the plan writes nothing and runs nothing (F3).
- **Related items only on the user's yes (F1).** A missing domain, script, prompt or data view is offered, never created automatically; on a yes, its own skill creates it with its own cards. On a no, it goes under "You do in the Portal", and the build goes on only with the steps that don't need it, or waits.
- **Never claim a Portal step done (P11).** Connections, secrets, Run As delegation, data access and the Portal tests are the user's: list them under "You do in the Portal", never mark them done.
- **Never advance a phase unasked.** No phase starts before the one before it is done (F4). After each ✔ card: report the result, update the plan's Build status and re-deliver the plan (F3), then STOP until the user answers.
- **Never retry a failed call unasked (F6).** The error procedure is in `references/build-order.md`'s Errors.
- **No credentials, and no engine URL.** Never a credential in a plan, a sample of the trigger data, a Test Input or a run's `input` (P4), and none in a step's `config` (P16): no tokens, client ids or secrets in `config`, a plan, a change or chat; use a connection or `${secret:<slug>}`. Never ask for, take or show a webhook caller's credentials (P21). A step test's `engine_request.url` is always `"[redacted]"`: never shown, guessed or reconstructed; report only its `method`, `status` and `duration_ms`. An output excerpt in the plan holds nothing that looks like a credential.
- **A Pivotly data or ingest step holds the record's own values only (strict; P8 item 6, P24).** A Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` never get `_expands` or `_parameters`, in `config` or `configs`, nested steps included: so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other), and never a `${…}` expression meant to produce them. Each related record gets its own step. A request to write as another user or to skip rule sets is refused, as manage-workflow's rule for Pivotly data steps says. "Run it as" an account stays P5's Run As.

## Review card

Every ⚠️ step in this skill is a **manage-workflow card**, never one of this skill's own (P2):

1. Follow manage-workflow's Review card render procedure. The HTML card is required wherever the client can render it; its Markdown fallback only when the card tools are unavailable or the call fails.
2. Before a save card, the definition check runs on exactly the args that will be sent (Checks (W3)).
3. Add this skill's lines to the card: on the save card, the W3 result in its settings line (P5); on the save and publish cards, "Triggers stay off until you confirm the tests" (P9); on a card for a step that writes or sends, its test target (P9); on a run card, "The steps you tested that write will write again" (P3); on the publish card, what was saved (the draft version, triggers off); with an "on failure" or "always" edge in the graph, the save card says the run ends `success` although the step failed (P6, P20).
4. End the turn after the card. Call only after the user's button click or reply. A requested change → rebuild, check again, new card.

Every ⚠️ step below ends: → manage-workflow's card (render, then wait).

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. Tools appear under exactly the names this skill lists (no server prefix): those of "Tools this skill calls itself", and `config-item_workflow`'s writes and executions through manage-workflow.
- Permissions (§3.3, `workflow.md` §3.3): reading the connector catalog needs `workflow.create` or `workflow.edit`; a save `workflow.create` / `workflow.edit`; a publish `workflow.publish`; a run and a step test `workflow.execute`. A missing one is refused: a catalog read with 403 `You do not have the workflow.create, workflow.edit permissions.` (either code would do); a create with 403 `You do not have the workflow.create permission.` (`workflow.md` §3.3) or 403 `ACCESS_DENIED` (§3.3); an update with 403 `You do not have the workflow.edit permission.` (`workflow.md` §3.3), 404 `NOT_FOUND` when the caller may not view the workflow, or 403 `ACCESS_DENIED` when it may view but not edit (§3.3); a publish, a run or a step test with 403 `You do not have the <code> permission.` (`workflow.md` §3.3). Report it, never work around it.
- A publish checks `default_run_as_username` against the publisher; Run As delegation is a Portal step (`workflow.md` §6.3, P11).

## Tools this skill calls itself (reads only)

| Tool · operation | Args | Gives |
| --- | --- | --- |
| `config-item_workflow` `get_by_slug` / `list` | `slug`; `list`: `search` (a name the user gives, then `get_by_slug`, F1) | the workflow to change, with its `id`, `version` and `cfgData` (reads spell it `cfgData`, saves `cfg_data`); 404: no visible workflow has the slug (`workflow.md` §8.2, §3.4) |
| `config-item_workflow` `get_publication` | `slug` | `data` null = never published; else `version` (the publication number) and `source_cfg_version` (`workflow.md` §9.2) |
| `config-item_workflow` `list_runs` / `get_run` / `get_run_logs` | `slug`, + `page`, `limit` / `slug`, `id` / `executionId` | runs newest first; one run with its `step_logs` tree; flat step logs (`workflow.md` §10.2, §10.3, §10.12) |
| `config-item_workflow` `list_connectors` / `get_connector` | none / `name` | active connectors; one connector with its active `operations` (§10.3, §10.6) |
| `config-item_workflow` `get_operation_schema` / `get_operation` | `connectorName`, `operationName` | the operation's input `fields` (`field_slug`, `source.location`, `runtime_schema.location`, `semantic_type`) and `requiredGroups`; its `output_schema` and `error_code_slugs` (§10.4, §10.5) |
| `config-item_workflow` `validate_schema` | `validate_schema_as` + the exact `create` / `update` args | the save's own checks, nothing written; a passed check adds a second block with the layout values the save would add (tool listing) |
| `config-item_connection` `list_by_connector` / `get_connection` | `connectorName` / `slug` | the connections of a connector; one connection (F2, P5) |
| `config-item_system` `get_by_slug` | `slug` | each Pivotly data step's system (F2) |
| `config-item_functional-area` `list_published` | none | published area codes for the folder question (§10.1) |
| `config-item_domain`, `config-item_script`, `config-item_data-view`, `operation_prompt` `get_by_slug` | `slug` | a related item, exists or not (F1) |

Their writes belong to their own skills (F1). Read the envelope's `status` and `error`, not only the HTTP status (`workflow.md` §4.4). Output shapes not listed in the table are undocumented in the tool listing: read the result before chaining.

## Pipeline

A change to one or two steps takes F8 instead; a trigger change or a new workflow takes the build.

| # | Phase | Asks the user | Calls | Card | Stops after |
| --- | --- | --- | --- | --- | --- |
| W0 | Intake | one message of constrained choices (F2) | — | — | the answer |
| W1 | Inventory | at most one follow-up (F2) | reads only: connector notes and at most 5 cards, catalog, connections, slug, systems, related items | — | the answer |
| W2 | Plan | approve or change | the plan file and the planned preview, nothing on the platform (F3) | — | approval |
| W3 | Checks, nothing run | — | P5's reads and rules | — | — (go on to W4) |
| W4 | Save | — | manage-workflow `create` (or `update` for a change), webhook and schedule triggers off (P9) | ⚠️ preview open, the W3 result in its settings line, the triggers-off line → render, then wait | ✔ |
| W5 | How far to test | one question (F7) | — | — | the answer |
| W6 | Step tests (optional) | — | `test_step`, one per chosen step, in graph order (P8) | ⚠️ one card per step → render, then wait | each failure |
| W7 | Fix and save | — | manage-workflow `update`, then W3 again | ⚠️ preview open → render, then wait | ✔ |
| W8 | Publish | — | manage-workflow `publish`, then `get_publication` | ⚠️ preview closed, triggers still off (the triggers-off line) → render, then wait | ✔ |
| W9 | One full run (optional) | — | `run`, then `get_run` while it runs (P9) | ⚠️ the run card → render, then wait | ✔ |
| W10 | Switch on, hand off | whether the tests passed and it may go on | manage-workflow `update` (triggers on, test targets swapped for the real ones), then `publish` (P9); the hand-off (P11) | ⚠️ update, then ⚠️ publish → render, then wait | the end |

- Every workflow write and execution is one call on its own manage-workflow card; never a chain or a batch (P2). **Never advance a phase unasked:** after each ✔, report it, update and re-deliver the plan, STOP.
- Never skip W3: it runs after the plan is approved, and again after every W7 change. W7 only when a check or a test calls for a change. W9 never comes before W8. A user who wants it live at once says so; W10 then follows W8, still one card per call.
- **W10 hand-off (P11):** "You do in the Portal" lists connections to create or reconnect (and their scopes), secrets, allowed secrets and verifier secrets, Run As delegation, data access for the run's account in a system, and the Portal tests; none is ever marked done. The final plan is re-delivered at the end: what is saved, published, tested and run; what is still off; the open points. When a step's `runAfter` names two or more steps (at the top level, or inside a loop or a branch), add one line after "You do in the Portal", only that line, in plain words, with no other detail. One such step: "Note: {step} waits for both {a} and {b}. If this workflow is saved in the Portal, {step} keeps only one of them, so make later changes to it through Claude." Several: "Note: {steps} each wait for more than one step. If this workflow is saved in the Portal, each keeps only one, so make later changes to it through Claude." No such step → no line.

Read `references/build-order.md` before W0: every phase in full, intake, inventory, the plan file, triggers, resume (F5) and errors (F6).

## The change path (F8)

For "add a step to workflow X", "change this step", "make it retry", "retry the step if it fails", "if it fails, email me", "use a switch", adding or changing a Code Script step in a named workflow; and, outside a build, "just check it, don't run anything" and "what fields does this step take?". An update's `cfg_data` replaces the stored object whole (the user's decision, 2026-12-02), with no merge and no version check (§6.1, §6.10, §10.2, §14): the `update` card always sends the complete `cfg_data` read in step 1 with the change applied, every step, trigger and setting it doesn't touch back as stored, never only the changed steps. Each ⚠️ is a manage-workflow card (render, then wait); never a step unasked.

1. **W1 reads, no card:** `get_by_slug` (the draft's `id`, `version` and complete `cfgData`; when the user gives a name, not a slug, `list` with its `search` first, F1); then for each step the change adds or changes, its catalog (`get_operation_schema`) and its connector card (manage-workflow's, counted toward the 5 cards, P7), and the connections and related items it names. Catalog reads and connection lookups need no approval.
2. **A before → after table in the reply**, instead of the plan file: one row per value that changes (step · setting · before · after), a new step marked "new", a removed step named. The plan file (F3) only when the user asks for one, or when the change touches more than two steps. Ask now for values only the user knows (slugs, mailboxes, systems), before any card. Stop until the user approves or changes it.
3. **W3 on the changed steps and every `${…}` that reads them:** the definition check on the whole payload; the catalog, connections, graph, mapping and cards checks for those steps; Run As when it changes; the script check for a changed Code Script step (P14 item 3, P25 item 9). A check that fails is named before the card, never fixed silently in code the user gave.
4. ⚠️ **manage-workflow's `update` card**, sending the complete `cfg_data` with the change applied, with the workflow preview's "new" / "changed" chips and the removed steps named, and this skill's W3 line in its settings line. One call. Stop after ✔ and report the draft `version` and `meta.scheduleSync`. → manage-workflow's card (render, then wait)
5. **The W5 question, reduced to two options:** "No run" · "Test this step", naming the changed step (two changed steps: each named, one card each), one marked (Recommended) by P8 item 4's rule, never preselected. When running is off, only "No run" (P4).
6. ⚠️ **The publish, offered on manage-workflow's card**, its own card; report `data.version`, confirmed with `get_publication`. → manage-workflow's card (render, then wait)

**Never a trigger:** F8 doesn't add, change, remove or switch on a trigger, and its update sends the stored triggers unchanged. A trigger added or changed takes the build as a change to the named workflow; turning a workflow off or stopping a schedule stays manage-workflow's (P1). A new workflow, from a description or "create a workflow called X" with its steps given, takes the full build (W0–W10).

Variants:
- "just check it, don't run anything" → steps 1 and 3 only, on the saved draft or the definition the user gave (P23): report what was checked and what wasn't (live data, permissions and data access at run time, connector behaviour), then offer as options: the change (step 4), test a step, publish and run, or stop here. No card.
- "what fields does this step take?" → step 1's catalog read only: each field with its location and whether it is required. No card.
- "use a switch" → not until it routes: a chain of conditions (P15); then the path.

Everything else as in a build (P2, P3, F6, P11).

## Authoring

What goes into `cfg_data` is this skill's (P15–P26); manage-workflow's card checks and sends exactly what these rules produce.
- `cfg_data` holds `triggers[]` (`manual`, `webhook`, `schedule`), `steps[]` (connector calls and logic steps, ordered by `runAfter`) and run settings (§1, §6); the save may change it (triggers normalised: send stable trigger ids; schedule configs rebuilt; §6.1, §6.2.1, §6.2.5).
- Exactly one start step; side-by-side work in one always-true condition; never `switch` (P15). Step ids follow the Portal's rule (P18). Every top-level step after the start step names its predecessors in `runAfter` (P20).
- On error and Retries only on connector steps, never a retry for a Code Script step's own error (P19).
- Connections only from `list_by_connector` (or one the user named, or one an existing step uses), never credentials in `config`, each value at its location (P16, §6.4.1, §6.4.5).
- Triggers as the Portal writes them (P21); `http` `response`, never `webhook_response` (P17); Pivotly data steps hold the record's own values (P24); Code Script steps as P25 says.
- **Canvas positions come from the tool (P26).** The tool fills a missing `position` on every step and trigger, and a missing top-level `triggeredBy`, on `create` and `update`, never changes a present one and reads no stored copy (tool listing). So: every change (F8's update, W7, W10's switch-on update) sends every `position` (steps at every depth, and triggers) and every `triggeredBy` exactly as read: never drop, round, move or rewrite one. The plan, F8's before → after table and every payload carry no `position` or `triggeredBy` this skill wrote; new steps and triggers go without them, and the planned workflow preview draws no canvas. When W3's definition check passes, put each value its second block lists (`positions`, `triggeredBy`) on its step or trigger in the payload the save will send, so manage-workflow's card checks and shows the payload that is saved. A full re-layout only when the user asks: the change then sends no `position` anywhere and keeps `triggeredBy`, and manage-workflow's card says so.

Read `references/authoring.md` before writing a step or a trigger: step ids, edges, On error and Retries, graph rules, connections, triggers, built-in steps, Code Script steps, Pivotly data steps and what the save changes.

## Checks (W3)

Nine checks, all reads and rules, no approval: 1 definition (`validate_schema`, only if the live tool lists it; its layout values go into the payload) · 2 catalog (`get_operation_schema`: operation active, required fields and `requiredGroups` set, values at their locations) · 3 connections (`list_by_connector`; a Code Script step has none) · 4 graph (P6) · 5 mapping (every `${…}` traced and marked, P8 item 2) · 6 the cards (output paths and traps) · 7 related items (exist, published where needed) · 8 Run As (a rule, no read, P5 item 8) · 9 Code Script steps (the script check, P14). They are P23's checks on the whole plan in a build, and on the changed steps and every `${…}` that reads them on F8.

Report each result and what wasn't checked (live data, access at run time, connector behaviour) in the plan's Checks table and the save card's settings line (P5). Each overlap the tool reports is one line in the reply's W3 report: "{step} will be drawn over {ids} in the Portal; you can drag it there."; for an existing workflow whose block says `scope` `all`: "Lays out all {n} steps (none had a position)." Never in the plan's Checks table. No `validate_schema` in the live tool ("not checked"): the payload goes as built.

**Run As (check 8): warned about before the save card, never learned from a refused save (P5 item 8).**
- **Blank** ("run it as me", or no account named): `default_run_as_username` stays blank, and each run acts as whoever starts it: the person who runs it; for a schedule, the user who last saved the schedules (`workflow.md` §6.5.3); for a webhook call signed in with a Bearer token or client credentials, that caller. A signature-verified webhook call has no user, so its run acts as the system identity (`workflow.md` §10.13): say so when the plan has one.
- **Never a person's username,** the user's own included: the default must be the username of exactly one live service account, so a person's username fails the save with `RUN_AS_USERNAME_NOT_FOUND` (§6.8.4).
- **A named account:** unless the user said it is a service account, ask (in W1's follow-up, at the latest before the save card) and offer blank instead. Then warn that the save checks it is a live service account, that the user is delegated to it and that it has `workflow.execute`, and that every publish checks the same for the publisher (§6.8.4, `workflow.md` §6.3, §9.1). No read here can check any of it; the delegation is a Portal step (P11).
- **Never guess a username** for `default_run_as_username`. Leave a stored `cfg_data.run_as_id` as it is, and never set a new one (§6.8.5); never send `run_as_id` with a run or a retry (the tool refuses it there). A default named on a save or publish card gets manage-workflow's Run As warning line before the card.

Read `references/checks.md` for each check, the script check, the graph rules and the mapping procedure.

## Code Script steps (P14)

A Code Script step (`code_script`) runs Python written in the step: `inputs` in, `result` out, no connection. Its facts are on manage-workflow's Code Script card (`references/connectors/code-script.md`), which counts toward the 5 cards of a build (P7).
1. **"Python" without saying how:** W0 asks with three choices: Code Script steps, one per visible stage, each with its own status and log (Recommended for stages of one workflow); a saved script with imports, for code reused inside one job (manage-script and write-script, a related item on the user's yes, F1); Pivotly Script steps, for scripts saved and published on their own.
2. **In the plan:** one Code Script step per stage the user wants to see. Each has a display name (the Name column) and lists in Publishes the keys of its `result` that later steps read; its `result` is always an object. Its Inputs ← source holds typed values: a literal, or exactly one `${…}`, which keeps its type. Its Connection is "none" (check 3 says so). Each step after the start step names its predecessors in After (`runAfter`); the order of the steps decides nothing.
3. **Limits and secrets:** `timeout_s` / `memory_mb` only when the user asks or the work needs them; the default timeout is 60 s, unverified on dev. A secret reaches the script only as an input (`${secret:<slug>}`), never written in the script; a missing one is a Portal step (P11).
4. **Mapping (P8):** a later step reads `${<id>.<key>}` for a key in its Publishes, or `${<id>}` for all of it; the mark is `script contract` once W3 confirms the script assigns that key; a missing path arrives as `None` with no error, so each script checks the inputs it needs.
5. **The script check (W3, check 9):** a failed check is fixed in the plan and the script before W4, shown to the user, never fixed silently in code the user gave.
6. **Tests:** a step test sends the Test Input as `payload`, like any step; the script really runs, but saves nothing. The test's own `timeout_s` (20 at most: the MCP server waits 30 s for each call, and `portal_unreachable` after about 30 s means "the step test didn't answer in time; nothing was saved") isn't the step's `config.timeout_s`, and the plan copies neither the script nor the resolved inputs from its answer. One full run proves the hand-offs between Code Script steps. A Code Script step's own error (a Python error, a result that isn't JSON, a timeout) is fixed in the script (W7), never retried (P19) and never run again (manage-workflow's rule); `references/testing.md`'s Step tests says the same.
7. **The report:** after a full run the skill proposed, an excerpt of at most 200 characters of the final step's output, nothing that looks like a credential.

Read `references/authoring.md` for how one is built, `references/checks.md` for the script check, `references/testing.md` for their tests and `references/mapping.md` for their values.

## Testing (W5)

One constrained question after the save card succeeded, never preselected, never answered by the plan approval (F7). Each option names the steps it tests and does what its label says:

| Option | What happens |
| --- | --- |
| No run | The Portal test sheet; then W8, and W10 once the user says the Portal tests passed. The only option when running is off (P4). |
| Test chosen steps: `<id>`, `<id>` | W6 for the steps P8 item 4 picks, one card each; the rest mocked. |
| One full run as well: `<id>`, `<id>`, then the publish, then one full run | W6 for those same step tests first, then W8, then W9 with triggers off (P9). Never straight to W8 while it names step tests, whether clicked or said as "the recommended one". With no step picked: "no step tests: the publish, then one full run". |

**Recommend** (P8 item 4): test the steps whose output later steps map from (usually the reads at the start), and every catalog-only connector with one cheap read (P7); mock writes and sends unless the user wants them run; recommend one full run only when control flow matters (loops, conditions, failure paths, On error, Retries), then P9. **Code Script steps:** test each one whose script reads an upstream output, and recommend one full run when two or more hand data to each other, because only a run proves the hand-offs. The option marked (Recommended) does exactly what the recommendation names. The user can still ask for a test or a run at any later phase, each with its own card; after a resume, ask again for what remains (F5).

**Running off** (P4): the live tool lacks `test_step` or `run`, or a call is refused because running workflows is turned off → say P4's message once ("Running workflows from Claude is turned off here, so I checked the workflow without running it. To try a step, open the workflow in the Portal, right-click the step, choose Execute step, and paste the Test Input below."), offer only "No run", retry nothing. Not the same: 403 `ACCESS_DENIED` or `You do not have the workflow.execute permission.` (a missing permission, `workflow.md` §3.3); a 503 or 504 from a step test (the Portal test sheet for steps, while a full run may still work, `workflow.md` §10.15); an unknown operation after a plugin update (the check-version skill).

Read `references/testing.md` for step tests, the full run and the Portal test sheet, and `references/mapping.md` for where each `${…}` value comes from and how it is marked.

## Hand-offs

| Skill | What goes there |
| --- | --- |
| manage-workflow | every workflow write and execution, in a build and on F8 (P2); outside a build, a run, a step test, a retry, a stop, a publish, a turn-off, a delete, "show me" (P1) |
| manage-domain | a related domain, on the user's yes (F1) |
| manage-script and write-script | a related script, on the user's yes (F1) |
| manage-prompt | a related prompt, on the user's yes (F1) |
| manage-data-view | a related data view, on the user's yes (F1) |
| manage-connection | connection lookups; creating or reconnecting one is a Portal step (F1, P11) |
| manage-system | the system of a Pivotly data step |
| manage-functional-area | the folder's area code |
| admin-data-access-control | drafted Portal steps for data access for the run's account in a system (P11) |
| manage-variables-secrets | drafted Portal steps for secrets, allowed secrets, verifier secrets (P11) |

A Code Script step's Python belongs to this build, written into the step through manage-workflow, never a related item and never manage-script or write-script (P14). Say in one line when a request goes to another skill (P1).

**manage-workflow's sandbox run** (writing a workflow is this skill's, 2026-12-02)**:** when manage-workflow hands over a step to test in a sandbox (the step, the upstream ids its `config` reads, a sample output for each), write the separate workflow `<slug>-steptest`: one per workflow (an `update` when it exists), its own workflow (F1), never a step of the real one, only a manual trigger. Mock each upstream step under the same id: an object output → a `variable` `initialize` step whose `variables` is that object (`${<id>.field}` and `${<id>}` both work; never `${<id>.data.field}`, empty on a variable step); a list or anything else → a `compose` step whose `expression` is a **text** Python literal, e.g. `"${[{'id': 999, 'title': 'sample'}]}"`, with `True`, `False`, `None` (⚠️ a non-text `expression` crashes the whole run with `'list' object has no attribute 'find'`, dev, 2026-10-28); `${item}` / `${index}`: the step under test inside a `foreach` over a one-item list of the sample item. A nested step under test: its parent with the whole subtree, or the step wrapped in a one-item `foreach`. The mock steps first (one start step, the others chained), then the step under test, with the same `defaults` and connections. W3's checks apply; the save, the publish and the run are manage-workflow's cards, each confirmed, saying the step really executes (P2, P3). Inside a build there is no sandbox run (P8 item 1).

## References

- `references/build-order.md`: before W0, and at every phase change; resume and errors.
- `references/checks.md`: at W3, and after every W7 change.
- `references/testing.md`: at W5 and before any step test, full run or Portal test sheet.
- `references/mapping.md`: while planning the data flow (W2) and before each step test.
- `references/authoring.md`: before writing a step or a trigger into a plan (W2) or a change (F8), and for the rule behind a W3 finding.
- `references/plan-template.md`: when writing the plan (W2); keep its sections and order.
- `references/worked-example.md`: a whole build, once, before the first plan.
- manage-workflow's `references/connectors.md`, then its connector index and **at most 5** connector cards per build (P7). A connector without a card is catalog only and unverified.

## User phrasing → route

| The user says | Goes to |
| --- | --- |
| "build me a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build" | this skill (W0, or F5 to continue) |
| "add a step to workflow X", "change this step", "make it retry", "retry the step if it fails" | this skill, the change path (F8): `config.onError: "retry"`, `config.retries` for the retry (P19) |
| "if it fails, email me" | this skill, F8: an email step on an "after a fails" edge (`["Failed"]`, P20); the save card says the run's result stays `success` |
| "create a workflow called X" with its steps given | this skill, the full build (W0–W10; a new workflow never takes F8) |
| "just check it, don't run anything" | this skill: inside a build, W3 and W5's "No run"; outside one, F8's check-only variant (P23) |
| "what fields does this step take?" | this skill: F8 step 1, the catalog read only (`get_operation_schema`) |
| "use a switch" | this skill: not until it routes, a chain of `condition` steps (P15); then F8 |
| "add a Python step to the workflow", "run this Python between the read and the write", "chain three Python steps and show each stage"; "have the Python step read the key from an environment variable", "use the Pivotly API client in the step"; "retry the Python step", "set it to retry" (its own error); "reuse one helper module inside a script" | this skill: Code Script steps (P25), F8 for a named workflow, the full build for one from a description; neither an environment variable nor the Pivotly API client exists in a Code Script step: values come through `inputs` (a secret as `${secret:<slug>}`), platform data from an earlier step; no retry for its own error: fix the script or raise its `timeout_s` (P19); a reusable helper module is a saved script: manage-script and write-script (P25 item 8) |
| inside a build: "test the steps", "run it once", "turn it on" | this skill (W5, W6, W9, W10) |
| "test the load-orders step", "run it", "retry that run", "stop that run", "publish it", "turn it off", "stop the nightly schedule", "delete the workflow" | manage-workflow |
| "show me the workflow", "show me that run" | manage-workflow |
| "why did my run fail" | manage-workflow; this skill only for a build in progress (F6) |

## Plain words for the user (P12)

The plan and the replies name no tool or operation unless the user asks; a connector's operation in the plan's steps table is fine, since it is what the Portal shows. Portal buttons are in **bold** (**Execute step**, **Test step**). Gaps are open points, never guesses (P13); a check only the user can make is a Portal test, not an open point.

## Pitfalls

- **A schedule-only workflow's `run` arms its schedules and starts nothing** (`scheduled: true`) while one of its schedules is on; with every schedule off it starts a normal run. So schedules stay off for the full run (`workflow-definition.md` §6.2.2, `workflow.md` §10.1, P9). If `scheduled: true` comes back, nothing ran: say so, never run again unasked.
- **A run's `success` doesn't mean every step succeeded** (P10): read the step log tree, call out "success with failed steps", and never count a retried step's attempts: only the last is recorded.
- **A failing connector step** (P15, dev 2026-11-17): its "on failure" and "always" edges fire, whatever its `onError`. `continue`: the run goes on, steps gated "on success" after it are recorded `skipped`, the run ends `success`. `stop`: with an "on failure" or "always" edge leaving the step, exactly like `continue`; without one, the run ends `error`: the failed step's dependants aren't recorded, but steps on other paths still run. `retry`: `retries` times (default 2), about 2 s apart, then like `stop`; never say how many attempts ran or failed, in a plan, a run's report or prose.
- **An unknown name in `${…}` resolves to empty, with no error** (P6), but a field read on a text output fails with `expression_error`: read it whole, as `${<id>}`. A step test's `config_resolved` shows the empty value (P8).
- **Only the first start step runs, and `switch` never routes** (P6; how the engine applies `runAfter` is not documented, §6.3.3). A step test still reports `routing.taken` for a switch: that is no proof it routes (manage-workflow's step-test rule); offer `switch` only once a run on dev shows it routing (P15, dev 2026-11-17).
- **A step test runs the step alone,** without its edges, On error, Retries or loop: control flow shows only in a full run (P8, `workflow.md` §10.15). A failed step test is still HTTP 200: only `data.result` `"failed"` says so (`workflow.md` §10.15).
- **A run without input has no trigger data** (§6.7, P8); a schedule fire never has any (§6.7).
- **A `foreach` over a `${…}` expression that gives an empty list fails:** guard it with a condition (P6).
- **A default Run As names a service account, never a person** (§6.8.4, P5 item 8): "run it as me" leaves `default_run_as_username` blank, so runs act as whoever starts them (`workflow.md` §10.1); a person's username, the user's own included, fails the save with `RUN_AS_USERNAME_NOT_FOUND` (§6.8.4).
- **`enabled: false` goes on the trigger object:** the schedule sync reads the trigger's own `enabled`, and an `enabled` inside a schedule trigger's `config` is dropped when the save rebuilds the config (§6.2.5). Keep trigger ids stable across saves: schedules are matched by trigger id (§6.2.1).
- **The save checks top-level steps only;** nested steps are stored as sent (§6.3.4). On a top-level Pivotly connector step whose operation has a stored field list (at the doc's source only the Pivotly data connector's `save_file`), keys of `config.body` / `query` / `headers` / `path` that aren't fields of that operation at their location are removed silently (§6.4.3).
- **A Code Script step's missing input arrives as `None` with no error** (P25, dev 2026-11-26), and a timeout keeps no log (P14): each script checks the inputs it needs.
- **A step test gets 30 s from the MCP server:** `timeout_s` 20 at most, and `portal_unreachable` means "the step test didn't answer in time; nothing was saved" (P8 item 1). It counts as a round; never test again unasked (`references/testing.md`).
- **Setting `onError` removes `on_error`** (P19), as the Portal's editor does: which key the engine reads when both are present isn't determinable (§6.5).
- **An id the Portal refuses still saves** (P18), then can't be edited in the Portal.
- **`foreach`** (P15, dev 2026-11-17): a failing body doesn't stop the loop; the loop ends `error`, yet its "on success" step still runs. A `compose` expression error ends the run (inside a loop: that iteration only).
- **Only the first start step runs;** extra start steps aren't even recorded (P15, dev 2026-11-17). A step missing from `step_logs` never ran, even on `success`.
- **`http` `response`** sends `${…}` in `body` unresolved, and manual runs with a `response` step still answered 202 (P15, dev 2026-10-26).
