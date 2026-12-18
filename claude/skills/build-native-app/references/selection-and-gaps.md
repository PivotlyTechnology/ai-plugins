# Capability selection, gap analysis and Phase 0

Read at Step 2 (capability selection), Step 3 (gap analysis, reuse matching, the Functional Area sub-step) and
Step 6 (Phase 0). Every config-item write goes through its owning skill (F2), each on that skill's Review card
with its own yes, unless inside a confirmed "Save and publish all" run (F3, F38).

## Capability selection and exceptions

Step 2 maps each need of the app to a published config item, never to app code (F9):

| The app needs | Use | Never |
|---|---|---|
| Aggregations, groupings, counts, charts | a published data view (author one if none fits) | computed in app code |
| A constrained choice (dropdown, status, category) | a picklist | a hardcoded list or `SELECT DISTINCT` |
| New entities or stored fields | a domain | app state |
| Search over records | server-side search (`like` with `*` / `?`, F20) | filtering in the browser |

**Exceptions path.** A trivial exception is allowed only when it is a real waiver (for example a subtotal over
the lines one page already shows), written under TD § Exceptions with its reason (F9) and marked in source as F20
says: `// pivotly-datalayer-exception:` for the context-store and `all: true` checks, `// pivotly-eager-load-exception:`
for the shell-read and aggregator checks. Filtering a small static set in the browser needs no exception (F20).

In index.html mode this step does not apply: the file is fixed, so F9 is neither applied nor waived; what the file
calls is checked at Step 3 (F21).

## Outside systems

A native app reaches no system outside Pivotly by itself: it calls only the Pivotly API through the bridge, and
nothing it holds is hidden from its users (F7, D-117). Every integration (another API, a database, a mail or file
service) is designed as server-side work, in one of two ways (F7, D-117):

| Kind | How |
|---|---|
| Reads the pages show often (lists, lookups, dashboards) | synced into a domain by a script or workflow on a schedule, or by a script on an event (F14 steps 4a, 4c; a script within its time limit); the pages read the domain like any other data, so a page view never waits on the outside system |
| Writes and actions a user starts | run a script (`runScript`) or a workflow (`runWorkflow`) per action, or an event rule when the write can follow the record's save |

Either is a **workflow** when connector steps cover it, a **script** when it needs logic, an API without a
connector, several calls or paging; what an event rule runs is always a script (`event-rule.md` §6.7, D-351). Its
credentials are a connection (preferred) or a secret allowed for the script or workflow, set up by the administrator
in each environment under the same name, never in the app, so it runs as a service account (see "Runs that use a
connection or a secret" below). The script or workflow fixes the outside address and the operation, takes only data
from the app and checks it, and returns only what the page needs, never a credential or a token (D-117).

- **The address.** When a script's own call sends an `Authorization` header, its address is a literal or a module
  constant: the Runner refuses the header on an address built at run time (`python-sdk.md` §2.5, D-357).
- **An address that differs per environment.** The same code goes to every environment, so the script uses a
  connector made from the connection (`from_connection`, `python-sdk.md` §8), or holds each address as its own
  constant, each in its own call, with a setting that says which one to use (D-380).
- **The page.** A page that starts one shows a pending state and follows it to its result with the helpers of
  `endpoints.md`, "Async starts" (`followScriptJob`, `followWorkflowExecution`), showing a `result` other than
  `success` as a failure (D-117).
- **The record.** Each integration goes into LLD-1 (§5 scripts, §6 workflows, §10 event rules) with its outside
  system, its way (sync, per action or on an event) and its credential, and is settled at the design gate (F7).

## Runs that use a connection or a secret

**The rule (D-347).** A script or a workflow step acts with the rights of the account its run runs as: it needs
`connection.view` to use a connection (a workflow's connector step included) and `secret.view` to use a secret,
beside the secret's own approved entry (`python-sdk.md` §4.2, §4.4, `variables-secrets.md` §6.5, D-386). The app's
users never get these two codes, on the services role or any other: a permission code reaches every item of its
type on the platform, not only the app's (F40). So a script or workflow that uses a connection or a secret (in its
own code, in a script it imports, or in a step or a script a step runs) never runs as the person using the app. The
design gives each one a service account and one of the ways below, shown at the design gate; a `decision` when both
(a) and (b) fit (F7).

**(a) After a save (D-349).** The default when the user need not wait for the result; scripts only.

1. *The request record.* The page inserts a record in a domain made for these requests: what is asked, `status`
   `requested`, room for the result. It does so from a component of the page's own whose form has only what is asked
   and sends `status` `requested` itself, with the `status` and the result in its list (`RecordCrud` and
   `GenericPage` would offer them in the New form too, D-382). An event rule on that domain's inserts runs the script
   as its account (F14 step 4c).
2. *How the script finds its work.* The script isn't given the event (`python-sdk.md` §3.4), so it can't know which
   record started it: it reads all records whose `status` is `requested`, page after page (one read returns 25 unless
   `limit` says otherwise, `python-sdk.md` §6.2), before it takes the first.
3. *How it takes one.* It sets `status` to `in progress` with that record's `version_token` and
   `require_fww_lock=True`, leaves one that is refused (409) to the run that took it, and writes `done` or `failed`
   with the result, sending the `version_token` its first write returned (`meta.version_token`) and
   `require_fww_lock=True` again: without the current token `status` is left out of the write, which still answers
   success.
4. *Stopped runs.* A run can stop half-way (its time limit), so each run first looks for requests still
   `in progress` whose `modified_at` is older than the script's time limit and sets each to `failed` the same way, or
   takes it again only when repeating the work does no harm.
5. *The domain.* It has `track_versions`; `status` has `conflict_resolution` `fww` and `triggers_version_change`
   `true` (`domain.md` §6.3, §6.4, `core-data.md` §6.1, `python-sdk.md` §6.2). Who asked is the record's
   `created_by`, which the platform sets (`core-data.md` §6.1).
6. *Access.* The pages' roles get Insert, Direct Write and Read on that domain, never Update or Delete, so nobody
   changes what another person asked; when a result is not for everyone, a row rule on Read keeps each person to the
   requests they made (`created_by` equal to the person's `user_id`, `data-access-control.md` §6.4). The script's
   account gets Read, Update and Direct Write.
7. *Multi-tenant app.* The script takes the tenant from a setting (an `env` variable holding that environment's
   tenant, P17) and sends it as `tenant_id` on each call to a multi-tenant domain (`python-sdk.md` §6.2), so it
   handles that tenant's requests only.
8. *The page.* It shows the `status` and reloads its list. Without a schedule only a later request's run repairs one
   that was stopped or passed over, so the page shows a request still `requested` or `in progress` well after the
   script's time limit (by `modified_at`) as not finished, and says that the work may already have been done, to be
   checked before asking again (D-379).
9. *A schedule too.* When a missed request would do harm, or the script has a `concurrency` setting or an execution
   limit that can skip a run (`script.md` §6.3, `python-sdk.md` §2.8), the same script also runs on a schedule (F14
   step 4a): an event can be passed over, and a skipped run still shows as a success in the event action
   (`event-rule.md` §6.10).

**(b) Started by the page as the account (D-348).** When the page needs the answer, and for a workflow. The page
passes `runScript` or `runWorkflow` the slug of a Pivotly variable, `<app_slug>-run-as-<name>`, as `runAsVariable`;
the helper reads it at each run and sends the id as `run_as_id` (§3.4, §10.14, §10.17), or fails, and never runs the
item as the person. The account rules of a report given Run As (`data-layer.md`, "Reports"; F30, D-248) hold here,
with the script or workflow in the report's place and `script_job.create` or `workflow.execute` in place of
`report.execute`: the account, its variable, its role, its data group, the delegations, the tester's user group and
their checklist rows; a new account for each item, and a delegation only for the user groups whose `app` role may use
the action. The person still needs `variable.view`, `script_job.view` or `workflow_execution.view` to follow the run,
and, for a workflow, the right to view it (F40). The script can't learn who started it, and a user id sent to it as
input proves nothing, so it checks every input, and work that depends on who asks uses (a). The gate says, in exactly
these words:

> Whoever uses <action> runs <item> as a service account, with that account's rights, not their own. A delegation is not tied to this action: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this item's permissions and data.

A refusal of the account is: a code starting `RUN_AS_` (§3.4); `ACCESS_DENIED`, except with the message
`You don't have access to this item.`, which is about the person (§10.17); and, when `runAsVariable` is passed, a
script's 500 `Failed to queue Python job` (§10.14) or a workflow's 409 `NOT_PUBLISHED` (§10.17), which an account
without the access grant also gets. With no code, the message takes its place. It is shown as: "This action runs as a
service account that refused the run (<code>). Ask a Pivotly administrator to check the account and your delegation
to it." The page checks for these first, before `writeErrorText`, which answers a 403 with its permission message
(D-383).

**(c) On a schedule**, as its schedule's account (F14 steps 4a, 4b), writing into a domain the pages read.

In every way its publication names no default Run As account (see "Reading published state" below). A report whose
script source uses a connection or a secret is given Run As (F30), or, when F30 doesn't allow it, a scheduled script
writes the data into a domain the report reads.

**Index.html mode.** A call that starts such an item without `run_as_id` fails for the app's users, unless the
publication names a default Run As account, which the run then takes (§10.14, §10.17); it is flagged (F26). With such a
default, the `decision` is a corrected file that sends `run_as_id` (recommended) or keeping the default, which is then
not cleared (D-384); without one, a corrected file or the user's acceptance.

## People pickers and team directories

A page that lists the people who hold a role (a people picker, an assignee list, a team directory) cannot read them
from Core Data, and the app's `app` roles are held through user groups (D-213), so the page lists the members of the
user group LLD-1 §5 names for the role (D-130). The design gate raises one `decision` per app, stating each option's
risk; the default is the first (D-241):

1. **Read the user group in the app** (default). The app's services role holds `group.list` and `user_group.list` (F40, D-303), and the `app` role includes no `platform` role. The page calls `listUserGroupMembers('<group_code>')` (`api/roles.js`), which finds the user group with that code (`user-groups.md` §10.1; more than one is an error, since a code is unique only within a tenant) and reads every page of its members sorted on `id` (`user-groups.md` §10.13), keeping a membership only while it is valid now (`validFrom` ≤ now < `validTo`, an empty value no limit: the list leaves out removed memberships, not expired ones) and one row per user. Each code is declared as a page read `{ "kind": "user_group", "code": "<group_code>" }` in `surface.json` (`verify` fails a call it does not declare), and the two calls carry no `X-Tenant-Id`: the services role, which holds their codes, counts without one (D-303). The skill names the code `<app_slug>-<role_code>`, unique to the app, and the administrator gives the user group exactly that code (ADMIN_SETUP); an unknown code is an error ("No user group has the code <code>."), never an empty list. A member is listed even if the user group no longer holds the role.
   *Risk:* everyone with the services role can call the two routes outside the app too and list every user group and
   its members, emails included. Only for an app whose users may see the whole directory, recorded as an accepted
   exposure in the Technical Design's §10 Exceptions and ADMIN_SETUP.
2. **Drop the feature:** a free text field, or the signed-in user only (`/me`).

When the user group is read, only its members are listed, never a user who holds the role directly, through another
user group or through a role that includes it, so LLD-1 §5 names one user group per listed role and the administrator
puts every holder in it. A `tenant` role's holders are listed through the user group of the `app` role it is paired
with (D-213), and the list is not filtered by tenant: everyone in that user group is listed, which the design gate
names. Users of every status are listed, service accounts included; who may do what is never decided by it. A sync
into a domain was withdrawn before it shipped (D-241); B-18 is the platform fix. The choice goes into LLD-1 §5's
feature table.

## Public reference data

Data from a public outside system (weather, tides, map images, a supplier's catalogue) follows "Outside systems"
above: the browser never fetches it (D-131, B-19). Per feature the design gate raises a `decision` between:

1. **On demand.** The page runs a script (`runScript`, mode `immediate`) that calls the outside system and prints the
   data once, as JSON, at its end (`print(json.dumps(result))`). Pivotly returns what was printed as raw text
   (`python-sdk.md` §2.9); the page reads it with `scriptOutput(job)` (`api/scripts.js`), from `job` when the run
   finished within the wait (§10.14) or from what `followScriptJob` returns (§10.15): the output is in `job.resultData`
   or `result_data`, and a run that answered 200 can still have failed, which `scriptOutput` reports (D-356). Nothing
   is written to a domain. Said plainly to the user, with its limits: one request and reply per view, not a live feed;
   each view starts a script job, queued and handed to the script runner at once (§10.14), and kept in its job
   history; what the script returns has no documented size limit, so a large image is tried first; a run that outlasts
   the wait is followed with `followScriptJob`; a run is stopped at the installation's time limit for scripts, 30
   seconds by default, with nothing it printed kept (`python-sdk.md` §2.7), so a script that needs longer is planned
   only after the administrator confirms a higher limit, else its work is split over several runs.
2. **Scheduled.** A scheduled script writes the data per place into a domain the pages read, as fresh as its last
   run. An image is saved as an attachment of its record under a name not used before in the domain folder, a new one
   on every run (the SDK's save sends no folder, and a name already used there fails, `python-sdk.md` §6.5, D-361),
   and read with `downloadAttachment`.

Either way an image reaches the page as data (base64 in what the script returns, or the attachment's bytes) and is
drawn on a canvas, never loaded from the outside host. The outside address is in the script's own code, a script
parameter or a connection, never app code, and in the script's code (a literal or a module constant) when its own call
sends `Authorization` (`python-sdk.md` §2.5, D-357). Each feature is recorded in LLD-1 §5's feature table (F7).

## Reading published state

For every domain, data view, picklist, script, report, workflow and prompt the app uses, read the authored item and
its published state through its `manage-*` skill, with complete, unpaginated lists (F2, F7, K-11):

| Type | Usable when |
|---|---|
| Domain, data view, picklist | published and fitting; each field, column and parameter the app uses resolves in the published definition |
| Report | both reports of each pair published (the `html` one and the `pdf` one), with the scripts, domains and data views their sources run (F30) |
| Workflow | published (`get_publication`; §10.17 runs the published version) |
| Prompt | once it exists: invoke runs the saved definition, and an unpublished prompt can be invoked (`prompt.md` §1, §14.4; §10.1) |
| Script | see the blank-script class in "Classification and Phase-0 actions" below |

**Default Run As account.** For each script and workflow a page starts, and each script a report the pages run has as
a data source (§10.21), read whether its publication names a default Run As account (F7):

- a script's: its publication's `cfgData.default_run_as_username` (`script.md` §9.2, §6.4);
- a workflow's: its publication record returns no account (`workflow.md` §6.3, §9.2), so read
  `cfg_data.default_run_as_username` from the item when the publication's `source_cfg_version` equals the item's
  `version` (`workflow.md` §10.6), and otherwise treat it as not known, raised the same way.

Without `run_as_id` a run takes that account instead of the person using the app (§10.14, §10.17), and a report's script source runs as it (§10.21); that source is started by the user's action, so it follows the same rule (D-119, D-120). Each one that names a default Run As account is a design-gate `decision` with two options: (a) a separate script or workflow for the page's runs, with no default Run As account, the original kept for its schedules or, for a script, its event rules (the page, or the report's source through `manage-report`, then names it); (b) the default cleared and the item republished through its skill (F14; for a live app only in D-376's order, F19), when nothing else needs that account. Until settled
the item is `[to-author]`; LLD-1 §5 and §6.1 record the choice and "the person using the app" as the Run As of the runs
the pages start (F40, D-119). A script or workflow that uses a connection or a secret follows "Runs that use a
connection or a secret" above instead.

**Schedule-only workflows.** For each workflow a page starts, read whether it is schedule-only: every trigger in its
draft's `triggers` a schedule, at least one not disabled (`workflow.md` §10.1, which reads the draft). A page's call to
it starts no run (§10.17), so a page never runs one: the design gate refuses that page action and gives the page a
separate workflow with a `manual` trigger (`workflow.md` §6.5), designed in LLD-1 §6.1 like any missing workflow (D-77)
and under the Run As rule above, the original kept for its schedules (F7, F40, D-121).

**Follow-up tasks of process-engine actions (D-250).** A page never relies on an action's `tasks` (`action.md` §6.2) to
run a script or workflow: such a task is queued with no Run As account sent, and a refused one is skipped without a
trace while the action succeeds; whether anything runs it is not settled (§10.24, §14.6). When a page needs a run after
an action, it starts it itself once the action succeeds (`runScript` / `runWorkflow`), as a page run under every rule
above; the design never adds a `script` or `workflow` task to an action. For each process-engine action a page runs,
read its `tasks` through `manage-action`; each `script` or `workflow` task it already has is a design-gate `decision`
(F11):

| Answer | What happens |
|---|---|
| (a) Remove it | removed through `manage-action` with the user's yes, then the action published again through it |
| (b) Keep it | recorded as not relied on: no access grant, no default Run As question |
| (c) The page doesn't start that run | the task stays as it is, not relied on: no access grant, no default Run As question |

Each answer is recorded in LLD-1 §6.3.

**Items no skill owns.** Processes and file sets (data sources and action targets, F2) cannot be read here: list each
with the state it needs (a published process on the record's domain that offers the action, §10.24; an existing file
set) and ask the user to confirm it. Confirmed → `[existing]` (recorded in LLD-1 §6.3, or in the intake record in
index.html mode, F26); until then `[to-confirm]` (F8); a missing one is authored by the user outside this skill. Saving,
publishing and resolving a page check none of them (`app-page.md` §10.1), so a wrong one fails only when the app calls
it (F7).

## Disabled items

Only active config items count (F7, D-78). An item of any type that is disabled (`enabled: false`, as a soft delete
leaves it) is ignored: never a reuse candidate (F8), never `[existing]`, never re-enabled when choosing what an app
uses. It still holds its slug (P16), so an item the app needs is new, under another slug. In index.html mode a call the
file makes to a disabled item is flagged, never fixed here, with what still works by type (F26, D-214, D-215):

| Type | Disabled |
|---|---|
| Script, prompt | cannot run (§10.14, §10.1) |
| Domain published disabled | refuses Core Data calls with 403 `domain disabled` (§10.3, §10.4; `domain.md` §10.1) |
| Workflow | keeps running while its publication is active (§10.17, `workflow.md` §6.1) |
| Data view, report | still serves the app's calls (§10.25, §10.21, `data-view.md` §6.1) |
| Picklist (`picklist.md` §6.1) | still serves the app's calls until it is published again; then resolve answers 409 `PICKLIST_DISABLED` (`picklist.md` §10.1, D-305) |

That is for choosing what an app uses (D-78). A script, prompt or domain a live app already uses that was disabled
later is not ignored: it is fixed with F7's two ways ("Re-enable it" or "Replace it"), as `troubleshooting.md` says
(D-207, D-220).

## Classification and Phase-0 actions

Each item the app uses falls in one class; its Phase-0 action is F14's (F7, F14):

| Class | Status | Phase-0 action |
|---|---|---|
| Missing | `[to-author]` | create, then publish |
| Chosen to extend (F8) | `[to-author]` | update, then publish |
| Exists but unpublished, otherwise usable (unpublished counts as missing) | `[to-author]` | publish only |
| A script that is blank, published or not | `[to-author]` | update (give it its code), then publish |
| Published, fitting and user-confirmed | `[existing]` | nothing: it only satisfies dependencies (its Functional Area tag aside, F42 point 7) |
| Disabled | ignored | none; a needed item is new under another slug (see "Disabled items" above) |

**The blank-script class.** A script is usable only when it is published and not blank (§10.14 runs only the published
script). Publishing an empty script is refused with 400 `SCRIPT_REQUIRED` (`script.md` §9.1), and a run of a published
script whose code is empty after trimming starts no job and answers 404 `Script not published not found` (§10.14's
message for no published, enabled script; backend-confirmed 2026-12-12; scope brief C23; D-277). An unpublished blank
script is in this class, not "publish only" (F7, F14).

**Index.html mode.** "Offer to publish it" is only for an unpublished item otherwise usable; a blank script is offered
as a fix like an unpublished item: code the user supplies (never invented), then its publish (F26).

## Missing workflows and prompts

A missing workflow or prompt is designed in LLD-1 §6 and settled at the design gate, then created in Phase 0 (D-77):

- **Workflow (LLD-1 §6.1):** its steps (each one connector operation, with the connection, settings and secrets it
  uses), its triggers, what the app sends (the trigger data `runWorkflow(slug, data)` sends, §10.17, D-282; trigger data
  made only of the keys `wait`, `timeoutMs`, `version`, `maxSteps` or `runAsVariable` is refused: give the workflow
  another input name) and what it reads. A step's connection is checked as a script's is (see "Settings, secrets and
  connections" below).
- **Prompt (LLD-1 §6.2):** its template, variables, output contract and model.

Both are built as `manage-workflow` / `manage-prompt` define them, never restated; this skill never runs a workflow or
invokes a prompt (F2).

## Null labels in lazy selects

For every `domain_query` picklist a lazy select browses (F36), the label attribute must never be null (A-19, D-79). In a
domain this skill designs it is `nullable: false`. In an existing domain whose label attribute is not `nullable: false`,
it is a design-gate `decision` with three answers: make it `nullable: false` (a domain update in Phase 0; records already
null stay out of the dropdown until their label is filled); name a `description_attribute` that is always filled; or
accept that such records cannot be picked from the dropdown (F7).

## Settings, secrets and connections

**The scan (D-72).** The code of every script the app uses, and of each script it imports (`python-sdk.md` §2.6, D-358),
read through `manage-script` or as written in Phase 0 (F14), is scanned for literal `get_env_variable("…")`,
`get_privileged_secret("…")` and `resolve_connection("…")` calls and for connection slugs given to a connector's
`from_connection` (`python-sdk.md` §4.1–§4.4, §8). The Runner mints a token only for a call written with the function's
own name (`python-sdk.md` §4.1), and only a literal name can be recorded, so a call through another name, or a name built
at run time, is flagged when the script is reviewed. What an imported script reads is recorded for the script that is
run: its secrets are allowed for that script's slug (`python-sdk.md` §4.2). An imported script must be published and
share a Functional Area with its importer and with the script that is run (`python-sdk.md` §2.6), so Phase 0 publishes
it before them (D-358).

**The record.** Each finding goes into LLD-1 §5 with the script (in index.html mode, on the script's line in the intake
record's "4. Items the file uses"):

| Kind | Recorded | Fails when |
|---|---|---|
| Setting (`env` variable) | its name, what it holds, an example value, scope `app` as a label; a name the skill designs is prefixed with the app's slug without `app-` (for example `task-line-digest-sender`); a name the script already uses is kept | missing or inactive, or the run's account lacks `variable.view`: `LookupError` "Variable '<slug>' not found or API error occurred" (`python-sdk.md` §4.3) |
| Secret | its name and why, never its value; it must be allowed for the script (an approved allowed-secret entry, consumer type `script`, consumer slug the script's slug) | not allowed, or the run's account lacks `secret.view`: `LookupError` "Secret '<k>' not found or API error occurred", the real cause only in the stderr line `Secret API HTTP error for '<k>': …` (`python-sdk.md` §4.2, D-107) |
| Connection | read through `manage-connection`: exists, active, its connector | see below |

The design gate says, in exactly these words: "A script reads a setting by its name whatever its scope, so two active
settings with the same name make its value unpredictable." (`variables-secrets.md` §10.2)

**Workflows.** A workflow's steps read a setting as `${env:<name>}` and a secret as `${secret:<slug>}`
(`workflow.md` §6.7.2): each is found in the steps read through `manage-workflow`, or as designed, and recorded the same
way in LLD-1 §6.1 (in index.html mode, on the workflow's line in the intake record), with two differences: the secret is
allowed for the workflow (consumer type `workflow`, consumer slug the workflow's slug, `variables-secrets.md` §6.5,
D-387), and the setting has scope `global`, the only scope a workflow reads (`variables-secrets.md` §10.2, D-388), which a
script that shares it reads too. Its triggers are read as well: a webhook trigger's `verifier.secret_slug` names a secret
(`workflow.md` §6.5.2), and a RabbitMQ or Redis trigger can use one; each is recorded and allowed for the workflow the
same way (D-397). A script item a step runs keeps the script's rules.

**Connections (D-360, D-369).** A connection with no `connectorName` in its `cfg_data` was never finished: nobody
completed connecting it in the Portal, and the script gets 404 (`python-sdk.md` §4.4). The tool never shows whether
credentials are stored, so with a `connectorName` the user confirms in the Portal that it is connected, or the script's
first run proves it (D-369). One that is missing, inactive or unfinished is a design-gate `decision`. Missing can also
mean that the user may not see it: such a connection answers as if it didn't exist, or 403 `ACCESS_DENIED` when it is
restricted (`connection.md` §3.3), so the question says both. Inactive (`enabled: false`) is also what a connection
deleted through its connector, or disconnected by the person who signed in, shows (`connection.md` §6.4).

**Where a failure shows.** On a failed run that stderr is the job's `error` (`python-sdk.md` §2.9), where the cause is
read (D-362).

**Nothing is set here (D-72).** No tool writes or reads variables, secrets or allowed-secret entries: an administrator
sets them, the completion checklist's rows for them close on the user's word, never with a secret's value (F45 point 1,
D-210), and the closing summary lists them (F39). Nothing is created or published at this step.

## Schedules and event rules (Phase 0 step 4a)

In full, as F14 step 4a says (D-72):

1. **Scan again.** When a script's code is written or changed in Phase 0, it is scanned again as "Settings, secrets and
   connections" above says and LLD-1 §5 updated; a setting, secret or connection found then is shown before that
   script's save. A missing connection does not stop the save: the script fails only when it runs, and the item goes to
   the closing summary (F39).
2. **Schedule.** A script LLD-1 §5 says runs on its own gets a "set up schedule" step right after its publish (`manage-script` `create_schedule`, or `update_schedule` for one that exists), with the service account LLD-1 §5 names as its `run_as_id` (without one it would run as the published default, else as the user who last saved the
   schedule, `script.md` §10.12; F40); then its next run time is read.
3. **Event rules.** Each automatic reaction LLD-1 §10 records gets a create, then publish through `manage-event-rule`,
   after the domain it watches and the script it runs or the domain it writes to (see "Automatic reactions" below). A
   rule whose `action.run_as_user_id` is set publishes only for a caller holding `event_rule.assign_run_as` (else
   `EVENT_RUN_AS_NOT_AUTHORIZED`, `event-rule.md` §9.1), and a refused publish leaves the rule saved (D-143).
4. **The account's id.** No tool looks up an account's id, so the user is asked for it when it is needed (a UUID, given
   by the administrator), and it is written in no document (P17 point 6). While the account or its id is missing, the
   schedule or the rule (or the publish of a workflow with a schedule trigger) waits: neither saved nor published, never saved without it; it goes to the closing summary with the rows it waits on (F39, F45, D-375).
5. **In the plan.** Both are plan items, each with its approval or inside F38's run; one the user declines, or that
   fails, is listed in the closing summary (`publish.md`, "Still to do"; F39), and its "fix" sets it up later (F45
   point 6, D-138).

## Automatic reactions

F14 step 4c in full (D-351, D-352, D-353). A reaction does one of two things:

- **It runs a script** (`event-rule.md` §6.7). Never a workflow: the rule's job for one stays `pending` and no run starts;
  a workflow that must follow a save is started by the page (F7). The script isn't given the event, so it finds its work
  as way (a) of "Runs that use a connection or a secret" above says (`python-sdk.md` §3.4, D-349), whatever another skill
  says about event values; fixed values go in the rule's `action.input.parameters.param_inputs`.
- **It writes one record directly** (a transaction action, `event-rule.md` §6.8), when the reaction is a single insert,
  update, upsert or delete in one domain and every value is taken from the changed record, is fixed or is the time: no
  connection, calculation, look-up or child record, which need a script. The rule watches a domain (on a file or job rule
  every write fails). `domain` is named and each key of `data` is an attribute read from that domain, since an unknown
  one is ignored without an error; `_expands` is never used. The record id and the `version_token` of the action are
  fixed text, so an update, upsert or delete finds its record by a unique attribute sent in `data` (`core-data.md`
  §10.1), and it never writes a first-write-wins attribute of an existing record. Without such an attribute, or on a
  multi-tenant target domain (the reference doesn't say which tenant the write gets), the reaction runs a script.

**As whom.** Every rule's `action.run_as_user_id` is the service account LLD-1 §10 names; without it the reaction runs as
the platform's automation identity or as a person (`event-rule.md` §6.10). For a script the account needs view and
execute on it and what the script needs (F40, D-350); for a direct write, a data group with the operation's right and
Direct Write on the target domain. Neither the save nor the publish checks this: a missing right shows only when the rule
fires, so an acceptance check makes each reaction fire once and reads its result.

**When it fires** (`event-rule.md` §6.10):

| Event | Fires |
|---|---|
| Insert | always (`op_type` `insert` doesn't match an upsert that inserts) |
| Update | only when a changed attribute has `triggers_version_change` `true` in the domain or doesn't carry that setting (a value a rule set derives never counts) |
| Delete, restore | only when the domain has `track_versions` |
| Purge, link, failed write | never |

In a multi-tenant app it fires for every tenant's records (`event-rule.md` §6.3). A rule with `enabled: false` publishes
and never fires. A rule can start itself, so `domain`, `op_type` and the conditions are set so that what the reaction
writes doesn't match.

**Who publishes it** needs `event_rule.view`, `event_rule.publish` and `event_rule.assign_run_as` from platform roles with
no app and no tenant (`event-rule.md` §3.2, §9.1). **Afterwards**, its event actions show a direct write's refusal; for a
script they say success once the job exists, so the job is read for the outcome (`event-rule.md` §6.10).

## Reuse matching

F8 in full. A similar name or meaning makes a candidate, never a decision; a disabled item is never one (F7, D-78). Per
candidate: list, shortlist, check its schema against what the app needs, then have the user confirm that it is the same
thing and choose reuse, extend or new, through the summary below (never one question per item before it). Each choice
and its reason go into LLD-1. An item chosen to extend is `[to-author]` and gets F14's update, then publish; one chosen
as new is missing (F7). An unresolved `[to-confirm]` blocks the design approval (in index.html mode, Step 9, F26).

**The summary (build modes, D-67).** One message right after the gap analysis, the first after intake. One line above
the list says that a new item starts empty and existing records stay where they are. Then one block per candidate
(F37):

- title: "<n>. <what the app needs> → `<candidate slug>`";
- **Found:** what the candidate holds and how it fits (the fields that match and the ones missing);
- **Default:** the suggested choice (reuse when it fits; extend, naming the fields to add);
- **Other option:** new, with the proposed slug.

It ends with exactly this **Next** block:

**Next** — **Reply:** 'apply all' to take every suggested choice, 'all new' to create every item new, 'one at a time' to go through them, or change some first, for example '3: new, then apply all'. **Then:** I'll record your choices, settle the app's Functional Area (F42) and go on to the design set.

'apply all', 'all new' and 'one at a time' are asked through the host's choice control when it has one, the **Reply:**
line then left out and the free-text answer kept for changes (F37). 'apply all' and 'all new' also confirm that each
candidate reused or extended is the same thing. **One at a time:** each candidate in its own turn, its schema compared
with what the app needs, **Reply:** 'reuse', 'extend' or 'new', **Then:** the next candidate (k of n). With no candidate
there is no summary. Existing items read while intake field 4 (data) is asked may be shown in that turn (active ones
only), with a line saying the reuse choice comes right after intake; nothing about them is asked there (F8).

Index.html mode has no reuse choice: the file's slugs are fixed, so a similar item is reported under F26, never swapped
in (F8).

**Functional Area sub-step.** Right after the reuse choices are settled (or when there is no candidate), the app's
Functional Area is settled as `functional-area.md` says (F42).

## Index.html mode: remediation and mismatch checks

At Step 3 the file's API calls are read where legible and reconciled with what was declared (say when the check is
partial); every result is recorded in the intake record (F26). The file is never edited (F21). Each check names its
action:

| Check | Why | Action |
|---|---|---|
| A slug the file calls but the user did not declare, or declared but never called | the manifests are composed from the declared items (F17) | ask |
| A Core Data call to a multi-tenant domain without `tenant_id` | Core Data takes the tenant only from `parameters.tenant_id` (`core-data.md` §3.5), so the call fails | flag it, then a corrected file or the user's acceptance (F7) |
| An update of first-write-wins attributes without `version_token` and `require_fww_lock: true` | those changes can be dropped without an error (`core-data.md` §10.1) | flag it, then a corrected file or the user's acceptance (F26, D-342) |
| `X-Tenant-Id` sent on every call | P3's consequence, as `baked-values.md`, "The tenant" says | record it in the intake record's "3. Tenant" (D-32, D-85) |
| An earlier `</head>` text (in a comment, script or template in the head) | the runtime config is inserted at the first one (§6.1) and can break that script | flag it, with why |
| No lowercase `</head>` while the file reads the injected config | the global stays undefined, and an app slug taken from the injected `appSlug` is then not sent (§6.1) | flag it, with why |
| Relative URLs or separate asset files | they do not resolve in the frame (§6.3, §2.2) | flag it, with why |
| Code loaded from another site (a script, stylesheet or module `check_html.py` reports) | it runs or loads on the Portal's origin and can change without a new upload | flag it, with why (F26) (D-103) |
| A `javascript:` link in the markup | clicking it runs code with the Portal's rights | flag it, with why (F26) (D-103) |
| API URLs built on the injected `apiBaseUrl` | it has no host (§6.1, §2.1) | flag it, with why |
| A referenced item unpublished and otherwise usable; an unpublished workflow the file calls | the call fails until it is published | offer to publish it (F26) |
| A blank script | it starts no job (see "Classification and Phase-0 actions" above) | offer code the user supplies, never invented, then its publish (F7, F26) |
| A missing static picklist whose values are visible | the call fails | offer to create and publish it (F26) |
| A disabled item the file calls | see "Disabled items" above | flag it as not to be relied on; the user decides (F26, D-31) |
| A schedule-only workflow the file calls | the call starts no run (§10.17) | flag it; the fix is a separate workflow with a `manual` trigger that the file calls instead (a corrected file), the original kept (D-121) |
| A start of an item that uses a connection or a secret, without `run_as_id` | it fails for the app's users unless a default Run As account is named (§10.14, §10.17) | with a default: a corrected file that sends `run_as_id` (recommended) or keeping the default; without one: a corrected file or the user's acceptance (D-384) |
| Anything else missing (a domain, a view, a workflow, a prompt) | the file's calls are fixed | flag it; never invent or create it here (F26) |
| Data or edits kept offline | F44 points 3 to 6 | check like any other call (F44) |

Processes and file sets the file calls are confirmed by the user (see "Reading published state" above), never created.
The fixes are shown as one plan (what will be published, what created, what the user must resolve), recorded in the
intake record's "5. Phase 0", then run as "Running Phase 0" below says: this is the mode's Step 6 (F26).

**Declined fixes.** A declined fix leaves the plan and goes to the intake record's "7. Open items" with what fails
without it and the user's decision: the fix after all, a corrected file (read again as `intake.md` says, "The intake
record, the file's size and the slug it sends (index.html mode)", then these checks rerun on it, F26; any other change
before the app is saved is made as `intake.md` says too, D-40), or accepting that it fails. Accepting is allowed only for
a call the file makes while running, never for a page's or the app's data source. Each accepted failure, and each item
to be authored outside this skill, is marked **Needs manual fix** in the open items with what fails until then and who
must fix it; the user is told so then and reminded of each at the hand-over (`publish.md`, "The copies kept for the
user"; F22, D-31). Nothing declined is skipped silently (F3).

Before Step 9, report any flagged item still missing or unpublished, with what it breaks: a data source that cannot be
resolved keeps the app from opening (the app resolve fails with 500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.2) or fails
the page resolve (`app-page.md` §10.1) (F26).

**Step 9 waits.** This mode has no build, so Step 9 starts only when no intake-record item is `[to-confirm]`, every
Phase-0 plan line is checked, each declined fix has the user's decision, and every page's and the app's data source is
published (by its fix or by the user who authors it) or no longer needed by a corrected file (F26, D-31).

## Running Phase 0

Phase 0 runs after the preview approval (in index.html mode right after Step 3, with only the fixes the user accepts,
F26) and brings every config item the app needs to a published, usable state through its skill (F14, D-13). Each write
is on its owning skill's card with its own yes, unless inside a confirmed "Save and publish all" run (F3, F38).

1. **Plan first.** Before the first save, show the computed plan, recorded in LLD-1 §1 (in index.html mode the intake
   record's "5. Phase 0"): position, type, slug, action (create, update, publish, set up schedule, or the later update
   that restores a cycle reference) and what it depends on (F14).
2. **F38's choice**, as `SKILL.md`, "Running a plan: one at a time or all" says (not restated here).
3. **Two passes (D-68).** Every save first, in plan order, then every publish in the same order, so a save error stops
   Phase 0 before anything is published (saves check no references: a domain's picklist and `fk_config`, a picklist's
   source and a data view's query are not checked at save). The update that restores a cycle reference, and its
   publish, come last.
4. **Scripts, schedules and event rules:** see "Schedules and event rules (Phase 0 step 4a)" and "Automatic reactions"
   above.
5. **Workflows and prompts (F14 step 4b, D-77).** A prompt is live as soon as it is created (`prompt.md` §14.4), and its
   slug is taken while it exists, disabled or not, and cannot change once saved; only a permanent delete frees it
   (`prompt.md` §6.1, §8.7). So its slug is checked before its card by reading it through `manage-prompt` (a slug found,
   disabled or not, is taken, as P16 says), it is created in the save pass, and the plan marks it "live at create". A
   workflow is created or updated in the save pass and published in the publish pass; its publish makes a new version
   live and starts any schedule or webhook trigger it declares, which its card says in plain words. When its steps or triggers are written or changed in Phase 0, they are read again as "Settings, secrets and connections" above says and
   LLD-1 §6.1 updated; a setting, secret or connection found then is shown before its save (D-397). A schedule trigger
   carries the service account LLD-1 §6.1 names as its `config.run_as_id` (`workflow.md` §6.5.3; F40); while that
   account or its id is missing, the workflow is saved but not published, and its "fix" adds the id to the trigger, then
   publishes it. One a page starts too is published without its schedule trigger, which the "fix" adds with the id
   (D-375). Neither is run or invoked here (F2).
6. **Functional Area.** Each item takes the app's code as F42 point 7 says (a new or extended item in its own save; a
   reused item that needs nothing else, one area-only update; an item already carrying the code, nothing).
7. **Resolve check.** After its source is published, resolve every picklist the app uses once, a static one too (it
   answers 409 when its last publication was disabled, D-305; a static one read through `/values`, in an app that kept
   the published values or a file used as is, is not resolved, D-304). An error or null values is a failure, except
   for a picklist sourced from a workflow or script, whose resolve answers `deferred: true` instead of values
   (`picklist.md` §10.1): that is expected.
8. **Removals and renames.** A published item may only reference items and fields that are published: for an addition
   the source goes first; for a removal or rename, its users are updated first, then the source (F14).

App pages, then the app, always come after Phase 0 (F18).

## Phase-0 order and when it is done

**Dependencies (F14 step 1).** The graph is built from the items being changed:

| Item | Depends on |
|---|---|
| Domain | the picklists its attributes bind; the domains its relationships target |
| Data view | the domains and views it reads (builder sources, and `usdf.<name>` in `direct_sql`) |
| Dynamic picklist | its source domain, view, script or workflow |
| Script | the scripts it imports (F7, D-358) |
| Workflow | the scripts, domains, data views and prompts its steps call (its steps' connections are checked, never created, F7) |
| Report | the scripts, domains and data views its data sources run (F30) |
| Event rule | the domain it watches and the script it runs or the domain it writes to (F14 step 4a) |

A published, usable item satisfies a dependency and is not re-ordered.

**Order (step 2).** Repeatedly take the items whose dependencies are all done; when several are ready, take scripts,
then prompts, then picklists, then domains, then data views, then workflows, then reports, then by slug, so the same
design always gives the same plan.

**Cycles (step 3).** Find the item that can be done first: a picklist when the cycle has one (picklist publish never
checks its source); otherwise the item whose reference into the cycle can be left out for now. Create and publish it
without that reference, do the items that depend on it, then update it to add the reference back and publish it again.
An item that is already live is never published without a reference it has today; if no item in the cycle can be done
first, stop and ask the user.

In the build modes, Phase 0 is done when every line of the Implementation Checklist's §5.2 holds; then the build may start (F14).

In index.html mode, which has no build, Phase 0 is done when every line of the intake record's Phase-0 plan is checked; it gates Step 9 (F14, F26, D-25).

## Multi-tenant domains

A domain the app uses whose schema has `multi_tenant: true` cannot be read or written without a tenant
(`TENANT_REQUIRED`, `core-data.md` §10.1, §10.2), and a write whose foreign key targets one can fail without it
(`FK_TENANT_REQUIRED`, `core-data.md` §10.1, §6.3.3). Core Data takes the tenant only from `parameters.tenant_id`
(`core-data.md` §3.3, §3.5).

- **Build modes.** Raise it with the user as a `decision` (D-24): keep the domain, with one tenant for every environment
  (the tenant and its scope as `baked-values.md`, "The tenant" says, read then in the Step 3 environment message,
  `baked-values.md`, "Environments"; P3), or replace the domain. The answer goes into LLD-2 and the domain into
  `surface.json` `multi_tenant_domains` (F20, P3).
- **Index.html mode.** Nothing is baked (F21): it is only a check on what the file sends, never a tenant to bake,
  recorded in the intake record (F26) (see "Index.html mode: remediation and mismatch checks" above).

**Reports.** For each report the app runs, read each `domain_query` (record) source on a multi-tenant domain (listing that domain in `multi_tenant_domains` too) with its `app_slug` mapping and parameter (P3, F30, D-126):

| Found | Action |
|---|---|
| The mapping with every guard and this app's slug in the `enum`, or a fixed `app_slug` of this app | nothing |
| Every guard, but this app's slug missing from the `enum` | add it through `manage-report` in Phase 0 (`[to-author]`; no other app breaks) |
| A fixed `app_slug` of another app | the parameter, its `enum` holding that slug and this app's, its `default` that slug, so runs that send none read as before (`[to-author]`) |
| No `app_slug` mapping, or a parameter missing a guard | a `confirm` naming what changes (runs from anywhere that send no `app_slug` then fail with 400 `Parameter validation failed`): yes → the parameter declared `required` with the mapping (`[to-author]`); no → replace the source or the report |

**Dynamic picklists.** Flag as a `decision` a dynamic picklist whose `domain_query` source is a multi-tenant domain: its
resolve gets no tenant, since the app sends no `X-Tenant-Id` on a resolve (`picklist.md` §3.1, §10.1, D-107), and the
docs don't say what it then lists (F7).

**Data views (D-246).** Each data view the app runs, or a `data_view` picklist reads, whose source domains (its
definition, read through `manage-data-view`) include a multi-tenant one is flagged for its design-gate `decision`, in
any app: its run carries no tenant (§10.25, P3; F7, F40).

**Child writes and expands (D-318).** A write's `_expands` children and bundle items inherit the request's `parameters`,
`tenant_id` included (`core-data.md` §6.3.1, §6.3.2), so they need no flag when the request's own domain is in
`multi_tenant_domains`. On any other domain the helpers send no tenant, so flag as a `decision` a write there whose child
or item is of a multi-tenant domain (refused with `BUNDLE_FAILED` or `COMPOUND_FAILED`, `core-data.md` §6.2, §10.1) and a
read there whose `expands` names one (it comes back empty without an error, `core-data.md` §10.2). The two answers (F7):
read or write those records in calls of their own (recommended: their domain is in `multi_tenant_domains`, so the helpers
send the tenant; a save of both is then two writes, the first kept when the second fails, and the page says which part
was saved), or leave that part out.

**Reference-key defaults (D-297, D-302).** An attribute whose `default_value` has `source` `refkey` takes its key from a
generator published for exactly the tenant the write carries (`core-data.md` §6.4). On a domain in
`multi_tenant_domains`, or a child written under a record in one, no Portal-published generator is found and every insert
fails: that gap and its two ways are raised at the design gate as F7 says (`design-gate.md`).

## Offline requests

Offline asked for in the description (field work, no signal, offline use) is raised as F44 says, with `offline.md` read
then; it is never an intake field (F44 point 2). In index.html mode a file that keeps data or edits offline is checked
against F44 points 3 to 6 at Step 3 (see "Index.html mode: remediation and mismatch checks" above).
