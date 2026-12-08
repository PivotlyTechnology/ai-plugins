# Authoring the definition

`§` cites the Workflow definition API reference (internal, not shipped); `F…`/`P…` are build-workflow's policies. What goes into `cfg_data`; manage-workflow's cards send exactly what these rules produce (P2). An item still dated 2026-10-26 wasn't rechecked: recheck it before relying on it (P15).

## Anatomy and step ids

- A workflow's `cfg_data` holds `triggers[]` (`manual`, `webhook`, `schedule`), `steps[]` (connector calls and logic steps, ordered by `runAfter`) and run settings (§1, §6).
- Keys (§6.1): `triggers`, `steps`, `execution_limits` (`enabled`, `max_queued_runs`, `max_concurrent_runs`), `max_steps` (step budget; absent, each run gets 200), `default_run_as_username`, `run_as_id` (no run reads it; leave as stored), `variables` (copied into each run), `defaults` (the Portal's default Pivotly connection), `trigger`, `entrypoint`; any other key is stored as sent.
- **Step ids (P18, §6.3.2):** lowercase letters, digits and hyphens, starting and ending with a letter or digit, unique in the whole workflow, triggers and nested steps included. Never `item`, `index`, `steps`, `trigger_data`, `secret`, `true`, `false`, `null`, `undefined`, `nan`, `infinity`, `math`, `date`, `json`, `array`, `object`, `string`, `number`, `boolean`, `console`, `process`, `require`, `module`, `eval`, `function`.
- The API checks only duplicate top-level ids, so a bad id still saves but can't be edited in the Portal. Every new step follows the rule. Name an existing bad id (in F8's before → after table, and on manage-workflow's card); rename only when asked, changing every `runAfter` key and `${<id>…}` with it.

## Edges

P20, §6.3.3, `workflow.md` §6.4.1.
- `runAfter[<upstream id>]` is `["Succeeded"]` (on success, the default), `["Failed"]` (on failure) or `["Succeeded", "Failed"]` (always), only between two top-level steps whose upstream step is a regular step, never a condition, switch or loop.
- A nested step names in its `runAfter` each step of the same body wired into it (after a nested condition `true`, `false` or `output`; after a nested switch its case value or `default`); the first step of a body has `runAfter: {}` (§6.3.3, §6.3.4); how the engine applies them isn't determinable (⚠️, §6.3.3).
- **Every top-level step after the start step names its predecessors in `runAfter`,** with the condition it waits for (2026-11-26, the platform's spec): the order of `steps[]` decides nothing, a step with an empty `runAfter` is a second start step, which never runs (P15), and a step that needs two earlier outputs names both.
- "On failure" and "always" edges fire after a failing connector step (P15, dev 2026-11-17): plan failure paths with them (a notification step). With a failure path the run ends `success` even with `onError: "stop"`: manage-workflow's save card says so; each step's `result` shows the failure.
- Plan "on failure" / "always" only after a connector step: a failed loop still triggers its "on success" step, and a failing `compose` step ends the run before any edge.

## On error and Retries

P19, §6.5.
- `config.onError`: `stop` (the Portal's default), `continue` or `retry`. `config.retries`: an integer 0–10; absent, the engine default applies (3 attempts in all, dev 2026-11-17; the dedicated step editors show `2 (default)`, the generic field panel 0).
- Only on connector steps: never on `variable`, `compose`, `logic` or `http` `response` steps.
- Setting `onError` removes `config.on_error`, as the Portal's editor does; which key the engine reads when both are present isn't determinable (§6.5). Only the generic field panel writes `retryDelayMs` and `disabled`, and their engine use isn't determinable (§6.5): write them only on a step it edits.
- Only the last attempt is recorded: never state how many attempts ran or failed. What each value does in a run: SKILL.md's Pitfalls, "A failing connector step" (P15).
- Offer by purpose: `stop` when later steps need the output and there's no failure path; `retry` for a call that may fail briefly (a busy or rate-limited service); `continue` when the step is optional. Say that `compose`, `variable` and `logic` steps don't use them: an expression error in a `compose` step ends the run anyway.
- **Never `retry` for a Code Script step's own error** (dev 2026-11-26, P19, P25): a Python error (`<ExceptionName>: …`), a result that isn't JSON ("not JSON-serializable") or a timeout ("ran longer than …s and was stopped") fails the same way every time; its run records give only `error_message`, no error code or retryable flag. For them, never offer `onError: "retry"`, `retries` or `retry_run`: fix the script (an update, through W7 or F8) or raise its `timeout_s`, and say why. `retry` stays for a Code Script step only if its script itself calls something that may fail briefly, and the user asks for it.

## Graph rules

What to write (P6, P15); W3 checks the same.
- **Exactly one start step** (dev, 2026-11-17): of the top-level steps with an empty or absent `runAfter`, only the first in `steps[]` runs; the others are skipped and not even recorded. For work side by side, nest the siblings in the `actions` of one always-true `condition` (`"expression": "${True}"`).
- **Never `switch`** (dev, 2026-11-17): its expression is evaluated, but no branch runs. Use a chain of `condition` steps. A step test's `routing.taken` for a switch is no proof it routes (manage-workflow's step-test rule); offer `switch` only once a run on dev shows it routing.
- **Branch work** inside the condition's `actions` and `else.actions`, not in top-level steps gated on `true` / `false`: branch statuses aren't enforced (dev, 2026-10-26).
- **`foreach`:** one whose `items` is a `${…}` expression fails when the list is empty: guard it with a condition such as `${len(<id>.results) > 0}`, or loop over a step's output itself (manage-workflow's built-ins card) (2026-10-26: it came back as `None`).

## Connections and the location rule

P16, §6.4.1, §6.4.4, §6.4.5.
- `config.connection` holds a slug from `config-item_connection` `list_by_connector` (`connectorName`: the field's `runtime_schema.connection_type` when set, else the step's connector; `pivotly` lists Pivotly connections, §6.4.5), or one the user named, or one an existing step uses: only those. W1 lists them under every connector name the card lists; none is a Portal step (P11).
- Pivotly steps without one: copy the workflow's default Pivotly connection in `defaults` into their `config.connection`, as the Portal does (it refuses to save while a top-level Pivotly step has neither); whether the engine falls back to the default at run time isn't determinable (⚠️, §6.4.5).
- **No credentials in `config`:** no tokens, client ids or secrets, in `config`, a plan, a change or chat; use a connection or `${secret:<slug>}`. The save refuses `client_id` / `client_secret` on Pivotly executor types (§6.4.4).
- **The location rule (§6.4.1):** a field's location is its `source.location`, else `runtime_schema.location`. `path` or `query` → `config.<location>.<field_slug>`; another location used by one field → `config.<location>`; shared by several fields → `config.<location>.<field_slug>`; no location → `config.<field_slug>`. That is the dedicated step editors' rule, for the executor types `HTTP`, `SYTELINE`, `COSENTIAL`, `VARIABLE`, `COMPOSE`, `PIVOTLY_DATA`, `PIVOTLY_INGEST`, `PIVOTLY_EGRESS`, `PIVOTLY_PROMPT`, `PIVOTLY_SCRIPT`, `PIVOTLY_DATA_VIEW`, `PIVOTLY_SYSTEM`, `EMAIL`, `POSTGRES`, `MYSQL`, `SQLSERVER`, `ORACLE`, `REDIS`, `LOGIC` and `CODE` (the connector's `executorType`, §10.3). Every other executor type (the generic field panel, e.g. `THIRD_PARTY_API`): always `config.<location>.<field_slug>`, a missing location read as `body` and `header` as `headers`; its connection field is stored as `{ "slug": "<slug>" }`, where a dedicated editor stores the plain slug (§6.4.5).

## Triggers

P21, §6.2.
- `webhook`: `config.methods` (`GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`; none = all six); `config.verifier` `{ provider, secret_slug }`: `provider` one of `bamboohr`, `intercom`, `todoist`, `mautic`, `easyparser`, `telegram`, `discord`, `redis`, `mailchimp`, `trello`, `baserow`, `x` (§6.2.4); `secret_slug` for every provider except `discord`; `callback_url` too for `trello`; `config.discord` / `config.redis` for `discord` / `redis`. The secret must be allowed for the workflow; for `telegram`, the bot's `set_webhook` call must carry the same secret token, and deliveries are JSON. Callers: a verified delivery, client credentials, or a signed-in user's own Bearer token checked for `workflow.execute` (`workflow.md` §10.13). Never ask for, take or show them.
- `schedule`: a new schedule takes the §6.2.5 form that says what the user asked: `cron_expression` and `timezone` (plus `start_date` / `end_date` when asked); the Portal's "every N minutes or hours" form, an empty `cron_expression` with `interval_seconds` (only the values §6.2.5's sync turns into a cron); or `interval` + `frequency`, which the save rebuilds into a cron (for `weeks` and `months` the day comes from `startDateTime`, else the save time, taken in the API server's local time zone, not in `timezone`). The save stores `start_date`, `end_date`, `max_executions` and `retry_policy` but doesn't apply them to the schedule (§6.2.5).
- The Portal also saves `mode` (other modes than "every N minutes or hours": a cron). When updating a Portal-made schedule, keep `mode`, `interval_seconds` and `stop_condition` as stored. Describe `interval_seconds` in plain words ("every 15 minutes").
- A sync result comes back in `meta.scheduleSync` (`upserted`, `deleted`, `skipped[]` with `missing_cron`, `invalid_cron`, `invalid_run_as_id`, or `error`).
- **Add or change a trigger:** an update on manage-workflow's update card in a build (W7; for a named workflow, a change build), never through F8; then offer the publish on its own card (verified webhook calls read the publication's triggers, §1).
- Keep trigger ids stable across saves (schedules are matched by trigger id). In a build, P9 holds webhook and schedule triggers off, `enabled: false` on the trigger object.

## Built-in steps

- `http` steps: the catalog's duplicate `webhook_response` operation was removed in November 2026: author `response` only; offer to switch a step that still names it (an update, through F8 and manage-workflow's update card) (P17). A `response` step sends `${…}` in `body` unresolved, and manual runs with one still answered 202 (P15, dev 2026-10-26).
- `compose`, `condition`, `foreach`, `variable` and `logic` steps: manage-workflow's built-ins card.

## Code Script steps

P25. `code_script` · `run` runs Python written in the step. Read manage-workflow's Code Script card (`references/connectors/code-script.md`) before building one; it counts toward the 5 cards of a build (P7).
- **No connection:** never look one up, ask for one or put one on the card. `config.script` (required), `config.inputs` (an object of named values), and the optional `config.timeout_s` and `config.memory_mb`, each directly in `config` (§6.9).
- **`inputs` in, `result` out:** the script reads only `inputs` and assigns `result`. Nothing from the environment: no ready Pivotly API client, no imports of other saved scripts, no environment variable to rely on (the platform's spec). Platform data comes in through `inputs` from an earlier step (a Pivotly data step, for example); a secret goes in as an input, `"token": "${secret:<slug>}"`, never in the script's text.
- **Typed inputs:** each input is a JSON value: a literal, or exactly one `${…}`, which keeps its JSON type (dev, 2026-11-26). Text around a `${…}` makes a string. `${<id>}` hands over a step's whole output, `${<id>.field}` one field; never `.data.` (P15). The Portal's Inputs cells hold text, but the API takes typed values: send them typed.
- **Required inputs are checked in the script:** a missing path arrives as `None` with no error (dev, 2026-11-26); raise a clear error.
- **The result is an object:** `result` must be JSON-serializable (a set fails the step, dev). Give an object at every hand-off, naming the keys later steps read, unless the user asks for another JSON type. `print` goes to the step's log, never to its output.
- **Limits only when needed:** leave `timeout_s` and `memory_mb` out unless the user asks or the work needs more. Memory: 256 MiB by default, `memory_mb: 128` gave 128 MiB (dev). The timeout is enforced (dev: `timeout_s: 10` stopped at 10.04 s); its default is 60 s (unverified: the platform's spec, not seen on dev). A timeout keeps no log, not even earlier prints: raise `timeout_s` or split the work.
- **Step tests** (dev 2026-11-27): manage-workflow's step-test card, whose own `timeout_s` (20 at most) isn't the step's `config.timeout_s`; its answer: `references/testing.md` (printed text in `attempts[0].meta`; the script shown only in All settings and JSON, never in prose unless the user asks).
- **Packages:** prefer the standard library; a missing package named by a plain `import` is installed, slowly on a cold run (the platform's spec, not seen on dev): name it to the user before the card.
- **Which Python** (the platform's spec): Code Script steps for visible stages, each with its own status, log and failure path; a saved script with imports (manage-script and write-script) for code reused inside one job; Pivotly Script steps for scripts saved and published on their own, run as script jobs. When the user just says "Python", ask which; recommend Code Script steps for stages of one workflow.

Example: reads `inputs`, checks a required input, assigns an object `result`:

```json
{ "id": "summary", "displayName": "Summary", "connector": "code_script", "operation": "run",
  "runAfter": { "parse": ["Succeeded"] },
  "config": { "inputs": { "rows": "${parse.rows}" },
    "script": "rows = inputs.get(\"rows\")\nif rows is None:\n    raise ValueError(\"rows is missing\")\nresult = {\"rows\": rows, \"count\": len(rows)}" } }
```

## Pivotly data steps

Strict (P24, P8 item 6). A Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` hold the record's own values only: never `_expands` or `_parameters`, in `config` or `configs`, nested steps (`actions`, `else.actions`, `cases[].actions`, `default.actions`) and JSON text in these fields included, so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute named `user_id` is a field value like any other), and never a `${…}` expression meant to produce them. Each related record gets its own step. A request to write as another user or to skip rule sets is refused, as manage-workflow's rule for Pivotly data steps says; "run it as" an account stays P5's Run As.

## What the save changes

- The save may change `cfg_data` (§6.1, §6.2.1, §6.2.5, §6.4.3): triggers normalised (a trigger without an `id` gets a new uuid on every save: send stable ids; no usable `triggers` with non-empty `steps` adds one manual trigger), schedule configs rebuilt, and, on a top-level Pivotly connector step whose operation has a stored field list, keys of `config.body` / `query` / `headers` / `path` that aren't fields of that operation at that location removed (at the doc's source only the Pivotly data connector's `save_file` has one).
- The save refuses (§6.10, `workflow.md` §6.4, §6.5.1): duplicate top-level step ids (`Duplicate step ID`); a `runAfter` key that is no top-level step id; a cycle (`Circular dependency detected`); `client_id` / `client_secret` inline on a Pivotly connector step; duplicate trigger ids (`Duplicate trigger ID`); a `null` entry in `steps` or `triggers`; an `execution_limits` that isn't an object, a non-boolean `enabled`, or `max_queued_runs` / `max_concurrent_runs` other than integers ≥ 1 or `null`.
- Nested steps (inside `actions`, `else`, `cases`, `default`) are stored as sent, unchecked (§6.3.4).
