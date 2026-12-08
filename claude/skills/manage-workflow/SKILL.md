---
name: manage-workflow
description: Find, read, create, update, publish, run and follow, retry, cancel, turn off and permanently delete Pivotly workflows (triggers plus connector steps, including Python (Code Script) steps) through the Pivotly MCP tool config-item_workflow, with validate_schema before every save and a review card before every write or execution; nothing runs unless the user picks a step test or a run. Tests a step, draws a workflow preview and a run view, and sets functional-area codes and Run As accounts. Whole builds and step authoring (adding, changing or checking steps and triggers) go to build-workflow. Use it whenever someone wants to see, save, publish, test, run, stop, turn off or delete a Pivotly workflow, webhook or schedule, even without naming Pivotly, e.g. show me the workflow, test the load-orders step, test the Python step, run it for order SO-1, show me that run, why did my run fail, stop the nightly schedule, turn the workflow off, delete the workflow, NOT_PUBLISHED.
category: core
---

```skill
category: core
```

# Manage Pivotly workflows

Transactions on Pivotly workflows through the MCP tool `config-item_workflow`: the Create, Update and Publish cards, runs, retries, cancels, step tests, turn off and on, stopping a schedule, the permanent delete, the workflow preview and the run view, errors and permissions.

**Citations.** Facts cite the workflow API reference by `§`. That doc is internal and **not shipped**: this skill stands on its own. `P1`–`P23` are this skill's policies (maintainers' rules). P7 and P8 are behaviour seen on dev, each item dated; P22 also cites the platform's embedded-Python spec as "the platform's spec", which isn't shipped either. Where a fact and a policy meet, both are cited. A bare `§` is the workflow reference; another doc is cited by name and § (`core-data.md` §6.4); a tool rule by its supplement and id (`workflow.tool.md` G12, the tool's own check of Pivotly data and ingest step data, which applies `core-data.tool.md` T7; `workflow.tool.md` G13, canvas positions).

## Hand-off: build-workflow (P20)

- **Whole builds go to build-workflow:** an outcome the user describes across steps or systems ("build me a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build"). Say in one line that build-workflow plans and checks it, and hand over. Never Create.
- **A new workflow with its steps given** ("create a workflow called X" with its steps): say in one line that build-workflow plans and checks it as a whole build (a new workflow never takes its short change path) and that this skill's Create card then saves it, and hand over. Never Create here first. *2026-12-02 (the user's decision): until then this went through the short change path.*
- **Step authoring in a workflow that exists** ("add a step to workflow X", "change this step", "make it retry", "retry the step if it fails", "if it fails, email me", "use a switch", "just check it, don't run anything", "what fields does this step take?", adding or changing a Code Script step): say in one line that build-workflow writes and checks the change (its short change path) and that this skill's Update card then saves it, and hand over. "just check it" and "what fields does this step take?" end with build-workflow's report and no card. Never build `cfg_data` here.
- **A trigger added to or changed on an existing workflow** goes through build-workflow's change build, never its short change path (2026-12-02). Turning a workflow off and stopping a schedule stay here.
- **These stay here:** a step test, a run, a retry or a stop; "show me the workflow" or "that run"; the Create, Update and Publish cards (for the `cfg_data` build-workflow gives, or a definition the user gave, checked there first); turn off or on; stop a schedule; the folder; Run As; delete; "check this before saving" (`validate_schema`); "why did my run fail" outside a build. Testing and running a Code Script step stay here (P22); a saved script and its Python stay with manage-script and write-script. *Before 2026-12-01:* "a create the user fully specifies" and "a change to one step" stayed here, and so did adding or changing a Code Script step.
- **Inside a build, and on build-workflow's change path,** build-workflow uses this skill for every workflow write and execution: `validate_schema`, the Review card with its workflow preview, the warning lines and the error table apply unchanged, and this skill doesn't repeat build-workflow's intake. The `<slug>-steptest` sandbox workflow (`references/run-control.md`) is written by build-workflow; this skill saves, publishes and runs it on its cards.

## Read when needed

- `references/connectors.md`: when fixing a failed step or explaining a step's error; then `references/connectors/index.md` and that connector's card (build-workflow reads them to author, at most 5 cards for one build). *Reworded 2026-12-01:* was "before building or fixing any step". A Code Script step: `references/connectors/code-script.md`, read before testing one or explaining its failure (*2026-12-01:* "read before building one" moved to build-workflow).
- `references/presentation.md`: before drawing a workflow preview or a run view (P18, P19).
- `references/access-troubleshooting.md`: when a run fails on access, sign-in or a connection (P9).
- `references/run-control.md`: to test a step when `test_step` is unavailable (its 503 / 504 / 404, and, since 2026-11-27, its `portal_unreachable`), to stop a run (the stop switch), or to run one again (P6, P8).

## Safety / confirmation policy

- **One card, one call.** Every write and every execution gets its own Review card and its own yes: `create`, `update`, `publish`, `run`, `retry_run`, `cancel_run`, `test_step`, `execute_operation`, and `delete` ⚠️⚠️. A yes covers exactly the payload on that card, never a chain. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.
- **Never advance a stage unasked.** Save (`create` / `update`) → `publish` → `run` are separate stages. "Create and publish it" is two cards: report the saved result, then offer the publish. After a publish, offer a run only as an option (P17). Create, Update and Publish each end with STOP and an offer.
- **Running is optional (P17, strict).** The default is to build and check without running. `test_step`, `publish` + `run`, `retry_run` and `execute_operation` are offered as options after the checks, one card per call. Never batch step tests on one card, never chain runs, never run because a check passed. Test a step starts only when the user chose to test; Run and follow only when the user chose to run. `execute_operation` is not a read: it runs the operation for real, so it is an execution with its own card, only when the user chooses it.
- **When running is turned off (P17).** The live tool listing lacks an execution operation, or a call is refused because running is turned off. Then: mark execution off for the rest of the conversation; never retry, and try no other execution operation; say once: "Running workflows from Claude is turned off here, so I checked the workflow without running it."; give the Portal path: open the workflow, use Test step on a step with its sample Test Input, or Publish and Run. Not the same: 403 `ACCESS_DENIED` is a missing permission (P4); a 503 or 504 from the step test means the step hook is down (P6); an unknown operation after a plugin update goes to the `check-version` skill.
- **Validate before every `create` / `update` card, only if the live tool lists `validate_schema`** (see `validate_schema` below).
- **Delete is permanent and only on the user's own request (P1): ⚠️⚠️, two confirmations.** Only on the user's own request for that workflow. Never as clean-up (test and sandbox workflows included), in bulk, inside another request or on an inferred match. Read first, then the ⚠️⚠️ card with the button "Delete permanently ↗" (the first confirmation), then a second confirmation in chat after the click, with no button: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels.
- **`confirm_irreversible: true` goes only on the approved `delete` (server rule).** The server refuses `delete` unless the call has `confirm_irreversible: true` next to `operation`, never inside `args`. Add it only to the one call the user has just approved on its card (after the slug reply); never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Turning off is an `update` with `enabled: false`, never the delete (P2).** Never call the delete "disable", and never call turning off or stopping a schedule a delete (P2).
- **No credentials (P9, P15, P16).** No tokens, client ids or secrets in `config`, `input`, `payload` or chat; use a connection or `${secret:<slug>}`. Never ask for, take or show a webhook caller's credentials.
- **Run As (P5, strict).** Never guess a username for `default_run_as_username`; never send `run_as_id` with a run or a retry (the tool refuses it there); leave a stored `cfg_data.run_as_id` as it is. "Run it as me" means blank: runs act as whoever starts them (§10.1); never the user's own username, which the save refuses with `RUN_AS_USERNAME_NOT_FOUND` (it must name one live service account, §6.3). A default named on a card gets P5's warning line before the card; when the user hasn't said the name is a service account, ask before the card and offer blank.
- **Never shown, in any view, card or explanation:** `engine_request.url` (P6; the tool already returns it as `"[redacted]"`, never guess or reconstruct it); `connector_request.values`; `trigger_data` values (their keys only, on request); step outputs (`result_data`), unless the user asks: then an excerpt of at most 200 characters, with nothing that looks like a credential. After a test run the skill proposed (P17), the excerpt is of the final step's `result_data.output`, in the run's explanation, so the user sees the chain's result; every other output stays hidden. A Code Script step's `stderr` text likewise: unasked, only the "stderr present" flag (P19, P22); asked, cut at 160 characters, with nothing that looks like a credential.
- **Pivotly data steps write as the run's identity, with rule sets applied (strict; P21, `workflow.tool.md` G12).** This skill sends whatever `cfg_data` or step it is given, so on any card or call of this skill a Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` hold the record's own values only, never `_expands` or `_parameters` (in `config` or `configs`, nested steps included), so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other).
  - **Where it holds:** everywhere the tool checks it (G12): `config` and `configs`; nested steps (`actions`, `else.actions`, `cases[].actions`, `default.actions`); `test_step`'s `step` and `steps`; `execute_operation`'s `params` with the Pivotly data or Pivotly ingest connector (`pd_data`, `data.pd_data`, `pi_record_data`, `_data.pi_record_data`); and JSON text in these fields too. Never build a `${…}` expression meant to produce `_expands` or `_parameters`: the tool can't check what an expression resolves to when the step runs.
  - **A write as another user, or a rule-set skip: refuse.** A request to write as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy → refuse, with no card and no call. Say that every write runs as the signed-in or Run As identity with rule sets applied, and that a write as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround.
  - **Not the workflow's Run As.** `default_run_as_username` is the workflow's documented Run As, checked at save and publish (P5, §6.3). P21 doesn't refuse it; "run it as the integration account" stays P5. P21 refuses only an identity or a policy skip placed inside step data.
  - **A pasted definition or step holds such keys:** don't save it; name where they are. Only when the user then asks for it, offer the same save without them, on a new card.
  - **A saved definition already holds such keys** (seen on the read before an `update` or a `test_step`): name where they are. The tool refuses the `update` or `test_step` when they hold a forbidden key or text it can't check; a clean `_expands` passes the tool, but P21 never adds these keys. Never copy them into a new payload either way, and never drop them silently: only when the user then asks for it, offer the change without them, on a new card that shows their removal.
  - **Publish and run of a saved definition holding such keys.** `publish` with `{ slug }` and `run` send no `cfg_data`, so G12 never blocks them. **Publish:** when the read before a Publish (`get_by_slug`) shows such keys in the draft, show no Publish card; name where they are, say that publishing would make every later run send them, and offer the update without them; publish only after that update. **Run:** when a read in this conversation showed them in the current publication, show no `run` or `retry_run` card, since the run would execute that snapshot as it is; name where they are, and offer the update and a new publish first; a run of the snapshot as it is goes to the Pivotly Portal or an administrator.
  - **A T7 refusal is explained, never worked around.** The tool answers `invalid_input` with a `core-data.tool.md` T7 message at a `pd_data` / `pi_record_data` path, refused before any call (`create`, `update`, `validate_schema`, `test_step`, `execute_operation`). Explain it as above; never retry with the key moved, renamed or hidden in a `${…}` expression; offer the change without it on a new card only when the user asks. In `validate_schema`, a T7 issue is never a mechanical fix: name where the keys are and follow P21.
  - **The reason, given only for a refusal:** the step's data reaches the platform's core-data write, which merges a child's `_parameters` from `_expands` unfiltered (`core-data.md` §6.4), so a nested `user_id` would replace the run's identity and `override_transaction_policy: true` would skip rule sets without a right check (P21).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_order-sync`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Per-operation lines** (P11; header icon is Tabler outline, never `-filled`):

| Operation | Icon | Subtitle | Warning line | Proceed button |
|---|---|---|---|---|
| `create` | `ti-route` | New workflow · {description} | The slug is permanent and unique across all item types; schedules sync on save. | Create workflow ↗ |
| `update` | `ti-route` | Update · draft v{n} → v{n+1} | Replaces the whole definition; runs keep the current publication until you publish. | Update workflow ↗ |
| `publish` | `ti-route` | Publish · publication v{n+1} of draft v{n} | Every later run executes this snapshot. | Publish workflow ↗ |
| `run` | `ti-player-play` | Run · publication v{n} | The steps really execute. | Run workflow ↗ |
| `retry_run` | `ti-player-play` | Run again · publication v{n} (current) | The steps really execute again, from the start, on the current publication (P8). | Run again ↗ |
| `cancel_run` | `ti-player-stop` | Cancel run {first 8 characters} | A cancel only marks the run: an executing run's work may continue (P8). | Cancel run ↗ |
| `test_step` | `ti-flask` | Really executes {connector} · {operation} | Really executes: its calls and writes are real; nothing is saved (§10.15). | Test step ↗ |
| `execute_operation` | `ti-flask` | Really executes {connector} · {operation} | Really executes through the connection (§10.10). | Run operation ↗ |
| `delete` ⚠️⚠️ | `ti-trash` | Delete permanently · {slug} | Permanent, no undo: the publication goes and the slug can never be used again. A second confirmation follows. | Delete permanently ↗ |

**Other card lines:**
- **Run As (P5, §6.3, §9.1):** a `create` or `update` that sets or changes `default_run_as_username`, and a `publish` whose draft has one, add: "Runs as {username}: it must be a live service account, you must be delegated to it, and it needs `workflow.execute`, or the save is refused" (on `publish`, "you" is the publisher and the publish is refused). `validate_schema` checks none of this.
- A failure path (an "after a fails" or "either way" edge) adds "The run's result won't show this failure; each step's result will" (P14).
- A `run` card lists each `input` key and value (P16), and says when a step reads `${trigger_data.<key>}` that no input supplies.
- A `retry_run` card names the publication that will run, and says when the workflow changed since the original run (P8).
- A schedule-only workflow's `run` card says the run arms its schedules instead of starting a run (§10.1).
- The slug check's `unknown` verdict adds a warning line on the create card (S1).
- Canvas positions (P23): each `overlaps` entry of the `validate_schema` layout block → "{step} will be drawn over {ids} in the Portal; you can drag it there."; an update whose block says `scope` `all` → "Lays out all {n} steps (none had a position)."; a full re-layout the user asked for → "Lays out all {n} steps again: positions set in the Portal are replaced." Nothing else about positions on the card, unless the user asks.
- On an `update` card, name an existing step id that breaks the Portal's step id rule (P12, §6.4.1): lowercase letters, digits and hyphens, starting and ending with a letter or digit, unique in the whole workflow, nested steps included, and never a reserved name (`item`, `index`, `steps`, `trigger_data`, `secret`, `true`, `false`, `null`, `undefined`, `nan`, `infinity`, `math`, `date`, `json`, `array`, `object`, `string`, `number`, `boolean`, `console`, `process`, `require`, `module`, `eval`, `function`). The API checks only duplicate top-level ids (§6.4), so such an id still saves but can't be edited in the Portal (P12). Never rename it unasked: a rename goes through build-workflow, changing every `runAfter` key and `${<id>…}` with it.
- The warning line shows only when the call is permanent, irreversible or affects existing data.

**Summary columns:** `create` / `update` → "Part" | "What it does": one row per trigger, then per top-level step: `{id}` | `{connector} · {operation} · {edge} · {on error}`. `run` → "Input" | "Value". Every other card → "Setting" | "Value". The Markdown preview panel holds one table of triggers (`id`, `type`, `enabled`, `config` keys), one of steps (`id`, `connector`, `operation`, `runAfter`, `config` keys; nested steps under their parent), then the remaining scalar keys.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names; connector, operation and field values stay as written):

| Source value | Say |
|---|---|
| trigger `type: "manual"` | Manual start |
| `type: "webhook"` + `config.methods` | Webhook · {methods} (none listed: all six, §6.5.2) |
| `config.verifier.provider` | verified by BambooHR / Intercom / Mailchimp / Telegram (P15) |
| `type: "schedule"` + `cron_expression` or `interval_seconds`, `timezone` | Schedule · {cadence in words} · {zone} ("every 15 minutes", P15) |
| a trigger's `enabled: false` | Off |
| `runAfter` absent or `{}` | starts (first wave) |
| `runAfter[a]` `["Succeeded"]` / `["Failed"]` / `["Succeeded", "Failed"]` | after a succeeds / after a fails / after a, either way (P14) |
| `config.onError` + `config.retries` | on error: stop / continue / retry ×N (P13). `config.onError` is `stop` (the Portal's default), `continue` or `retry`; `config.retries` an integer from 0 to 10 (§6.4.1; absent: the engine's default, 3 attempts in all, P7) |
| a step in `actions`, `else.actions`, `cases[].actions`, `default.actions` | inside {parent} |
| a Code Script step's `config.script` | "Python, {n} lines" in the visible summary; full text in All settings and JSON only, never in prose unless asked (P22) |
| `max_steps` | Step budget {n} (absent: 200, §6.6) |
| `execution_limits` `{ enabled: true, max_queued_runs: n }` | Queue limit {n} for webhooks and schedules (§6.6) |
| the default Pivotly connection in `defaults` | Default Pivotly connection {slug} |
| `default_run_as_username` | Runs as {username} (blank: whoever starts it) |
| `area` | Folder {codes} (`[]`: No folder) |
| item `enabled: false` | Off: webhooks refuse calls, `run` still works (P2) |
| `wait: "false"` / `timeoutMs` | Returns at once / waits up to {s} s |
| `acl_required: true` | Restricted (§3.4) |

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per row). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts. The panels after the buttons, in order: "Workflow preview", "All settings", "Markdown preview", "JSON". The "Workflow preview" panel (P18) is open on `create` and `update` cards, closed (no `open`) on the `publish` card, and left out elsewhere; it holds the part of `references/workflow-preview.html` between `preview:start` and `preview:end`, filled as `references/presentation.md` says. The JSON panel holds the exact operation + args, pretty-printed, 2-space indent, `<` and `&` escaped.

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

For the ⚠️⚠️ `delete`, the proceed button is "Delete permanently ↗", and the second confirmation is asked in chat after the click, with no button: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels (P1).

**Markdown fallback (only when the render procedure can't run):**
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

On `create` and `update` (and `publish`, on request), add the workflow preview as the text tree of `references/workflow-preview.txt`, after the summary table (P18). On request: settings as a two-column Markdown table, markdown as real Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A workflow is a config item with `item_type: "workflow"` (§1). Its `cfg_data` holds triggers, steps and run settings; what goes into it is build-workflow's, and this skill's cards send it as they get it.
- **Identity:** `id` (uuid) for `get`, `update`, `delete`; `slug` for `get_by_slug`, `publish`, `get_publication` and every run operation. The slug is immutable, unique across config items of every type (deleted ones included), and never reusable after a delete (§6.1, §8.7).
- **Lifecycle:** draft (`create` / `update` change only the draft) → publication (`publish` freezes the draft's `cfg_data` into an immutable, numbered publication) → runs (each pinned to the publication current when it starts). A never-published workflow can't run: 409 `NOT_PUBLISHED` (§1, §9.1, §10.1).
- **Execution** is the workflow engine's; how steps behave while running is `[engine]` in the reference, and P7 / P8 hold what dev showed.
- **Who a run acts as:** the publication's default Run As account (`default_run_as_username`), else whoever starts it (§6.3, §10.1, P5). For a schedule, the schedule trigger's own Run As account (`config.run_as_id`), else the publication's default, and its initiator is the user who last saved the schedules (§6.5.3). For a webhook call, the caller (Bearer token or client credentials), or the system identity when the call is signature-verified (§10.13).

## Prerequisites

- The Pivotly MCP server connected and signed in. The tenant comes from the MCP request; headers are not tool inputs.
- **Permissions (P4, §3.3),** with these exact names (never `change`, `run` or `workflow-execution`). A specific deny wins over `*.*`.

| Permission | Needed for |
|---|---|
| `workflow.list` | `list` |
| `workflow.view` | `get_by_slug`, `get`, `get_publication`, `list_runs`, `execute_operation` |
| `workflow.create` | `create` |
| `workflow.edit` | `update` |
| `workflow.create` or `workflow.edit` | `list_connectors`, `get_connector`, `get_operation`, `get_operation_schema` |
| `workflow.delete` | `delete` |
| `workflow.publish` | `publish` |
| `workflow.execute` | `run`, `test_step` |
| `workflow_execution.view` / `workflow_execution.execute` / `workflow_execution.cancel` | `get_run` / `retry_run` / `cancel_run` |
| `log.view` | `get_run_logs` |

- **Restricted workflows** (`acl_required`, §3.4) also need a grant per action. `get_by_slug` / `get` return `access` (`can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`): check it before offering an action.

## config-item_workflow

Input `{ operation, validate_schema_as?, args, confirm_irreversible? }`. Results are the raw API envelope `{ data, meta, status, error, message?, error_code?, details? }` (§4). **Read `status` and `error`, not only the HTTP status:** some answers of `run` and `cancel_run` come with HTTP 200 and an envelope `status` of 202, 400, 422 or 429 (§4.4). The one change to raw results: `test_step` always shows `engine_request.url` as `"[redacted]"`. Output schema: not published by the tool (undocumented there); the fields below come from the reference: read the result before chaining it.

| Operation | `args` | § | Side effects |
|---|---|---|---|
| `get_by_slug` | `slug` | §8.2 | read |
| `get` | `id` | §8.3 | read |
| `list` | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` | §8.4 | read |
| `create` | `data` (and `parameters` without `id`) | §8.5 | ⚠️ writes the draft; schedules sync |
| `update` | `id`, `data` (full resubmission), `parameters.id`? (= `id`) | §8.6 | ⚠️ replaces the draft; schedules sync |
| `delete` | `id` only, plus top-level `confirm_irreversible: true` | §8.7 | ⚠️⚠️ permanent: item and publication |
| `publish` | `slug` | §9.1 | ⚠️ a new publication |
| `get_publication` | `slug` | §9.2 | read |
| `run` | `slug`, `input`, `max_steps`, `wait`, `timeoutMs`, `version` | §10.1 | ⚠️ executes the current publication |
| `list_runs` | `slug`, `page`, `limit` | §10.2 | read |
| `get_run` | `slug`, `id` (the run id) | §10.3 | read |
| `retry_run` | `slug`, `id` (the run id) | §10.4 | ⚠️ a new run |
| `cancel_run` | `slug`, `id` (the run id) | §10.5 | ⚠️ marks canceled |
| `test_step` | `slug`, `step`, `payload`, `input_data`, `steps`, `variables`, `item`, `index`, `timeout_s` | §10.15 | ⚠️ the step's calls are real; saves nothing |
| `list_connectors` | none | §10.7 | read |
| `get_connector` | `name` | §10.11 | read |
| `get_operation_schema` | `connectorName`, `operationName` | §10.8 | read |
| `get_operation` | `connectorName`, `operationName` | §10.9 | read |
| `execute_operation` | `connectorName`, `operationName`, `connectionSlug`, `params` | §10.10 | ⚠️ runs the operation for real, 30 s |
| `get_run_logs` | `executionId` | §10.12 | read |
| `validate_schema` | `validate_schema_as` + that operation's `args` | — | read; writes nothing |

**Top-level properties** (the tool's `inputSchema`; `additionalProperties: false`, so nothing else):

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string, enum of the 21 operations above | yes | — | |
| `validate_schema_as` | `"create"` \| `"update"` | with `validate_schema` | — | `validate_schema` only; not allowed with any other operation |
| `args` | object | no | `{}` | the operation's fields; `additionalProperties: false`, so no keys beyond the table below |
| `confirm_irreversible` | boolean | `delete` (must be `true`) | — | only on the one `delete` the user approved on its card; refused on every other call |

**`args`** (exactly the tool's schema; no operation requires a property this table doesn't mark):

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string (uuid) | `get`, `update`, `delete` (workflow id); `get_run`, `retry_run`, `cancel_run` (run id) | — | |
| `slug` | string | `get_by_slug`, `publish`, `get_publication`, `run`, `list_runs`, `get_run`, `retry_run`, `cancel_run`, `test_step` | — | Run operations: `^[a-z0-9_-]+$`, 1–100 characters |
| `fetchType` | `list` \| `paginated` | no | `paginated` | `list` returns every row; `page` and `pageSize` are then ignored (§8.4) |
| `page` | number | no | `list` 0 (zero-based); `list_runs` 1 (one-based) | |
| `pageSize` | number | no | 25 | `list`, 1–100 |
| `limit` | number | no | 10 | `list_runs`, 1–100; runs come newest first |
| `slugContains`, `search` | string | no | — | case-insensitive; `%` and `_` are wildcards; `search` matches name or slug |
| `sortModel` | `[{ field, sort: asc \| desc }]` | no | newest `createdAt` | fields as `filterModel`'s |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | — | §5.1; invalid filters are ignored silently; a wrong value type answers 500. Never filter on `area` (P3) |
| `parameters` | `{ id? }` | no | — | `create`: never `id`; `update`: `id` must equal `args.id` |
| `data` | object | `create`, `update` | — | see `args.data` below |
| `wait` | string or boolean | no | waits | anything but `true` / empty returns at once |
| `timeoutMs` | string or number | no | 60000 | clamped 0–180000; send ≤ 25000 (P8) |
| `version` | integer | no | latest | a draft version for the schedule-only check and `max_steps`; the run still uses the current publication |
| `max_steps` | integer > 0 | no | `cfg_data.max_steps`, else 200 | `run` only |
| `input` | object | no | none | the run's trigger data, never credentials; the tool refuses its `_meta`, `max_steps`, `run_as_id` keys; `run` takes no `_meta` (P16) |
| `step` | `{ connector, operation, id?, connection?, config?, … }` | `test_step` | — | as stored (§6.4); nested children not needed |
| `payload`, `input_data`, `steps`, `variables` | object | no | — | `test_step` context: test input, trigger data, earlier outputs by step id, run variables |
| `item` / `index` | any / integer ≥ 0 | no | — | `test_step` loop item and position |
| `timeout_s` | number, 0 < n ≤ 300 | no | 60 | `test_step`'s own limit, not a Code Script step's `config.timeout_s`. **Always sent, 20 at most** (P6, 2026-11-27): the MCP server waits 30 s for each call, while the API waits `timeout_s` plus 5 s (65 s by default) |
| `connectorName` / `operationName` | string | catalog operation reads, `execute_operation` | — | from `list_connectors` `name` and `get_connector` `operations[].name` |
| `connectionSlug` | string | `execute_operation` | — | non-empty |
| `params` | object | no | `{}` | `execute_operation`'s inputs |
| `name` | string | `get_connector` | — | not `installed` or `upload` |
| `executionId` | string (uuid) | `get_run_logs` | — | an unknown one answers an empty list |

**`args.data`** (§6.1; snake_case):

| Field | Type | Req. | Rule |
|---|---|---|---|
| `slug` | string | yes | `create`: `^[a-z][a-z0-9_-]{0,99}$` (the tool's rule; the store allows `^[a-z][a-z0-9_-]{0,127}$`, but 101–128 can't run by slug). `update`: the current slug, unchanged |
| `item_type` | `"workflow"` | yes | |
| `cfg_data` | object | yes | complete; `update` replaces the stored one whole |
| `name` | string | no | ≤ 255; `create`: absent or `""` becomes the slug; `update`: absent keeps, blank is refused |
| `full_path` | string | no | ≤ 500; same rules as `name` |
| `description` | string or null | no | ≤ 1000; `update`: `null` or blank clears |
| `parent_item_id` | uuid | no | existence not checked |
| `enabled` | boolean or null | no | `create`: absent / null = `true`; `update`: absent keeps, `null` refused; only webhooks act on it |
| `area` | string[] | no | functional-area **codes** (P3); `update`: absent keeps (re-checked), `[]` clears |
| `acl_required` | boolean | no | `create`: only `false`; `update`: needs ACL manage (§6.1); only when the user asks (P3) |
| `version` | integer | no | ignored |
| `id` | uuid | no | never on `create`; on `update` equal to `args.id` |

**Output fields that matter** (§8–§10):
- `get_by_slug` / `get`: `data.id`, `data.version` (draft), `data.cfgData`, `data.enabled`, `data.area`, `data.access`. `list`: `data[]` rows and `pagination.total_records`.
- `create` / `update`: `data.id`, `data.version`, `data.cfg_data` (after the save's changes), `meta.scheduleSync`. `delete`: `data.slug`, `data.version`. `publish`: `data.version` (the publication number), `data.workflow_pub_c_id`.
- `get_publication`: `data.version`, `data.source_cfg_version` (compare with the draft's `version`), `data.published_at`; `data: null` = no publication.
- `run`: `data.execution_id`, `data.status` (`running` / `complete`), `data.result`. `list_runs`: `data.executions[]` (`id`, `status`, `result`, `started_at`, `error_message`).
- `get_run`: `status`, `result`, `workflow_version` (the publication number here), `snapshot`, `step_logs[]` (`step_id`, `step_order`, `result`, `started_at`, `ended_at`, `result_meta_data`, `iterations`, `summary`, `evaluated_branch`).
- `test_step`: `result`, `output`, `error`, `config_resolved`, `engine_request` (P6); a Code Script step's printed text in `attempts[0].meta.stdout` / `stderr` (P22). `get_run_logs`: `data.stepLogs[]` (flat, no loop iterations).

**Example calls** (each ⚠️ call only after its own card and yes):
```json
{ "operation": "get_by_slug", "args": { "slug": "order-sync" } }
{ "operation": "publish", "args": { "slug": "order-sync" } }
{ "operation": "run", "args": { "slug": "order-sync", "input": { "order_id": "SO-1" }, "timeoutMs": 25000 } }
{ "operation": "get_run", "args": { "slug": "order-sync", "id": "<data.execution_id from run>" } }
{ "operation": "test_step", "args": { "slug": "order-sync", "step": { "id": "load-orders", "connector": "http", "operation": "request", "config": { "method": "GET", "url": "<ERP_URL>/orders" } }, "payload": { "trigger_data": { "order_id": "SO-1" } }, "timeout_s": 20 } }
{ "operation": "delete", "confirm_irreversible": true, "args": { "id": "<workflow id>" } }
```
The `run` answer gives `data.execution_id` (`running`), which `get_run` takes as `id`. The `delete` line is sent only after the ⚠️⚠️ card and the slug reply (P1).

**Names as written, mixed by layer** (§6, §8, §10). Reads return camelCase rows (`cfgData`, `fullPath`, `aclRequired`; `parentItemId` is always `null` there); writes send snake_case `args.data` (`cfg_data`, `full_path`, `acl_required`) and the save answers in snake_case. Catalog fields are snake_case (`field_slug`, `runtime_schema`), connector rows camelCase (`displayName`, `executorType`). Tool args mix too (`connectorName`, `timeoutMs`, `executionId`; `max_steps`, `input_data`, `timeout_s`).

## validate_schema

Read-only, writes nothing, crosses no stage, needs no confirmation. **Only if the live tool lists it:** in its `operation` enum as the client shows it now. If it's missing, or `operation` rejects it, skip every validation step for the rest of the conversation and go straight to the card; never report that as a payload problem.

- **Call:** `{ "operation": "validate_schema", "validate_schema_as": "create", "args": <exactly the create args> }` (or `"update"` with the exact `update` args). Leave `confirm_irreversible` out.
- **What it checks:** that operation's input checks (the request shape, the step checks S1–S4 of §6.4, trigger ids, `execution_limits`, and G12's check of Pivotly data and ingest step data). It can't catch what Pivotly checks at save (unpublished `area` codes, `default_run_as_username`, the slug's uniqueness, a lock) or at run time (connectors, operations, step fields).
- **Passed** (text starts `validation: passed`) → the card for the same `args`; it may carry one muted line from `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves". **Its second text block** (it starts "layout:", `workflow.tool.md` G13) lists what `create` or `update` would add: `positions.triggers` and `positions.steps` (by id, at any depth), `triggeredBy` (top-level step ids), `overlaps`, `not_filled`. Put each value on its step or trigger in the payload, then render the card from that payload: its All settings and JSON panels show them, and the call sends exactly that payload, so the tool adds nothing more (P23). A block without positions, no second block (an older server), or a tool that doesn't list `validate_schema`: the payload goes as built. A change requested on the card → back to Validate with the changed payload; it lists only what is still missing.
- **Rejected** (each issue with its path) → no card. Fix mechanical issues yourself (a missing key with a documented default, your own type or format mistake); a fix that changes a value the user gave or what they asked for (a slug, a step, a connection) is shown and asked first; values only the user knows are asked. A T7 issue is never a mechanical fix: name where the keys are and follow P21. Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the user's yes. A change requested at the card → rebuild, validate again, new card. The write can still fail: keep its error handling and never retry it unasked.

## Shared mechanics

- **Steps come from build-workflow** (moved 2026-12-01: catalog reads for authoring, step ids (P12), On error and Retries (P13), edges (P14), graph rules, connection slugs, `http` `response` (P10: `webhook_response` is gone), what a step's data holds, how a Code Script step is built). A request to add, change or check a step or a trigger goes to build-workflow (P20). This skill's cards send the `cfg_data` they get, checked there first, with these guards: no credentials in `config` (Safety); a Pivotly data or ingest step's data never holds `_expands` or `_parameters` (P21, Safety); an existing step id that breaks the Portal's rule is named on the card (Review card); `execute_operation` is an execution with its own card (P17).
- **The save may change `cfg_data`: send stable trigger ids.** A trigger without an `id` gets a new uuid on every save, which re-creates its schedule (§6.5.1). Report the saved `data.cfg_data` and `meta.scheduleSync` as the save answers them.
- **An update replaces `cfg_data` whole (§8.6).** Read the current item first, change it, send the complete object with the current slug. No version check: the last write wins. A schedule the Portal made keeps `mode`, `interval_seconds` and `stop_condition` as stored on any update (P15).
- **Canvas positions come from the tool (P23, `workflow.tool.md` G13).** On `create` and `update` the tool fills a missing `position` on every step and trigger and a missing `triggeredBy` on top-level steps; it never changes a present one and reads no stored copy.
  - **Keep stored values:** on every update, every `position` (steps at every depth, and triggers) and every `triggeredBy` read in Update step 1 goes back exactly as stored, piled up or not. Never drop, round, move or rewrite one: a value left out of an update gets a new one, and the Portal then draws that step somewhere else.
  - **Never make one up:** never write, compute or edit a `position` or a `triggeredBy`, and never copy one from another workflow. Only stored values and the tool's values (from `validate_schema`) are sent. A definition the user gave goes with the values it holds.
  - **A full re-layout only when the user asks for it:** the update then sends no `position` anywhere and keeps `triggeredBy`; the tool lays everything out again (card line above).
  - The workflow preview isn't the canvas: it draws no positions.

## Workflows

### Setup checklist (P9)
When: before the first run, and when a run fails on access, sign-in or a connection. Reads only, one item at a time: each connection a step names (`config-item_connection` `get_connection`); each Pivotly data step's `system` (`config-item_system` `get_by_slug`) and its data access in that system; each script a step runs (`config-item_script` `get_by_slug`), and whether it takes parameters, which are unverified for a Pivotly Script step (P7); published and enabled (`get_publication`, `get_by_slug`). A Code Script step has no connection and no saved script to check, and its cards name no connection (P22). The user or their admin makes the changes (`references/access-troubleshooting.md`).

### Find and read
`list` (`search` or `slugContains`; `fetchType: "list"` for all rows; group by `area` yourself, P3) → `get_by_slug` → `get_publication` (draft `version` vs `source_cfg_version` tells whether the draft changed since the publish).

### Create
**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Folder question, once, unless the user named one (P3): the codes other workflows use (`list` with `fetchType: "list"`, most used first, at most 4), **No folder** (default), or another folder (its `code` from `config-item_functional-area` `list_published`; never strip `fa-`). Each `area` value is the code of a published, active functional area (§6.1), never its `fa-` slug; when the user names an area by display name or slug, find its code there, and offer the list when nothing matches. Users may say "folder". Ask for any other missing value now.
2. Build `args.data` (`slug`, `item_type: "workflow"`, `name`, `cfg_data` with stable trigger ids, one start step). Its `cfg_data` comes from build-workflow (its plan in a full build), or from a definition the user gave, checked there first; this skill never writes the steps itself. `acl_required` only when the user asks (`false` on create). Run the slug check (S1) now.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing what the user gave; after 3 rounds, stop and report. Passed → put the layout values of its second block into the payload (P23; never make positions up), then step 4.
4. ⚠️ Card for `create` with the open Workflow preview panel of this `cfg_data` (P18) → Review card (render, then wait). A requested change → back to step 3.
5. `create` with exactly that payload. Report `data.id`, `version` and `meta.scheduleSync` (name any `skipped` trigger). On error: report, propose a fix, back to step 3; never retry unasked.
6. STOP. Offer: check without running (build-workflow's), test a step, or publish.

### Update
1. `get_by_slug` (current slug, `id`, complete `cfgData`). Apply the change to the whole object; keep trigger ids, Portal schedule keys (P15), and every `position` and `triggeredBy` as stored (P23). A Pivotly data or ingest step whose saved `pd_data` / `pi_record_data` already holds `_expands` or `_parameters`: name where, never copy them or drop them silently, and follow P21 (Safety).
2. Validate, only if the live tool lists `validate_schema` (otherwise go to step 3): `validate_schema_as: "update"` with the exact `update` args (`id`, `data`). Same fix rules as Create; passed → the layout values into the payload (P23; never make positions up).
3. ⚠️ Card for `update` with the open Workflow preview: "new" / "changed" chips, removed steps named (P18) → Review card (render, then wait). A requested change → back to step 2.
4. `update`. Report the new `version` and `meta.scheduleSync`; say runs still use the current publication. STOP; offer the publish.

### Show me the workflow (P18): no write and no card
Draw the saved draft (`get_by_slug`) by default. For what is live, `get_publication` holds no definition, only `version` and `source_cfg_version` (§9.2). When `source_cfg_version` equals the item's `version`, the saved draft is what is live: draw it as published v{n}. Otherwise draw the `snapshot` of the newest run whose `get_run` `workflow_version` equals the publication's `version` (`list_runs`, then `get_run`, §10.3; in `list_runs` that field is the item version, so match `source_cfg_version` there, §10.2). With no such run, say the live version can't be drawn here, and offer the draft with its differences unknown. Draw the preview alone, as `references/presentation.md` says; its note says which version it shows.

### Test a step (P6, P17): only when the user chose to test
1. Build `step` from the saved definition (`get_by_slug` or `get`), or from an unsaved change (say it isn't saved). Put sample upstream outputs in `payload` (as the Portal does: `trigger_data` and outputs by step id), or take the user's sample output and run nothing. The top-level `input_data`, `steps`, `variables`, `item` and `index` are optional too: the Portal doesn't send them, and what the engine does with them isn't determinable (⚠️, §10.15). A saved step whose `pd_data` / `pi_record_data` holds `_expands` or `_parameters`: name where, never copy them into `step` or `steps`, and follow P21 (Safety). A Code Script step's test runs the script with the Test Input as `payload` (`trigger_data` and each upstream step's output under its id): it saves nothing, but the script really runs (P6, P22); read `references/connectors/code-script.md` first.
2. ⚠️ Card for `test_step` naming the one step: "Really executes {connector} · {operation}", with `timeout_s` 20 at most → Review card (render, then wait). A step that needs more than 20 s is tested with the sandbox run in `references/run-control.md`, not `test_step`.
3. `test_step`, then read the answer (below).
4. 503 / 504 (not configured, unavailable, timeout) or 404 on the route: don't loop; use the sandbox run in `references/run-control.md`.
5. `downstream call failed: portal_unreachable` after about 30 s: say "the step test didn't answer in time; nothing was saved". A step that writes or sends may still have done so (its calls are real, a Pivotly data step's write included): say that too. Never send it again on your own: offer one new card for the same step (`timeout_s` 20 at most), or the sandbox run in `references/run-control.md` (P6, dev 2026-11-27: `portal_unreachable` after 31.7 s with the default `timeout_s`; the same step with `timeout_s: 20` answered in about 2 s).

**Reading a step test's answer** (P6, seen on dev 2026-11-17):
- It holds `step_id`, `kind`, `status`, `result`, `output`, `error` (`{ code, message, retryable, detail }`), `config_resolved`, `routing`, `attempts`, `duration_ms`, `warnings`, `engine_request`.
- Judge by `result`, not the HTTP status: `"failed"` is a failure even at 200 (§10.15). Report `error.message` and `error.code`.
- Compare `config_resolved` with the `config` sent: an unknown name in a `${…}` resolves to empty with no error, so an empty value is a mapping mistake, and so is an `expression_error` on a field of a text output (P7, Cowork 2026-11-18); name it. `attempts` for connector steps. From `engine_request`, only `method`, `status`, `duration_ms`.
- A `switch`'s `routing.taken` proves nothing: a switch never routes in a run on dev (P7, 2026-11-17).
- **A Code Script step** (P22, dev 2026-11-27): it answers `result: "success"`, `status: "complete"` and `kind: "action"`, and `output` is the script's `result`, as in a run (types included). Its printed text is `attempts[0].meta.stdout` / `stderr`, next to `exit_code`, not a `logs` member (unlike a run's `result_data.logs`); `config_resolved` and `attempts[0].request.values` hold its whole script and every resolved input. Compare `config_resolved.inputs` with the inputs sent (a missing path arrives as `None` with no error, dev 2026-11-26, P22, so a `null` is a missing path or a mapping mistake); show the script only in All settings and JSON, never in prose unless the user asks, and never the value of an input written as `${secret:…}`. The test's `timeout_s` isn't the step's `config.timeout_s`, which comes back unchanged in `config_resolved`.

**Run one connector operation** (`execute_operation`, §10.10): an execution, not a read. Only when the user chooses it: ⚠️ its own card ("Really executes {connector} · {operation}") → Review card (render, then wait) → one call. Its `params` follow P21 with the Pivotly data or Pivotly ingest connector.

### Publish
1. `get_by_slug` and `get_publication`: show what the saved draft holds (draft `version`, the next publication number, Run As, triggers). A Pivotly data or ingest step in the draft holding `_expands` or `_parameters` → no Publish card: P21 (Safety).
2. ⚠️ Card for `publish` with the closed Workflow preview of the saved draft (P18), and P5's warning line when the draft has a default Run As → Review card (render, then wait).
3. `publish`. Verify with `get_publication`: `version` is the new publication number the `publish` answer gave, and `source_cfg_version` equals the draft's `version`. Report that. `RUN_AS_*` → P5 (error table). STOP; offer a run only as an option (P17).

### Run and follow (P8, P16, P17): only when the user chose to run
1. Before the first run, the Setup checklist. `get_publication` (none → offer Publish first). Gather `input` from the user (no credentials, no control keys); if a step reads `${trigger_data.<key>}` and no input gives it, say so (`${trigger_data}` is `{}` on a run without input, P16). A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data or ingest steps → no run card: P21 (Safety).
2. ⚠️ Card for `run` with each input key, `timeoutMs` ≤ 25000 (or `wait: "false"`) → Review card (render, then wait).
3. `run` once. `downstream call failed: portal_unreachable` after a long wait means the run started and goes on (P8, 2026-10-26/28): poll, never run again for the same request.
4. Poll `get_run` with `execution_id`: while `status` is `pending` (it stays so while executing, P8, 2026-11-17), one short line per poll ("3 of 5 steps logged"); growing `step_logs` mean running. If a step has already failed, draw the run view once mid-run (P19).
5. At `complete`, draw the run view once (P19), then explain (P7, P8, 2026-11-17): `success` doesn't mean every step succeeded (read each step's `result`); a step missing from `step_logs` never ran; a failed step's reason is `result_meta_data.error_message` (explain it with `references/connectors.md`).
   - **A failed Code Script step** (P22, dev 2026-11-26): the run ends `error`; the step has only `result_meta_data.error_message` and no output; steps gated on its success never ran. Explain it from the error rows of `references/connectors/code-script.md`. Never a retry. These failures are the script's own and fail the same way every time, so a retry can't help: the fix to the script (an `update`) or a higher `timeout_s` goes through build-workflow, then this skill's Update card; say why (P13, P22).
   - A run whose steps all succeeded but where a Code Script step wrote to stderr is called out: a test passes only without unexpected stderr (P19, the platform's spec).
   - After a test run the skill proposed (P17), the explanation may show an excerpt of at most 200 characters of the final step's output (`result_data.output`), with nothing that looks like a credential; every other output stays hidden (P19).
   - Never state how many attempts a retried step made: only the last attempt is recorded (P7, Cowork 2026-11-18).

### Show me that run (P19)
"show me that run", "how did the last run go", "why did my run fail": `list_runs` (newest first) → `get_run` → the run view → the explanation. Use `get_run_logs` only when `get_run` fails, and say the view then has no nesting and no never-ran rows. No write, no buttons.

### Run again (P8)
⚠️ Card for `retry_run` that names the publication that will run (the current one, not necessarily the one the original ran), says it re-sends the original input and that every step runs again → Review card (render, then wait). For a fresh run with new input, use Run and follow instead. Never for a Code Script step's own error. These failures are the script's own and fail the same way every time, so a retry can't help: the fix to the script (an `update`) or a higher `timeout_s` goes through build-workflow, then this skill's Update card; say why (P13, P22). A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data or ingest steps → no `retry_run` card: P21 (Safety).

### Cancel (P8)
⚠️ Card for `cancel_run` → Review card (render, then wait). Report it as "marked canceled", never "stopped": an executing run's writes and sends may continue, and its result can be overwritten when it ends (2026-11-17). It reliably stops only a run that never started. HTTP 200 with `status: 400` and `data.error` = already finished.

### Stop a long run
Only the stop switch built in beforehand (`references/run-control.md`); turning the workflow off doesn't stop a run. A run's deadline is 30 minutes after it is created (§10.1); what happens then is the engine's.

### Turn off or back on (P2)
`get_by_slug` → ⚠️ `update` card with `enabled: false` (or `true`) and the full required data → Review card (render, then wait) → `update`. Say: webhooks refuse new calls, `run` still works, the publication stays active, schedules keep firing (stop those as below). **Then stop there:** never bring up the delete unasked (Cowork, 2026-11-27): not as "the only way" to stop runs, not as a next step, not as an option. Asked how to stop runs altogether, answer from the facts: what the turn-off stops and what it doesn't; who can still start a run (anyone with `workflow.execute` (a run) or `workflow_execution.execute` (a retry) who can see the workflow; on a restricted workflow, the identity the run acts as, the publication's default Run As account, else the person starting it, also needs view and execute grants, §3.3, §3.4, §10.1); a schedule stops as below; the delete is permanent, and only on the user's own request (P1).

### Triggers and schedules (P2, P15)
- **Add or change a trigger:** authored by build-workflow through its change build (moved 2026-12-01), never its short change path; this skill saves it with an Update and its card, then offers Publish (verified webhook calls read the publication's triggers, §6.5.2).
- **Stop a schedule:** ⚠️ `update` with that schedule trigger's `enabled: false` → Review card (render, then wait) → save (`meta.scheduleSync` still lists it under `upserted`). No publish is needed (§6.5.3, §9.1): offer one, its own card, only when the user also wants the draft's other changes live. Confirm with `list_runs` after the next fire time (P2: verified live on dev 2026-10-28 with a publish after the save; the publish became optional on 2026-12-01, from the doc).
- A schedule-only workflow (every trigger a schedule) answers `run` by arming its schedules, not starting a run: say so on the run card (§10.1).

### Delete (permanent) (P1)
Only when the user asks to delete this workflow.
1. Read: `get_by_slug` (or `get`) and `get_publication`. Say what goes: the slug, the saved version, the active publication, its schedule and webhook triggers. If the user only wants it to stop, offer Turn off (P2) first.
2. ⚠️⚠️ First confirmation: the `delete` card, button "Delete permanently ↗" → Review card (render, then wait).
3. Second confirmation, in chat after the click: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels.
4. `delete` with `args.id` only, plus `confirm_irreversible: true` next to `operation`, on this one approved call only:
   ```json
   { "operation": "delete", "confirm_irreversible": true, "args": { "id": "<workflow id>" } }
   ```
   Report `data.slug` and that the slug can't be used again; schedules are disabled by the scheduler at their next due time (§6.5.3). A refusal naming `confirm_irreversible` means nothing was sent.

## Errors

| Error | Where | What to do |
|---|---|---|
| A refusal naming `confirm_irreversible` | `delete`, or any other call that carried it | Nothing was sent. `delete`: show the card and wait for a yes; never add the flag just to get past the refusal. Other calls: send them without it |
| `Duplicate step ID`, `references non-existent step`, `Circular dependency detected`, `Duplicate trigger ID` (400) | `create`, `update` | Fix the graph or ids (through build-workflow); validate again |
| `uses inline Pivotly credentials` | `create`, `update` | Remove `client_id` / `client_secret`; pick a connection (P9) |
| `invalid_input` with a `core-data.tool.md` T7 message at a `pd_data` / `pi_record_data` path, refused before any call | `create`, `update`, `validate_schema`, `test_step`, `execute_operation` | `workflow.tool.md` G12: a Pivotly data or ingest step's data holds `_expands` or a `_parameters` key. Explain it (P21, Safety); never retry with the key moved, renamed or hidden in a `${…}` expression; offer the change without it on a new card only when the user asks |
| `execution_limits…`, `run_as_id must be a uuid or null` | `create`, `update` | Fix the value (§6.6, §6.3) |
| `FA_NOT_PUBLISHED` (in the message, `error_code` `22023`) | `create`, `update` | Name the value. A code the user didn't send: a stored area was unpublished; offer to remove it, or `[]` (P3) |
| `ACL_MANAGE_GRANT_REQUIRED`, `42501` | `create`, `update` | Create unrestricted; restricting needs ACL manage (§6.1) |
| `23505` / `22023` slug exists | `create` | Pick another slug (check it with S1); a deleted workflow's slug never comes back |
| `22023` `Slug mismatch` | `update` | Send the current slug |
| `CFG_ITEM_LOCKED` (409) | `update`, `delete` | Locked by Configuration Transport: change it in its source and promote again. Only `area`, `enabled`, `full_path`, `parent_item_id`, `acl_required` still change (P4, §8.6), and only when the stored `cfg_data` comes back unchanged after the save's own changes (§8.6), so not when the update adds a canvas position. An update that itself changes `cfg_data`, `name` or `description` is refused for that change (§8.6): say so. **An update that changes nothing in `cfg_data`, `name` or `description` besides the tool's positions or `triggeredBy`** (for example one that changes only `enabled`, `full_path`, `parent_item_id`, `area` or `acl_required`), refused while `validate_schema`'s layout block listed positions or `triggeredBy` to add: the refusal comes from those additions, since adding positions is a change to `cfg_data` (§8.6, P23). In that case only, say once: "This workflow is locked by Configuration Transport. Saving it from here would also add canvas positions, which changes its definition, so the save was refused. Make the change where the workflow came from, or ask an admin to unlock it." Never retry, and never take the tool's values out to get round the lock: the tool adds them again |
| `RUN_AS_USERNAME_INVALID` / `RUN_AS_USERNAME_NOT_FOUND` / `RUN_AS_USERNAME_AMBIGUOUS`, other `RUN_AS_*` | `create`, `update`, `publish` | Say what it means; ask for the right username or blank; never retry with a guess (P5) |
| `NOT_FOUND` (404) | reads, `update`, `delete`, runs | Missing, or exists but you can't view it: say both (P4) |
| `WF_NOT_FOUND` | `publish` | As `NOT_FOUND` |
| `ACCESS_DENIED` or `You do not have the <code> permission.` (403) | any operation | Name the missing permission (P4); never retry |
| `NOT_PUBLISHED` (409; 422 inside HTTP 200 for schedule-only) | `run`, `retry_run` | Offer Publish (its own card) |
| `Concurrent execution limit reached` (429 inside HTTP 200) | `run` | 3 runs already waiting or running: wait, then offer again |
| `RECURSION_DEPTH_EXCEEDED`, `SELF_OR_CYCLIC_CALL` (422 inside HTTP 200) | `run` from a chain | Explain; don't retry |
| `Execution not found` / `… for this workflow` | run operations | Check the run id and slug |
| `downstream call failed: portal_unreachable` after a long wait | `run` | The run started and goes on: poll `get_run`; never run again for the same request (P8, 2026-10-26/28) |
| 503 / 504 / 502 | `test_step` | Step hook down or slow: sandbox run (P6) |
| `downstream call failed: portal_unreachable` after about 30 s | `test_step` | Say "the step test didn't answer in time; nothing was saved", and that a step that writes or sends may still have done so. Never send it again unasked: offer one new card (`timeout_s` 20 at most) or the sandbox run in `references/run-control.md` (P6, 2026-11-27) |
| `Operation not found`, `Connector not found` | catalog reads | Re-read `list_connectors` / `get_connector` |
| `connectionSlug is required not found`, engine text + ` not found` (404), 500 | `execute_operation` | Fix the slug or params; engine failures arrive as 404 (§10.10) |
| A step's `error_message` in `get_run` | runs | `references/connectors.md`; access, sign-in or connection → Setup checklist |
| A Code Script step's `error_message`: `<ExceptionName>: …`, `the script's 'result' is not JSON-serializable, …`, `the script ran longer than <n>s and was stopped` | runs | The script's own error (P22): explain it from `references/connectors/code-script.md`; never retry. These failures are the script's own and fail the same way every time, so a retry can't help: the fix to the script (an `update`) or a higher `timeout_s` goes through build-workflow, then this skill's Update card; say why (P13, P22). |

## User phrasing → call

| User says | Call |
|---|---|
| "show my workflows", "find the order workflow" | `list` (`search`) |
| "build me a workflow that…", "build a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build" | build-workflow: say in one line that it plans and checks the build, and hand over (P20); never Create |
| "create a workflow called X" with its steps given | build-workflow: say in one line that it plans and checks the new workflow as a whole build and that this skill's Create card then saves it, and hand over (P20); never Create here first |
| "add a step to workflow X", "change this step", "make it retry", "retry the step if it fails", "if it fails, email me", "use a switch", "just check it, don't run anything", "what fields does this step take?" | build-workflow: say in one line that it writes and checks the change (its short change path) and that this skill's Update card then saves it, and hand over (P20); "just check it" and "what fields does this step take?" end with build-workflow's report and no card; never build `cfg_data` here |
| "add a Python step to the workflow", "run this Python between the read and the write", "chain three Python steps and show each stage", "have the Python step read the key from an environment variable", "use the Pivotly API client in the step" | build-workflow: it owns how a Code Script step is built, and when a saved script fits instead (P20) |
| "reuse one helper module inside a script" | A saved script: manage-script and write-script (P22) |
| "put it in the Finance folder" | `area` with the code from `config-item_functional-area` `list_published` (P3) |
| "show me the workflow", "what does it look like" | Show me the workflow (P18): `get_by_slug`, preview, no write |
| "give me the preview as a file" | The filled `.html` file (P18, P19) |
| "test the load-orders step", "test the Python step" | Test a step: `test_step`, one card (P6, P17) |
| "retry the Python step", "set it to retry" (a Code Script step's own error) | build-workflow: no retry for a script's own error; it changes the script, or `timeout_s`, through this skill's Update card; never offer `retry_run` for it (P13, P22) |
| "publish it" | Publish (`publish`, closed preview) |
| "run it for order SO-1" | Run and follow: `run` with `input` `{ "order_id": "SO-1" }` (P16) |
| "run it as the integration account" | `default_run_as_username` (an `update`, then publish); `run` can't name an account (P5) |
| "run it as me" | Leave `default_run_as_username` blank: runs act as whoever starts them; never the user's username (P5) |
| "have this step write the records as user X", "skip the rules when the step saves" | Refuse (P21): no card and no call; the Pivotly Portal or an administrator; no workaround ("run it as the integration account" stays P5) |
| "show me that run", "how did the last run go", "why did my run fail" | `list_runs` → `get_run` → run view (P19) |
| "retry that run" | `retry_run`: runs the current publication; say so (P8). Not for a Code Script step's own error: fix the script instead (P13, P22) |
| "stop that run" | `cancel_run`: it only marks the run; work may continue (P8) |
| "turn the workflow off", "stop the webhook" | `update` with `enabled: false` (P2) |
| "stop the nightly schedule" | Schedule trigger `enabled: false` → `update`; no publish needed (P2) |
| "delete the workflow" | Delete (permanent): read, ⚠️⚠️ card, slug confirmation, `confirm_irreversible: true` (P1) |
| "clean up the test workflow" | Nothing is deleted unless the user asks to delete that workflow (P1); offer Turn off |
| "my workflow doesn't work", "access denied" | Setup checklist (P9), then `references/access-troubleshooting.md` |
| "is it live?" | `get_publication` vs `get_by_slug` `version` |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` or `"update"` |

## Pitfalls

- **Draft vs publication** (§1, §9): saving never changes what runs; runs, retries, webhooks and schedules execute the current publication. A webhook call that isn't signature-verified still reads `enabled`, triggers, `max_steps` and `execution_limits` from the draft (§6.5.2, §10.13).
- **Update replaces `cfg_data`** whole (§8.6); a missing trigger `id` gets a new uuid on every save, which re-creates its schedule (§6.5.1).
- **Positions come from the tool** (P23, `workflow.tool.md` G13): a `position` or `triggeredBy` left out of an update gets a new one, and the Portal draws that step elsewhere. Send every stored one back.
- **Save checks only structure** (§6.4): ids, `runAfter` keys, cycles, inline credentials, top-level steps only. Connectors, operations and fields fail only when the step runs.
- **Delete is permanent** (P1, §8.7): the workflow and its publication go; the slug can't be used again, by any item type.
- **`enabled: false` doesn't stop `run`**, retries or schedules (P2, §6.1), and that is no reason to bring up the delete (P2).
- **A run's `success` doesn't mean every step succeeded** (P7, 2026-11-17): with `continue`, or with a failure path even on `stop`, the run ends `success`; read each step's `result`.
- **A step missing from `step_logs` never ran**, even on `success` (P7, 2026-11-17).
- **Only the first start step runs:** a start step after it is skipped and isn't even recorded (P7, 2026-11-17).
- **A failing connector step** (P7, 2026-11-17): its "on failure" and "always" edges fire whatever its `onError`. `continue` goes on (steps gated "on success" after it are recorded `skipped`). `stop` with such an edge behaves like `continue`; without one the run ends `error` (its dependants aren't recorded, steps on other paths still run). `retry` retries `retries` times (default 2), about 2 s apart, then acts like `stop`, and only the last attempt is recorded, so never say how many attempts ran (Cowork, 2026-11-18).
- **An expression error in a `compose` step ends the run** with `error`, whatever its `onError` and edges; inside a loop body it fails that iteration only (P7, 2026-11-17). **`foreach`** (P7, 2026-11-17): a failing body doesn't stop the loop; every iteration runs, the loop reports `error`, and a step gated "on success" after it still runs.
- **Script parameters** for a script started from a Pivotly Script step are unverified: sent in `body` they didn't arrive (P7, 2026-10-26, not rechecked), and the platform's spec says `param_inputs`, not yet tried (2026-11-26); prefer a script that takes no parameters, and say parameters are unverified.
- **Data access is per system** (P7, 2026-10-26, not rechecked): `READ_ACCESS_DENIED` or "upsert requires insert and update access" usually means no grant on that `system`. An item still dated 2026-10-26 wasn't rechecked: recheck it before relying on it.
- **A Code Script step** (P22, dev 2026-11-26): a timeout keeps no log at all; its failures carry only `error_message`, with no error code and no retryable flag; its run records have `step_name: null` and `connector_type: "action"` (take the name and connector from the `snapshot`, P19). Its default timeout of 60 s is unverified (the platform's spec).
- **`get_run` shows `pending`** while a run executes (P8, 2026-11-17); the `run` answer's `running` is only a label (§10.1).
- **A long wait times out** (P8, 2026-10-26/28): the MCP call gets 30 s; a run with a longer `timeoutMs` keeps going after `portal_unreachable`.
- **A step test gets 30 s too** (P6, 2026-11-27): `timeout_s` 20 at most; `portal_unreachable` means "the step test didn't answer in time; nothing was saved".
- **`retry_run` runs the current publication** and re-sends the original input (P8, 2026-11-17); **a cancel only marks the run** (P8, 2026-11-17).
- **`list_runs`' `workflow_version`** is the published item version; `get_run`'s is the publication number (§10.2, §10.3).
- **Filtering `list` on `area`** answered 500, then 502 for a while (P3, 2026-10-29): list and group yourself.
- **Slug lengths** (§6.1): stored slugs may be up to 128 characters, but run routes take 1–100; the tool's create rule keeps new slugs within 100.
- *Moved 2026-12-01 to build-workflow:* setting `onError` removes `on_error` (P13); an id the Portal refuses still saves (P12); `http` `response` sends `${…}` in `body` unresolved (P7, 2026-10-26); a Code Script step's missing input arrives as `None` (P22, 2026-11-26). The run-time items above stay here as well, for the run view and step tests (the user's decision, 2026-12-05; P7, P13).
