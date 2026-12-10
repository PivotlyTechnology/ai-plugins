---
name: manage-workflow
description: Find, read, create, update, publish, run and follow, retry, cancel, turn off and permanently delete Pivotly workflows (triggers plus connector steps, including Python (Code Script) steps) through the Pivotly MCP tool config-item_workflow, with validate_schema before every save and a review card before every write or execution; nothing runs unless the user picks a step test or a run. Tests a step, draws a workflow preview and a run view, and sets functional-area codes and Run As accounts. Whole builds and step authoring (adding, changing or checking steps and triggers) go to build-workflow. Use it whenever someone wants to see, save, publish, test, run, stop, turn off or delete a Pivotly workflow, webhook or schedule, even without naming Pivotly, e.g. show me the workflow, test the load-orders step, test the Python step, run it for order SO-1, show me that run, why did my run fail, stop the nightly schedule, turn the workflow off, delete the workflow, NOT_PUBLISHED.
category: core
---

```skill
category: core
```

# Manage Pivotly workflows

This skill handles workflow **transactions** through the MCP tool `config-item_workflow`: find and read, the Create, Update and Publish cards, step tests, runs, retries, cancels, turning a workflow off, stopping a schedule, the permanent delete, the workflow preview and the run view, errors and permissions. Design and authoring (what goes into `cfg_data`) belong to build-workflow.

**What this skill cites.** Facts cite the workflow API reference by `§`. That doc is internal and **not shipped**, so this skill stands on its own; never point a user to it. `P1`–`P23` (`P1`–`P22` before 2026-12-04, `P1`–`P21` before 2026-11-26) are this skill's policies: maintainers' rules. P7 and P8 are behaviour seen on dev, each item dated; an item dated only 2026-10-26 is "Not rechecked (2026-10-26)": recheck it before relying on it. P22 also cites the platform's embedded-Python spec as "the platform's spec", which isn't shipped either. Where a fact and a policy meet, both are cited. A bare § is the workflow reference; another doc is cited by name and § (`core-data.md` §6.4); a tool rule by its supplement and id (`workflow.tool.md` G12, the tool's own check of Pivotly data and ingest step data, which applies `core-data.tool.md` T7). Connectors are named in words ("a Pivotly data step"), as their catalog names read like tool names.

## Hand-off: build-workflow (P20)

- **Whole builds go to build-workflow:** an outcome described across steps or systems ("build me a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build"), and "create a workflow called X" with its steps given (its full build, saved on this skill's `create` card; a new workflow never takes the short change path; 2026-12-02). Say in one line that build-workflow plans and checks it, and hand over. Never Create here first.
- **Step authoring in an existing workflow goes to build-workflow's short change path** (its F8, which covers steps only): adding, changing or checking a step, Code Script steps included; a change ends on this skill's `update` card, while "just check it" and "what fields does this step take?" end with build-workflow's report and no card (its K75). **Adding or changing a trigger** on an existing workflow goes through build-workflow's change build (its K18, K68), never its short change path (its K75). Turning a workflow off and stopping a schedule stay here (the user's decision, 2026-12-02).
- **build-workflow sends every save and every run through this skill's cards.** The sandbox run's `<slug>-steptest` workflow is written by build-workflow (its K77); this skill saves, publishes and runs it on its cards (2026-12-02).

In detail (rewritten 2026-12-01, the split; recommendation (b)):
- An outcome the user describes across steps or systems: say in one line that build-workflow plans and checks it, and hand over; never Create.
- **A new workflow with its steps given** ("create a workflow called X"): say in one line that build-workflow plans and checks it as a whole build (a new workflow never takes its short change path) and that this skill's Create card then saves it, and hand over; never Create here first. *2026-12-02 (the user's decision, matching build-workflow's K75): until then this went through the short change path.*
- **Step authoring** in a workflow that exists: "add a step to workflow X", "change this step", "make it retry", "retry the step if it fails", "if it fails, email me", "use a switch", "just check it, don't run anything", "what fields does this step take?", and adding or changing a Code Script step (Python written in the step): say in one line that build-workflow writes and checks the change (its short change path) and that this skill's Update card then saves it, and hand over; "just check it" and "what fields does this step take?" end with build-workflow's report and no card (its K75). Never build `cfg_data` here.
- **A trigger** added to or changed on an existing workflow: build-workflow's change build (its K18, K68), never its short change path (its K75); turning a workflow off and stopping a schedule stay here. *2026-12-02 (the user's decision).*
- **Stays here:** a step test, a run, a retry or a stop, "show me the workflow" or "that run", the Create, Update and Publish cards (for the `cfg_data` build-workflow gives, or a definition the user gave, checked there first), turn off or on, stop a schedule, the folder, Run As, delete, "check this before saving" (`validate_schema`), and "why did my run fail" outside a build. Testing and running a Code Script step stay here (P22 items 10–12); a saved script and its Python stay with manage-script and write-script.
- **Inside a build, and on build-workflow's change path,** build-workflow uses this skill for every workflow write and execution: `validate_schema`, the Review card with its workflow preview, the warning lines and the error table apply unchanged, and this skill doesn't repeat build-workflow's intake.
- *Before 2026-12-01:* "a create the user fully specifies" and "a change to one step" stayed here, and so did adding or changing a Code Script step.

## Read when needed

- `references/connectors.md`: when fixing a failed step or explaining a step's error; then `references/connectors/index.md` and that connector's card. build-workflow reads them to author (at most 5 cards for one build). *Reworded 2026-12-01:* was "before building or fixing any step".
- `references/presentation.md`: before drawing a workflow preview or a run view (P18, P19).
- `references/access-troubleshooting.md`: when a run fails on access, sign-in or a connection (P9).
- `references/run-control.md`: to test a step when `test_step` is unavailable, to stop a run, or to run one again (P6, P8).
- The places that send to them: a failed step's `error_message` → `references/connectors.md` (Run and follow, Errors); the Setup checklist's fixes → `references/access-troubleshooting.md`; a step test's 503 / 504 / 404 (and, since 2026-11-27, its `portal_unreachable`) and the stop switch (built in beforehand by build-workflow, since 2026-12-09) → `references/run-control.md`; a Code Script step → `references/connectors/code-script.md`, read before testing one or explaining its failure, and its failures explained from that card's error rows. *2026-12-01:* "read before building one" moved to build-workflow, which reads the card before building one.

## Safety

- **One card, one call.** Every write and every execution gets its own Review card and its own yes: `create`, `update`, `publish`, `run`, `retry_run`, `cancel_run`, `test_step`, `execute_operation`, and `delete` ⚠️⚠️. A yes covers exactly the payload on that card, never a chain. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.
- **Never advance a stage unasked.** Save (`create` / `update`) → `publish` → `run` are separate stages. "Create and publish it" is two cards: report the saved result, then offer the publish. After a publish, offer a run only as an option (P17). Create, Update and Publish each end with STOP and an offer.
- **Validate before every `create` / `update` card, only if the live tool lists `validate_schema`** (see `validate_schema` below).
- **Running is optional (P17, strict).** The default is to build and check without running. `test_step`, `publish` + `run`, `retry_run` and `execute_operation` are offered as options after the checks, one card per call. Never batch step tests on one card, never chain runs, never run because a check passed. Test a step starts "only when the user chose to test"; Run and follow "only when the user chose to run".
- **When running is turned off (P17).** The live tool listing lacks an execution operation, or a call is refused because running is turned off. Then:
  - mark execution off for the rest of the conversation; never retry, and try no other execution operation;
  - say once: "Running workflows from Claude is turned off here, so I checked the workflow without running it.";
  - give the Portal path: open the workflow, use Test step on a step with its sample Test Input, or Publish and Run.
  - Not the same: 403 `ACCESS_DENIED` is a missing permission (P4); a 503 or 504 from the step test means the step hook is down (P6); an unknown operation after a plugin update goes to the `check-version` skill.
- **Delete is permanent and only on the user's own request (P1): ⚠️⚠️, two confirmations.** Only on the user's own request for that workflow. Never as clean-up (test and sandbox workflows included), in bulk, inside another request or on an inferred match. Read first, then the ⚠️⚠️ card with the button "Delete permanently ↗": the first confirmation. Then a second confirmation in chat after the click, with no button: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels. `delete` (§8.7) removes the workflow, its publication and its ACL grants in one step; there is no undo, and the slug can never be used again, not even for a new workflow.
- **`confirm_irreversible: true` goes only on the approved `delete`, `run`, `retry_run` and `test_step`** (server rule; the last three since 2026-12-09).
  - The server refuses these four unless the call has `confirm_irreversible: true` next to `operation`, never inside `args`. `execute_operation` stays ungated (decided 2026-12-09 with the platform owner).
  - Add it only to the one call the user has just approved on that exact card; never to any other call, where the server refuses it too.
  - A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Turning off is an `update` with `enabled: false`, never the delete (P2).** Never call the delete "disable", and never call turning off or stopping a schedule a delete.
- **No credentials (P9, P15, P16).** No tokens, client ids or secrets in `config`, `input`, `payload` or chat; use a connection or `${secret:<slug>}`. Never ask for, take or show a webhook caller's credentials. *2026-12-01:* this stays whole here, for everything this skill's cards send; its `config` half is also build-workflow's (merged into its K12), which writes `config`.
- **Run As (P5, strict).** Never guess a username for `default_run_as_username`; never send `run_as_id` with a run or a retry (the tool refuses it there, `workflow.tool.md` G7); leave a stored `cfg_data.run_as_id` as it is. "Run it as me" means blank: runs act as whoever starts them (§10.1). Never the user's own username, which the save refuses with `RUN_AS_USERNAME_NOT_FOUND` (it must name one live service account, §6.3). A default named on a card gets P5's warning line before the card (Review card). When the user hasn't said the name is a service account, ask before the card and offer blank. *2026-12-01:* stays whole here (the card warning line and the save checks); build-workflow plans Run As with the same rule (merged into its K28).
- **Slug check before create (S1):** under Create, below.
- **Never shown, in any view, card or explanation:**
  - `engine_request.url` (P6). The tool already returns it as `"[redacted]"`; never guess or reconstruct it.
  - `connector_request.values`.
  - `trigger_data` values (their keys only, on request).
  - Step outputs (`result_data`), unless the user asks, or the run was a test run the skill proposed (P17): then an excerpt of at most 200 characters (the final step's output, for a proposed test run), with nothing that looks like a credential. After a proposed test run, the excerpt is of the final step's `result_data.output`, in the run's explanation, so the user sees the chain's result; every other output stays hidden.
  - A Code Script step's `stderr` text likewise: unasked, only the "stderr present" flag (P19, P22). Asked, its text is cut at 160 characters, with nothing that looks like a credential.
  - *Changed 2026-11-26:* the excerpt after a proposed test run, and the stderr flag. The same list is in `references/presentation.md` (Never shown).

### Pivotly data steps write as the run's identity, with rule sets applied (strict)

P21; `workflow.tool.md` G12; `core-data.tool.md` T7. *What a Pivotly data or ingest step's data holds is authoring, moved 2026-12-01 to build-workflow (its K13, P24 there).* This skill sends whatever `cfg_data` or step it is given, so on any card or call of this skill:

- **The guard.** A Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` hold the record's own values only, never `_expands` or `_parameters` (in `config` or `configs`, nested steps included), so never `user_id` or `override_transaction_policy` as a write parameter. A record attribute that happens to be named `user_id` is a field value like any other.
- **Where it holds** (everywhere the tool checks it, G12): `config` and `configs`; nested steps (`actions`, `else.actions`, `cases[].actions`, `default.actions`); `test_step`'s `step` and `steps`; `execute_operation`'s `params` with the Pivotly data or Pivotly ingest connector (`pd_data`, `data.pd_data`, `pi_record_data`, `_data.pi_record_data`); and JSON text in these fields too. Never build a `${…}` expression meant to produce `_expands` or `_parameters`: the tool can't check what an expression resolves to when the step runs.
- **A write as another user, or a rule-set skip: refuse.** A request to write as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy → refuse, with no card and no call. Say that every write runs as the signed-in or Run As identity with rule sets applied, and that a write as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround.
- **Not the workflow's Run As.** `default_run_as_username` is the workflow's documented Run As, checked at save and publish (P5, §6.3). P21 doesn't refuse it; "run it as the integration account" stays P5. P21 refuses only an identity or a policy skip placed inside step data.
- **A pasted definition or step holds such keys:** don't save it; name where they are. Only when the user then asks for it, offer the same save without them, on a new card.
- **A saved definition already holds such keys** (seen on the read before an `update` or a `test_step`): name where they are. The tool refuses the `update` or `test_step` when they hold a forbidden key or text it can't check; a clean `_expands` passes the tool, but P21 never adds these keys. Never copy them into a new payload either way, and never drop them silently: only when the user then asks for it, offer the change without them, on a new card that shows their removal.
- **Publish and run of a saved definition holding such keys.** `publish` with `{ slug }` and `run` send no `cfg_data`, so G12 never blocks them.
  - **Publish:** when the read before a Publish (`get_by_slug`) shows such keys in the draft, show no Publish card. Name where they are, say that publishing would make every later run send them, and offer the update without them; publish only after that update.
  - **Run:** when a read in this conversation showed them in the current publication, show no `run` or `retry_run` card, since the run would execute that snapshot as it is. Name where they are, and offer the update and a new publish first; a run of the snapshot as it is goes to the Pivotly Portal or an administrator, as the refusal above says.
- **A T7 refusal is explained, never worked around.** The tool answers `invalid_input` with a `core-data.tool.md` T7 message at a `pd_data` / `pi_record_data` path, refused before any call (`create`, `update`, `validate_schema`, `test_step`, `execute_operation`). Explain it as above; never retry with the key moved, renamed or hidden in a `${…}` expression; offer the change without it on a new card only when the user asks. In `validate_schema`, a T7 issue is never a mechanical fix: name where the keys are and follow P21.
- **The reason, given only for a refusal:** the step's data reaches the platform's core-data write, which merges a child's `_parameters` from `_expands` unfiltered (`core-data.md` §6.4), so a nested `user_id` would replace the run's identity and `override_transaction_policy: true` would skip rule sets without a right check (P21).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_order-sync`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback (below). Never put `<details>` or HTML in the fallback.

Each workflow's card step ends with "→ Review card (render, then wait)". Unknown values are asked for before the card, so the payload shown is the payload sent. A stage card (publish, run) shows what was saved, not an earlier payload.

**Per-operation lines** (P11; the header icon is Tabler outline, never `-filled`). Icon · subtitle · warning line · proceed button, exact texts:

| Operation | Icon | Subtitle | Warning line | Button |
|---|---|---|---|---|
| `create` | `ti-route` | New workflow · {description} | The slug is permanent and unique across all item types; schedules sync on save. | Create workflow ↗ |
| `update` | `ti-route` | Update · draft v{n} → v{n+1} | Replaces the whole definition; runs keep the current publication until you publish. | Update workflow ↗ |
| `publish` | `ti-route` | Publish · publication v{n+1} of draft v{n} | Every later run executes this snapshot. | Publish workflow ↗ |
| `run` | `ti-player-play` | Run · publication v{n} | The steps really execute. | Run workflow ↗ |
| `retry_run` | `ti-player-play` | Run again · publication v{n} (current) | The steps really execute again, from the start, on the current publication (P8). | Run again ↗ |
| `cancel_run` | `ti-player-stop` | Cancel run {first 8 characters} | A cancel only marks the run: an executing run's work may continue (P8). | Cancel run ↗ |
| `test_step` | `ti-flask` | Really executes {connector} · {operation} | Really executes: its calls and writes are real; nothing is saved (§10.16). | Test step ↗ |
| `execute_operation` | `ti-flask` | Really executes {connector} · {operation} | Really executes through the connection (§10.11). | Run operation ↗ |
| `delete` ⚠️⚠️ | `ti-trash` | Delete permanently · {slug} | Permanent, no undo: the publication and the ACL grants go, and the slug can never be used again. A second confirmation follows. | Delete permanently ↗ |

**The Run As warning line** (P5, §6.3, §9.1). A `create` or `update` that sets or changes `default_run_as_username`, and a `publish` whose draft has one, add: "Runs as {username}: it must be a live service account, you must be delegated to it, and it needs `workflow.execute`, or the save is refused" (on `publish`, "you" is the publisher and the publish is refused). `validate_schema` checks none of this.

**Other card lines:**
- A failure path (an "after a fails" or "either way" edge) adds "The run's result won't show this failure; each step's result will" (P14).
- A `run` card lists each `input` key and value (P16), and says when a step reads `${trigger_data.<key>}` that no input supplies.
- A `retry_run` card names the publication that will run, and says when the workflow changed since the original run (P8).
- A schedule-only workflow's `run` card says the run arms its schedules instead of starting a run (§10.1).
- The slug check's `unknown` verdict adds a warning line on the create card (S1, under Create).
- Each `overlaps` entry of the `validate_schema` layout block adds "{step} will be drawn over {ids} in the Portal; you can drag it there."; an update whose block says `scope` `all` adds "Lays out all {n} steps (none had a position)."; a full re-layout the user asked for adds "Lays out all {n} steps again: positions set in the Portal are replaced." (P23).
- On an `update` card, an existing step id that breaks the Portal's step id rule is named (Steps come from build-workflow, below).
- **Who runs act as** (2026-12-09; §6.3, §6.5.3, §10.14): a `publish` card of a workflow with a signed webhook (a webhook trigger with a verifier) or a schedule adds one line, with the sentence for each it has:
  - "Signed webhook calls run as the published default Run As account if one is set, else as whoever created this workflow, else whoever last saved it; if neither of those two is known, they are refused (409 "no owner")."
  - "Scheduled runs act as the schedule's own Run As account if it has one, else the published default Run As account if one is set, else whoever first saved the schedule, else whoever last saved it; if none of the schedule's creator, its last modifier and its own Run As account is a real user, the fire is skipped."

**Summary columns** (plain words, never API terms):
- `create` / `update` → "Part" | "What it does": one row per trigger, then per top-level step: `{id}` | `{connector} · {operation} · {edge} · {on error}`.
- `run` → "Input" | "Value". Every other card → "Setting" | "Value".
- The Markdown preview panel holds one table of triggers (`id`, `type`, `enabled`, `config` keys), one of steps (`id`, `connector`, `operation`, `runAfter`, `config` keys; nested steps under their parent), then the remaining scalar keys.

**Plain words** (visible summary and All settings only; the Markdown preview and JSON keep exact names; connector, operation and field values stay as written):

| Source value | Say |
|---|---|
| trigger `type: "manual"` | Manual start |
| `type: "webhook"` + `config.methods` | Webhook · {methods} (none listed: all six, §6.5.2) |
| `config.verifier.provider` | verified by {provider} (any of the 16 `verifier.provider` values, §6.5.2, §7) (P15) |
| `type: "schedule"` + `cron_expression` or `interval_seconds`, `timezone` | Schedule · {cadence in words} · {zone} ("every 15 minutes", P15) |
| a trigger's `enabled: false` | Off |
| `runAfter` absent or `{}` | starts (first wave) |
| `runAfter[a]` `["Succeeded"]` / `["Failed"]` / `["Succeeded", "Failed"]` | after a succeeds / after a fails / after a, either way (P14) |
| `config.onError` + `config.retries` | on error: stop / continue / retry ×N (P13). `config.onError` is `stop` (the Portal's default), `continue` or `retry`, and `config.retries` an integer from 0 to 10 (§6.4.2; absent: the engine's default, 3 attempts in all, P7) |
| a step in `actions`, `else.actions`, `cases[].actions`, `default.actions` | inside {parent} |
| a Code Script step's `config.script` | "Python, {n} lines" in the visible summary; its full text in All settings and JSON only, never in prose unless asked (P22) |
| `max_steps` | Step budget {n} (absent: 200, §6.2) |
| `execution_limits` `{ enabled: true, max_queued_runs: n }` | Queue limit {n} for webhooks and schedules (§6.6) |
| the default Pivotly connection in `defaults` | Default Pivotly connection {slug} |
| `default_run_as_username` | Runs as {username} (blank: whoever starts it) |
| `area` | Folder {codes} (`[]`: No folder) |
| item `enabled: false` | Off: webhooks refuse calls, `run` still works (P2) |
| `wait: "false"` / `timeoutMs` | Returns at once / waits up to {s} s |
| `acl_required: true` | Restricted (§3.4) |

**Icon per object type:** a workflow and its saves and publish → `ti-route`; a run or retry → `ti-player-play`; a cancel → `ti-player-stop`; a step test or one operation run → `ti-flask`; the delete → `ti-trash`.

**HTML card** (the `widget_code` for `show_widget`). It is doc-to-skill's Review card template, unchanged, with one addition: the "Workflow preview" panel between the card's closing `</div>` and "All settings". Theme colors only through CSS variables, font weights 400/500 only. Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts. The warning line shows only when the call is permanent, irreversible or affects existing data. The panels, in order after the buttons: "Workflow preview", "All settings", "Markdown preview", "JSON". The "Workflow preview" panel (P18) is open on `create` and `update` cards, closed (no `open`) on the `publish` card, and left out elsewhere; it holds the part of `references/workflow-preview.html` between `preview:start` and `preview:end`, filled as `references/presentation.md` says. The JSON panel holds the exact operation + args, pretty-printed, 2-space indent, `<` and `&` escaped.

```html
<style>
.rc-panel{border:0.5px solid var(--border);border-radius:12px;padding:10px 14px;margin-top:8px;font-size:13px}
.rc-panel summary{cursor:pointer}
.rc-group{font-size:12px;color:var(--text-muted);margin:14px 0 6px;padding-bottom:4px;border-bottom:0.5px solid var(--border)}
.rc-kv{display:grid;grid-template-columns:minmax(120px,1fr) 2fr;gap:6px 16px}
.rc-kv .k{color:var(--text-secondary)}
.rc-md{border-collapse:collapse;width:100%;margin-top:10px;font-size:12px}
.rc-md th,.rc-md td{border:0.5px solid var(--border);padding:5px 8px;text-align:left;vertical-align:top}
.rc-md th{background:var(--surface-1);font-weight:500}
.rc-panel code{font-family:var(--font-mono);font-size:12px}
.rc-json{font-family:var(--font-mono);font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;margin:10px 0 0;padding:10px 12px;background:var(--surface-1);border-radius:var(--radius)}
.rc-json .jk{color:var(--text-accent)}.rc-json .js{color:var(--text-success)}.rc-json .jn{color:var(--text-warning)}.rc-json .jb{color:var(--text-danger)}.rc-json .jp{color:var(--text-muted)}
</style>
<h2 class="sr-only">Review card for {operation} {target}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-{icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Type · options}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<!-- WORKFLOW PREVIEW (P18): create and update cards keep "open"; the publish card drops it; other cards leave the panel out. -->
<details class="rc-panel" open><summary>Workflow preview</summary>{the part of references/workflow-preview.html between preview:start and preview:end, filled as references/presentation.md says}</details>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per attribute:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{object} key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args, pretty-printed, 2-space indent, < and & escaped}</pre></details>
<script>
document.querySelectorAll('.rc-json').forEach(function(el){
  var e=el.textContent.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  el.innerHTML=e.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],]/g,function(m,s,c,l){
    if(s)return c?'<span class="jk">'+s+'</span><span class="jp">'+c+'</span>':'<span class="js">'+s+'</span>';
    if(l)return '<span class="jb">'+m+'</span>';
    if(/^[{}\[\],]$/.test(m))return '<span class="jp">'+m+'</span>';
    return '<span class="jn">'+m+'</span>';
  });
});
</script>
```

**The delete card** (⚠️⚠️, P1): the proceed button is "Delete permanently ↗". After the click, ask the second confirmation in chat, with no button: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels.

**Markdown fallback** (only when the render procedure can't run), as one `>` blockquote:

> **{Workflow name}**
> {What happens} · {description}
>
> | Part | What it does |
> |---|---|
> | {Trigger or step id} | **{plain words}** |
>
> {notable settings, joined with ·} · {warning}
>
> Reply **yes** to {verb} the workflow, or **show settings** / **show markdown** / **show JSON** to see more.

On `create` and `update` (and `publish`, on request), add the workflow preview as the text tree of `references/workflow-preview.txt`, after the summary table (P18). On request: settings as a two-column Markdown table, markdown as real Markdown tables with exact names in backticks, JSON in a fenced `json` block. For `run` and the other cards use the column headers above ("Input" | "Value", "Setting" | "Value").

## Mental model

- A workflow is a config item with `item_type: "workflow"` (§1). What its `cfg_data` holds (triggers, steps, run settings) is build-workflow's (moved to its K66, 2026-12-01); this skill's cards send it as they get it.
- **Identity:** `id` (uuid) for `get`, `update`, `delete`; `slug` for `get_by_slug`, `publish`, `get_publication`, `get_publication_definition` and every run operation. The slug is immutable, unique across config items of every type (deleted ones included), and never reusable after a delete (§6.1, §8.7).
- **Lifecycle:** draft (`create` / `update` change only the draft) → publication (`publish` freezes the draft's `cfg_data` into an immutable, numbered publication) → runs (each pinned to the publication current when it starts). A never-published workflow can't run: 409 `NOT_PUBLISHED` (§1, §9.1, §10.1).
- **Execution** is the workflow engine's; how steps behave while running is `⚠️ Not determinable from source` in the doc, and P7 / P8 hold what dev showed.
- **Who a run acts as:** the publication's default Run As account (`default_run_as_username`), else whoever starts it (§6.3, §10.1, P5). For a schedule: the schedule trigger's own Run As account (`config.run_as_id`), else the publication's default, and its initiator is the schedule's creator, else its last modifier, else the trigger's Run As account; when none of them is a real user, the fire is skipped (§6.5.3). For a webhook call: the caller (Bearer token or client credentials), or, when the call is signature-verified, the workflow's creator, else its last modifier, refused with 409 when it has neither (§10.14); either way the run is decided for the publication's default Run As account when it has one.

## Prerequisites

- The Pivotly MCP server connected and signed in. The tenant comes from the MCP request; headers are not tool inputs, and no `x-app-slug` or `x-run-identity-token` header is sent.
- **Permissions** (P4, §3.2, §3.3). Decided per item, with no route check (the item's own grant first, then restriction, then the role permission `workflow.<action>`), or by a route check:

  | Permission | Needed for |
  |---|---|
  | `workflow.view` (per item) | `list` (leaves out what you can't view; never refuses for a missing `workflow.list`), `get_by_slug`, `get` |
  | `workflow.view` (route check) | `get_publication`, `get_publication_definition`, `list_runs`, `execute_operation` |
  | `workflow.create` (per item) | `create` |
  | `workflow.edit` (per item, after `view`) | `update` |
  | `workflow.delete` (per item, after `view`) | `delete` |
  | `workflow.publish` (per item, after `view`) | `publish` |
  | `workflow.execute` (per item, after `view`; for the Run As account when one is used) | `run` |
  | `workflow.create` or `workflow.edit` (route check) | `list_connectors`, `get_connector`, `get_operation`, `get_operation_schema` |
  | `workflow.execute` (route check) | `test_step` |
  | `workflow_execution.view` / `.execute` / `.cancel` (route check) | `get_run` / `retry_run` (then `execute` per item at the run start) / `cancel_run` |
  | `log.view` (route check) | `get_run_logs` |

  How role permissions combine (wildcards such as `*.*`, allows and denies) isn't stated here: for that question, send the user to the admin-roles-permissions skill. An item's own grant still decides first, and a restricted workflow needs one (§3.3, §3.4). Never write `change`, `run` or `workflow-execution` as a permission name.
- **Restricted workflows** (`acl_required`, §3.4) also need a grant per action; the role permission no longer suffices. `get_by_slug` / `get` return `access` (`can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`): check it before offering an action.

## `config-item_workflow`

**Call shape:** `{ "operation": <op>, "validate_schema_as"?: "create" | "update", "args": { … }, "confirm_irreversible"?: true }`. `operation` is required. `validate_schema_as` only with `validate_schema`. `confirm_irreversible` only on the approved `delete`, `run`, `retry_run`, `test_step` (Safety). The tool's annotations mark it non-read-only, destructive and not idempotent: read each operation's side effects below.

**Read the envelope, not only the HTTP status.** Results are the raw API envelope `{ data, meta, status, error, message?, error_code?, details? }` (§4). Read `status` and `error`: some answers of `run` and `cancel_run` come with HTTP 200 and an envelope `status` of 202, 400, 422 or 429 (§4.4). The one change to raw results: `test_step` always shows `engine_request.url` as `"[redacted]"` (`workflow.tool.md` B1). The listing publishes no output schema; the output fields below come from the doc (§8–§10). For anything not listed there, read the result before chaining it into another call.

### Operations

| Operation | `args` | § | Side effects |
|---|---|---|---|
| `get_by_slug` | `slug` | §8.2 | read |
| `get` | `id` | §8.3 | read |
| `list` | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel`, `area`, `unclassified`, `include_locked` | §8.4 | read |
| `create` | `data` (and `parameters` without `id`) | §8.5 | ⚠️ writes the draft; schedules sync |
| `update` | `id`, `data` (full resubmission), `parameters.id`? (= `id`) | §8.6 | ⚠️ replaces the draft; schedules sync |
| `delete` | `id` only | §8.7 | ⚠️⚠️ permanent: item, publication and ACL grants |
| `publish` | `slug` | §9.1 | ⚠️ a new publication |
| `get_publication` | `slug` | §9.2 | read |
| `get_publication_definition` | `slug` | §10.6 | read |
| `run` | `slug`, `input`, `max_steps`, `wait`, `timeoutMs`, `version` | §10.1 | ⚠️ executes the current publication |
| `list_runs` | `slug`, `page`, `limit`, `search`, `from`, `to`, `outcomes`, `min_duration`, `max_duration` | §10.2 | read |
| `get_run` | `slug`, `id` (the run id) | §10.3 | read |
| `retry_run` | `slug`, `id` (the run id) | §10.4 | ⚠️ a new run |
| `cancel_run` | `slug`, `id` (the run id) | §10.5 | ⚠️ marks canceled |
| `test_step` | `slug`, `step`, `payload`, `input_data`, `steps`, `variables`, `item`, `index`, `timeout_s` | §10.16 | ⚠️ the step's calls are real; saves nothing |
| `list_connectors` | none | §10.8 | read |
| `get_connector` | `name` | §10.12 | read |
| `get_operation_schema` | `connectorName`, `operationName` | §10.9 | read |
| `get_operation` | `connectorName`, `operationName` | §10.10 | read |
| `execute_operation` | `connectorName`, `operationName`, `connectionSlug`, `params` | §10.11 | ⚠️ runs the operation for real, 30 s |
| `get_run_logs` | `executionId` | §10.13 | read |
| `validate_schema` | `validate_schema_as` + that operation's `args` | — | read: writes nothing, crosses no stage |

### `args`

The table is exactly the tool's schema: no operation requires a property the table doesn't mark.

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string (uuid) | `get`, `update`, `delete` (the workflow id); `get_run`, `retry_run`, `cancel_run` (the run id) | — | 8-4-4-4-12 hex digits |
| `slug` | string | `get_by_slug`, `publish`, `get_publication`, `get_publication_definition`, `run`, `list_runs`, `get_run`, `retry_run`, `cancel_run`, `test_step` | — | Run operations take `^[a-z0-9_-]+$`, 1–100 characters; the others any exact slug |
| `fetchType` | `list` \| `paginated` | no | `paginated` | `list`: `list` returns every row; `page` and `pageSize` are then ignored (§8.4) |
| `page` | number | no | `list` 0, `list_runs` 1 | `list` is zero-based (integer ≥ 0); `list_runs` one-based (integer ≥ 1) |
| `pageSize` | number | no | 25 | `list`, 1–100 |
| `slugContains` | string | no | — | `list`: case-insensitive; `%` and `_` are wildcards |
| `search` | string | no | — | `list`: name or slug, case-insensitive, `%` and `_` wildcards. `list_runs`: ≤ 200 characters after trimming, a leading `exec-` removed; matches the run id, the initiator's name or the Run As account's name; `%` and `_` match themselves (§10.2) |
| `area` | string | no | — | `list`: one functional-area **code**; items whose `area` contains it (§5.1) |
| `unclassified` | string (boolean string) | no | — | `list`: `"true"` lists items with no area (§5.1) |
| `include_locked` | string (boolean string) | no | `false` | `list`: also lists restricted items you can't view, reduced to the locked shape (§3.3) |
| `sortModel` | array of `{ field, sort: asc \| desc }` | no | newest `createdAt` | `list`; its fields as `filterModel`'s |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | — | `list` (§5.1). Invalid filters (bad JSON, an unknown operator, a `value` of another type) make the whole `filterModel` ignored, without an error. **Never filter on `area` in `filterModel`** (P3, below) |
| `limit` | number | no | 10 | `list_runs`, 1–100; runs come newest first |
| `from`, `to` | string (ISO 8601 date-time with offset) | no | — | `list_runs`: started at or after `from`, before `to`; `from` not after `to` |
| `outcomes` | string (comma-separated) | no | — | `list_runs`: `success`, `failed`, `warning`, `skipped`, `canceled`, `canceling`, `running`, `pending`, `preparing`, `complete`; a run matches any (§7, §10.2) |
| `min_duration`, `max_duration` | number ≥ 0 (seconds) | no | — | `list_runs`; an unfinished run is measured to now; `min_duration` not above `max_duration` |
| `parameters` | object `{ id? }` | no | — | `create`: never `id`. `update`: `id` must equal `args.id` |
| `data` | object | `create`, `update` | — | `args.data` rules below |
| `wait` | string or boolean | no | waits | `run`: anything but `true` (any case) returns at once (§10.1) |
| `timeoutMs` | string or number | no | 60000 | `run`: clamped 0–180000; **send ≤ 25000** (P8) |
| `version` | digits-only string or integer ≥ 0 | no | latest | `run`: a draft version for the schedule-only check and `max_steps`; the run still uses the current publication |
| `max_steps` | integer > 0 | no | `cfg_data.max_steps`, else 200 | `run`: the step budget |
| `input` | object | no | none | `run`: the run's trigger data, never credentials; the tool refuses its `_meta`, `max_steps`, `run_as_id` keys; `run` takes no `_meta` (P16) |
| `step` | object `{ connector, operation, id?, connection?, config?, … }` | `test_step` | — | As stored (§6.4); nested children not needed |
| `payload` | object | no | — | `test_step`: the test input (the Portal sends `trigger_data` and outputs by step id here) |
| `input_data` | object | no | — | `test_step`: trigger data |
| `steps` | object | no | — | `test_step`: earlier outputs by step id |
| `variables` | object | no | — | `test_step`: run variables |
| `item` | any | no | — | `test_step`: the loop item |
| `index` | integer ≥ 0 | no | — | `test_step`: the loop position |
| `timeout_s` | number, 0 < n ≤ 300 | no | 60 | `test_step`'s own limit, **always sent, 20 at most** (P6): the MCP server waits 30 s for each call, while the API waits `timeout_s` plus 5 s (2026-11-27). Not a Code Script step's `config.timeout_s` |
| `connectorName` | string | `get_operation_schema`, `get_operation`, `execute_operation` | — | From `list_connectors` `name` |
| `operationName` | string | `get_operation_schema`, `get_operation`, `execute_operation` | — | From `get_connector` `operations[].name` |
| `connectionSlug` | string | `execute_operation` | — | Non-empty |
| `params` | object | no | `{}` | `execute_operation`'s inputs |
| `name` | string | `get_connector` | — | Not `installed` or `upload` |
| `executionId` | string (uuid) | `get_run_logs` | — | An unknown one answers an empty list |

**Folder rules (P3)**, wherever an `area` value is read or written: each value is the **code** of a published functional area (§6.1), never its `fa-` slug. Codes come from `config-item_functional-area` `list_published`, each area's `code`, and are never derived by stripping `fa-`. Users may say "folder". The folder question is Create's; `FA_NOT_PUBLISHED` is the error table's. **Filtering on `area`:** on 2026-10-29 a `list` `filterModel` on `area` failed with 500 and the next calls got 502 for a while; until someone rechecks it, list one folder with `list`'s `area` parameter (its code) or `unclassified: "true"` for no folder (§5.1), or list (`fetchType: "list"`) and group by `area` yourself (P3).

### `args.data` (§6.1)

| Field | Type | Req. | Rule |
|---|---|---|---|
| `slug` | string | yes | `create`: the tool's rule `^[a-z][a-z0-9_-]{0,99}$` (the platform saves only slugs matching `^[a-z][a-z0-9_-]{0,127}$`, else 409, and the run, execution, step-test and webhook routes take only `^[a-z0-9_-]+$` with at most 100 characters, §6.1, §7, §14). `update`: the current slug, unchanged |
| `item_type` | `"workflow"` | yes | Exactly `"workflow"` |
| `cfg_data` | object | yes (create) | Complete. `update`: optional, absent keeps; when sent it replaces the stored one whole (`{}` empties it, `null` is refused) |
| `name` | string | no | ≤ 255. `create`: absent or `""` becomes the slug. `update`: absent keeps; blank is refused |
| `description` | string or null | no | ≤ 1000. `update`: `null` or blank clears |
| `full_path` | string | no | ≤ 500. `create`: absent or `""` becomes the slug. `update`: absent keeps; blank is refused |
| `parent_item_id` | uuid | no | Not checked for existence; can't be cleared |
| `enabled` | boolean or null | no | `create`: absent / null = `true`. `update`: absent keeps, `null` refused. Only webhooks act on it |
| `area` | string[] (functional-area **codes**) | no | P3. `update`: absent keeps (re-checked), `[]` clears |
| `acl_required` | boolean | no | `create`: only `false` (the tool refuses `true` before any call). `update`: needs ACL manage (§3.4). Only when the user asks (P3) |
| `acl_grant` | object `{ role_id?, view? / execute? / edit? / publish? / delete?: "allow" \| "deny" \| null, manage?: "allow" }` | no | Read only when `acl_required` turns from `false` to `true` on an `update`: then `role_id` (a live platform role) and `manage: "allow"` are required (§3.4, §6.1) |
| `version` | integer | no | Ignored by Pivotly |
| `id` | uuid | no | Never on `create`; on `update` equal to `args.id` |

### Output fields that matter (from the doc)

- `get_by_slug` / `get`: `data.id`, `data.version` (draft), `data.cfgData`, `data.enabled`, `data.area`, `data.access`. `list`: `data[]` rows and `pagination.total_records`.
- `create` / `update`: `data.id`, `data.version`, `data.cfg_data` (after the save's changes), `meta.scheduleSync`. `delete`: `data.slug`, `data.version`. `publish`: `data.version` (the publication number), `data.workflow_pub_c_id`.
- `get_publication`: `data.version`, `data.source_cfg_version` (compare with the draft's `version`), `data.published_at`; `data: null` = no publication.
- `get_publication_definition`: `data.cfg_data` (the item as it was at the published version), `data.version` (the published item version), `data.publication` `{ version, source_cfg_version, published_at, snapshot_hash }` (§10.6).
- `run`: `data.execution_id`, `data.status` (`running` / `complete`), `data.result`. `list_runs`: `data.executions[]` (`id`, `status`, `result`, `started_at`, `error_message`).
- `get_run`: `status`, `result`, `workflow_version` (the publication number here), `snapshot`, `step_logs[]` (`step_id`, `step_order`, `result`, `started_at`, `ended_at`, `result_meta_data`, `iterations`, `summary`, `evaluated_branch`).
- `test_step`: `result`, `output`, `error`, `config_resolved`, `engine_request` (P6); a Code Script step's printed text in `attempts[0].meta.stdout` / `stderr` (P22 item 10). `get_run_logs`: `data.stepLogs[]` (flat, no loop iterations).
- *Changed 2026-11-27:* the Code Script clause.

### Names as written, mixed by layer

Reads return camelCase rows (`cfgData`, `fullPath`, `aclRequired`; `parentItemId` is always `null` there); writes send snake_case `args.data` (`cfg_data`, `full_path`, `acl_required`) and the save answers in snake_case. Catalog fields are snake_case (`field_slug`, `runtime_schema`), connector rows camelCase (`displayName`, `executorType`). Tool args mix too (`connectorName`, `timeoutMs`, `executionId`; `max_steps`, `input_data`, `timeout_s`). Copy each as written.

**An update replaces `cfg_data` whole (§8.6).** Read the current item first, change it, send the complete object with the current slug. No version check: the last write wins.

## `validate_schema`

Read-only: it writes nothing, crosses no stage, and needs no confirmation.

- **Only if the live tool lists it.** Listed means: in its `operation` enum as the client shows it now. If it's missing, or `operation` rejects it, skip every validation step for the rest of the conversation and go straight to the card; never report that as a payload problem.
- **Call:** `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`. Leave tool-level parameters (`confirm_irreversible`) out.
- **What it checks:** that operation's input checks (the request shape, the step checks S1–S4 of §6.4, trigger ids, `execution_limits`). It can't catch what Pivotly checks at save (unpublished `area` codes, `default_run_as_username`, the slug's uniqueness, a lock) or at run time (connectors, operations, step fields).
- **Passed** (text starts `validation: passed`) → the card for the same `args`, with the layout values put in first (below); it may carry one muted line from `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
- **Rejected** (each issue with its path) → no card. Fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for (a slug, a step, a connection) is shown and asked first; values only the user knows are asked. A T7 issue is never mechanical (P21, Safety). Validate again; after 3 failed rounds, stop and report.
- **The layout block (P23; `workflow.tool.md` G13; added 2026-12-04).** When `validate_schema` passes, its second text block (it starts "layout:") lists what `create` or `update` would add: `positions.triggers` and `positions.steps` (by id, at any depth), `triggeredBy` (top-level step ids), `overlaps`, `not_filled`. Put each value on its step or trigger in the payload, then render the card from that payload. Its "All settings" and JSON panels show them, and the call sends exactly that payload, so the tool adds nothing more. Each `overlaps` entry → one card line: "{step} will be drawn over {ids} in the Portal; you can drag it there." On an update whose block says `scope` `all` → one line: "Lays out all {n} steps (none had a position)." Nothing else about positions on the card, unless the user asks. A block without positions, no second block (an older server), or a tool that doesn't list `validate_schema`: the payload goes as built. A change requested on the card → back to Validate with the changed payload; it lists only what is still missing.
- **Positions are never made up (P23).** The skill never writes, computes or edits a `position` or a `triggeredBy` itself, and never copies one from another workflow. Only stored values (Update step 1) and the tool's values (above) are sent. A definition the user gave goes with the values it holds.
- A pass never replaces the user's yes. A change requested at the card → rebuild, validate again, new card. The write can still fail: keep its error handling and never retry it unasked.

## Steps come from build-workflow

**Rewritten 2026-12-01 (the split).** A request to add, change or check a step or a trigger goes to build-workflow (P20). This skill's cards send the `cfg_data` they get, checked there first, with these guards:

- **No credentials in `config`** (Safety, P9).
- **P21's key guard:** no `_expands` or `_parameters` in a Pivotly data or ingest step's data (Safety).
- **The save may change `cfg_data`: send stable trigger ids** (a trigger without an `id` gets a new uuid on every save, which re-creates its schedule, §6.5), and report the saved `data.cfg_data` and `meta.scheduleSync` as the save answers them.
- **An existing step id that breaks the Portal's step id rule is named on the `update` card** (P12): lowercase letters, digits and hyphens, starting and ending with a letter or digit, unique in the whole workflow, nested steps included, and never a reserved name: `item`, `index`, `steps`, `trigger_data`, `secret`, `true`, `false`, `null`, `undefined`, `nan`, `infinity`, `math`, `date`, `json`, `array`, `object`, `string`, `number`, `boolean`, `console`, `process`, `require`, `module`, `eval`, `function`. The API checks only duplicate top-level ids (§6.4), so such an id still saves but can't be edited in the Portal (§6.4.2). Never rename it unasked: a rename goes through build-workflow, changing every `runAfter` key and `${<id>…}` with it.
- **`execute_operation` is not a read:** it runs the operation for real, so it is an execution with its own card, only when the user chooses it (P17).
- **A failure path's card line, On error's plain words, and the switch warning** stay here (Review card; P13, P14, P7).

**Moved to build-workflow on 2026-12-01** (each now lives there under the number given; this skill holds only the guard line above, when there is one):

| Rule | Now build-workflow's | Kept here |
|---|---|---|
| What a Pivotly data or ingest step's data holds (P21's content) | its K13, P24 | P21's guard (Safety) |
| The save changing `cfg_data` | its K67 | "send stable trigger ids" (above) |
| Adding or changing triggers and schedules | its K68 | Turn off, stop a schedule; a Portal-made schedule keeps `mode`, `interval_seconds` and `stop_condition` on any update (P15) |
| How steps read trigger data | its K47, P22 | `run`'s `input` as the run's trigger data, `retry_run` re-sending it (P16) |
| Mapping mistakes while authoring | its K46 | Reading a step test's empty value or `expression_error` as a mapping mistake (P6, P7) |
| `execute_operation` while authoring | its K20 | Its own card (above) |
| Catalog reads for authoring, and the location rule (where a field's value goes in `config`, §6.4.2) | its K27 | — |
| Step ids for new steps (P12) | its K69, P18 | Naming an existing bad id on the card (above) |
| On error and Retries: storage, connector steps only, `onError` removing `on_error`, `retryDelayMs`, `disabled`, offering them by purpose (P13's authoring half) | its K70, P19 | The run view's retry line, no `retry_run` for a Code Script step's own error, On error's plain words |
| Edge conditions (P14) | its K71, P20 | The card line for a failure path |
| Graph rules, switch use (P7's graph and expression items) | its K29, P15 | The preview's switch warning |
| Connection slugs (P9's) | its K72, P16 | The Setup checklist; no credentials in `config` |
| `http` `response` (P10: `webhook_response` is gone; build-workflow authors `response` only) | its K73, P17 | — |
| The reference check | its K31 | — |
| How a Code Script step is built (P22 items 1–9) | its K74, P25 | Its step test, "Python, {n} lines", its run view and failures (P22 items 10–12) |
| Check without running (P17's checks) | its K75 (its change path F8), K24, P23 | This skill's own `validate_schema` before every `create` / `update` card |
| Authoring triggers (verifier providers and their secret, kinds of webhook caller, new schedules with `cron_expression` and `timezone`; P15's authoring half) | its P21 | Naming a verifier by provider, `interval_seconds` in plain words, never handling a webhook caller's credentials |

## Workflows

⚠️ marks a step that needs its own card and yes. A STOP line is a hard stop: report, then continue only on a separate yes.

### Setup checklist (P9)

When: before the first run, and when a run fails on access, sign-in or a connection. Reads only, one item at a time:
1. Each connection a step names: `config-item_connection` `get_connection`.
2. Each Pivotly data step's `system`: `config-item_system` `get_by_slug`, and its data access in that system (data access is per system, P7).
3. Each script a step runs: `config-item_script` `get_by_slug`, and whether it takes parameters, which are unverified for a Pivotly Script step (P7).
4. Published and enabled: `get_publication`, `get_by_slug`.

A Code Script step has no connection and no saved script to check, and its cards name no connection (P22). The user or their admin makes the changes (`references/access-troubleshooting.md`). *Changed 2026-11-26:* "needing no parameters" became "unverified".

### Find and read

`list` (`search` or `slugContains`; `area` (its code) or `unclassified: "true"` for one folder, §5.1; `fetchType: "list"` for all rows; never `filterModel` on `area`, P3) → `get_by_slug` → `get_publication` (draft `version` vs `source_cfg_version` tells whether the draft changed since the publish). "Is it live?" → `get_publication` vs `get_by_slug` `version`.

```json
{ "operation": "list", "args": { "search": "order", "pageSize": 25 } }
```

### Create

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

In this order:
1. **Folder question**, once, unless the user named one (P3): the codes other workflows already use (`list` with `fetchType: "list"`, most used first, at most 4), **No folder** (the default), or "another folder" (its `code` from `config-item_functional-area` `list_published`; never derive a code by stripping `fa-`). Ask for any other missing value now. Each `area` value is the code of a published functional area (§6.1), never its `fa-` slug; when the user names an area by display name or slug, find its code there, and offer the list when nothing matches. Users may say "folder". A `FA_NOT_PUBLISHED` at step 5 names the value; for a code the user didn't send, a stored area was unpublished: offer to remove it, or `[]` to clear `area` (P3).
2. **Build `args.data`** (`slug`, `item_type: "workflow"`, `name`, `cfg_data` with stable trigger ids, one start step). `acl_required` only when the user asks, and on create only `false`: a new item can't be created restricted (§6.1, §3.4, P3). *2026-12-01:* its `cfg_data` comes from build-workflow (its plan in a full build; a new workflow never takes the short change path, 2026-12-02), or from a definition the user gave, checked there first; this skill never writes the steps itself. The slug check (S1, above) runs once the slug is chosen, before step 3.
3. **Validate, only if the live tool lists `validate_schema`** (otherwise go to step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing what the user gave; after 3 rounds, stop and report. Passed → put the layout values of its second block into the payload (P23, 2026-12-04; never make a position up), then step 4.
4. ⚠️ **Card for `create`** with the open Workflow preview panel of this `cfg_data` (P18), and the Run As warning line when it sets `default_run_as_username` → Review card (render, then wait). A requested change → back to step 3.
5. **`create`** with exactly that payload. Report `data.id`, `version` and `meta.scheduleSync` (name any `skipped` trigger). On error: report, propose a fix, back to step 3; never retry unasked.
6. **STOP.** Offer: check without running (build-workflow's, since 2026-12-01), test a step, or publish. Each is an option, its own card when it is a call; never run because the save or a check passed (P17).

```json
{ "operation": "create", "args": { "data": { "slug": "wf-order-sync", "item_type": "workflow", "name": "Order sync", "area": ["sales"], "cfg_data": { "triggers": [ { "id": "trg-manual", "type": "manual", "displayName": "Manual", "enabled": true, "config": { "type": "manual" } } ], "steps": [ … from build-workflow … ] } } } }
```

### Update

In this order:
1. **`get_by_slug`** (current slug, `id`, complete `cfgData`). Apply the change to the whole object; keep trigger ids, Portal schedule keys (`mode`, `interval_seconds`, `stop_condition`, P15), and every `position` and `triggeredBy` as stored. A Pivotly data or ingest step whose saved `pd_data` / `pi_record_data` already holds `_expands` or `_parameters`: name where, never copy them or drop them silently, and follow P21 (Safety).
   - **Stored `position` and `triggeredBy` are kept (P23; 2026-12-04).** Every `position` (steps at every depth, and triggers) and every `triggeredBy` read here goes back exactly as stored, piled up or not. Never drop, round, move or rewrite one. Why: the tool reads no stored copy, so a value left out of an update gets a new one, and the Portal then draws that step somewhere else (`workflow.tool.md` G13). A full re-layout only when the user asks for it: the update then sends no `position` anywhere and keeps `triggeredBy`; the tool lays everything out again, and the card says "Lays out all {n} steps again: positions set in the Portal are replaced." (P23).
2. **Validate, only if the live tool lists `validate_schema`** (otherwise go to step 3): `validate_schema_as: "update"` with the exact `update` args (`id`, `data`). Same fix rules as Create; passed → the layout values into the payload (P23; never make a position up).
3. ⚠️ **Card for `update`** with the open Workflow preview: "new" / "changed" chips, removed steps named (P18); the Run As warning line when it sets or changes `default_run_as_username`; an existing bad step id named → Review card (render, then wait). A requested change → back to step 2.
4. **`update`.** Report the new `version` and `meta.scheduleSync`; say runs still use the current publication. **STOP;** offer the publish.

### Show me the workflow (P18): no write and no card

- Draw the saved draft (`get_by_slug`) by default.
- For what is live, read the published definition (`get_publication_definition`, §10.6): its `cfg_data` is the item as it was at the published version; draw it as published v{n}. `get_publication` holds no definition, only `version` and `source_cfg_version` (§9.2).
- If the tool lists no `get_publication_definition`: when `source_cfg_version` equals the item's `version`, the saved draft is what is live: draw it as published v{n}. Otherwise draw the `snapshot` of the newest run whose `get_run` `workflow_version` equals the publication's `version` (`list_runs`, then `get_run`, §10.3; in `list_runs` that field is the item version, so match `source_cfg_version` there, §10.2). With no such run, say the live version can't be drawn here, and offer the draft with its differences unknown.
- Draw the preview alone, as `references/presentation.md` says; its note says which version it shows. "Give me the preview as a file" → the filled `.html` file (P18, P19).

### Test a step (P6, P17): only when the user chose to test

1. Build `step` from the saved definition (`get_by_slug` or `get`), or from an unsaved change (say it isn't saved). Put sample upstream outputs in `payload` (as the Portal does: `trigger_data` and outputs by step id), or take the user's sample output and run nothing. The top-level `input_data`, `steps`, `variables`, `item` and `index` are optional too: the Portal doesn't send them, and what the engine does with them isn't determinable (⚠️, §10.16). A saved step whose `pd_data` / `pi_record_data` holds `_expands` or `_parameters`: name where, never copy them into `step` or `steps`, and follow P21 (Safety). A Code Script step's test runs the script with the Test Input as `payload` (`trigger_data` and each upstream step's output under its id, the Portal's shape): it saves nothing, but the script really runs (P6, P22); read `references/connectors/code-script.md` first.
2. ⚠️ **Card for `test_step`** naming the one step: "Really executes {connector} · {operation}", with `timeout_s` 20 at most → Review card (render, then wait). A step that needs more than 20 s is tested with the sandbox run in `references/run-control.md`, not `test_step`.
3. **`test_step`**, with `confirm_irreversible: true` after the yes on that card, then read the answer (below).
4. **503 / 504** (not configured, unavailable, timeout) **or 404** on the route: don't loop; use the sandbox run in `references/run-control.md`.
5. **`downstream call failed: portal_unreachable` after about 30 s:** say "the step test didn't answer in time; nothing was saved". A step that writes or sends may still have done so (its calls are real, a Pivotly data step's write included): say that too. Never send it again on your own: offer one new card for the same step (`timeout_s` 20 at most), or the sandbox run in `references/run-control.md`.

The sandbox run (steps 2, 4 and 5) is never offered inside a build (build-workflow K39, K63, P8 item 1): there the step goes to build-workflow's Portal test sheet or its full run. *Added 2026-12-09.* *Changed 2026-11-27:* `timeout_s` on the card, and the `portal_unreachable` case.

```json
{ "operation": "test_step", "confirm_irreversible": true, "args": { "slug": "wf-order-sync", "step": { "id": "fetch-order", "connector": "http", "operation": "request", "config": { "method": "GET", "url": "<erp-base-url>/orders/${trigger_data.order_id}" } }, "payload": { "trigger_data": { "order_id": "A-1001" } }, "timeout_s": 20 } }
```

**A step test's time limit (P6; 2026-11-27).** Every `test_step` sends `timeout_s`, 20 at most. The MCP server waits 30 s for each call, while the API waits `timeout_s` plus 5 s (65 s by default). On dev (2026-11-27) a step test with the default `timeout_s` ended in `portal_unreachable` after 31.7 s; the same step with `timeout_s: 20` answered in about 2 s.

**Reading a step test's answer (P6, seen on dev 2026-11-17).**
- It holds `step_id`, `kind`, `status`, `result`, `output`, `error` (`{ code, message, retryable, detail }`), `config_resolved`, `routing`, `attempts`, `duration_ms`, `warnings`, `engine_request`.
- Judge by `result`, not the HTTP status: `"failed"` is a failure even at 200 (§10.16).
- Report `error.message` and `error.code`. Compare `config_resolved` with the `config` sent: an unknown name in a `${…}` resolves to empty with no error, so an empty value is a mapping mistake, and so is an `expression_error` on a field of a text output (`.body` on an `http` step's page) (P7, Cowork 2026-11-18); name it. `attempts` for connector steps.
- From `engine_request`, only `method`, `status`, `duration_ms`: never repeat or show its `url`, in prose, cards or tables; the tool already returns it as `"[redacted]"`, and it is never guessed or reconstructed (P6).
- The user may give a sample output instead of a test: then the step isn't run (P6).
- A `switch`'s `routing.taken` proves nothing (P7, 2026-11-17): runs never route a switch on dev.
- **A Code Script step** (P22 item 10, dev 2026-11-27): it answers `result: "success"`, `status: "complete"` and `kind: "action"`, and `output` is the script's `result`, as in a run (types included). Its printed text is `attempts[0].meta.stdout` / `stderr`, next to `exit_code`, not a `logs` member (unlike a run's `result_data.logs`); `config_resolved` and `attempts[0].request.values` hold its whole script and every resolved input.
  - **A missing input arrives as `None`, with no error** (dev 2026-11-26, P22): its inputs arrive typed, and a missing path gives `None`, so a `null` in `config_resolved.inputs` is a missing path or a mapping mistake. Compare `config_resolved.inputs` with the inputs sent.
  - **No connection:** a Code Script step has none, so its test card names none, and the Setup checklist has nothing to check for it (P22).
  - Show the script only as P22 item 12 says (All settings and JSON, never in prose unless the user asks), and never the value of an input written as `${secret:…}` (whether it comes back resolved there wasn't tried). The test's `timeout_s` isn't the step's `config.timeout_s`, which comes back unchanged in `config_resolved`.
- *Changed 2026-12-09:* the `url` rule, the `.body` example and the sample output; the `None` and no-connection items.

### Publish

In this order:
1. **`get_by_slug` and `get_publication`:** show what the saved draft holds (draft `version`, the next publication number, Run As, triggers). A Pivotly data or ingest step in the draft holding `_expands` or `_parameters` → no Publish card: P21 (Safety).
2. ⚠️ **Card for `publish`** with the closed Workflow preview of the saved draft (P18), the Run As warning line when the draft has a default Run As, and the line on who runs act as when the workflow has a signed webhook or a schedule → Review card (render, then wait).
3. **`publish`.** Verify with `get_publication`: `version` is the new publication number the `publish` answer gave, and `source_cfg_version` equals the draft's `version`. Report that. `RUN_AS_*` → P5 (Errors). **STOP;** offer a run only as an option (P17).

```json
{ "operation": "publish", "args": { "slug": "wf-order-sync" } }
```

### Run and follow (P8, P16, P17): only when the user chose to run

1. Before the first run, the Setup checklist. `get_publication` (none → offer Publish first). Gather `input` from the user (no credentials, no control keys); if a step reads `${trigger_data.<key>}` and no input gives it, say so: a run without `input` has no trigger data, and `${trigger_data}` is `{}` (P16, P7). A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data or ingest steps → no run card: P21 (Safety).
2. ⚠️ **Card for `run`** with each input key, `timeoutMs` ≤ 25000 (or `wait: "false"`) → Review card (render, then wait). A schedule-only workflow (every trigger a schedule) answers `run` by arming its schedules, not starting a run: say so on the card (§10.1).
3. **`run` once**, with `confirm_irreversible: true` after the yes on that card. `downstream call failed: portal_unreachable` after a long wait means the run started and goes on (P8, 2026-10-26/28): poll, never run again for the same request.
4. **Poll `get_run`** with `execution_id`: while `status` is `pending` (it stays so while executing, P8, 2026-11-17), one short line per poll ("3 of 5 steps logged"); growing `step_logs` mean running. If a step has already failed, draw the run view once mid-run (P19).
5. **At `complete`,** draw the run view once (P19), then explain (P7, P8, 2026-11-17): `success` doesn't mean every step succeeded (read each step's `result`); a step missing from `step_logs` never ran; a failed step's reason is `result_meta_data.error_message` (explain it with `references/connectors.md`). Never state how many attempts ran: only the last one is recorded (P7, Cowork 2026-11-18).
   - **A failed Code Script step** (P22, dev 2026-11-26): the run ends `error`; the step has only `result_meta_data.error_message` (no error code, no retryable flag) and no output; steps gated on its success never ran (missing from `step_logs`). Explain it from the error rows of `references/connectors/code-script.md`: a Python error (`<ExceptionName>: …`), a result that isn't JSON ("not JSON-serializable"), a timeout ("ran longer than …s and was stopped"). These failures are the script's own and fail the same way every time, so a retry can't help: **offer** the fix to the script (an `update`) or a higher `timeout_s`, through build-workflow, then this skill's Update card; say why (P13, P22). Never `retry_run`, nor `onError: "retry"` or `retries` for it (build-workflow's P19).
   - A run whose steps all succeeded but where a Code Script step wrote to stderr is called out: a test passes only without unexpected stderr (P19, the platform's spec).
   - After a test run the skill proposed (P17), the explanation may show an excerpt of at most 200 characters of the final step's output (`result_data.output`), with nothing that looks like a credential; every other output stays hidden (P19).
   - *Changed 2026-12-09:* "offer" (P13), the three messages and the no-retry list.

```json
{ "operation": "run", "confirm_irreversible": true, "args": { "slug": "wf-order-sync", "input": { "order_id": "SO-1" }, "timeoutMs": 25000 } }
```

### Show me that run (P19)

"Show me that run", "how did the last run go", "why did my run fail": `list_runs` (newest first) → `get_run` → the run view (`references/presentation.md`) → the explanation. Use `get_run_logs` only when `get_run` fails, and say the view then has no nesting and no never-ran rows. No write, no buttons.

### Run again (P8)

- ⚠️ **Card for `retry_run`** that names the publication that will run (the current one, not necessarily the one the original ran), says it re-sends the original input and that every step runs again → Review card (render, then wait) → **`retry_run`**, with `confirm_irreversible: true` after the yes on that card. For a fresh run with new input, use Run and follow instead.
- **Never for a Code Script step's own error** (P13, P22): a Python error, a result that isn't JSON or a timeout. Its run records give only `error_message`, with no error code and no retryable flag. These failures are the script's own and fail the same way every time, so a retry can't help: **offer** the fix to the script (an `update`) or a higher `timeout_s`, through build-workflow, then this skill's Update card; say why.
- A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data or ingest steps → no `retry_run` card: P21 (Safety).
- *Changed 2026-12-09:* why a retry can't help and the route through build-workflow (P13).

```json
{ "operation": "retry_run", "confirm_irreversible": true, "args": { "slug": "wf-order-sync", "id": "c2d3e4f5-a6b7-4c8d-9e0f-1a2b3c4d5e6f" } }
```

### Cancel (P8)

- ⚠️ **Card for `cancel_run`** → Review card (render, then wait) → `cancel_run`.
- Report it as "marked canceled": an executing run's writes and sends may continue, and its result can be overwritten when it ends (2026-11-17). It reliably stops only a run that never started. Never call a cancelled run stopped.
- HTTP 200 with `status: 400` and `data.error` = already finished (§4.4, §10.5).

### Stop a long run

Only a stop switch built in beforehand by build-workflow (`references/run-control.md`); `cancel_run` only marks an executing run, and turning the workflow off doesn't stop a run. A run's deadline is 30 minutes after it is created (§10.1); what happens then is the engine's. This skill never writes a stop switch: asked for one, say that build-workflow can add one (its K82). *Changed 2026-12-09:* the stop switch's recipe moved to build-workflow (its K82, P27); this skill keeps the facts.

### Turn off or back on (P2)

`get_by_slug` → ⚠️ `update` card with `enabled: false` (or `true`) and the full required data (`slug`, `item_type`) → Review card (render, then wait) → `update`. Say: webhooks refuse new calls, `run` still works, the publication stays active, schedules keep firing (stop those as below). **Then stop there** (Cowork, 2026-11-27).

**After a turn-off, no delete unasked (P2; 2026-11-27).** The reply after a turn-off says what is off and what still works, then stops. It never brings up the delete unasked: not as "the only way" to stop runs, not as a next step, not as an option. Asked how to stop runs altogether, answer from the facts:
- what the turn-off stops and what it doesn't (above);
- who can still start a run: anyone who can view the workflow, when the identity the run acts as (the publication's default Run As account, else the person starting it) can view and execute it: the item's own grant decides first, a restricted workflow needs a grant, otherwise the role permission `workflow.execute`; a retry also needs `workflow_execution.execute` (§3.2, §3.3, §3.4, §10.1, §10.4);
- a schedule stops as below;
- a stop switch built into the workflow stops a run that checks it; build-workflow can add one (its K82; 2026-12-09);
- the delete is permanent, and only on the user's own request (P1).

```json
{ "operation": "update", "args": { "id": "3f6c2a9e-8d41-4b7a-9c3e-2a1f5b6d7e80", "data": { "slug": "wf-order-sync", "item_type": "workflow", "enabled": false } } }
```

### Triggers and schedules (P2, P15)

- **Add or change a trigger:** *moved 2026-12-01 to build-workflow (merged into its K68)*, which authors it through its change build (its K18), never its short change path (its K75; 2026-12-02); this skill saves it with an Update and its card, then offers Publish (verified webhook calls read the publication's triggers, §10.14).
- **Stop a schedule:** ⚠️ `update` with that schedule trigger's `enabled: false` (and the full required data) → Review card (render, then wait) → save (`meta.scheduleSync` still counts it in `upserted`). The save's schedule sync disables the schedule, and a publish doesn't re-arm schedules (§6.5.3, §9.1), so no publish is needed: a publish would also make the draft's other unpublished changes live, so offer one, its own card, only when the user also wants that. Confirm with `list_runs` after the next fire time. "Verified live on dev, 2026-10-28, with a publish after the save; the publish became optional on 2026-12-01, from the doc." (P2)
- Never call stopping a schedule, or turning the workflow off, a delete (P2).
- A schedule-only workflow (every trigger a schedule) answers `run` by arming its schedules, not starting a run: say so on the run card (§10.1).
- *Changed 2026-12-09:* the schedule sync, the date note in full, and "never a delete".

### Delete (permanent) (P1)

Only when the user asks to delete this workflow. In this order:
1. **Read:** `get_by_slug` (or `get`) and `get_publication`. Say what goes: the slug, the saved version, the active publication, its ACL grants, its schedule and webhook triggers. If the user only wants it to stop, offer Turn off (P2) first, and say what the delete would remove.
2. ⚠️⚠️ **First confirmation:** the `delete` card, button "Delete permanently ↗" → Review card (render, then wait).
3. **Second confirmation**, in chat after the click: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels.
4. **`delete`** with `args.id` only, plus `confirm_irreversible: true`. Report `data.slug` and that the slug can't be used again; schedules are disabled by the scheduler at their next due time (§6.5.3). Refusals: `NOT_FOUND`, `ACCESS_DENIED` (needs `workflow.delete`) and `CFG_ITEM_LOCKED` (P4).

```json
{ "operation": "delete", "confirm_irreversible": true, "args": { "id": "3f6c2a9e-8d41-4b7a-9c3e-2a1f5b6d7e80" } }
```

"Clean up the test workflow" deletes nothing unless the user asks to delete that workflow (P1); offer Turn off.

## Errors

Report the message and code, say what it means, and propose the next step. Never retry a write unasked.

### Save, publish and delete errors

| Error | Where | What to do |
|---|---|---|
| A refusal naming `confirm_irreversible` (`delete`, `run`, `retry_run` or `test_step` without it, or any other call that carried it) | any | Nothing was sent. Those four: show the card and wait for a yes; never add the flag just to get past the refusal. Other calls: send them without it |
| `Duplicate step ID`, `references non-existent step`, `Circular dependency detected`, `Duplicate trigger ID` (400) | `create`, `update` | Fix the graph or ids (through build-workflow); validate again |
| `uses inline Pivotly credentials` (400) | `create`, `update` | Remove `client_id` / `client_secret`; pick a connection (P9) |
| `invalid_input` with a `core-data.tool.md` T7 message at a `pd_data` / `pi_record_data` path, refused before any call | `create`, `update`, `validate_schema`, `test_step`, `execute_operation` | `workflow.tool.md` G12: a Pivotly data or ingest step's data holds `_expands` or a `_parameters` key. Explain it (P21, Safety); never retry with the key moved, renamed or hidden in a `${…}` expression; offer the change without it on a new card only when the user asks |
| `execution_limits…`, `run_as_id must be a uuid or null` (400) | `create`, `update` | Fix the value (§6.6, §6.3) |
| `FA_NOT_PUBLISHED` (400, `error_code`) | `create`, `update` | Name the value. A code the user didn't send: a stored area was unpublished; offer to remove it, or `[]` (P3) |
| `ACL_MANAGE_GRANT_REQUIRED` (400, `error_code`) | `create`, `update` | Create it unrestricted, then restrict it with an update that sends `acl_grant` with `manage: "allow"` for a live platform role, or grant `manage` first (§3.4) |
| `Slug "<slug>" already exists. …` (409), `duplicate key value violates unique constraint …` (409, a deleted workflow's slug) or `Slug "<slug>" already exists with item_type …` (400) | `create` | Pick another slug and run the slug check again; a deleted workflow's slug never comes back (§8.5) |
| `Slug mismatch for id …` (400) | `update` | Send the current slug (§8.6) |
| `CFG_ITEM_LOCKED` (409) | `update`, `delete` | Locked by Configuration Transport; follow the message: from a promotion, change it in its source and promote it again; from a file import, change it in the environment it came from and import a new file; or override the lock (§8.6); a delete needs the lock overridden first (§8.7). Only `area`, `enabled`, `full_path`, `parent_item_id`, `acl_required` still change (P4, §8.6), and only when the stored `cfg_data` comes back unchanged after the save's own changes (§8.6), so not when the update adds a canvas position. When an update that changes nothing in `cfg_data`, `name` or `description` besides the tool's additions (for example one that changes only `enabled`, `full_path`, `parent_item_id`, `area` or `acl_required`) is refused and `validate_schema`'s layout block listed positions or `triggeredBy` to add, the refusal comes from those additions: on a locked workflow any change to `cfg_data`, `name` or `description` is refused (§8.6), and adding positions is one. In that case only, say once: "This workflow is locked by Configuration Transport. Saving it from here would also add canvas positions, which changes its definition, so the save was refused. Make the change where the workflow came from, or ask an admin to unlock it." Never retry, and never take the tool's values out to get round the lock: the tool adds them again (P23). An update that also changes `cfg_data`, `name` or `description` itself is refused for that change too (§8.6): say so |
| `RUN_AS_USERNAME_INVALID` / `_NOT_FOUND` / `_AMBIGUOUS`, other `RUN_AS_*` | `create`, `update`, `publish` | Say what it means (§6.3: not a string; no live service account has that username; more than one does; the account fails the Run As check: not active, another tenant, you aren't an active human user, no delegation to you, or it lacks `workflow.execute`); ask for the right username or blank; never retry with a guess (P5) |

### Access and lookup errors

| Error | Where | What to do |
|---|---|---|
| `NOT_FOUND` (404) | reads, `update`, `delete`, runs | Missing, or exists, unrestricted, and you can't view it: say both (P4) |
| `WF_NOT_FOUND` | `publish` | As `NOT_FOUND` |
| 404 `Workflow has no active publication not found` | `get_publication_definition` | Never published: offer Publish (its own card), or draw the draft (§10.6) |
| `ACCESS_DENIED` `You don't have access to this item.` (403) | reads, `update`, `delete`, `publish`, `get_publication`, `get_publication_definition`, runs | The workflow is restricted and you can't view it; `meta.restricted_by` says what restricts it, `meta.can_override_access` whether you could lift it (§3.3) |
| `ACCESS_DENIED` `You don't have permission to run this workflow` / `The Run As identity may not execute this workflow` (403) | `run`, `retry_run` | You, or the Run As account, can't execute it (§10.1, §10.4) |
| Other `ACCESS_DENIED`, or `You do not have the <code> permission.` (403) | any | Name the missing permission (P4, Prerequisites); never retry |

### Run, step-test and catalog errors

| Error | Where | What to do |
|---|---|---|
| `NOT_PUBLISHED` (409; 422 inside HTTP 200 for schedule-only) | `run`, `retry_run` | No current publication, or the identity the run acts as can't view the workflow (§10.1, §10.4): check `get_publication`; none → offer Publish (its own card) |
| `Concurrent execution limit reached` (429 inside HTTP 200) | `run` | 3 runs already waiting or running: wait, then offer again |
| `RECURSION_DEPTH_EXCEEDED`, `SELF_OR_CYCLIC_CALL` (422 inside HTTP 200) | `run` from a chain | Explain; don't retry |
| `Execution not found` / `… for this workflow` | run operations | Check the run id and slug |
| 409 "This workflow has no owner to run as. Save it again, then publish it." | a signed webhook call, as its sender reports it (2026-12-09, §10.14) | The platform knows neither who created the workflow nor who last saved it, so it starts no run. Offer an `update` with the definition unchanged, then a `publish`, each on its own card; later calls then run as the publish card's "who runs act as" line says. A schedule in that state starts nothing: its fires are skipped, with no error |
| `downstream call failed: portal_unreachable` after a long wait | `run` | The run started and goes on: poll `get_run`; never run again for the same request (P8, 2026-10-26/28) |
| 503 / 504 / 502 | `test_step` | Step hook down or slow: the sandbox run in `references/run-control.md` (P6), never inside a build (build-workflow K39, K63, P8 item 1) |
| `downstream call failed: portal_unreachable` after about 30 s | `test_step` | Say "the step test didn't answer in time; nothing was saved", and that a step that writes or sends may still have done so. Never send it again unasked: offer one new card (`timeout_s` 20 at most) or the sandbox run in `references/run-control.md`, never inside a build (P6, 2026-11-27; build-workflow K39, K63, P8 item 1) |
| `Operation not found`, `Connector not found`, `Connector operation not found` | catalog reads | Re-read `list_connectors` / `get_connector` |
| `connectionSlug is required not found`, engine text + ` not found` (404), 500 | `execute_operation` | Fix the slug or params; engine failures arrive as 404 (§10.11) |
| A step's `error_message` in `get_run` | runs | `references/connectors.md`; access, sign-in or connection → Setup checklist. A failed connector step is read with its On error (P13): `config.onError` is `stop` (the Portal's default), `continue` or `retry`, and `config.retries` an integer from 0 to 10 (§6.4.2; absent: the engine's default, 3 attempts in all, P7), named in plain words ("on error: stop", "continue", "retry ×N"); `retry` retries `retries` times, about 2 s apart, then acts like `stop`, and only the last attempt is recorded, so never state how many attempts failed (P7, 2026-11-17) |
| A Code Script step's `error_message`: `<ExceptionName>: …`, `the script's 'result' is not JSON-serializable, …`, `the script ran longer than <n>s and was stopped` | runs | The script's own error (P22): explain it from `references/connectors/code-script.md`. These failures are the script's own and fail the same way every time, so a retry can't help: **offer** the fix to the script (an `update`) or a higher `timeout_s`, through build-workflow, then this skill's Update card; say why (P13, P22). Never `retry_run`, nor `onError: "retry"` or `retries` for it |

## User phrasing → call

| User says | Call |
|---|---|
| "show my workflows", "find the order workflow" | `list` (`search`) |
| "build me a workflow that…", "build a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build" | build-workflow: say in one line that it plans and checks the build, and hand over (P20); never Create |
| "create a workflow called X" with its steps given | build-workflow: say in one line that it plans and checks the new workflow as a whole build and that this skill's Create card then saves it, and hand over (P20); never Create here first (2026-12-02) |
| "add a step to workflow X", "change this step", "make it retry", "retry the step if it fails", "if it fails, email me", "use a switch", "just check it, don't run anything", "what fields does this step take?" | build-workflow: say in one line that it writes and checks the change (its short change path) and that this skill's Update card then saves it, and hand over (P20); "just check it" and "what fields does this step take?" end with build-workflow's report and no card (its K75, 2026-12-02); never build `cfg_data` here. *Until 2026-12-01 these were answered here.* |
| "add a Python step to the workflow", "run this Python between the read and the write", "chain three Python steps and show each stage", "have the Python step read the key from an environment variable", "use the Pivotly API client in the step" | build-workflow: it owns how a Code Script step is built, and when a saved script fits instead (P20); *until 2026-12-01: Code Script steps, here (P22)* |
| "reuse one helper module inside a script" | a saved script: manage-script and write-script (P22) |
| "put it in the Finance folder" | `area` with the code from `config-item_functional-area` `list_published` (P3) |
| "show me the workflow", "what does it look like" | Show me the workflow (P18): `get_by_slug`, preview, no write |
| "give me the preview as a file" | the filled `.html` file (P18, P19) |
| "test the load-orders step" | Test a step: `test_step`, one card (P6, P17) |
| "retry the Python step", "set it to retry" (a Code Script step's own error) | build-workflow (F8): it says there is no retry for a script's own error and changes the script, or `timeout_s`, through this skill's Update card; this skill never offers `retry_run` for it (P13, P22) |
| "publish it" | Publish (`publish`, closed preview) |
| "run it for order SO-1" | Run and follow: `run` with `input` `{ "order_id": "SO-1" }` (P16) |
| "run it as the integration account" | `default_run_as_username` (an `update`, then publish); `run` can't name an account (P5) |
| "run it as me" | leave `default_run_as_username` blank: runs act as whoever starts them; never the user's username (P5) |
| "have this step write the records as user X", "skip the rules when the step saves" | refuse (P21): no card and no call; the Pivotly Portal or an administrator; no workaround ("run it as the integration account" stays P5) |
| "show me that run", "how did the last run go", "why did my run fail" | `list_runs` → `get_run` → run view (P19) |
| "retry that run" | `retry_run`: runs the current publication; say so (P8). Not for a Code Script step's own error: fix the script instead (P13, P22) |
| "stop that run" | `cancel_run`: it only marks the run; work may continue (P8) |
| "turn the workflow off", "stop the webhook" | `update` with `enabled: false` (P2) |
| "stop the nightly schedule" | schedule trigger `enabled: false` → `update`; no publish needed (P2) |
| "delete the workflow" | Delete (permanent): read, ⚠️⚠️ card, slug confirmation (P1) |
| "clean up the test workflow" | nothing is deleted unless the user asks to delete that workflow (P1); offer Turn off |
| "my workflow doesn't work", "access denied" | Setup checklist (P9), then `references/access-troubleshooting.md` |
| "is it live?" | `get_publication` vs `get_by_slug` `version` |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` or `"update"` |

## Pitfalls

- **Draft vs publication** (§1, §9): saving never changes what runs; runs, retries, webhooks and schedules execute the current publication. A webhook call that isn't signature-verified still reads `enabled` and its webhook trigger (`methods`, `responseMode`) from the draft; its step budget is the published `cfg_data.max_steps` (§10.14, §14).
- **Update replaces `cfg_data`** whole (§8.6); a missing trigger `id` gets a new uuid on every save, which re-creates its schedule (§6.5).
- **Positions come from the tool** (P23; `workflow.tool.md` G13, 2026-12-04): a `position` or `triggeredBy` left out of an update gets a new one, and the Portal draws that step somewhere else. Send every stored one back unchanged.
- **Save checks only structure** (§6.4): ids, `runAfter` keys, cycles, inline credentials, top-level steps only. Connectors, operations and fields fail only when the step runs.
- **Delete is permanent** (P1, §8.7): the workflow, its publication and its ACL grants go; the slug can't be used again, by any item type.
- **`enabled: false` doesn't stop `run`**, retries or schedules (P2, §6.1), and that is no reason to bring up the delete (P2, Turn off or back on).
- **A run's `success` doesn't mean every step succeeded** (P7, 2026-11-17): with `continue`, or with a failure path even on `stop`, the run ends `success`; read each step's `result`.
- **A step missing from `step_logs` never ran**, even on `success` (P7, 2026-11-17).
- **Only the first start step runs:** a start step after it is skipped and isn't even recorded (P7, 2026-11-17).
- **A failing connector step** (P7, 2026-11-17): its "on failure" and "always" edges fire whatever its `onError`; `continue` goes on (steps gated "on success" after it are recorded `skipped`); `stop` with such an edge behaves like `continue`, without one the run ends `error` (its dependants aren't recorded, steps on other paths still run); `retry` retries `retries` times (default 2), about 2 s apart, then acts like `stop`, and only the last attempt is recorded, so never say how many attempts ran or failed (Cowork, 2026-11-18).
- **An expression error in a `compose` step ends the run** with `error`, whatever its `onError` and edges; inside a loop body it fails that iteration only (P7, 2026-11-17). **`foreach`** (P7, 2026-11-17): a failing body doesn't stop the loop; every iteration runs, the loop reports `error` ("loop body failed in N step(s): …"), and a step gated "on success" after it still runs.
- **A switch never routes on dev** (P7, 2026-11-17): a step test's `routing.taken` for a switch proves nothing, and the preview always shows the switch warning.
- **Expressions while reading runs and step tests** (Cowork, 2026-11-18): an unknown name or a missing key resolves to empty, with no error; a field read on a text output fails the step with `expression_error` (P7).
- *Moved 2026-12-01 to build-workflow (merged into its K62), each with its source and date there:* setting `onError` removes `on_error` (P13); an id the Portal refuses still saves (P12); `http` `response` sends `${…}` in `body` unresolved (P7, 2026-10-26); a Code Script step's missing input arrives as `None` (P22, 2026-11-26). *Kept here as well (the user's decision, 2026-12-05; P7, P13):* the run-time items above, which build-workflow K62 also holds.
- **Script parameters** for a script started from a Pivotly Script step are unverified: sent in `body` they didn't arrive (P7, 2026-10-26, not rechecked), and the platform's spec says `param_inputs`, not yet tried (2026-11-26); prefer a script that takes no parameters, and say parameters are unverified. **Data access is per system**: `READ_ACCESS_DENIED` or "upsert requires insert and update access" usually means no grant on that `system` (P7, 2026-10-26, not rechecked).
- **A Code Script step** (P22, dev 2026-11-26): a timeout keeps no log at all; its failures carry only `error_message`, with no error code and no retryable flag; its run records have `step_name: null` and `connector_type: "action"` (take the name and connector from the `snapshot`, P19). Its default timeout is 60 s, unverified (the platform's spec); a timed-out step is fixed by a higher `timeout_s` or a split, through build-workflow.
- **`get_run` shows `pending`** while a run executes (P8, 2026-11-17); the `run` answer's `running` is only a label (§10.1).
- **A long wait times out** (P8, 2026-10-26/28): the MCP call gets 30 s; a run with a longer `timeoutMs` keeps going after `portal_unreachable`.
- **A step test gets 30 s too** (P6, 2026-11-27): `timeout_s` 20 at most; `portal_unreachable` means "the step test didn't answer in time; nothing was saved".
- **`retry_run` runs the current publication** and re-sends the original input (P8, 2026-11-17); **a cancel only marks the run** (P8, 2026-11-17).
- **`list_runs`' `workflow_version`** is the published item version; `get_run`'s is the publication number (§10.2, §10.3).
- **Filtering `list`'s `filterModel` on `area`** answered 500, then 502 for a while (P3, 2026-10-29): use `list`'s `area` parameter, or list and group yourself.
- **Slug lengths** (§6.1, §7, §14): a create saves only slugs matching `^[a-z][a-z0-9_-]{0,127}$` (up to 128 characters), but run routes take only `^[a-z0-9_-]+$` with 1–100; the tool's create rule keeps new slugs within 100.
- **Doc and tool spell some things differently:** the doc's run body takes the trigger data as top-level keys, the tool takes them as `args.input` (its G10); the doc's `wait` and `version` are query strings, the tool also takes a boolean `wait` and an integer `version`. Send the tool's spelling.

## Policies at a glance

| Id | Rule | Where |
|---|---|---|
| P1 | Delete is permanent, only on the user's own request, two confirmations naming the slug | Safety, Delete |
| P2 | Turning off and stopping a schedule are `update`s; no delete unasked after a turn-off | Turn off, Triggers and schedules |
| P3 | `area` holds functional-area codes; `acl_required` on create and update only, only when asked; no `filterModel` on `area` | Create, `args` |
| P4 | Permissions by their Phase 06 names; `NOT_FOUND`, `ACCESS_DENIED`, `CFG_ITEM_LOCKED` | Prerequisites, Errors |
| P5 | Run As: never guess, "run it as me" is blank, warn before the card | Safety, Review card, Errors |
| P6 | Testing a step: real calls, 20 s at most, never show `engine_request.url` | Test a step |
| P7 | Observed live: step graphs (dated) | Pitfalls, Run and follow |
| P8 | Observed live: runs (dated) | Run and follow, Run again, Cancel |
| P9 | Setup checklist; no credentials | Setup checklist, Safety |
| P10 | `http` `webhook_response`: moved to build-workflow (its P17) | Steps come from build-workflow |
| P11 | Review card plain words and per-operation lines | Review card |
| P12 | Step ids: moved to build-workflow (its P18); an existing bad id is named on the card | Steps come from build-workflow |
| P13 | On error and retries; never a run again for a script's own error | Review card, Errors, Run again |
| P14 | Edges: moved to build-workflow (its P20); the failure-path card line stays | Review card |
| P15 | Triggers as the Portal writes them: verifier names, schedule keys kept | Review card, Update |
| P16 | A run's input is its trigger data; no control keys, no credentials | Run and follow |
| P17 | Running is optional; the no-execution path | Safety |
| P18 | Workflow preview | Review card, Show me the workflow, `references/presentation.md` |
| P19 | Run view | Run and follow, Show me that run, `references/presentation.md` |
| P20 | Whole builds and step authoring go to build-workflow | Hand-off |
| P21 | Pivotly data steps write as the run's identity, with rule sets applied (strict) | Safety |
| P22 | Code Script steps: tests, runs, failures, showing them | Test a step, Run and follow, Pitfalls |
| P23 | Canvas positions come from the tool | `validate_schema`, Update, Errors |
