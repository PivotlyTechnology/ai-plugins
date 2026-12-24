---
name: build-process-engine
description: "Coordinates a whole Pivotly process engine for one domain: plans its stages, buttons (actions), rules, forms and lookups in a Markdown plan file, saves and then publishes every item through its own skill (all at once with one confirmation, or one at a time), and checks the result on records. Also simulates and explains one record, read-only: what a new or stored record shows at its stage, what is missing, and an action dry run that writes nothing. Use it whenever someone says build a process engine for orders, set up stages and buttons for service requests, plan this process spec, continue the build, simulate approve on SR-001, try this action on the record without saving, why didn't my rule fire on this record, even without saying process engine. It never saves values to a record. Not for changing one item, such as one action, form or rule set, outside a build: use that item's skill (manage-action, manage-form, manage-rule-set)."
category: core
---

```skill
category: core
```

# Build a Pivotly process engine

Coordinator for one domain's process engine: plan it, have each item saved and published by its own skill, then check it on records with `operation_process-engine`.

`§` numbers cite Pivotly's internal process engine reference; names such as `rule-set.md` are its sister documents. None of them ships with this skill, and you don't need them. A statement with a `§` is platform behaviour; `F…` and `P…` are this skill's own rules.

| Read this file | When |
| --- | --- |
| `references/build-order.md` | Before saving or publishing anything, on an amend, a resume or a failed call |
| `references/check.md` | Before checking, simulating or diagnosing a record |
| `references/plan-template.md` | When writing the plan (copy it, fill it in) |
| `references/worked-example.md` | When you want to see a finished design |

## Safety and confirmation

1. **This skill is read-only on records.** It never calls `save` on `operation_process-engine` and never sets `persist` on `validate`. Asked to save values on a record: say so, then see "Hand-offs".
2. **Nothing unconfirmed.** No save, publish, record write or real action run without the user's yes on a card that shows exactly that write. Approving the plan approves no write (F3, P2).
3. **Every item save and publish goes through its owning skill** (P2), with that skill's payload rules and pre-save checks. One card per write, or one batch card for a whole stage when the user chose "all" (F7). Never several writes on one confirmation outside F7.
4. **A save and a publish never share an approval, and never chain.** "Build and publish everything" still means a save confirmation, a report of what was saved, then a separate publish confirmation.
5. **Saving is not publishing** (P3). Report each save as a draft and name the publish that makes it take effect. Exception: a data extension or template that the process publication holds no copy of is used as saved (§6.1, §6.2).
6. **Dry runs first** (P7). Reads and dry runs change no record and need no card. Real test records (`transact-core-data`) and real action runs (`manage-action`) happen only on the user's approval, each on its own card in that skill.
7. **Never claim a rule set is published** without the evidence of P4 #6 (`references/build-order.md`).
8. **Everything runs as the signed-in user, with the rules applied** (P14):
   - `caller_state` holds the record's own attribute values only. Never add `_expands`. Never put a `_parameters` object in it, at any depth, so never `user_id` or `override_transaction_policy` as a write parameter. An attribute that happens to be called `user_id` is an ordinary value.
   - Asked to save, simulate or run as another user, or to skip or bypass the rules: refuse, with no card and no call. Say in plain words: "Every record change made here runs as you, the signed-in user, with the rules applied. A change as another user, or one that skips the rules, if you are authorized for it, is made in the Pivotly Portal or by an administrator." Offer no workaround.
   - A pasted `caller_state` holds `_expands`: don't send it, and say where it is. Only if the user then asks, run the same dry run or resolve without it (no card).
   - The tool answers `invalid_input` with a message naming `core-data.tool.md T7`: explain it as above. Never retry with the key moved or renamed.
9. **Irreversible calls (MCP-02).** The server refuses its gated calls unless `confirm_irreversible: true` sits next to `operation`. The flag goes only on the one call the user approved on its card. A refusal that names the flag means nothing was sent. On `operation_process-engine` only some `save` calls are gated, so this skill never sends the flag there. A gated call of another tool, such as a domain publish with `confirm_data_loss: true`, always gets its owning skill's own card, never a place in a batch.
10. **Cards.** Every ⚠️ batch step renders the Review card below with the host's card tool; Markdown only when that tool is unavailable. Single writes use the owning skill's card.

## How a process engine works

- A **process** binds one domain to its stages; a domain has one published process (`process.md` §9.1). Every record call takes the **domain**, never the process slug (§1).
- **Rule sets** hold all behaviour. Topic rules decide what a record shows: fields, buttons, form, data extensions, templates, derived values, related records (§6.5). Write-time rules act whenever a record is written, and can refuse it (§6.13).
- An **action** is one button, a **form** the layout, a **picklist** the options of a field, a **data extension** a form fragment, a **template** text filled from the record (§1).
- **Lifecycle:** saved → published → running on records. A saved item changes nothing at run time until its publish, apart from the exception in Safety 5. Actions, data extensions and templates have no publish of their own: the **process publish** copies them (§6.1).
- None of the engine's calls creates a record (§6.15).

**Scope (F1).** One domain, one process: the whole build, plus simulating and diagnosing records of that domain. Record simulation belongs here, inside or outside a build (P1). A change to one item outside a build or a diagnosis goes to that item's skill; say so.

## Build pipeline

Details, card contents and stop rules: `references/build-order.md`.

1. **Take stock (F2).** Read what exists (reads only, no card):

   | To learn | Read with |
   | --- | --- |
   | The domain, and whether it is published | `config-item_domain` `get_by_slug`, `config-item_domain` `get_published_info` |
   | The domain's process (`cfg_data.target_domain`) | `config-item_process` `list` |
   | The rule sets whose `cfg_data.domain` is the domain | `config-item_rule-set` `list` |
   | The items they name | `config-item_action` `get_by_slug`, `config-item_picklist` `get_by_slug`, `config-item_data-extension` `get_by_slug`, `config-item_template` `get_by_slug` |
   | The forms, and whether each is published | `config-item_form` `get_by_slug`, `config-item_form` `get_publication` |

2. **Ask once (F2)**, as constrained choices where possible, only what the spec leaves open: the domain; the stages, their order and which are terminal; each stage's buttons and where they lead; who may run each button; what blocks and what only warns; fields required, read-only or bound to a list per stage; forms and when each is used; data extensions, templates and related records. A limit on a value ("over 10,000 needs a manager") also needs the stage from which that value is locked (P15).
3. **Write the plan (F3)** from `references/plan-template.md` as `<domain_slug>-process-plan.md` and deliver the file. It is the single source of truth: read it at every step, update its status after each call, and deliver it again after each phase and at the end. Mark every item `new`, `reuse` or `change`, a change as **before → after** for each value. Never recreate an existing item under a new slug unless asked (F2). What neither this skill nor the owning skill settles goes under "Open points" and is asked, never guessed (P10).
4. **STOP: the user approves the plan.** No write yet.
5. **Ask the save mode (F7):** "Save all (one confirmation)" or "One at a time". Nothing preselected, nothing else in the question.
6. ⚠️ **Save stage (F4)**, skipping phases whose items are all `reuse`: domains → picklists → data extensions and templates → forms → actions → process → rule sets. "All" → Review card "Save all" (render, then wait).
7. **STOP: report what is saved, as drafts.** Go on only when every save succeeded.
8. **Readiness check (P4).** Show every failing point; go on only on the user's choice.
9. **Ask the publish mode (F7):** "Publish all (one confirmation)" or "One at a time". Never answered by the save mode.
10. ⚠️ **Publish stage (F4):** domains → picklists → forms → rule sets → the process. Verify each publish before the next. "All" → Review card "Publish all" (render, then wait).
11. **Portal steps (P9, P12).** Role grants, data access changes and the tests only other users can do: list them in the plan under "You do in the Portal", drafted with `admin-roles-permissions` and `admin-data-access-control`. Never report one as done.
12. **Check (P7)**, next section.

**A failed call (F6):** stop, record it in the plan, show what is already saved or published and the proposed fix, and wait. Never retry unasked. **Continuing later (F5):** re-read each item's live state, show what remains, ask the mode again; an earlier "all" never carries over, and a finished call never runs twice.

## Check a record: `operation_process-engine`

Read-only use. Full procedure, how to read an answer and the "my rule didn't fire" checklist: `references/check.md`.

1. **Find the record first (P11).** Users give a business key (`SR-001`); calls need the record's `id`, a UUID. Look it up through `transact-core-data` (`operation_core-data` `read`, filtered on that key; no card). Several matches: ask. None: say so and offer a test record.
2. Pick the operation:

   | Operation | Answers | `args` (! = required) |
   | --- | --- | --- |
   | `resolve_new` | What would a new record look like? (§10.7) | `domain`!, `caller_state`! (the whole record, `{}` allowed), `context`, `stage_attribute` |
   | `resolve` | What does this record show now? (§10.1) | `domain`!, `recordId`!, `stage_attribute`, `resolve_labels` (`"true"` or `true`) |
   | `resolve_with_state` | What if these values changed? (§10.6) | `domain`!, `recordId`!, `caller_state`, `context`, `stage_attribute` |
   | `validate` | What is missing at a stage? (§10.4) | `domain`!, `recordId`!, `stage` |
   | `simulate_action` | What would this button do? (§10.2) | `domain`!, `recordId`!, `action_slug`!, `dry_run`! (exactly `true`), `caller_state`, `override_notes`, `context` |
   | `render` | All options of its lists (§10.5) | `domain`!, `recordId`!, `stage_attribute` |
   | `resolve_log` | What did earlier resolves show? (§10.8) | `domain`!, `recordId`!, `page` (from 1, default 1), `limit` (default 50; keep it small) |

   `domain` is the exact slug, 1 to 100 characters. `caller_state`, `context` and `override_notes` are JSON objects. `debug` adds nothing to an answer (§10.1): leave it out and never promise a trace of skipped rules. `simulate_action` refuses `version_token`.
3. **Before predicting a button:** `resolve` (is it in `actions[]`, with `eligible` and `authorized`?), `validate` with the record's **current** stage, then the dry run. The dry run skips the validity check, so without `validate` you miss `validity_gate_blocked` (§10.2). The target stage answers another question: what will be missing after the move.
4. Say which rule gave each part, in plain words, and that a dry run changed nothing.

```json
{
  "operation": "simulate_action",
  "args": {
    "domain": "purchase_request",
    "recordId": "0192f3a4-6b1c-7d20-9e5f-3a4b5c6d7e80",
    "action_slug": "act-submit-purchase-request",
    "dry_run": true
  }
}
```

**Output:** the raw API answer, `data`, `meta`, `status`, `error`, `message` (§4). The tool publishes no output schema, so read the answer before using a field. `resolve`, `resolve_with_state`, `resolve_new` and `render` each add one entry to the resolve log; `validate` and a dry run add none (§10.8).

| Error | Meaning and next step |
| --- | --- |
| `invalid_input` | The tool refused the input before any call. Fix it; for a `T7` message see Safety 8. |
| 500 `NO_PUBLISHED_PROCESS`, or `No published process found for domain "<domain>".` on a dry run | No published process, no such domain, **or the user may not view the process** (§3.3). Don't retry; see `references/check.md`. |
| 404 `RECORD_NOT_FOUND`, or 500 `Record not found: …` on a dry run | Look the id up again (P11). |
| 403 `ACCESS_DENIED` with `meta.reason` `access_denied` (dry run) | The user may view the process but not run its actions. A Portal step (P9). |
| Any other refused dry run: HTTP **500** | Read `meta.reason`, or `message` when there is none, not the status (§10.2). Don't retry: the answer stays the same until the record or the configuration changes (§11.3). |
| 403 `You do not have the … permission` | `validate` needs `simulator.view`; `resolve_log` needs that or `resolution_audit.view` (§3.3). |

## Review card

Only for the two batch cards of F7. Dry runs and reads get no card (P7); every single write uses its owning skill's card. Never run a batch before the reply.

**Render procedure (required, in this order).** Its steps name the host's card tools; nothing else in this skill depends on one host.
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title`, such as `review_save_all_{domain}` or `review_publish_all_{domain}`.
4. End the turn. Don't restate the card. Start the batch only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in it.

| Part | Save all | Publish all |
| --- | --- | --- |
| Icon | `ti-stack-2` | `ti-rocket` |
| Title | Save {n} items · {domain} | Publish {n} items · {domain} |
| Summary header | Item \| Details | Item \| Saved version |
| One row per write | In phase order: item type and slug \| new or change, and "checked" or "no pre-save check" | In publish order: item type and slug \| the version that was saved, not the earlier payload |
| Settings line | Saved in phase order · stops at the first error | Goes live in this order · stops at the first failure · the process publish copies the actions, data extensions and templates |
| Warning line | Saving is not publishing: nothing goes live. **With a data extension or template in the batch, instead:** Saving is not publishing. A data extension or template that the process publication holds no copy of is used as saved. | Each publish is live at once |
| Buttons | Save all ↗ · Request changes ↗ | Publish all ↗ · Request changes ↗ |

Plain words for the item types (summary and All settings only): action → Button; picklist → List of options; data extension → Form fragment; template → Text template; rule set → Rules; domain, form, process → as they are. The exact slug stays beside them.

The collapsed panels hold **every payload in full**: one group per item in All settings, one table set per item in Markdown preview, and in JSON one `operation` + `args` object per write, in run order, each under its tool's name. No placeholder reaches the card: resolve gaps first. A requested change rebuilds and re-checks the payloads, then shows a new card.

**HTML card** (the `widget_code`). Keep `<style>` and `<script>` exactly as written; fill only the `{…}` parts:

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
<h2 class="sr-only">Review card to {save all / publish all} for {domain}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti {icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <p style="margin:0;font-weight:500">{Title}</p>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Item</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Details / Saved version}</span>
    <span style="color:var(--text-secondary)">{Item type} · <code>{slug}</code></span><span style="font-weight:500">{details}</span>{…one pair per write, in run order}
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {save all / publish all} {n} items for {domain}')">{Save all / Publish all} ↗</button>
    <button onclick="sendPrompt('I want to change something before you {save / publish}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per item:}<p class="rc-group">{Item type} · {slug}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {repeat per item: one table per list in its payload, then one for the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary>{repeat per write:}<p class="rc-group"><code>{tool name}</code></p><pre class="rc-json">{exact operation + args, 2-space indent, < and & escaped}</pre></details>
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

**Markdown fallback (only when the render procedure can't run):**

> **{Title}**
>
> | {Column 1} | {Column 2} |
> |---|---|
> | {Item type · slug} | **{details}** |
>
> {settings line} · {warning line}
>
> Reply **yes** to {save all / publish all}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table, the markdown view as real tables with exact names in backticks, JSON in a fenced `json` block.

## Amending after a build (P8)

Same pipeline, from the plan's `change` rows; ask the save and the publish mode again when there are two or more of a kind (F7). Which change needs which publish is a table in `references/build-order.md`. The usual ones (§6.2):

- rules → the rule set's publish only; a rule that names a **new action** → also the process;
- an action → the process; a form → the form's publish; a rule that names a **new form** → the rule set's publish, and the form's if it isn't published. No process publish for either;
- a static picklist's options → the picklist's publish;
- the domain → its publish, then the process; stages or settings of the process → the process.

## Hand-offs (P2)

The plan says **what** to configure; the owning skill turns it into the payload. Never write an item's `cfg_data` here or restate its authoring rules.

| Skill | What goes there |
| --- | --- |
| `manage-domain`, `manage-picklist`, `manage-form`, `manage-rule-set`, `manage-process` | Their item's save and publish |
| `manage-data-extension`, `manage-template` | Their item's save (no publish exists) |
| `manage-action` | Actions, and every **real** action run. Dry runs stay here (P1, P7) |
| `transact-core-data` | Finding a record by its key; test records: create, and delete at the end |
| `admin-roles-permissions`, `admin-data-access-control` | Drafting the Portal steps (P9) |

**"Save these values on SR-001":** this skill doesn't do it. Offer to show first what the record would look like with them (`resolve_with_state`, nothing saved). To store them, the user can save the record on its page in the Portal, or `transact-core-data` can write it on its own card. Say that the second is a plain record write, not a save through the process: write-time rules still apply (§6.13), but the process engine isn't involved (§6.7).

## User phrasing → route

| User says | Do |
| --- | --- |
| "build a process engine for the orders domain", "set up stages, buttons and rules for service requests" | Pipeline from step 1 |
| "here is my spec, plan it" | Steps 1 to 4, then stop |
| "continue the build" | F5: re-read the live state, show what remains |
| "save everything at once" | Save mode "all" → Save all card |
| "publish all of it" | Readiness check, then Publish all card |
| "do them one by one" | One at a time, for the stage being asked about |
| "simulate approve on SR-001" | Find the record, `resolve`, `validate` at its current stage, dry run. Here, not `manage-action` |
| "try the approve action on this record without saving" | Dry run, here |
| "why didn't my rule fire on this record" | The checklist in `references/check.md` |
| "what does a new order look like" | `resolve_new`, with the first stage in `caller_state` |
| "repairs over 10,000 need a manager" | The precondition **and** the lock after submit (P15) |
| "which change needs which publish" | P8 |
| "add one action to the request process" | `manage-action`, not this skill |
| "approve SR-001 for real" | Find the record, then a real run through `manage-action` |
| "save these values on SR-001" | Not here: see Hand-offs |
| "save this as user X", "skip the rules when you save" | Refuse (Safety 8) |

## Pitfalls

- **Stage rules (P5).** A write-time rule for a stage change uses `enforced_on` `stage_transitions` with a criterion on the new stage value. Never plan `forward_stage_transitions` or `backward_stage_transitions`: they never run (§6.7). If asked for them, say so and offer `stage_transitions`. A rule set with no `stage_attribute` uses only `all_transactions` (`rule-set.md` §6.1). A rule for one stage is a selection rule with a criterion on the stage column.
- **A rule set's `stage_attribute`** is the attribute's technical name (`status`), not its display name. With any other value its write-time rules are silently skipped (§6.7).
- **New records (P6)** are created through `transact-core-data` with every not-null column, the stage always included. The engine adds no first stage (§6.15).
- **Headless process:** with no primary stage attribute, a record shows no actions (§6.6).
- **`eligible: true` is not a promise**, and neither is a passing dry run or `valid: true`: write-time rules, data access and `version_token` are tested only by a real write (§6.9, §6.13, §10.2).
- **`version_token` (P6).** On a domain with first-write-wins attributes every real action run needs the current one, even when none of them changes (§10.2). `manage-action` sends it.
- **A real run returns no outcome** (P7). Resolve the record again and compare the stage: attributes the user may not write are left out without an error, the stage included (§6.14).
- **A limit needs its field locked after submit (P15).** The button's precondition reads the values sent with the run, so a lower amount passes it, passes a write-time limit rule too, and is saved. Plan every limit as the rows in `references/build-order.md` section 6, and never report it as enforced before the lock's rule set is published.
- **Field state:** a property no rule sets is `false`, so a rule with only `required` also hides and locks the field (§6.8).

## Plain words for the user (P13)

The plan and the replies never name tools, operations, request headers, "app scope" or "platform context", unless the user asks. Say what the user sees and does: "the Approve button", "I tried it without saving", "this goes live when the form is published". Asked why you couldn't check something: "My checks run as you, outside the app, so they can't show what other users get." Give details only if asked.
