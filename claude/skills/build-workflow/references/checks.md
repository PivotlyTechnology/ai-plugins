# Checks without running (W3)

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. W3 is reads and rules only: no approval, no card, nothing written, nothing run (P5). It runs after the plan is approved and again after every W7 change.

## What W3 checks

P23's checks: the whole plan in a build; on F8, the changed steps and every `${…}` that reads them.

| # | Check | Made by | Can't show |
| --- | --- | --- | --- |
| 1 | Definition | `validate_schema` | what Pivotly checks only at save (unpublished area codes, `default_run_as_username`, the slug's uniqueness, a lock) or at run time (connectors, operations, step fields) |
| 2 | Catalog | per step, `get_operation_schema`: the operation is active, its required fields are set, each `requiredGroups` group has at least one member set (§6.4.1, §10.4), each value sits at its location | what a value does at run time |
| 3 | Connections | `list_by_connector`: each step's connection exists for its connector, or is the default Pivotly connection; a Code Script step has none (P14) | whether it still signs in, or its scopes |
| 4 | Graph | P6 (Graph rules below) | how the engine applies `runAfter`, `onError`, `retries` |
| 5 | Mapping | every `${…}` traced and marked (below) | a live value |
| 6 | The cards | each output path against its connector card's output shape, and each card's traps | catalog-only connectors' outputs |
| 7 | Related items | each item a step names exists and is published where the step needs it (its tool's `get_by_slug`, publication read) | data access for the run's account |
| 8 | Run As | a rule, no read (P5 item 8) | whether a named account is one live service account, the user's delegation to it or its `workflow.execute`: only the save checks them, each publish again for the publisher (§6.8.4, `workflow.md` §6.3, §9.1) |
| 9 | Code Script steps | P14's script check, a reading of each script | what the script does with live data, or a timeout |

**The definition check (1).**
- Only if the live tool lists `validate_schema` in its `operation` enum. Otherwise, or when a call is rejected because `operation` doesn't accept it, skip it for the rest of the conversation and say "not checked" in the Checks table; the payload goes as built.
- Send exactly the args the save will send, with `validate_schema_as` `"create"` or `"update"`, without tool-level extras.
- **Passed** (the result starts `validation: passed`): record it; its `not_checked` text goes in the save card's settings line; put each layout value its second block lists (`positions`, `triggeredBy`) on its step or trigger in the payload the save sends (P26).
- **Rejected** (each issue with its path): fix mechanical issues yourself (a key with a documented default, your own type or format slip). A fix that changes a value the user gave or what they asked for: show it in plain words and ask first. Values only the user knows: ask. Check again; after 3 rejected rounds, stop and report the issues.
- A pass never replaces the save card's approval (P2). The save can still fail on stored-state rules (§10.1, §10.2): Errors in `references/build-order.md` (F6).

**Platform save checks** (§6.10, `workflow.md` §6.4, §6.5.1):
- top-level step ids unique (`Duplicate step ID`); every `runAfter` key a top-level step id; no cycle (`Circular dependency detected`);
- a Pivotly connector step never carries `client_id` / `client_secret` inline: pick a Pivotly connection (§6.4.4);
- trigger ids unique (`Duplicate trigger ID`); no `null` entry in `steps` or `triggers`;
- `execution_limits` an object; `enabled` a boolean; `max_queued_runs` and `max_concurrent_runs` integers ≥ 1 or `null`;
- nested steps (inside `actions`, `else`, `cases`, `default`) are stored as sent, unchecked: W3's rules are their only check (§6.3.4);
- on a top-level Pivotly connector step whose operation has a stored field list, `config.body` / `query` / `headers` / `path` keys that aren't fields of that operation at that location are removed silently at save. Those field lists aren't the catalog; at the doc's source only the Pivotly data connector's `save_file` has one, so every other step is kept as sent (§6.4.3). There a misplaced value disappears without an error: check 2 catches it first. `workflow.md` §6.4, generated from older sources (§14), ties the removal to the catalog; this rule follows §6.4.3 (2026-12-02).

**Where a value sits (2): the location rule (§6.4.1).** A field's location is its `source.location`, else `runtime_schema.location`. `path` or `query` → `config.<location>.<field_slug>`; another location used by one field → `config.<location>`; shared by several fields → `config.<location>.<field_slug>`; no location → `config.<field_slug>`. That is the dedicated step editors' rule, for executor types `HTTP`, `SYTELINE`, `COSENTIAL`, `VARIABLE`, `COMPOSE`, `PIVOTLY_DATA`, `PIVOTLY_INGEST`, `PIVOTLY_EGRESS`, `PIVOTLY_PROMPT`, `PIVOTLY_SCRIPT`, `PIVOTLY_DATA_VIEW`, `PIVOTLY_SYSTEM`, `EMAIL`, `POSTGRES`, `MYSQL`, `SQLSERVER`, `ORACLE`, `REDIS`, `LOGIC` and `CODE` (the connector's `executorType`, §10.3). Every other executor type (the generic field panel, e.g. `THIRD_PARTY_API`): always `config.<location>.<field_slug>`, a missing location read as `body` and `header` as `headers`; its connection field is stored as `{ "slug": "<slug>" }`, where a dedicated editor stores the plain slug (§6.4.5).

**Run As (8): warned about before the save card, never learned from a refused save (P5 item 8).**
- **Blank** ("run it as me", or no account named): `default_run_as_username` stays blank, and each run acts as whoever starts it: the person who runs it; for a schedule, the user who last saved the schedules (`workflow.md` §6.5.3); for a webhook call signed in with a Bearer token or client credentials, that caller. A signature-verified webhook call has no user, so its run acts as the system identity (`workflow.md` §10.13): say so when the plan has one.
- **Never a person's username,** the user's own included: the default must be the username of exactly one live service account, so a person's username fails the save with `RUN_AS_USERNAME_NOT_FOUND` (§6.8.4).
- **A named account:** unless the user said it is a service account, ask (in W1's follow-up, at the latest before the save card) and offer blank instead. Then warn that the save checks it is a live service account, that the user is delegated to it and that it has `workflow.execute`, and that every publish checks the same for the publisher (§6.8.4, `workflow.md` §6.3, §9.1). No read here can check any of it; the delegation is a Portal step (P11).
- **Never guess a username** for `default_run_as_username`. Leave a stored `cfg_data.run_as_id` as it is and never set a new one (§6.8.5); never send `run_as_id` with a run or a retry (the tool refuses it there). A default named on a save or publish card gets manage-workflow's Run As warning line before the card.

**The script check (9), by reading each Code Script step's script (P14 item 3, P25 item 9):**
- it assigns `result`, an object, on its normal path, with every key its Publishes lists;
- every `inputs[...]` / `inputs.get(...)` key it reads is a key of its inputs;
- it checks each input it needs and raises a clear error when one is missing;
- it reads no environment variable (`os.environ`, `os.getenv`) and uses no platform client or saved-script import;
- it holds no credential, in the script or in a literal input, and imports only the standard library, or names the package as an open point (installed at run time, slowly when cold; unverified), and the `${…}` in its inputs pass the mapping check and the reference check (P23).

A failed check is fixed in the plan and the script before W4, shown to the user, never fixed silently in code the user gave.

## Graph rules

P6, P15; what to write: `references/authoring.md`.
- **Exactly one start step:** only the first top-level step with an empty or absent `runAfter` runs; the others aren't even recorded (dev, 2026-11-17). Work side by side: nest the siblings in the `actions` of one always-true `condition` (`"expression": "${True}"`).
- **Predecessors:** every top-level step after the start step names its predecessors in `runAfter` (P20): the order of `steps[]` decides nothing, and a step with an empty `runAfter` is a second start step, which never runs. W3 names each step that doesn't, before the save card.
- **Never `switch`:** it never routes (dev, 2026-11-17); use a chain of `condition` steps.
- **Branch work** goes inside the condition's `actions` and `else.actions`, not in top-level steps gated on `true` / `false` (dev, 2026-10-26).
- **"On failure" and "always" edges** (`runAfter` `["Failed"]`, `["Succeeded", "Failed"]`) only after a top-level connector step, never after a loop or a `compose` step. With one, the run ends `success` although the step failed: the save card says so.
- **On error and Retries** (`config.onError` `stop` / `continue` / `retry`; `config.retries` 0–10) only on connector steps.
- **Step ids** follow the step id rule (P18): lowercase letters, digits and hyphens, not starting or ending with a hyphen, not a reserved name such as `item`, `index`, `steps` or `trigger_data`, unique on the whole canvas, nested steps included.
- **A `foreach` whose `items` is a `${…}` expression fails when the list is empty:** guard it with a condition such as `${len(<id>.results) > 0}`, or loop over a step's output itself (manage-workflow's built-ins card).

## The mapping check

P8 item 2 as a procedure, for every `${…}` in the plan:
1. Find its source: trigger data, an upstream step id, a variable, or a loop's `item` / `index`.
2. Order: every `${<id>…}` names a step that runs before the reader on every path (graph order, nesting after its parent); a step never reads a later step (P23).
3. Scope: `${item}` and `${index}` only inside a loop; `${trigger_data.<key>}` only with a trigger that carries data.
4. Expression rules (P6, `references/mapping.md`): `${<id>.field}`, never `.data.`; `[0]`, never `.0`; a text output read whole, `${<id>}`, never a field of it.
5. Path against the shape: the output path exists in the connector card's output shape, the built-ins card, or the trigger data sample.
6. Mark it in the plan's Data flow table: "card shape"; "card shape (unverified)" when the card marks it not verified on dev; "catalog only (unchecked)" for a catalog-only connector; "script contract" for a key a Code Script step's script assigns in its `result`. A key it doesn't assign is a mapping mistake (P8 item 2, P14).
7. Anything unresolved is an open point, never a guess (P13). An unknown name or a missing key resolves to empty with no error, so an unresolved path is a defect, not a warning; a field read on a text output fails the step with `expression_error`.

## Reporting

- The plan's Checks table: one row per check, with Result (passed / refused / issues) and Notes, and a "Not checked" row: live data, permissions and data access at run time, connector behaviour.
- The save card's settings line: one short summary ("Checked without running · 3 output paths unverified").
- Run As goes in both, before the save: the Checks table's Run As row says "blank: runs as whoever starts it", or names the account with the warning above; the settings line says it in a few words ("Runs as whoever starts it", or "Runs as <account> · the save checks it, your delegation and its `workflow.execute`").
- Positions (P26): each overlap the tool reports ("{step} will be drawn over {ids} in the Portal; you can drag it there."), and "Lays out all {n} steps (none had a position)." for an existing workflow whose block says `scope` `all`: one line each in the reply's W3 report, never in the plan's Checks table.
- Issues are fixed in the plan before W4, or after a save through W7 (`update`, its own card) and W3 again.
- Plain words: no tool names unless the user asks (P12).
