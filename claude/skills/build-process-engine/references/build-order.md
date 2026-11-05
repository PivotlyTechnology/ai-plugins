# Build order, readiness check and amends

Read this before Phase 1, before each stage's mode question (F7) and at each phase boundary (F4). `§` numbers cite the Process Engine record runtime reference, not shipped with this skill. Item contracts belong to the item docs (`domain.md`, `picklist.md`, `data-extension.md`, `template.md`, `form.md`, `action.md`, `process.md`, `rule-set.md`) and their skills; nothing here restates them (P2).

## Intake and inventory (F2)

- **Ask once,** as constrained choices where possible, only what the spec leaves open: the domain; stages, their order and which are terminal; which buttons each stage offers and where each goes; who may run each button (claims); what blocks or only warns before a button runs; fields required, read-only or bound to a list per stage; forms and when each is used; data extensions, templates and related records.
- **Read what exists** (reads only, through the owning skills): the domain and whether it is published; the domain's process; the rule sets whose `cfg_data.domain` is the domain; the actions, forms, picklists, data extensions and templates they name; each form's publication.
- **Mark each item** `new`, `reuse` or `change`. A `change` row shows before → after for every value that changes. Never recreate an existing item under a new slug unless the user asks.

## The plan file (F3)

Write `<domain_slug>-process-plan.md` from `references/plan-template.md`, keeping its sections and tables, and deliver it with the host's file delivery. It is the single source of truth: its status column is updated after each call, and it is re-delivered at the end of each phase and of the run. The user approves it before Phase 1; that approval covers no write (P2), and the save mode question (F7) follows it. How each template section is filled:

| Template section | Filled from |
|---|---|
| 1. Use case | the intake answers: stages, order, terminal flag, buttons, what changes on screen (F2) |
| 2. Starting point | the inventory reads: each item's slug, state today and plan `reuse` / `change` / `new` (F2) |
| 3. Components | what each phase configures; every `change` row as before → after (F2); transition rules on `stage_transitions` (P5) |
| 4. Build order and status | one row per call of the phases below, status updated after each call (F3, F4) |
| 5. You do in the Portal | role grants and data access steps drafted by `manage-roles-permissions` / `manage-data-access-control` (P9), and the Portal tests below (P12); all unticked, never reported done |
| 6. Check script | the Check phase's steps and every test record created (P7) |
| 7. Open points | only gaps the docs and owning skills do not settle, never guessed (P10); a check the skill can't make is a Portal test, not an open point (P12) |

`references/worked-example.md` shows these filled in for one domain. Plan text uses plain words: no tool, operation or header names, no "app scope" or "platform context" (P13).

### Portal tests (P12)

This skill's record calls run as the connected user and without an app (§3.1, §3.2), so they can't show what another user, or the same user inside an app, gets: an action's `authorized` flag and claims, a permission refusal, or data access on a write. Every such check in the plan (e.g. "only managers can Close") becomes an unticked test under "You do in the Portal", in plain words:

- who signs in;
- the Process Engine Simulator's **App Slug** to set (the app the users work in);
- which record or stage to open;
- what they should see (the button available or not; **Simulate** passing, or refused).

Example: "☐ Confirm only managers can Close: in the Process Engine Simulator (App Slug = your app), open a resolved request as a manager (Close available) and as a non-manager (Close not available)."

The skill's own `authorized` result is never reported as what users will see, and these tests are never reported as done. A real run can fail with `persist_failed` for a user whose data access comes only from an app-scoped role (§10.2, §14 #16), so a claim test uses the button and **Simulate**, not a real run.

## Two stages, phases in order (F4)

Saves never depend on another item being published: each item's save checks only its own `cfg_data` (§6.4), and functional-area codes, which must already be published, are outside the build. So **every save comes before every publish**. Report each save as a draft and say which publish makes it take effect (P3). Skip a phase whose items are all `reuse`; never start a phase before the previous one is done, and never start the Publish stage before every save has succeeded.

**Save stage** (confirmation per F7's save mode)

| # | Items | Owning skill | Why it matters later |
|---|---|---|---|
| 1 | Domain and related domains | `manage-domain` | Process publish refuses an unpublished target domain; records are read from the domain's live storage; related-record rules read published domains (§1, §6.4) |
| 2 | Picklists | `manage-picklist` | The process publication copies the definition of a picklist a `field_rules` output names; static values follow the picklist's own publish, dynamic sources are queried live (§1.3, §6.1, §6.4) |
| 3 | Data extensions, templates | `manage-data-extension`, `manage-template` | No publish of their own: the process publication keeps a copy, with a live fallback (§1, §6.1) |
| 4 | Forms | `manage-form` | Process publish refuses a rule set naming a form with no publication; resolve reads the live form publication (§1, §6.1, §6.4) |
| 5 | Actions | `manage-action` | No publish of their own: the process publication keeps a copy; an action missing from it is skipped silently (§1, §6.1) |
| 6 | Process | `manage-process` | Stage attributes, stages, related domains, settings, record source (`process.md`) |
| 7 | Rule sets | `manage-rule-set` | Process publish checks the **saved** rule sets' references; the runtime reads the **published** ones (§6.4, §6.1). Transition rules use `stage_transitions` (P5) |

**Publish stage** (starts only once every save has succeeded; confirmation per F7's publish mode)

| # | Step | Owning skill | Notes |
|---|---|---|---|
| 8 | Readiness check | this skill | P4 below; shown before the publish mode question |
| 9 | Publishes, in this order: domains → picklists → forms → rule sets → the process | `manage-domain`, `manage-picklist`, `manage-form`, `manage-rule-set`, `manage-process` | Verify each publish as its owning skill says before the next (a publication record or read; `data.failed` for the process). The process publish copies actions, picklist settings, data extensions, templates and attribute types (§6.1, §6.4, `process.md` §9.1). Never publish the process when an earlier publish failed or P4 still fails |

**After**

| # | Step | Owning skill | Notes |
|---|---|---|---|
| 10 | Portal steps | `manage-roles-permissions`, `manage-data-access-control` | Claims and data access are Portal-only; drafted, never reported done (P9) |
| 11 | Check | this skill | `references/check.md` (P7) |

No `save` with `operation_process-engine` before the process publish has succeeded (the end of Phase 9): without a process publication it writes the values, then fails (P6, §1, §10.3).

A process publish replaces the domain's previous publication and increments `version` (§6.4). A publish that reports only warnings still publishes (§6.4): show the warnings.

## Save all, publish all, or one at a time (F7)

- **Two separate decisions.** Ask the **save mode** once, after the plan is approved and before Phase 1: "Save all (one confirmation)" or "One at a time". Ask the **publish mode** once, after every save has succeeded and the readiness check is shown: "Publish all (one confirmation)" or "One at a time". Each is its own constrained-choice question: never combined with the other, never preselected, never answered by the plan approval. A save-all confirmation never covers a publish. A stage with a single write skips the question and uses that write's own card.
- **One at a time:** each write gets its owning skill's own card (P2).
- **Save all:**
  1. For every save of the stage, build the payload with the owning skill's rules and run its pre-save check (`validate_schema` where its tool has one). Fix mechanical issues; ask about anything that changes a value the user gave, before the card. Resolve every gap first: no placeholder reaches the card.
  2. ⚠️ Show one **Save all** card (layout in `SKILL.md`, "Review card") → render, then wait. A requested change rebuilds and re-checks the payloads and shows a new card.
  3. On yes: run the saves in phase order. The owning skills' payload rules and pre-save checks apply; their own cards are not shown, because this card is the confirmation. Read each result as the owning skill says and update the plan after each call.
- **Publish all:**
  1. Run P4 first. An item the Publish stage itself will publish earlier (the domain, the forms, the rule sets) counts as scheduled, not as published.
  2. ⚠️ Show one **Publish all** card, summarizing what was saved (slug and version), not the earlier payloads → render, then wait.
  3. On yes: publish in Phase 9's order, verifying each before the next. Never publish the process when an earlier publish failed or P4 still fails. Report what is live at the end.
- **On an error in an "all" run:** stop at once; nothing after the failed call runs. Show the error, every item already saved or published, and the proposed fix (F6). Once it is fixed, ask "Continue all" (a new card for the remaining writes) or "One at a time". Never retry unasked.
- **Amends and resumes** (P8, F5) offer the same choice for their saves and their publishes when there are two or more of the kind.

## Readiness check before the process publish (P4)

Run every point at the start of the Publish stage (Phase 8), and again for points 1, 2 and 6 right before the process publish; show each failing item; publish only after the user's choice (§6.4, `process.md` §9.1).

1. The domain is published.
2. Every form a `form_selection` rule names has a publication.
3. Every action, picklist, data extension and template a **saved** rule set names exists.
4. `action_key` is unique across the actions the rule sets name.
5. Every stage-specific rule set's `stage_attribute` equals the `attribute` (the column) of a stage attribute the process declares (§6.5).
6. Every rule set of the domain is published. Before the process is published the tools cannot tell: count it published only when its publish succeeded in this run; otherwise ask. Once the process is published (a diagnosis, a resume, an amend), a resolve gives evidence: a rule set listed in `transaction_policy.policy_trace.rule_sets`, or one whose rule slug appears in a `_matched_rule`, is published (§6.6). Without one of these, ask; never claim a rule set is published.
7. No other process holds the domain: process publish refuses a domain that already has a published process under another slug (§6.4); the intake's read of the domain's process (F2) shows it.

## Resume (F5) and errors (F6)

- **Resume.** After an interruption, a compaction or a stop on an error, re-read each plan item's live state through its owning skill's reads, mark what is saved or published, show what remains and continue. Never run a finished call again. Ask the mode (F7) again for what remains: an earlier "all" confirmation never carries over to a resumed run. A rule set counts as published only with P4 #6's evidence (once the process is published, `policy_trace.rule_sets` or a `_matched_rule`); otherwise ask.
- **Errors.** Follow the owning skill's error handling, record the failure in the plan, show every item already saved or published and the proposed fix, and wait. Never retry unasked.

## Amending after a build (P8, §6.2)

| You change | Publish that makes it take effect | Until then |
|---|---|---|
| A rule set's rules | the rule set (`manage-rule-set`) | the previous publication's rules |
| Rules that name a new action | the rule set **and** a process republish | the action is silently absent; running it is refused with `action_no_longer_valid` (§14 #13) |
| Rules that name a new picklist, data extension or template | the rule set only | the item is used from its latest saved version once the rule set is published, until a process publish copies it (§6.2) |
| An action | a process republish (saving or publishing the action alone does not refresh the copy) | the action as last published with the process |
| A form | the form (`manage-form`) | the previous form; the Simulator bundle keeps the old copy until a process republish |
| A picklist's options | the picklist's own save or publish | — |
| A picklist's source settings, or a referenced data extension or template | a process republish | the copy from the last process publish |
| A domain | the domain publish, then a process republish | new columns appear in `record` at once; `attribute_types` stays old |
| The process | a process republish (`process.md` §9.1) | the previous publication |

With two or more saves or publishes, offer F7's choice for each kind; otherwise each write is its own card in its owning skill (P2). After the publishes, re-run the relevant check (P7).
