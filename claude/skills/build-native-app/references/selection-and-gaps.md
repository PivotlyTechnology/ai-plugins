# Selection and gaps (Steps 2 and 3)

## Capability selection

Step 2 maps every need of the app onto a config item before any design document is written (F9):

| The app needs | Use | Never |
|---|---|---|
| Aggregations, groupings, counts, charts | a published data view (author one if none fits) | computed in app code |
| A constrained choice (dropdown, status, category) | a picklist | a hardcoded list or `SELECT DISTINCT` |
| New entities or stored fields | a domain | app state |
| Search over records | server-side search (`like` with `*` / `?` wildcards) | filtering a whole domain in the browser (F20) |

**The exceptions path.** A trivial exception is allowed only when it is written under TD § Exceptions (F9), and the code that relies on it carries the marker F20 names (`// pivotly-datalayer-exception:`, `// pivotly-eager-load-exception:` or `// pivotly-ui-exception:`). A real waiver looks like a subtotal over the lines one page already shows. Filtering a small static set in the browser needs none: only small static sets filter in the browser (F20).

In index.html mode this step does not apply: the file is fixed, so F9 is neither applied nor waived; what the file calls is checked at Step 3 (F21).

## Reading published state

Step 3 reads, through each item's `manage-*` skill (F2), the authored item and its published state, with complete, unpaginated lists (F7, K-11):

| Item | What is read | Usable when |
|---|---|---|
| Domain, data view, picklist | definition and publication | published |
| Script | code and publication | see the blank-script class in "Classification and Phase-0 actions" below |
| Report | both reports of each pair, the preview (`html` output) and the download (`pdf` output), and the scripts, domains and data views their sources run (F30) | published |
| Workflow | definition and `get_publication` | published: the run uses the published version (§10.13, F7) |
| Prompt | definition | once it exists: it has no publication step (§10.1, F7) |

**Items no skill owns.** Processes (behind `pe_action`) and file sets cannot be read here (F2). List each with the state it needs (a published process on the record's domain that offers the action, §10.20; an existing file set) and ask the user to confirm it. Confirmed → `[existing]`, recorded in LLD-1 §6 (in index.html mode, in the intake record, F26); until then `[to-confirm]` (F8); a missing one is authored by the user outside this skill, which never authors or publishes it (F2, F7). Saving, publishing and resolving a page check none of them (`app-page.md` §6.4, §6.5, §9.1, §10.1), so a wrong one fails only when the app calls it (F7).

**A disabled item is ignored.** Only active config items count (F7, D-78). An item of any type that is disabled (`enabled: false`, as a soft delete leaves it):
- is never a reuse candidate and never `[existing]`;
- is never re-enabled here;
- still holds its slug (P16), so an item the app needs is new, under another slug;
- in index.html mode, a call the file makes to it is flagged (F26), never fixed here.

## Classification and Phase-0 actions

Gap analysis classifies each item the app uses as published-usable, exists-but-unpublished or missing, and
marks the gaps `[to-author]` (F7). Each class's Phase-0 action is the one F14 lists (D-13):

| Class | Mark | Phase-0 action (F14) |
|---|---|---|
| Published-usable and user-confirmed | `[existing]` | nothing: it only satisfies dependencies (the app's Functional Area code aside, F42) |
| Exists but unpublished, otherwise usable (unpublished counts as missing, F7) | `[to-author]` | publish only |
| Chosen to extend at reuse matching (F8) | `[to-author]` | update, then publish |
| Missing (or chosen as new, F8) | `[to-author]` | create, then publish |
| A script that is blank, published or not | `[to-author]` | update (give it its code), then publish |

**The blank-script class.** A script is usable only when it is published and not blank: §10.10 runs only the published script and answers 404 `Script not published not found` when there is no active publication, the script is disabled or deleted, or its published text is blank (F7). So a blank script is in this class whether or not it is published: an unpublished blank script is here, never in "publish only". In index.html mode it is offered as a fix like an unpublished item: code the user supplies (never invented), then the publish (F7, F26).

**In index.html mode** "offer to publish it" is only for an unpublished item otherwise usable (F26).

**A missing workflow or prompt** is designed in LLD-1 §6 and settled at the design gate (D-77): a workflow's steps (each one connector operation, with the connection it uses), its triggers, and what the app sends and reads; a prompt's template, variables, output contract and model. It is built as `manage-workflow` / `manage-prompt` define them, never restated, and created in Phase 0 (F7, F14). This skill never runs a workflow or invokes a prompt; the acceptance run exercises them through the app (F2, F18).

**The null-label check.** For every `domain_query` picklist a lazy select browses (F36), the label attribute must never be null (A-19, D-79):
- in a domain this skill designs, it is `nullable: false`;
- in an existing domain whose label attribute is not `nullable: false`, it is raised as a `decision` at the design gate, with three answers: make it `nullable: false` (a domain update in Phase 0; records already null stay out of the dropdown until their label is filled), name a `description_attribute` that is always filled, or accept that such records cannot be picked from the dropdown (F7).

## Settings, secrets and connections

**The scan (F7, D-72).** The code of every script the app uses (read through `manage-script`, or as written in Phase 0, F14) is scanned for literal `get_env_variable("…")`, `get_privileged_secret("…")` and `resolve_connection("…")` calls and for connection slugs given to a connector's `from_connection` (`python-sdk.md` §4.1–§4.4, §8). The Runner mints a token only for a call written with the function's own name (`python-sdk.md` §4.1), and only a literal name can be recorded, so a call through another name, or a name built at run time, is flagged when the script is reviewed (F7). A workflow step's connection is checked the same way (F7).

**The record.** Each find goes into LLD-1 §5 with its script (in index.html mode, on the script's line in the intake record's "4. Items the file uses", F7):

| Kind | Recorded | Rule |
|---|---|---|
| Setting (an `env` variable) | its name, what it holds, an example value, scope `app` as a label | a name the skill designs is prefixed with the app's slug without `app-` (for example `task-line-digest-sender`); a name the script already uses is kept (F7) |
| Secret | its name and why the script needs it, never its value | it must be allowed for the script: an approved allowed-secret entry, consumer type `script`, consumer slug the script's slug; without it the backend refuses it ("Secret is not allowed to be used") and the script fails with `LookupError` `Secret '<k>' not found or API error occurred` (`python-sdk.md` §4.2, F7) |
| Connection | read through `manage-connection`: exists, active, its connector | a missing or inactive one is raised as a `decision` at the design gate (F7) |

The design gate says, in exactly these words: "A script reads a setting by its name whatever its scope, so two active settings with the same name make its value unpredictable." (`variables-secrets.md` §10.2, F7)

**Nothing here sets them.** No tool here writes or reads variables, secrets or allowed-secret entries: an administrator sets them, and the closing summary lists them (F7, F39, D-72). Nothing is created or published at this step.

## Scripts, schedules and event rules (Phase 0, step 4a)

F14's step 4a, in full:

4a. **Scripts, schedules and event rules (D-72).** When a script's code is written or changed in Phase 0, it is scanned again as F7 says and LLD-1 §5 updated; a setting, secret or connection found then is shown before that script's save (a missing connection does not stop the save: the script fails only when it runs, and the item goes to the closing summary, F39). A script LLD-1 §5 says runs on its own gets a "set up schedule" step right after its publish (`manage-script` `create_schedule`, or `update_schedule` for one that exists), and then its next run time is read. Each automatic reaction LLD-1 §10 records gets a create, then publish through `manage-event-rule`, after the domain it watches and the script or workflow it runs. Both are in the plan with the other items, each with its approval or inside F38's run; one the user declines, or that fails, is listed in the closing summary (F39).

## Reuse matching

F8, in full:

A similar name or meaning makes a candidate, never a decision; a disabled item is never one (F7, D-78). Per candidate: list, shortlist, check its schema against what the app needs, then have the user confirm, for each, that it is the same thing and choose reuse, extend or new, through the reuse summary (never one question per item before it); record each choice and reason in LLD-1. An item chosen to extend is `[to-author]` and gets F14's update, then publish; one chosen as new is missing (F7). An unresolved `[to-confirm]` blocks the design approval (in index.html mode, Step 9, F26). Index.html mode has no reuse choice: the file's slugs are fixed, so a similar item is reported under F26, never swapped in.

In the build modes the reuse choices are settled in one summary message right after the gap analysis, the first after intake (D-67): one block per candidate (F37), titled "<n>. <what the app needs> → `<candidate slug>`", then **Found:** what the candidate holds and how it fits (the fields that match and the ones missing), **Default:** the suggested choice (reuse when it fits; extend, naming the fields to add) and **Other option:** new, with the proposed slug. One line above the list says that a new item starts empty and existing records stay where they are. It ends with exactly this **Next** block:

**Next**
**Reply:** 'apply all' to take every suggested choice, 'all new' to create every item new, 'one at a time' to go through them, or change some first, for example '3: new, then apply all'. **Then:** I'll record your choices, settle the app's Functional Area (F42) and go on to the design set.

'apply all' and 'all new' also confirm that each candidate reused or extended is the same thing. One at a time: each candidate in its own turn, its schema compared with what the app needs, **Reply:** 'reuse', 'extend' or 'new', **Then:** the next candidate (k of n). With no candidate there is no summary. Existing items read while field 4 (data) is asked may be shown in that turn (active ones only, F7, D-78), with a line saying the reuse choice comes right after intake; nothing about them is asked there (F4). Right after the reuse choices are settled (or when there is no candidate), the Functional Area sub-step runs (F42).

**How it is laid out.** Each candidate is its own block, never one paragraph (F37):

```
**1. Customer records → `customer`**
**Found:** name, email and status match; loyalty_tier is missing.
**Default:** extend, adding loyalty_tier.
**Other option:** new, as `<proposed slug>`.
```

The summary's 'apply all', 'all new' and 'one at a time' are asked through the host's constrained-choice control when it has one, as F37 says: the item blocks shown in full first, in a message the user sees; the options in the **Reply:** line's words and order, the recommended one first; the free-text answer for a change by item number; the **Then:** line ends the question and the **Reply:** line is left out (D-67). With 'one at a time', each candidate then gets its own turn (D-67).

**The Functional Area sub-step** runs right after: read `functional-area.md` (F42).

## Index.html mode: remediation and mismatch checks

At Step 3 the file's API calls are read where legible and reconciled with what was declared; say when the check is partial (F26). Every finding is recorded in the intake record (F26, D-25). Each check names its action:

| Check | Why it matters | Action |
|---|---|---|
| Slugs the file calls vs the slugs declared | an undeclared slug, or a declared one never called, is a mismatch | ask the user (F26) |
| A referenced item unpublished and otherwise usable | it fails until published | offer to publish it (F26) |
| A blank script, published or not | the blank-script class in "Classification and Phase-0 actions" above | offer code the user supplies, then the publish (F7, F26) |
| An unpublished workflow the file calls | the run uses the published version (§10.13) | offer to publish it (F26) |
| A disabled item the file calls | what still works depends on its type (§14, "Disabled items keep running"): a disabled script or prompt cannot run (§10.10, §10.1) and a disabled domain refuses Core Data calls (§10.3, §10.4); a published workflow, report or process keeps running while its publication is active, as does a data view run through §10.21 while it has a publication; a form or picklist reading a disabled view fails | flag it as not to be relied on; the user decides, recorded as D-31 says (F7, D-78, D-80) |
| A missing static picklist whose values are visible | the file's choice field has no source | offer to create and publish it (F26) |
| Anything else missing | — | flag it; never invent a domain or view; a missing workflow or prompt is never created here (the file's calls are fixed); processes and file sets are confirmed by the user (F7, F26) |
| A Core Data call to a multi-tenant domain without `tenant_id` | Core Data reads and writes take the tenant only from `parameters.tenant_id`, never from `X-Tenant-Id` (`core-data.md` §3.2), so the call fails | flag it, then a corrected file or the user's acceptance (below) (F7) |
| The file sends `X-Tenant-Id` on every call | P3's consequence, as `baked-values.md`, "The tenant" says | record it in the intake record with that consequence (F7, D-32, D-85) |
| An earlier `</head>` text (inside a comment, script or template in the head) | the runtime config is inserted at the first one, and can break that script (§6.1) | flag it, with why (F26) |
| No lowercase `</head>` while the file reads the injected config | the global stays undefined, and an app slug taken from the injected `appSlug` is then not sent (§6.1) | flag it, with why (F26) |
| Relative URLs or separate asset files | nothing resolves relative to the `blob:` frame, and assets are not servable (§2.3, §2.2) | flag it, with why (F26) |
| API URLs built on the injected `apiBaseUrl` | it has no host (§6.1, §2.3) | flag it, with why (F26) |
| A file that keeps data or edits offline | checked against F44 points 3 to 6, as `offline.md` says | record the level on the intake record's "Offline level" line (F44) |

**The fixes plan.** The fixes are shown as one plan (what will be published, what created, what the user must resolve) and run as F38 says; this is the mode's Step 6 (F26). A missing static picklist's complete manifest is shown on `manage-picklist`'s Review card when the call is made one at a time (F3), or in full in the plan at the confirmation of a "Save and publish all" run (F38).

**A declined fix** leaves the plan and goes to the intake record's open items with what fails without it and the user's decision, never skipped silently (F3, F26, D-31). The user decides between:
1. the fix, made after all;
2. a corrected file, read again as `intake.md`, "The intake record, the file's size and the slug it sends (index.html mode)" says, then these checks rerun on it (F26); any other change before the app is saved is made as `intake.md` says too (D-40);
3. accepting that it fails: allowed only for a call the file makes while running (an action, a chart, a lookup), never for a page's or the app's data source, since that page or the whole app would not open (`app.md` §10.1, `DATA_SOURCE_UNRESOLVED`; `app-page.md` §10.1; F26).

**Needs manual fix.** Each accepted failure, and each flagged item to be authored elsewhere, is marked "Needs manual fix" in the intake record's open items, with what fails until then and who must fix it. The user is told so when it is accepted or flagged, reminded of each one at the hand-over (`publish.md`), and it is listed in the closing summary (F22, F39, D-31).

**What Step 9 waits on.** This mode has no build, so Step 9 starts only when no intake-record item is `[to-confirm]`, its Phase-0 plan is checked, each declined fix has the user's decision, and every page's and the app's data source is published (by its fix or by the user who authors it) or no longer needed by a corrected file (F26, D-31). Before Step 9, report any flagged item still missing or unpublished: a data source that cannot be resolved keeps the app from opening (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.1, shown by the Portal before the entry page, §2.2) or fails the page resolve (`app-page.md` §10.1) (F26).

## Running Phase 0

Phase 0 runs as F14 says (D-13), after the preview approval in the build modes, and in index.html mode right after Step 3 with only the fixes the user accepts (F26):

1. **The plan first.** Before the first save, show the computed plan, recorded in LLD-1 §1 (in index.html mode, the intake record's "5. Phase 0"): position, type, slug, action (create, update, publish, or the later update that restores a cycle reference; also a script's "set up schedule", step 4a, and an area-only update, F42) and what it depends on (F14).
2. **F38's choice.** Then the choice between one at a time and "Save and publish all", as `SKILL.md`, "Running a plan: one at a time or all" says (not restated here) (F38).
3. **Two passes.** Either way the plan runs every save first, in plan order, then every publish in the same order, so a save error stops Phase 0 before anything is published (saves check no references: a domain's picklist and `fk_config`, a picklist's source and a data view's query are not checked at save). The cycle-restoring update and its publish come last (F14, D-68).
4. **Workflows and prompts (step 4b, D-77).** A prompt has no publication: it is live as soon as it is created and its slug is taken for good, so its slug is checked before its card by reading it through `manage-prompt` (as P16 checks app and page slugs: a slug found, disabled or not, is taken), it is created in the save pass, and the plan marks it "live at create". A workflow is created or updated in the save pass and published in the publish pass; its publish makes a new version live and starts any schedule or webhook trigger it declares, which its card says in plain words. Neither is run or invoked here (F2, F14).
5. **Resolve check.** After its source is published, every dynamic picklist is resolved once (through `manage-picklist`); an error or null values is a failure, except for a picklist sourced from a workflow or script, whose resolve answers `deferred: true` instead of values (`picklist.md` §10.1): that is expected (F14).
6. **Removals and renames.** A published item may only reference published items and fields: for an addition the source goes first; for a removal or rename, its users are updated first, then the source (F14).

Each item takes the app's Functional Area code as `functional-area.md`, "Tagging" says (F14, F42). Each call goes through the owning skill with one approval, unless inside a confirmed "Save and publish all" run (F3, F38). App pages, then the app, always come after Phase 0 (F18).

## Phase-0 order and when Phase 0 is done

**Dependencies** (F14 step 1), built from the items being changed:

| Item | Depends on |
|---|---|
| Domain | the picklists its attributes bind; the domains its relationships target |
| Data view | the domains and views it reads: builder sources, and `usdf.<name>` in `direct_sql` |
| Dynamic picklist | its source domain, view, script or workflow |
| Workflow | the scripts, domains, data views and prompts its steps call; its steps' connections are checked, never created (F7) |
| Report | the scripts, domains and data views its data sources run (F30) |
| Event rule | the domain it watches and the script or workflow it runs (step 4a) |

A published, usable item satisfies a dependency and is not re-ordered (F14).

**Order** (F14 step 2): repeatedly take the items whose dependencies are all done; when several are ready, scripts, then prompts, then picklists, then domains, then data views, then workflows, then reports, then by slug, so the same design always gives the same plan.

**Cycles** (F14 step 3): do first a picklist when the cycle has one (picklist publish never checks its source); otherwise the item whose reference into the cycle can be left out for now. Create and publish it without that reference, do the items that depend on it, then update it to add the reference back and publish it again. An item that is already live is never published without a reference it has today; if no item can go first, stop and ask the user.

**When Phase 0 is done.** In the build modes, Phase 0 is done when every line of the Implementation Checklist's §5.2 holds; then the build may start (F14). In index.html mode, which has no build, Phase 0 is done when every line of the intake record's Phase-0 plan is checked; it gates Step 9 (F14, F26, D-25).

## A multi-tenant domain

A domain the app uses whose schema has `multi_tenant: true` cannot be read or written without a tenant (`TENANT_REQUIRED`, `core-data.md` §10.1, §10.2), and a write to a domain whose FK targets one fails without it (`FK_TENANT_REQUIRED`, `core-data.md` §10.1) (F7).

- **In the build modes** it is raised with the user as a `decision` (D-24): the one tenant this build serves and its scope, as `baked-values.md`, "The tenant" says (read it then), or another domain in its place (F7, P3). The answer is recorded in LLD-2, and the domain is listed in `surface.json` `multi_tenant_domains` (F7, F20).
- **Also a `decision`:** a dynamic picklist whose `domain_query` source is a multi-tenant domain: its resolve gets no tenant (the tenant header does not reach the resolve logic and `${context:tenant_id}` is `null`, `picklist.md` §3.3, §10.1), and the docs don't say what it then lists (F7). A write's `_expands` children and bundle items inherit the request's `parameters`, `tenant_id` included (`core-data.md` §6.3, §6.4), so they need no flag (F7).
- **In index.html mode** nothing is baked: it is only a check on what the file sends, never a tenant to bake (see "Index.html mode: remediation and mismatch checks" above) (F7, F21).

## Offline

Offline is raised only when the description asks for it (field work, no signal, offline use); it is never an intake field. Raise it as F44 says, and read `offline.md` then: online-only is the default; offline reading is built when the user asks for it; offline edits only after their own block (**Found:** what was asked; **Default:** offline reading only; **Other option:** offline edits, naming their limits); the level chosen is a `decision` recorded in LLD-2 (F44).
