# Checks without running (W3)

`§` cites the Workflow API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. W3 is reads and rules only: no approval, no card, nothing written, nothing run (P5). It runs after the plan is approved, and again after every W7 change.

## What W3 checks

| # | Check | Made by | Can't show |
|---|---|---|---|
| 1 | **Definition** | `config-item_workflow` `validate_schema` with `validate_schema_as` `"create"` or `"update"` and exactly the args that save will send (P5) | what Pivotly checks only at save: unpublished area codes, `default_run_as_username`, the slug's uniqueness, a lock; and what it checks at run time: connectors, operations, step fields (tool listing) |
| 2 | **Catalog** | per step, `get_operation_schema` (`connectorName`, `operationName`): the operation is active, its required fields are set, and each value sits at its location (manage-workflow's location rule) (P5, §10.8, §6.4.1) | what a value does at run time; what `requiredGroups` demands (§10.8) |
| 3 | **Connections** | `config-item_connection` `list_by_connector` (`connectorName`): each step's connection exists for its connector, or is the default Pivotly connection (P5) | whether it still signs in, and its scopes |
| 4 | **Graph** | the rules below (P6) | how the engine applies `runAfter`, `onError`, `retries` (§6.4, §6.4.1) |
| 5 | **Mapping** | every `${…}` traced and marked (P8 item 2; procedure below) | a live value |
| 6 | **The cards** | each output path against its connector card's output shape, and each card's traps (P5, P7) | catalog-only connectors' outputs (P7) |
| 7 | **Related items** | each item a step names exists, and is published where the step needs it: its tool's `get_by_slug` and publication read (P5, F1) | data access for the run's account (P11) |
| 8 | **Run As** | a rule, no read: blank, or a named service account warned about before the save card (P5 item 8, §6.3, §10.1; detail below) | whether a named account is one live service account, the user's delegation to it and its `workflow.execute`: only the save checks them, and every publish again for the publisher (§6.3, §9.1) |

**Definition check in detail** (only if the live tool lists `validate_schema` in its `operation` enum; otherwise, or when a call is rejected because `operation` doesn't accept it, skip it for the rest of the conversation and say "not checked" in the Checks table):
- Send exactly the args the save will send, without tool-level extras.
- **Passed** (the result starts `validation: passed`): record it; its `not_checked` text goes in the save card's settings line.
- **Rejected** (each issue with its path): fix mechanical issues yourself (a key with a documented default, your own type or format slip). A fix that changes a value the user gave or what they asked for: show it in plain words and ask first. Values only the user knows: ask. Check again; after 3 rejected rounds, stop and report the issues.
- A pass never replaces the save card's approval (P2). The save can still fail on stored-state rules (§8.5, §8.6): follow the error flow (F6).

Platform save checks to keep in mind (§6.4, §6.5.1, §6.6):
- top-level step ids unique (`Duplicate step ID`); every `runAfter` key a top-level step id; no cycle (`Circular dependency detected`);
- a Pivotly connector step never carries `client_id` / `client_secret` inline: pick a Pivotly connection;
- trigger ids unique (`Duplicate trigger ID`); a `null` entry in `steps` or `triggers` fails with 500;
- `execution_limits` an object; `enabled` a boolean; `max_queued_runs` and `max_concurrent_runs` integers ≥ 1 or `null`.
- Nested steps (inside `actions`, `else`, `cases`, `default`) are stored as sent, unchecked: W3's rules are their only check (§6.4).
- On a Pivotly connector step, `config.body` / `query` / `headers` / `path` keys that aren't catalog fields at that location are removed silently at save (§6.4). A value at the wrong location disappears without an error: check 2 catches it first.

Where a value sits (§6.4.1, manage-workflow's location rule): a field's location is its `source.location`, else `runtime_schema.location`; `path` or `query` → `config.<location>.<field_slug>`; another location used by one field → `config.<location>`; shared by several fields → `config.<location>.<field_slug>`; no location → `config.<field_slug>`.

**Run As check in detail** (P5 item 8; §6.3, §10.1). The warning comes here, before the save card, never from a refused save:
- **Blank** ("run it as me", or no account named): `default_run_as_username` stays blank, and each run acts as whoever starts it: the person who runs it; for a schedule, the user who last saved the schedules (§6.5.3); for a webhook call signed in with a Bearer token or client credentials, that caller. A signature-verified webhook call has no user, so its run acts as the system identity (§10.13): say so when the plan has one.
- **Never a person's username,** the user's own included: the default must be the username of exactly one live service account, so a person's username fails the save with `RUN_AS_USERNAME_NOT_FOUND` (§6.3).
- **A named account:** unless the user said it is a service account, ask (in W1's follow-up, at the latest before the save card) and offer blank instead. Then warn that the save checks it is a live service account, that the user is delegated to it and that it has `workflow.execute`, and that every publish checks the same for the publisher (§6.3, §9.1). No read here can check any of it; the delegation is a Portal step (P11).

## Graph rules

(P6: the rules manage-workflow states, rechecked on dev 2026-11-17. The doc leaves run behaviour to the engine: §6.4, §6.4.1.)

- **Exactly one start step.** Only the first runs. Work side by side goes into one always-true condition's `actions`.
- **No `switch`.** It never routes: use a chain of conditions.
- **Branch work** goes inside the condition's `actions` and `else.actions`.
- **"On failure" and "always" edges** (`runAfter` `["Failed"]`, `["Succeeded", "Failed"]`, §6.4.1) only after a top-level connector step, never after a loop or a `compose` step. With one, the run ends `success` although the step failed: the save card says so.
- **On error and Retries** (`config.onError` `stop` / `continue` / `retry`; `config.retries` 0–10, §6.4.1) only on connector steps.
- **Step ids** follow manage-workflow's step id rule: lowercase letters, digits and hyphens, not starting or ending with a hyphen, not a reserved name such as `item`, `index`, `steps` or `trigger_data`, unique on the whole canvas, nested steps included (§6.4.1).
- **A `foreach` whose `items` is a `${…}` expression fails when the list is empty**: guard it with a condition such as `${len(<id>.results) > 0}`, or loop over a step's output itself (manage-workflow's built-ins card).

## The mapping check

P8 item 2 as a procedure, for every `${…}` in the plan:

1. **Find its source**: trigger data, an upstream step id, a variable, or a loop's `item` / `index` (`references/mapping.md`, "Where values come from").
2. **Order**: the source step runs before the reader (graph order, nesting after its parent). A step never reads a later step.
3. **Scope**: `${item}` and `${index}` only inside a loop; `${trigger_data.<key>}` only with a trigger that carries data (P6, P8 item 5).
4. **Expression rules**: P6's (`references/mapping.md`), for example `${<id>.field}`, never `.data.`; `[0]`, never `.0`; a text output read whole, `${<id>}`, never a field of it.
5. **Path against the shape**: the output path exists in the connector card's output shape, the built-ins card, or the trigger data sample.
6. **Mark it** in the plan's Data flow table: "card shape", "card shape (unverified)" when the card marks it not verified on dev, "catalog only (unchecked)" for a catalog-only connector (P8 item 2, P7). Marks: `references/mapping.md`, "The marks".
7. **Anything unresolved** is an open point, never a guess (P13). An unknown name or a missing key resolves to empty with no error (P6), so an unresolved path is a defect, not a warning; a field read on a text output fails the step with `expression_error` (P6).

## Reporting

- **The plan's Checks table** (section 6 of the plan template): one row per check with Result (passed / refused / issues) and Notes, and a "Not checked" row: live data, permissions and data access at run time, connector behaviour (P5).
- **The save card's settings line**: one short summary, for example "Checked without running · 3 output paths unverified" (P5, F3).
- **Run As (check 8)** goes in both, before the save: the Checks table's Run As row (section 6) gets the result, saying "blank: runs as whoever starts it" or naming the account with check 8's warning; and the same in a few words on the save card's settings line, for example "Runs as whoever starts it", or "Runs as <account> · the save checks it, your delegation and its `workflow.execute`" (P5 item 8).
- Issues found: fixed in the plan before W4, or, after a save, through W7 (`update`, its own card) and W3 again (F4).
- Plain words in the plan and replies; tool names only when the user asks (P12).
