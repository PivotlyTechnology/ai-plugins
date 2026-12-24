# Build order: save, publish, amend

How the Save stage and the Publish stage run, how "all" and "one at a time" differ, what is checked before the process goes live, and which change needs which publish. `§` cites the internal process engine reference (not shipped), `F` and `P` are the skill's own rules.

## 1. The two stages (F4)

Saves never depend on another item being published: each save checks only that item's own content, and no save checks that an item it names exists (§6.3). So every save comes first, every publish after. Functional-area codes must already be published; they are outside the build.

**Save stage**

| Phase | Items | Owning skill | Why here |
| --- | --- | --- | --- |
| 1 | Domains | `manage-domain` | Forms, rules and actions name its attributes |
| 2 | Picklists | `manage-picklist` | Forms and rules bind them |
| 3 | Data extensions and templates | `manage-data-extension`, `manage-template` | Forms and rules name them |
| 4 | Forms | `manage-form` | Rules choose them |
| 5 | Actions | `manage-action` | Rules offer them |
| 6 | Process | `manage-process` | Declares the stage attributes the rule sets point to |
| 7 | Rule sets | `manage-rule-set` | Name all of the above |

**Publish stage**

| Phase | What | Owning skill | Why here (§6.1, §6.3) |
| --- | --- | --- | --- |
| 8 | Readiness check (P4) | this skill | A refused process publish can also remove the live one |
| 9a | Publish the domains | `manage-domain` | The process publish refuses an unpublished domain |
| 9b | Publish the picklists | `manage-picklist` | Options come from the picklist's own publication |
| 9c | Publish the forms | `manage-form` | The process publish refuses a rule that names an unpublished form |
| 9d | Publish the rule sets | `manage-rule-set` | The engine reads their current publications at every call |
| 9e | Publish the process | `manage-process` | Last: it copies the actions, data extensions, templates, picklists and forms that the **saved** rules name |

**After:** 10. Portal steps for the user (section 5). 11. Check (`check.md`).

- Skip a phase whose items are all `reuse`.
- Never start a phase before the previous one is done, and never start the Publish stage before every save has succeeded.
- Actions, data extensions and templates have no publish of their own. Say so in the plan instead of leaving their publish row open.
- A saved data extension or template is used at once when the process publication holds no copy of it. And an action's required-field check always reads the **saved** data extension, copy or not (§6.1). Say both before saving a change to one that is in use.

## 2. The two mode questions (F7)

| Question | When | Choices |
| --- | --- | --- |
| Save mode | Once, after the plan is approved, before phase 1 | "Save all (one confirmation)" · "One at a time" |
| Publish mode | Once, after every save succeeded and the readiness check is shown | "Publish all (one confirmation)" · "One at a time" |

Each is its own constrained-choice question: never combined, never preselected, never answered by the plan approval or by the other mode. A save-all confirmation never covers a publish. A stage with a single write skips the question and uses that write's own card.

**One at a time:** each write gets its owning skill's own card (P2).

**Save all**

1. For every save of the stage, build the payload with the owning skill's rules and run its pre-save checks: `validate_schema` where the live tool lists it, and whatever else that skill requires before its card. Today the tools of all eight item types list `validate_schema`; if one doesn't on this server, its row says "no pre-save check".
2. Fix mechanical issues yourself. Ask before any fix that changes a value the user gave. Resolve every gap: no placeholder reaches the card.
3. ⚠️ Show the **Save all** card → Review card (render, then wait). A requested change rebuilds and re-checks, then shows a new card.
4. On yes: run the saves in phase order. The owning skills' own cards are not shown, because this card is the confirmation. Read each result as the owning skill says, and update the plan after each call.
5. STOP: report every item as a saved draft, then section 3.

**Publish all**

1. Run the readiness check (section 3). The domain, forms and rule sets that this stage publishes earlier count as **scheduled**, not as published.
2. ⚠️ Show the **Publish all** card → Review card (render, then wait). It shows the saved versions.
3. On yes: publish in order. After each publish, verify it the way its owning skill says (a publication record, a publication read, `data.failed` for the process) before the next one.
4. Right before the process publish, run points 1, 2 and 6 of the readiness check again. Never publish the process when an earlier publish failed or a point still fails.
5. Report what is live.

A process publish that is refused answers HTTP 200 with `data.failed: true` (§6.3). It is not a success.

**A write that needs `confirm_irreversible`** (for example a domain publish that would drop data, sent with `confirm_data_loss: true`) is never part of a batch. If one turns up, the batch stops there and that write goes to its owning skill's own card (MCP-02).

**An error in an "all" run:** stop at once; nothing after the failed call runs. Follow the owning skill's error handling, record the failure in the plan, show the error, every item already saved or published, and the proposed fix, and wait (F6). Once it is fixed, ask: "Continue all" (a new card for the remaining writes) or "One at a time". Never retry unasked.

**Resume (F5).** After an interruption, a compaction or a stop: re-read each plan item's live state through its owning skill's reads, mark what is saved or published, show what remains, and ask the mode again for the rest. An earlier "all" never carries over. Never run a finished call again.

**Amends and resumes** offer the same choice when there are two or more writes of the kind.

## 3. Readiness check before the process publish (P4)

| # | Check | How to see it |
| --- | --- | --- |
| 1 | The domain is published | `config-item_domain` `get_published_info` |
| 2 | Every form a `form_selection` rule names has a publication | `config-item_form` `get_publication` |
| 3 | Every action, picklist, data extension and template a saved rule set names exists | Their `get_by_slug` |
| 4 | `action_key` is unique across the actions the rule sets name | The saved actions |
| 5 | Every stage-specific rule set's `stage_attribute` equals the `attribute` (the column) of a stage attribute the process declares (§6.7) | The saved rule sets and process. A mismatch gives no error at run time: the rule set is left out of every write |
| 6 | Every rule set of the domain is published | The evidence below |
| 7 | No other process holds the domain: the publish is refused when another process is published for it (§6.3) | The domain's process, read during intake |
| 8 | Every limit on a value has its lock, and its button saves the values sent with it (P15, section 6) | The saved rule sets and actions |

Show every failing point, and publish only after the user's choice.

**Evidence for point 6.** Never say a rule set is published without one of these:

- its publish succeeded in this run;
- the process is already published, and a resolve lists the rule set in `transaction_policy.policy_trace.rule_sets` (§6.13), or shows one of its rule slugs in a `_matched_rule`.

No evidence → ask the user. A rule-set read also returns `published_area`, `null` when there is no current publication: then it isn't published. Any other value is worth showing when you ask, but it doesn't replace the evidence. A published rule set whose `stage_attribute` the process doesn't declare is missing from the list too: check point 5 first.

**What no save and no publish catches (§6.3):** a rule whose criteria or fields name an attribute the domain doesn't have, unless it is a plain topic rule without `outputs`, `operations` and `enforced_on`, which the process publish does check; a record source whose data view isn't published; a modal or custom action that also has a target stage, derived writes or tasks, which are ignored at run time. Compare the plan with the domain yourself.

## 4. Which change needs which publish (P8, §6.2)

| Changed | Publish | Until then |
| --- | --- | --- |
| A rule set's rules | The rule set | The previous rules apply |
| A rule set that starts naming a **new action** | The rule set **and** the process | The button is silently absent |
| A rule set that starts naming a new **data extension or template** | The rule set | The saved item is read until a process publish copies it |
| A rule set that starts naming a new **picklist** | The rule set, and the picklist when it isn't published | A picklist that is only saved isn't used |
| A rule set that starts naming a new **form** | The rule set, and the form when it isn't published. No process publish | `form_slug` is set and `form` is `null` while the form is unpublished |
| An action | The process | The old button: target stage, claims, preconditions, derived writes, tasks |
| A form | The form only | The previous layout. Only `rendering.form` of `render`, which has no layout, keeps the process's copy until the process is published again (§10.5) |
| A static picklist's options | The picklist | The previous options |
| A picklist's source type or attributes | The picklist, **and** the process when it holds a copy; the order doesn't matter | With a copy, one publish alone gives a mix of old and new |
| A data extension or template | The process when it holds a copy; nothing when it doesn't | The copied version |
| The domain | The domain, then the process | A new attribute is in the record after the first, its type after the second |
| The process: stages, stage attributes, settings, record source | The process | The previous process |
| A data view | The data view; also the process when it is the record source | The previous query |

**Does the process hold a copy?** Only of what a **saved** rule named at the last process publish; `component_manifest` of any resolve lists the slugs (§6.1, §6.6). A picklist is copied only when the rule names it with the flat key `picklist_slug`; one named as `picklist.slug` is not, and the engine reads its own publication.

## 5. What goes where in the plan

- **"You do in the Portal"** holds two things, as unticked boxes, never reported as done:
  - role grants (a claim for a role) and data access changes, drafted with `admin-roles-permissions` and `admin-data-access-control` (P9);
  - the tests only other users can do, in plain words (P12, `check.md` section 8).
- **"Open points"** holds only gaps that neither this skill nor the owning skill settles (P10). Ask about them; never invent a value or a shape. A check you can't make yourself is a Portal test, not an open point.
- **The plan is written for the user** (P13): in "Check call", say what is tried ("tried Submit without saving"), not a tool or operation name.

## 6. Limits on a value (P15)

"Over 10,000 needs a manager", "can't approve above the budget". A button's precondition reads the record with the caller's unsaved values laid over it, so a caller can send a lower amount: it passes the precondition, passes a write-time limit rule (which reads the record as it will be saved), and is stored. Plan these rows together:

| Plan row | What | Owning skill |
| --- | --- | --- |
| Action | The limit as a `block` precondition, the claim for whoever may go over it, and `persist_record` `true` (the default): with `false` the changed value is never written, so the lock never sees it | `manage-action` |
| Rule set: **the lock** | A write-time rule (`outputs`) for updates, on all transactions, that refuses any change to every field the limit reads. It applies when the stage **before** the write (operand `transition`, attribute `old_value`) isn't one where the field may be edited, **or** the stage **after** it is neither one of those nor one that Submit leads to. `manage-action`, "Lock rule for a limit", has the full rule | `manage-rule-set` |
| Rule set: the limit | The same limit as a write-time rule on the stage change, only when nobody may pass it at that change: it can't tell a manager from anyone else. It also stops a direct record write that sets the stage | `manage-rule-set` |

- With a manager's button and so no write-time limit rule, tell the user what stays open and note it in the plan: anyone who may edit the domain's records can still set the stage with a direct record write, without the button or its claim. Only fewer write grants on the domain close that (`admin-data-access-control`).
- Locking the field on screen only (topic `field_rules`), or with `warn` or `report`, doesn't stop the write.
- Tell the user what it costs: to correct the value after submit, the record is sent back first. No derived write may change a locked field.
- The user doesn't want the lock: say plainly that the limit can be bypassed, and note it in the plan.
- An existing limit without a lock is a `change` row, not `reuse`.
