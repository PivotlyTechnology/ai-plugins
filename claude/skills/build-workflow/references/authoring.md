# Authoring the definition

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. What goes into `cfg_data`, and how to write it. manage-workflow's cards check and send exactly what these rules produce (P2).

## Anatomy and step ids

- A workflow is a config item with `item_type: "workflow"`. Its `cfg_data` holds `triggers[]` (`manual`, `webhook`, `schedule`), `steps[]` (connector calls and logic steps, ordered by `runAfter`) and run settings (§1, §6).
- Keys (§6.1): `triggers`, `steps`, `execution_limits` (`enabled`, `max_queued_runs`, `max_concurrent_runs`, each checked at save), `max_steps` (step budget, default 200), `default_run_as_username`, `run_as_id` (no run reads it; leave as stored), `variables` (copied into each run), `defaults` (the Portal's default Pivotly connection), `trigger`, `entrypoint`; any other key is stored as sent. Reads spell it `cfgData`, saves `cfg_data`.
- A step (§6.3.1): `id`, `displayName`, `connector` and `operation` (catalog names, not checked at save), `config`, `runAfter`; a logic step adds `actions`, `else`, `cases`, `default`. A trigger: `id` (a string; the Portal writes `manual-1`, `webhook-1`, `schedule-2`), `type`, `enabled`, `displayName`, `config` (§6.2.1).

**Step ids** (P18, §6.3.2):
- Lowercase letters, digits and hyphens, starting and ending with a letter or digit, unique in the whole workflow, triggers and nested steps included.
- Never `item`, `index`, `steps`, `trigger_data`, `secret`, `true`, `false`, `null`, `undefined`, `nan`, `infinity`, `math`, `date`, `json`, `array`, `object`, `string`, `number`, `boolean`, `console`, `process`, `require`, `module`, `eval`, `function`.
- The API checks only duplicate top-level ids, so a bad id still saves but can't be edited in the Portal.
- Every new step follows the rule. Name an existing bad id (in F8's before → after table, and on manage-workflow's card); rename only when asked, changing every `runAfter` key and `${<id>…}` with it.

## Edges

P20, §6.3.3:
- `runAfter[<upstream id>]` is `["Succeeded"]` (on success), `["Failed"]` (on failure) or `["Succeeded", "Failed"]` (always), only between two top-level steps whose upstream step is a regular step, never a condition, switch or loop. A nested step names in its `runAfter` each step of the same body wired into it (after a nested condition `true` or `false`; after a nested switch its case value or `default`), and the first step of a body has `runAfter: {}`, as the Portal writes them (§6.3.3, §6.3.4); how the engine applies them isn't determinable (⚠️, §6.3.3).
- **Every top-level step after the start step names its predecessors in `runAfter`**, with the condition it waits for (2026-11-26, the platform's spec): the order of `steps[]` decides nothing, a step with an empty `runAfter` is a second start step, which never runs (P15), and a step that needs two earlier outputs names both.
- "On failure" and "always" edges fire after a failing connector step (P15, 2026-11-17): plan failure paths (a notification step, say) only after a connector step: a failed loop still triggers its "on success" step, and a failing `compose` step ends the run before any edge. A failure path makes the run end `success` even with `onError: "stop"`; each step's `result` shows the failure (manage-workflow's save card says so).

## On error and Retries

P19, §6.5:
- `config.onError` `stop` (Portal default) / `continue` / `retry`; `config.retries` an integer 0–10 (absent: the engine default, 3 attempts in all, dev 2026-11-17; the Portal shows `2 (default)`). Only the last attempt is recorded: never state how many attempts failed.
- Only on connector steps: never on `variable`, `compose`, `logic` or `http` `response` steps.
- Setting `onError` removes `config.on_error`, as the Portal's editor does (§6.5). `retryDelayMs` (the Portal's older settings form, §6.5) and `config.disabled` (the canvas menu's **Deactivate** / **Activate**, §6.3.1): what the engine does with them isn't determinable; write each only where the Portal writes it.
- Offer by purpose: `stop` when later steps need the output and there's no failure path; `retry` for a call that may fail briefly (a busy or rate-limited service); `continue` when the step is optional. Say that `compose`, `variable` and `logic` steps don't use them: an expression error in a `compose` step ends the run anyway.
- **Never `retry` for a Code Script step's own error** (2026-11-26, P25): a Python error (`<ExceptionName>: …`), a result that isn't JSON ("not JSON-serializable") or a timeout ("ran longer than …s and was stopped") fails the same way every time, with only `error_message` in its run records. For them, never offer `onError: "retry"`, `retries` or `retry_run`: fix the script (an update, through W7 or F8) or raise its `timeout_s`, and say why. `retry` stays for a Code Script step only if its script itself calls something that may fail briefly, and the user asks for it.

## Graph rules

P6, P15, as what to write:
- **Exactly one start step** (2026-11-17): only the first top-level step with an empty or absent `runAfter` runs; the others are skipped and not even recorded. For work side by side, nest the siblings in the `actions` of one always-true `condition` (`"expression": "${True}"`).
- **No `switch`** (2026-11-17): it never routes on dev (its expression is evaluated, but no branch runs). Use a chain of `condition` steps; offer `switch` only once a run on dev shows it routing.
- **Branch work** goes inside the condition's `actions` and `else.actions`, not in top-level steps gated on `true` / `false` (2026-10-26).
- **The `foreach` guard:** an `items` that is a `${…}` able to resolve to `None` (a path into an output, or a computed value) fails: guard it with a condition such as `${len(<id>.results) > 0}`, or loop over the step's output itself (`${<id>}`), which runs 0 times on `[]` (2026-12-04).

## Connections and the location rule

P16, §6.4.3, §6.4.4:
- `config.connection` holds a slug from `config-item_connection` `list_by_connector` (`connectorName`: the field's `runtime_schema.connection_type` when set, else the step's connector; `pivotly` lists Pivotly connections), or one the user named, or one an existing step uses: only those.
- Pivotly steps without one: copy the workflow's default Pivotly connection in `defaults` into their `config.connection`, as the Portal's editor does on save (with no default set, the Portal refuses to save while a schedule trigger or a Pivotly step has no connection); whether the engine falls back to the default at run time isn't determinable (⚠️, §6.1, §6.4.4).
- No `client_id` / `client_secret` in `config` (the save refuses them on Pivotly executor types, §6.4.3); no tokens, client ids or secrets in `config`, in a plan, a change or chat; use a connection or `${secret:<slug>}`.
- A Code Script step has no connection (P25). W1 lists the connections under every connector name the card lists; none is a Portal step (P11).

**Where a value sits** (§6.4.1): a field's location is its `source.location`, else `runtime_schema.location`. `path` or `query` → `config.<location>.<field_slug>`; another location used by one field → `config.<location>`; shared by several fields → `config.<location>.<field_slug>`; no location → `config.<field_slug>`. That is the field editor's rule, for the executor types `HTTP`, `SYTELINE`, `COSENTIAL`, `VARIABLE`, `COMPOSE`, `PIVOTLY_DATA`, `PIVOTLY_INGEST`, `PIVOTLY_EGRESS`, `PIVOTLY_PROMPT`, `PIVOTLY_SCRIPT`, `PIVOTLY_DATA_VIEW`, `PIVOTLY_SYSTEM`, `EMAIL`, `POSTGRES`, `MYSQL`, `SQLSERVER`, `ORACLE`, `REDIS`, `LOGIC` and `CODE` (the connector's `executorType`, §10.3). Every other executor type (the older form, for example `THIRD_PARTY_API`): always `config.<location>.<field_slug>`, a missing location read as `body` and `header` as `headers`; its connection field is stored as `{ "slug": "<slug>" }`, where the field editor stores the plain slug; for `azure_blob` the older form keeps `url`, `method` and `body` at the top of `config` and stores header fields under `config.headers` (§6.4.1, §6.4.4).

## Triggers

P21, §6.2:
- **`webhook`:** `config.methods` (`GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`; none = all six); `config.verifier` `{ provider, secret_slug }`: `provider` one of `bamboohr`, `intercom`, `todoist`, `mautic`, `easyparser`, `telegram`, `discord`, `redis`, `mailchimp`, `trello`, `baserow`, `retell_ai`, `zoom`, `whatsapp_business`, `vercel`, `x` (§6.2.4); `secret_slug` for every provider except `discord`; `callback_url` too for `trello`; `verify_token` too for `whatsapp_business`; `config.discord` / `config.redis` for `discord` / `redis` (§6.2.5). The secret must be allowed for the workflow; for `telegram`, the bot's `set_webhook` call must carry the same secret token, and deliveries are JSON. Callers: a verified delivery, client credentials, or a signed-in user's own Bearer token, checked for `workflow.execute` (`workflow.md` §10.14). Never ask for, take or show any of these values.
- **`schedule`:** a new schedule takes one of §6.2.6's forms, whichever says what the user asked: `cron_expression` and `timezone` (plus `start_date` / `end_date` when asked); the Portal's "every N minutes or hours" form, an empty `cron_expression` with `interval_seconds` (only the values §6.2.6's sync turns into a cron); or `interval` + `frequency`, which the save rebuilds into a cron (for `weeks` and `months` the day comes from `startDateTime`, else the save time, taken in the API server's local time zone, not in `timezone`; §6.2.6). The save stores `start_date`, `end_date`, `max_executions` and `retry_policy` but doesn't apply them to the schedule (§6.2.6).
- The Portal saves `mode` and, for "every N minutes or hours", an empty `cron_expression` with `interval_seconds`; for the other modes, a cron. When updating a Portal-made schedule, keep `mode`, `interval_seconds` and `stop_condition` as stored. Describe `interval_seconds` in plain words ("every 15 minutes").
- A sync result comes back in `meta.scheduleSync` (`upserted`, `deleted`, `skipped[]` with `missing_cron`, `invalid_cron`, `invalid_run_as_id`, or `error`).
- **Add or change a trigger:** an update on manage-workflow's update card in a build (W7; for a named workflow, a change build), never through F8; then offer the publish on its own card (verified webhook calls read the publication's triggers, `workflow.md` §10.14).
- Keep trigger ids stable across saves (§6.2.1, §6.2.6). In a build, P9 holds webhook and schedule triggers off.

## Built-in steps

- `http` steps: author `response`, never `webhook_response` (P17; the catalog's duplicate `webhook_response` operation was removed in November 2026). Offer to switch a step that still names it (an update, through F8 and manage-workflow's update card). An `http` `response` step sends `${…}` in its `body` unresolved (P15, 2026-10-26).
- `compose`, `condition`, `foreach`, `variable` and `logic` steps: manage-workflow's built-ins card.

## Code Script steps

P25. `code_script` · `run` runs Python written in the step. Read manage-workflow's Code Script card (`references/connectors/code-script.md`) before building one; it counts toward the 5 cards of a build (P7).
- **No connection:** never look one up, ask for one or put one on the card. `config.script` (required), `config.inputs` (an object of named values), and the optional `config.timeout_s` and `config.memory_mb`, each directly in `config` (§6.9).
- **`inputs` in, `result` out:** the script reads only `inputs` and assigns `result`; no ready Pivotly API client, no imports of saved scripts, no environment variables (the platform's spec). Platform data comes in through `inputs` from an earlier step; a secret goes in as an input, `"token": "${secret:<slug>}"`, never in the script's text.
- **Typed inputs:** each input is a JSON value: a literal, or exactly one `${…}`, which keeps its JSON type (dev, 2026-11-26). Text around a `${…}` makes a string. `${<id>}` hands over a step's whole output, `${<id>.field}` one field; never `.data.` (P15). Send them typed, though the Portal's Inputs cells hold text.
- **Required inputs are checked in the script:** a missing path arrives as `None`, no error (dev, 2026-11-26); raise a clear error.
- **The result is an object:** `result` must be JSON-serializable (a set fails the step, dev). Give an object at every hand-off, naming the keys later steps read, unless the user asks for another JSON type. `print` goes to the step's log, never to its output.
- **Limits only when needed:** leave `timeout_s` and `memory_mb` out unless the user asks or the work needs more. Memory is the script's address space: 256 MiB by default, `memory_mb: 128` gave 128 MiB (dev). The timeout is enforced (dev: `timeout_s: 10` stopped at 10.04 s); its default is 60 s (unverified; the platform's spec, not seen on dev). A timeout keeps no log, not even what was printed before, so raise `timeout_s` or split the work.
- **Step tests:** the step-test card's `timeout_s` (20 at most) isn't the step's `config.timeout_s`; the script shows only in All settings and JSON, never in prose unless asked.
- **Packages:** prefer the standard library; a plain `import` of a missing package installs it, slowly on a cold run (the platform's spec, not seen on dev): name any package to the user before the card.
- **Which Python** (the platform's spec): Code Script steps for visible stages, each with its own status, log and failure path; a saved script with imports (manage-script, write-script) for code reused inside one job; Pivotly Script steps for scripts saved and published on their own, run as script jobs. For a bare "Python", ask which (W0); recommend Code Script steps for stages of one workflow.

The example, which reads `inputs`, checks a required input and assigns an object `result`:
```json
{ "id": "summary", "displayName": "Summary", "connector": "code_script", "operation": "run",
  "runAfter": { "parse": ["Succeeded"] },
  "config": { "inputs": { "rows": "${parse.rows}" },
    "script": "rows = inputs.get(\"rows\")\nif rows is None:\n    raise ValueError(\"rows is missing\")\nresult = {\"rows\": rows, \"count\": len(rows)}" } }
```

## Pivotly data steps

Strict (P24). A Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` hold the record's own values only. Never add `_expands` or `_parameters` to them, so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other). This holds in `config` and in `configs`, in nested steps (`actions`, `else.actions`, `cases[].actions`, `default.actions`), and for JSON text in these fields; never a `${…}` expression meant to produce them. Each related record gets its own step. A request to write as another user or to skip rule sets is refused, as manage-workflow's rule for Pivotly data steps says; "run it as" an account is P5's Run As, never this.

## Stop switch

P27. Brought up only:
1. as one W2 plan line, with its recommendation, when the plan has a `do_while` or a `foreach` that can run more than 100 times: `maxIterations` unset (the editor treats that as 1,000) or above 100, and `items` not a literal list;
2. as the same line in F8's change table, when a change adds such a loop;
3. when the user asks how to stop runs.

Never otherwise: no intake (W0) question; nothing for a schedule (turning the schedule off stops later runs, and each run is still capped by its loops); nothing for a `foreach` with `maxIterations` of 100 or less, or over a literal list. Once; again only if the user asks.

Why: `cancel_run` only marks an executing run (`workflow.md` §10.5), and turning the workflow off doesn't stop it (manage-workflow's run-control facts); a run's deadline is 30 minutes after it is created, and what happens then is the engine's (`workflow.md` §7, §10.1).

The recipe, built in before it's needed:
1. Choose a flag the user can set without editing the workflow, e.g. a record in a domain they can write (`source` = `stop-<workflow slug>`).
2. In each loop round, first read the flag (a Pivotly data step's `read` with that filter, `limit` 1), then `variable` `set` `stop` = `${len(steps['<read step id>'])}`.
3. Make the loop condition check it: `do_while` `condition` `${var.n < 100 and var.stop == 0}`. For a `foreach`, put the work inside a `condition` on `${var.stop == 0}`.
4. To stop: the user (or you, with their OK) adds the flag record; the loop finishes the round in progress and exits; the run ends `success`. Afterwards delete the flag, or the next run stops at once.

Verified on dev, 2026-10-28: a flag added during round 3 ended the loop after round 5 of 8 (`rounds=5 stopped=1`). Its steps are planned, checked and saved like any other step (P2, P5).

## What the save changes

- The save may change `cfg_data`: triggers normalised (a trigger without an `id` gets a new uuid on every save: send stable ids), schedule configs rebuilt, and, on a top-level Pivotly connector step whose operation has a stored field list, keys of `config.body` / `query` / `headers` / `path` that aren't fields of that operation at that location removed (at the doc's source only the Pivotly data connector's `save_file` has one; §6.4.2, §6.2.1, §6.2.6).
- Its checks (§6.10, `workflow.md` §6.4, §6.5): unique top-level step ids (`Duplicate step ID`) and trigger ids (`Duplicate trigger ID`); `runAfter` keys name top-level steps; no cycle (`Circular dependency detected`); no inline Pivotly `client_id` / `client_secret`; no `null` in `steps` or `triggers`; `execution_limits` an object, `enabled` boolean, limits integers ≥ 1 or `null`. Nested steps: stored as sent, unchecked (§6.3.4).
