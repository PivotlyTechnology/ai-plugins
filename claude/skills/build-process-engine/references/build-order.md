# Build order, readiness check and amends

Read this before Phase 1 and at each phase boundary (F4). `§` numbers cite the Process Engine record runtime reference, not shipped with this skill. Item contracts belong to the item docs (`domain.md`, `picklist.md`, `data-extension.md`, `template.md`, `form.md`, `action.md`, `process.md`, `rule-set.md`) and their skills; nothing here restates them (P2).

## Intake and inventory (F2)

- **Ask once,** as constrained choices where possible, only what the spec leaves open: the domain; stages, their order and which are terminal; which buttons each stage offers and where each goes; who may run each button (claims); what blocks or only warns before a button runs; fields required, read-only or bound to a list per stage; forms and when each is used; data extensions, templates and related records.
- **Read what exists** (reads only, through the owning skills): the domain and whether it is published; the domain's process; the rule sets whose `cfg_data.domain` is the domain; the actions, forms, picklists, data extensions and templates they name; each form's publication.
- **Mark each item** `new`, `reuse` or `change`. A `change` row shows before → after for every value that changes. Never recreate an existing item under a new slug unless the user asks.

## The plan file (F3)

Write `<domain_slug>-process-plan.md` from `references/plan-template.md`, keeping its sections and tables, and deliver it with the host's file delivery. It is the single source of truth: its status column is updated after each call, and it is re-delivered at the end of each phase and of the run. The user approves it before Phase 1; that approval covers no write (P2). How each template section is filled:

| Template section | Filled from |
|---|---|
| 1. Use case | the intake answers: stages, order, terminal flag, buttons, what changes on screen (F2) |
| 2. Starting point | the inventory reads: each item's slug, state today and plan `reuse` / `change` / `new` (F2) |
| 3. Components | what each phase configures; every `change` row as before → after (F2); transition rules on `stage_transitions` (P5) |
| 4. Build order and status | one row per call of the phases below, status updated after each call (F3, F4) |
| 5. You do in the Portal | role grants and data access steps, unticked, never reported done (P9) |
| 6. Check script | the Check phase's steps and every test record created (P7) |
| 7. Open points | anything the docs and owning skills do not settle, never guessed (P10) |

`references/worked-example.md` shows these filled in for one domain.

## Phases (F4)

Each write is its own card in the owning skill (P2). Report each save as a draft and say which publish makes it take effect (P3). Skip a phase whose items are all `reuse`; never start a phase before the previous one is done.

| # | Items | Owning skill | Saved / published | Why this order |
|---|---|---|---|---|
| 1 | Domain and related domains | `manage-domain` | save, then publish | Process publish refuses an unpublished target domain; records are read from the domain's live storage; related-record rules read published domains (§1, §6.4) |
| 2 | Picklists | `manage-picklist` | save, then publish | Must be saved before the process publish (copy kept); options are read live (§1, §6.1) |
| 3 | Data extensions, templates | `manage-data-extension`, `manage-template` | save | Saved before the process publish; the publication keeps a copy, with a live fallback (§1, §6.1) |
| 4 | Forms | `manage-form` | save, then publish | Process publish refuses a rule set naming a form with no publication; resolve reads the live form publication (§1, §6.1, §6.4) |
| 5 | Actions | `manage-action` | save | The process publication keeps a copy of each action; an action missing from it is skipped silently (§1, §6.1) |
| 6 | Process | `manage-process` | save | Stage attributes, stages, related domains, settings, record source (`process.md`) |
| 7 | Rule sets | `manage-rule-set` | save, then publish each | Publish checks the **saved** rule sets' references; the runtime reads the **published** ones (§6.4, §6.1). Transition rules use `stage_transitions` (P5) |
| 8 | Readiness check | this skill | — | P4 below |
| 9 | Process publish | `manage-process` | ⚠️ publish, its own card, after P4 and the user's choice | Takes the copies of actions, picklist settings, data extensions, templates and attribute types (§6.1, §6.4, `process.md` §9.1) |
| 10 | Portal steps | `manage-roles-permissions`, `manage-data-access-control` | drafts only | Claims and data access are Portal-only; never reported done (P9) |
| 11 | Check | this skill | — | `references/check.md` (P7) |

No `save` with `operation_process-engine` before Phase 9: without a process publication it writes the values, then fails (P6, §1, §10.3).

A process publish replaces the domain's previous publication and increments `version` (§6.2). A publish that reports only warnings still publishes (§6.4): show the warnings.

## Readiness check before the process publish (P4)

Run every point; show each failing item; publish only after the user's choice (§6.4, `process.md` §9.1).

1. The domain is published.
2. Every form a `form_selection` rule names has a publication.
3. Every action, picklist, data extension and template a **saved** rule set names exists.
4. `action_key` is unique across the actions the rule sets name.
5. Every stage-specific rule set's `stage_attribute` equals the `attribute` (the column) of a stage attribute the process declares (§6.5).
6. Every rule set of the domain is published. Before the process is published the tools cannot tell: count it published only when its publish succeeded in this run; otherwise ask. Once the process is published (a diagnosis, a resume, an amend), a resolve gives evidence: a rule set listed in `transaction_policy.policy_trace.rule_sets`, or one whose rule slug appears in a `_matched_rule`, is published (§6.6). Without one of these, ask; never claim a rule set is published.
7. No other process holds the domain: process publish refuses a domain that already has a published process under another slug (§6.4); the intake's read of the domain's process (F2) shows it.

## Resume (F5) and errors (F6)

- **Resume.** After an interruption, a compaction or a stop on an error, re-read each plan item's live state through its owning skill's reads, mark what is saved or published, show what remains and continue. Never run a finished call again. A rule set counts as published only with P4 #6's evidence (once the process is published, `policy_trace.rule_sets` or a `_matched_rule`); otherwise ask.
- **Errors.** Follow the owning skill's error handling, record the failure in the plan, show every item already saved or published and the proposed fix, and wait. Never retry unasked.

## Amending after a build (P8, §6.2)

| You change | Publish that makes it take effect | Until then |
|---|---|---|
| A rule set's rules | the rule set (`manage-rule-set`) | the previous publication's rules |
| Rules that name a new action, picklist, data extension or template | the rule set **and** a process republish | a new action is silently absent |
| An action | a process republish (saving or publishing the action alone does not refresh the copy) | the action as last published with the process |
| A form | the form (`manage-form`) | the previous form; the Simulator bundle keeps the old copy until a process republish |
| A picklist's options | the picklist's own save or publish | — |
| A picklist's source settings, or a referenced data extension or template | a process republish | the copy from the last process publish |
| A domain | the domain publish, then a process republish | new columns appear in `record` at once; `attribute_types` stays old |
| The process | a process republish (`process.md` §9.1) | the previous publication |

Each publish is its own card in its owning skill (P2); after it, re-run the relevant check (P7).
