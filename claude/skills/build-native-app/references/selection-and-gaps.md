# Selection and gaps (Steps 2, 3 and 6)

Step 2 picks the platform capability for each need; Step 3 reads what exists, classifies it and settles reuse;
Step 6 (Phase 0) brings every item the app needs to a published, usable state. Every config-item write goes
through its owning skill; this skill decides what to send and when (F2).

## Capability selection

| The app needs | Use | Never (F9) |
|---|---|---|
| Aggregations, groupings, counts, charts | a published data view (author one if none fits) | computed in app code |
| A constrained choice (dropdown, status, category) | a picklist | a hardcoded list or `SELECT DISTINCT` |
| New entities or stored fields | a domain | app state |
| Search over records | server-side search (`like` with `*` / `?` wildcards, F20) | filtering a whole domain in the browser |

A view's rows are not filtered by the caller's identity, `X-App-Slug` or `X-Tenant-Id`: it returns every row its
query selects, unless it filters on a parameter, and a parameter is not access control (§10.21, F20).

**Exceptions.** A trivial exception is allowed only when written under TD § Exceptions (F9): a real waiver, such
as a subtotal over the lines one page already shows. It is marked in source as F20 says, with a reason after
the colon:

| Marker | Waives the `verify` checks |
|---|---|
| `// pivotly-datalayer-exception: <why>` | the context-store check and the `all: true` check (F20) |
| `// pivotly-eager-load-exception: <why>` | the shell-read check and the aggregator check (F20) |

Filtering a small static set in the browser needs no exception (F20).

In index.html mode this step does not apply: the file is fixed, so F9 is neither applied nor waived; what the
file calls is checked at Step 3 (F21).

## Reading published state

Gap analysis (K-11) reads, for every item the app uses, the authored item and its published state through its
`manage-*` skill, with complete, unpaginated lists (F2, F7):

| Type | Read through | Usable when |
|---|---|---|
| Domain | `manage-domain` | published (F7) |
| Data view | `manage-data-view` | published (F7) |
| Picklist | `manage-picklist` | published (F7) |
| Script | `manage-script` (its code with `write-script`) | as the last class in "Classification and Phase-0 actions" below says |
| Report | `manage-report`: both reports of each pair (the `html` preview and the `pdf` download), and the scripts, domains and data views their sources run (F30) | published (F7) |
| Workflow | `manage-workflow` (`get_publication`) | published: §10.13 runs the published version (F7) |
| Prompt | `manage-prompt` | once it exists: it has no publication step (§10.1, F7) |

Processes (behind `pe_action`) and file sets are data sources and action targets no skill owns (F2): they
cannot be read here. List each with the state it needs (a published process on the record's domain that offers
the action, §10.20; an existing file set) and ask the user to confirm it. Confirmed → `[existing]`
(user-confirmed, recorded in LLD-1 §6, or in the intake record in index.html mode, F26); until then
`[to-confirm]` (F8); a missing one is authored by the user outside this skill (F7). Saving, publishing and
resolving a page check none of them (`app-page.md` §6.5, §6.6, §9.1, §10.1), so a wrong one fails only when the
app calls it (F7).

## Disabled items

Only active config items count (F7, D-78). An item of any type that is disabled (`enabled: false`, as a soft
delete leaves it) is ignored:

- never a reuse candidate (F8), never `[existing]`, never re-enabled here;
- it still holds its slug (P16), so an item the app needs is new, under another slug;
- in index.html mode a call the file makes to it is flagged as not to be relied on, never fixed here, with
  what still works by type (F26, §14.17, "Disabled items keep running"):

| Disabled item | What still works |
|---|---|
| Script or prompt | cannot run (§10.10, §10.1) |
| Domain | refuses Core Data calls once it is published again, since the calls check the copy of the flag its last publish took (§10.3, §10.4, §14.17) |
| Workflow, report or process | keeps running while its publication is active (§14.17) |
| Data view | runs through §10.21 while it has a publication; a form or picklist reading a disabled view fails (§14.17) |

The user decides how to go on, recorded as D-31 says (F7, F26, D-78, D-80).

## Classification and Phase-0 actions

Each item is classified, and its Phase-0 action is the one F14 lists (F7, F14):

| Class | Mark | Phase-0 action |
|---|---|---|
| Missing | `[to-author]` | create, then publish |
| Chosen to extend (F8) | `[to-author]` | update, then publish |
| Exists but unpublished (otherwise usable); unpublished counts as missing (F7) | `[to-author]` | publish only |
| Published-usable and user-confirmed | `[existing]` | nothing: it only satisfies dependencies, except for the app's Functional Area code, as `functional-area.md` says (a new or extended item takes it in its own save; a reused item that needs nothing else, one area-only update; an item already carrying the code, nothing, F14, F42) |
| A script that is blank, published or not: a script is usable only when published and not blank (§10.10 runs only the published script and answers a blank one 404 `Script not published not found`), so an unpublished blank script is in this class, not "publish only" (F7) | `[to-author]` | update (give it its code), then publish (F14) |

In index.html mode, "offer to publish it" is only for an unpublished item otherwise usable; a blank script is
offered as a fix like an unpublished item: code the user supplies (never invented), then its publish (F7, F26).

## Missing workflows and prompts

A missing workflow or prompt is designed in LLD-1 §6 and settled at the design gate (F7, D-77): a workflow's
steps (each one connector operation, with the connection it uses), its triggers and what the app sends and
reads; a prompt's template, variables, output contract and model. It is built as `manage-workflow` /
`manage-prompt` define them, never restated here, and created in Phase 0, a workflow then published (F14). A
workflow step's connection is checked as a script's is (see "Settings, secrets and connections" below). Neither
is run or invoked by this skill (F2). In index.html mode a missing one is never created: the file's calls are
fixed (F26).

## Null labels in lazy selects

For every `domain_query` picklist a lazy select browses (F36), its label attribute must never be null (F7, A-19,
D-79):

- in a domain this skill designs, it is `nullable: false`;
- in an existing domain whose label attribute is not `nullable: false`, it is a `decision` at the design gate
  with three answers: make it `nullable: false` (a domain update in Phase 0; records already null stay out of
  the dropdown until their label is filled), name a `description_attribute` that is always filled, or accept
  that such records cannot be picked from the dropdown.

## Settings, secrets and connections

What each script reads (F7, D-72): the code of every script the app uses (read through `manage-script`, or as
written in Phase 0) is scanned for literal `get_env_variable("…")`, `get_privileged_secret("…")` and
`resolve_connection("…")` calls and for connection slugs given to a connector's `from_connection`
(`python-sdk.md` §4.1–§4.5, §8). The Runner mints a token only for a call written with the function's own name
(`python-sdk.md` §4.1), and only a literal name can be recorded, so a call through another name, or a name built
at run time, is flagged when the script is reviewed (F7).

Each is recorded in LLD-1 §5 with the script (in index.html mode, on the script's line in the intake record's
"4. Items the file uses", F26):

| Read | Recorded |
|---|---|
| Setting (an `env` variable) | its name, what it holds and an example value; scope `app`, as a label. A name this skill designs is prefixed with the app's slug without `app-` (for example `task-line-digest-sender`); a name the script already uses is kept (F7). |
| Secret | its name and why, never its value; it must be allowed for the script (an approved allowed-secret entry, consumer type `script`, consumer slug the script's slug), else the script fails with `LookupError` "Secret '<k>' not found or API error occurred", its real cause only in the stderr line `Secret API HTTP error for '<k>': …` (`python-sdk.md` §4.2, F7, D-107) |
| Connection | read through `manage-connection` (exists, active, its connector); a missing or inactive one is a `decision` at the design gate (F7) |

The design gate says, in exactly these words: "A script reads a setting by its name whatever its scope, so two active settings with the same name make its value unpredictable." (`variables-secrets.md` §10.2, F7)

Nothing here sets them: no tool writes or reads variables, secrets or allowed-secret entries; an administrator
sets them and the closing summary lists them (F7, F39, D-72).

**In Phase 0 (F14 step 4a, D-72).**

1. When a script's code is written or changed in Phase 0, it is scanned again as above and LLD-1 §5 updated; a
   setting, secret or connection found then is shown before that script's save. A missing connection does not
   stop the save: the script fails only when it runs, and the item goes to the closing summary (F39).
2. A script LLD-1 §5 says runs on its own gets a "set up schedule" step right after its publish (`manage-script`
   `create_schedule`, or `update_schedule` for one that exists), and then its next run time is read.
3. Each automatic reaction LLD-1 §10 records gets a create, then a publish, through `manage-event-rule`, after
   the domain it watches and the script or workflow it runs.
4. Schedules and event rules are in the plan with the other items, each with its approval or inside F38's run;
   one the user declines, or that fails, is listed in the closing summary (F39).

## Reuse matching

F8 in full, in the build modes:

1. A similar name or meaning makes a candidate, never a decision; a disabled item is never one (F7, D-78).
2. Per candidate: list, shortlist, check its schema against what the app needs, then have the user confirm, for
   each, that it is the same thing and choose reuse, extend or new, through the summary (never one question per
   item before it). Record each choice and its reason in LLD-1 (F8).
3. An item chosen to extend is `[to-author]` and gets F14's update, then publish; one chosen as new is missing
   (F7). An unresolved `[to-confirm]` blocks the design approval (in index.html mode, Step 9, F26).
4. Index.html mode has no reuse choice: the file's slugs are fixed, so a similar item is reported under F26,
   never swapped in (F8).
5. Existing items read while field 4 (data) is asked may be shown in that turn (active ones only, F7, D-78),
   with a line saying the reuse choice comes right after intake; nothing about them is asked there (F4, F8).

**The summary (D-67).** The reuse choices are settled in one message right after the gap analysis, the first
after intake. One line above the list says that a new item starts empty and existing records stay where they
are. Then one block per candidate (F37), each line on its own:

```
**<n>. <what the app needs> → `<candidate slug>`**
**Found:** what the candidate holds and how it fits (the fields that match and the ones missing)
**Default:** the suggested choice (reuse when it fits; extend, naming the fields to add)
**Other option:** new, with the proposed slug
```

It ends with exactly this **Next** block:

**Next** — **Reply:** 'apply all' to take every suggested choice, 'all new' to create every item new, 'one at a time' to go through them, or change some first, for example '3: new, then apply all'. **Then:** I'll record your choices, settle the app's Functional Area (F42) and go on to the design set.

'apply all' and 'all new' also confirm that each candidate reused or extended is the same thing (F8). Through
the host's constrained-choice control when it has one, the options are 'apply all' (recommended), 'all new' and
'one at a time', with the free-text answer for changes by item number; the blocks are shown in full first, in a
message the user sees, never only inside the control (F37). With no candidate there is no summary (F8).

**One at a time.** Each candidate in its own turn: its schema compared with what the app needs, **Reply:**
'reuse', 'extend' or 'new', **Then:** the next candidate (k of n) (F8, D-67).

**The Functional Area sub-step.** Right after the reuse choices are settled (or when there is no candidate), the
app's Functional Area is settled as `functional-area.md` says (F42).

## Index.html mode: remediation and mismatch checks

At Step 3 the file's API calls are read where legible and reconciled with what was declared (say when the check
is partial); every result is recorded in the intake record (F26, D-25). The checks and their actions:

| Check | Why | Action |
|---|---|---|
| Declared vs called slugs | a slug called but not declared, or declared but never called; an edit of the record the file does not support (a page it does not render, a data source it does not call) is a mismatch | ask; for a mismatch, a new file or the edit undone (F26, D-40) |
| An item called that is unpublished and otherwise usable | it fails until published | offer to publish it (F26) |
| A blank script, published or not | §10.10 does not run it | offer code the user supplies, then its publish (F7, F26) |
| An unpublished workflow the file calls | §10.13 runs only the published version | offer to publish it (F26) |
| A missing static picklist whose values are visible | it fails until created | offer to create and publish it, its complete manifest on `manage-picklist`'s Review card, or in full in the plan at a "Save and publish all" confirmation (F3, F26, F38) |
| Anything else missing; a missing workflow or prompt | the file's calls are fixed | flag it; never invent a domain or view; never create a workflow or prompt here (F7, F26) |
| Processes and file sets the file calls | no skill reads them | confirmed by the user, never created here (F7) |
| A disabled item the file calls | see "Disabled items" above | flag it; the user decides (F26, D-31) |
| The tenant the file sends for a multi-tenant domain | Core Data takes the tenant only from `parameters.tenant_id`, never from `X-Tenant-Id` (`core-data.md` §3.2), so a call without `tenant_id` fails (`TENANT_REQUIRED`, `core-data.md` §10.1, §10.2) | flag it, then a corrected file or the user's acceptance (F7) |
| A file that sends `X-Tenant-Id` on every call | P3's consequence: on those calls the app's roles stop counting | recorded in the intake record with that consequence, as `baked-values.md`, "The tenant" says (P3, D-32, D-85) |
| An earlier `</head>` text (in a comment, script or template in the head) | the runtime config is inserted at the first one and can break that script (§6.1) | flag it, with why (F26) |
| No lowercase `</head>` while the file reads the injected config | the global stays undefined, and an app slug taken from the injected `appSlug` is then not sent (§6.1) | flag it, with why (F26) |
| Relative URLs or separate asset files | nothing resolves relative to the frame's `blob:` document (§2.3), and the asset route finds nothing for a real package (§2.2) | flag it, with why (F26) |
| Code loaded from another site (a script, stylesheet or module `check_html.py` reports) | it runs or loads on the Portal's origin and can change without a new upload | flag it, with why (F26, D-103) |
| A `javascript:` link in the markup | clicking it runs code with the Portal's rights | flag it, with why (F26, D-103) |
| API URLs built on the injected `apiBaseUrl` | it is the literal `/api/v3`, with no host (§6.1, §2.3) | flag it, with why (F26) |

The app's Functional Area is chosen after these checks and before the Phase-0 fixes (F26, F42). The fixes are
shown as one plan (what will be published, what created, what the user must resolve) and run as F38 says: this
is the mode's Step 6 (F26).

**A declined fix** leaves the plan and goes to the record's open items with what fails without it; it is never
skipped silently (F3). The user decides, and the answer is recorded (F26, D-31):

1. the fix, made after all;
2. a corrected file: read again as `intake.md`, "The intake record, the file's size and the slug it sends (index.html mode)" says, then these checks rerun on it (F26); any other change before the app is saved is made as `intake.md` says too (D-40);
3. accepting that it fails: allowed only for a call the file makes while running (an action, a chart, a lookup),
   never for a page's or the app's data source, since that page or the whole app would not open (`app.md`
   §10.1, `app-page.md` §10.1), so that takes the fix or a corrected file (F26).

Each accepted failure, and each flagged item the user must author outside this skill, is marked **Needs manual
fix** in the record's open items, with what fails until then and who must fix it; the user is told so then and
reminded of each at the hand-over (`publish.md`, "The copies kept for the user") and in the closing summary (F22,
F39, D-31).

Before Step 9, report any flagged item still missing or unpublished, with what it breaks: a data source that cannot be resolved keeps the app from opening (the app resolve fails with 500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.1, shown by the Portal before the entry page, §2.3) or fails the page resolve (`app-page.md` §10.1) (F26).

Step 9, as this mode has no build, waits until (F26, D-31):

- no item in the intake record is `[to-confirm]` (list each one; continue only once the user has confirmed or
  resolved it, F7, F8);
- every line of its Phase-0 plan is checked (F14);
- each declined fix has the user's decision;
- every page's and the app's data source is published (by its fix, or by the user who authors it) or no longer
  needed by a corrected file.

## Running Phase 0

Phase 0 starts after the preview approval; in index.html mode right after Step 3, with only the fixes the user
accepted (F14, F26). Before the first write through a skill, that skill is loaded (F3). Phase 0 runs as F14
says, in dependency order (D-13):

1. **Plan first.** Before the first save, show the computed plan (recorded in LLD-1 §1, or in the intake record's
   "5. Phase 0" in index.html mode): position, type, slug, action (create, update, publish, or the later update
   that restores a cycle reference) and what it depends on (F14).
2. **The choice.** Then F38's choice, as `SKILL.md`, "Running a plan: one at a time or all" says. Each write is
   on its owning skill's Review card with its own yes, unless inside a confirmed "Save and publish all" run
   (F3, F38).
3. **Two passes (D-68).** Either way, every save first, in plan order, then every publish in the same order, so a
   save error stops Phase 0 before anything is published (saves check no references: a domain's picklist and
   `fk_config`, a picklist's source and a data view's query are not checked at save). The update that restores
   a cycle reference, and its publish, come last (F14).
4. **Workflows and prompts (F14 step 4b, D-77).** A prompt has no publication: it is live as soon as it is
   created and its slug is taken for good, so its slug is checked before its card by reading it through
   `manage-prompt` (a slug found, disabled or not, is taken, as P16 checks app and page slugs); it is created in
   the save pass and the plan marks it "live at create". A workflow is created or updated in the save pass and
   published in the publish pass; its publish makes a new version live and starts any schedule or webhook
   trigger it declares, which its card says in plain words, as for an event rule.
5. **Resolve check (F14 step 5).** After its source is published, resolve every dynamic picklist once through
   `manage-picklist`; an error or null values is a failure, except for a picklist sourced from a workflow or
   script, whose resolve answers `deferred: true` instead of values (`picklist.md` §10.1): that is expected.
6. **Removals and renames (F14 step 6).** At every step, a published item may only reference items and fields
   that are published: for an addition the source goes first; for a removal or rename, its users are updated
   first, then the source.

App pages, then the app, always come after Phase 0 (F14, F18).

## Phase-0 order and when Phase 0 is done

**Dependencies (F14 step 1).** The graph is built from the items being changed:

| Item | Depends on |
|---|---|
| Domain | the picklists its attributes bind; the domains its relationships target |
| Data view | the domains and views it reads (builder sources, and `usdf.<name>` in `direct_sql`) |
| Dynamic picklist | its source domain, view, script or workflow |
| Workflow | the scripts, domains, data views and prompts its steps call (its steps' connections are checked, never created, F7) |
| Report | the scripts, domains and data views its data sources run (F30) |

A published, usable item satisfies a dependency and is not re-ordered (F14).

**Order (F14 step 2).** Repeatedly take the items whose dependencies are all done; when several are ready, take
scripts, then prompts, then picklists, then domains, then data views, then workflows, then reports, then by
slug, so the same design always gives the same plan.

**Cycles (F14 step 3).** Find the item that can be done first: a picklist when the cycle has one (a picklist
publish never checks its source); otherwise the item whose reference into the cycle can be left out for now.
Create and publish it without that reference, do the items that depend on it, then update it to add the
reference back and publish it again. An item that is already live is never published without a reference it
has today; if no item in the cycle can be done first, stop and ask the user.

**When Phase 0 is done.**

In the build modes, Phase 0 is done when every line of the Implementation Checklist's §5.2 holds; then the build may start (F14).

In index.html mode, which has no build, Phase 0 is done when every line of the intake record's Phase-0 plan is checked; it gates Step 9 (F14, F26, D-25).

## A multi-tenant domain

A domain the app uses whose schema has `multi_tenant: true` cannot be read or written without a tenant
(`TENANT_REQUIRED`, `core-data.md` §10.1, §10.2), and a write to a domain whose FK targets one fails without it
(`FK_TENANT_REQUIRED`, `core-data.md` §10.1) (F7).

- **Build modes:** raise it with the user as a `decision` (D-24): the tenant and its scope as `baked-values.md`,
  "The tenant" says, read then, or another domain in its place; the answer is recorded in LLD-2 and the domain
  listed in `surface.json` `multi_tenant_domains` (F7, F20, P3).
- **A dynamic picklist** whose `domain_query` source is a multi-tenant domain is flagged as a `decision` too: its
  resolve gets no tenant, since the app sends no `X-Tenant-Id` on a resolve (`picklist.md` §3.1, §10.1 pass the header to the resolve only when it is sent, D-107), and the docs don't say what it then lists (F7).
- A write's `_expands` children and bundle items inherit the request's `parameters`, `tenant_id` included
  (`core-data.md` §6.3, §6.4), so they need no flag (F7).
- **Index.html mode:** only a check on what the file sends, never a tenant to bake (see "Index.html mode: remediation and mismatch checks" above) (F7, F21).

## Offline asked for in the description

When the description asks for offline use (field work, no signal, offline use), offline is raised as F44 says,
never as an intake field; read `offline.md` then (F44).
