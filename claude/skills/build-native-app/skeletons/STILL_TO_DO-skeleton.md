# Skeleton — Still to do (the closing message of a build or an amend)

The last message of the pipeline (F39): what still needs someone's action once the app is live, for the user
and for a Pivotly administrator, then the choice to wait. Fill it from the build's records; never invent an
item.

**How to use:**

- Keep only the sections that have something in them, in this order. With nothing left at all, send only the
  "**Open the app:**" line (when this run published or republished the app) and the line under "Nothing left",
  and no choice.
- Open the message with the "**Open the app:**" line when this run published or republished the app (F18, F39);
  otherwise leave it out.
- Plain words first (the user may not be technical): name what the user sees in the app ("the Submit button on
  Timesheets"), explain a platform word once in brackets ("workflow (an automated process)"), and put slugs and
  other technical names in the last column only. The administrator section stays exact.
- Number the items **across the whole message** (1, 2, 3 … through every table), so the user can answer
  "3 and 7 done", "fix 4" or "change 10".
- **Impact**, most serious first, in these words only: **Nobody can open the app** · **A page doesn't work** ·
  **One feature doesn't work** · **Changes later will be hard** · **Might not open** · **Not tried yet** ·
  **Rarely used**. Each table is ordered by impact; the tables of "What isn't working yet" are ordered by their
  most serious row.
- The administrator tables are shown in full here; their step-by-step Portal instructions are only in the file
  made from `ADMIN_SETUP-skeleton.md`.
- Every item is also a row of the completion checklist kept beside the app (F45): add its ID, `C-<n>`, in the
  item's first cell after its number (`3 · C-5`), so "fix <n>" and a later session can both name it; the
  administrator file's first cell holds the ID alone.

---

<when this run published or republished the app:> **Open the app:** <Portal address>/applications/<app_slug>

**Still to do**

<App> is <live / saved but not published>; <n> of <m> acceptance checks passed. <k> things are left for you
and <j> for your Pivotly administrator.

## What isn't working yet

### Checks not done or not passing
| # | Impact | Check | Where | Status | Blocked by | What to do |
|---|---|---|---|---|---|---|
| <n> | <impact> | <the check, in plain words> | <page, or "a script"> | failed: <what happened> / not run | <item numbers> / — | <for example "try it in the app and tell me what happened"> |

### Known problems you agreed to leave for now
| # | Impact | What doesn't work | Until it's fixed | How to fix it | Recorded in |
|---|---|---|---|---|---|
| <n> | <impact> | <in plain words> | <what fails> | <the ways that apply, for example "add the missing list (you give its definition) · or a corrected index.html"> | <intake record, open item k> |

Reply "fix <n>" to go through the ways to fix that item.

### Things the app relies on that aren't ready
| # | Impact | What isn't ready | Where you'll notice | What to do | Technical name |
|---|---|---|---|---|---|
| <n> | <impact> | <for example "the approval process (an automated workflow) isn't switched on"> | <page › button> | <"I can publish it: reply fix <n>" / "ask your administrator, then tell me"> | <workflow / prompt / process / file set `<slug>`> |

### Automatic runs not set up
| # | Impact | What it does | When it should run | Until then | What to do | Technical name |
|---|---|---|---|---|---|---|
| <n> | <impact> | <in plain words> | <for example "every Monday, 8:00 (Singapore time)"> | <what doesn't happen> | I can set it up: reply "fix <n>" | `<script slug>` |

### Automatic reactions not set up
| # | Impact | When this happens | This should happen | Until then | What to do | Technical name |
|---|---|---|---|---|---|---|
| <n> | <impact> | <in plain words> | <in plain words> | <what doesn't happen> | I can set it up: reply "fix <n>" | `<event rule slug>` |

### Where the app is stored
| # | Impact | What's wrong | Where you'll notice | What to do |
|---|---|---|---|---|
| <n> | Nobody can open the app / Might not open | the app is stored with <provider>, which the app will likely not open from | <the app shows an error> | ask your administrator to enable Local Storage, then reply "fix <n>" and I'll move the app there |

### Other environments
Rows for each environment other than the home one (D-114, D-115), each with the impact **Nobody can open the app**
for that environment, except the "One feature doesn't work" row of an environment built without an app value: an
incomplete one gets the "not built" row; every built one gets the "after each move" row, since this app reaches it
only through the config transport, which does not yet carry its file; and the one-time row comes for a new app or a
newly added environment, and at an amend only when the change adds something to set up there, naming only that. A
tenant the user did not know for an environment the server lists is in "For your administrator" instead.
| # | Impact | Environment | What's missing | What to do |
|---|---|---|---|---|
| <n> | Nobody can open the app | <environment> | not built: its <API address / tenant> was not given | reply "env <n>" with the value: I'll build it and upload it beside the others; until then, don't move the app to <environment>: nobody could open it there, and your administrator would have no file to set up |
| <n> | One feature doesn't work | <environment> | <what, in plain words> is empty there: its <app value> was not given | reply "env <n>" with the value: I'll rebuild it and upload it beside the others |
| <n> | Nobody can open the app | <environment> | moving the app there (the config transport) assumes <environment> already has what it needs, under the same names: <only the kinds the app has, in plain words:> where its file is kept · its links to other systems · the accounts it runs as · who may use it and what they may see · the settings and secret keys it and its scripts use · its automatic runs · its area (how its items are grouped in Pivotly) | your administrator in <environment> sets them up once, part before and part right after the first move, or the move that brings a change that needs them (section 9 of the setup file); I can't check them there |
| <n> | Nobody can open the app | <environment> | the move brings the app but not its file, and the app still points at the <home environment> folder | after each move, your administrator in <environment> sets it up (section 9 of the setup file) |

## Who can't use the app yet
| # | Impact | Who | What they can't do yet | What to do |
|---|---|---|---|---|
| <n> | <impact> | <group of people> | <in plain words> | send the setup file below to your Pivotly administrator |

## For your administrator

### 1. Data groups (what data each group of people can reach)
**<data group>** · for the role(s) <role names>

| Data set | Read | Insert | Update | Delete | Purge | Direct Write | Attribute default | Elevated |
|---|---|---|---|---|---|---|---|---|
| `<domain or data view>` | ✓ | ✓ / — | ✓ / — | ✓ / — | — | ✓ / — | Include | — |

| Hidden attribute | Data set | Read | Write | Unmask |
|---|---|---|---|---|
| `<attribute>` | `<domain>` | — | — | — |

<only when a grant has a row rule:>

| Row rule on | Operation | Only rows where | Why |
|---|---|---|---|
| `<domain or data view>` | Read | <in plain words, for example: the record was created by the person reading> | <why> |

*A data-access change made in Pivotly can take up to 15 minutes to apply.*

### 2. Roles
| Role | Data group | Scope | App / tenant | Assign to | For |
|---|---|---|---|---|---|
| <role> | <data group> | `app` / `tenant` | `<app-slug>` / <tenant name> (`<tenant UUID>`), as you gave it: not checked | <user group> / each person directly, each a member of the tenant | <what they do> |

<only for `tenant` roles:> *These roles are bound to tenant <name>. Assign them to each person, not to a user group:
a user group's tenant roles don't count for permission checks. Each person also needs their user group's app role: the app role opens <App>, the
tenant role lets them see <name>'s records, in reports too, and run its actions.*

<when the pages make a call of F40's services role (D-303):> *Create the platform role `app_<app>_services`
(scope `platform`) with its permissions in section 3, or add the ones it lacks if it already exists, and assign it to <user groups> with no app and no
tenant. These permissions count only from platform roles: on <App>'s own roles they do nothing.*

<only when a page lists a user group's members (D-241):> *Give user group <user group> exactly the code
`<app_slug>-<role_code>`: <App> finds it by that code to list its people on <pages>, and shows an error if no user
group has it.*

<only when the design gate changed the app's system to `core` (D-247):> *Set the system of each of <App>'s
roles (<roles>) to `core`: they were made while <App>'s system was `<system>`, and its data views, process-engine
calls and reports count only roles of the system `core`. The Portal's role form sets a role's system only when the
role is created, so change each one through the roles API: `PUT /v3/iam/roles/{id}` with the role's current `code`,
`name`, `description`, `scope` and `appSlug` (and `tenantId` for a `tenant` role) sent unchanged and `systemSlug`
`core` (`roles-permissions.md` §10.10: those fields are required and always written). Done when you say so (a
`confirm` row).*

<only when the app's pages start runs:> *The app roles also hold the access grants in section 4, so the people in
<user groups> can run <App>'s scripts, workflows, prompts and reports and the
script sources of its reports: a run they start is checked again when it is queued, where an access grant counts from any
of their roles.*

### 3. Permissions per role
**<role>** · data group: <data group>

| Group | Permission | What it unlocks |
|---|---|---|
| Opening the app | `app.access` | open <App> |
| Pages | `<page_slug>.view` … | <pages> |
| Actions | `<page_slug>.<action>` … | <actions> |

<when the pages make a call of F40's services role:> **`app_<app>_services`** · no data group (D-303)

| Group | Permission | What it unlocks |
|---|---|---|
| Platform services | `picklist.resolve` · `picklist.view` (only when the app kept the published-values read, or its file, used as is, reads `/values`, D-304) · `report.execute` · `folder.download` · `attachment.view` (whenever attachments are used: an upload reads the list first) · `attachment.create` · `attachment.download` · `attachment.delete` (only when a page removes or replaces attachments, D-308) · `transaction.view` (a queued write a page follows) · `variable.view` (a value the app reads, or a setting a script or workflow that runs as the person reads) · `prompt.execute` · `script_job.view` · `workflow.view` · `workflow_execution.view` | <dropdowns, reports, attachments, the values the app reads, runs> |
| People lists | `group.list` · `user_group.list` | <only when the design gate chose reading a user group's members in the app:> the people lists on <pages>; anyone with this role can list every user group and its members, emails included |

*For a role of <App> (scope `app` or `tenant`), the role editor lists <App>'s own permissions and the platform's,
which stay locked unless you hold `role_permission.manage`. Every permission above on such a role is one of <App>'s
own. <when the pages make a call of F40's services role:> `app_<app>_services` is a platform role, so it takes the platform's permissions; they do nothing on <App>'s
own roles (D-303).*

<only for a ported app that read role members in the app (D-241):> *Before <App> lists its people: take
`role.list` and `user_role.list` off <role>, give `group.list` and `user_group.list` to `app_<app>_services`
(D-303), put <role> on user group <user group> (code `<app_slug>-<role_code>`) and move the people who held <role> directly into it.*

<only when the checklist has the row for it, for an app built before D-303:> *Take <codes> off <role>: on <App>'s own
roles they do nothing. Done when you say so (a `confirm` row).*

<only when the checklist has the row for it, after <App>'s runs moved to a service account (D-363):> *Once <actions> have passed the
acceptance checks, not before, take `connection.view` and `secret.view` off `app_<app>_services`: <App>'s users no longer need
them. Done when you say so (a `confirm` row).*

<only when the checklist has the row for it, after <App> switched from the published values to resolve (D-304):> *Once <App>'s dropdowns have passed the
acceptance checks, not before, take `picklist.view` off <role>: <App> no longer needs it. Done when you say so (a
`confirm` row).*

### 4. Folder grants
| Folder | Role | Level | Why |
|---|---|---|---|
| <folder path> | <roles> | read / write | <why> |

<only when there are any:> access grants on items (the `app` roles' scripts, workflows, prompts and reports and its reports' source scripts;
each process the pages resolve or run, D-303; a workflow that requires access grants; the platform role assigned to a scheduled run's service account; the platform
role assigned to the account that a report, script or workflow a page runs, or an automatic reaction, runs as):

| Item | Type | Role | Access | Why |
|---|---|---|---|---|
| `<slug>` | script / workflow / prompt / report / process | <app role; for a service account, the platform role assigned to it> | view and execute / view | <why> |

<only when there is a scheduled run:> *A platform role of its own, assigned only to <service account> with no app and no tenant (never an app role), holds its
access grant and also `script_job.create` (a script) or `workflow.execute` (a workflow): its schedule's Run As
checks ask it of the account. It also holds what the item itself needs: <only those it needs: `connection.view`, `secret.view`,
`variable.view`, the permission of each Pivotly call its script makes>. These are outside the access grants, and no app role holds them.*

<only when an automatic reaction runs a script or writes a record:> *The service account of <reaction> holds, on a `platform` role of its
own assigned with no app and no tenant, view and execute on <script> and what that script needs, or, for a record it writes directly, a data group with
<Insert / Update / Delete> and Direct Write on <domain>. Pivotly doesn't check this when the reaction is published: a missing right
shows only when it fires.*

<only when a report runs as a service account (D-248), or a page starts a script or workflow as one (D-348: that item in
<report>'s place, with `script_job.create` or `workflow.execute` in place of `report.execute`):> *A `platform` role of its own, assigned only to <service
account> with no app and no tenant (never an `app` role), holds `report.execute`, the access grants on <report> and
on each script its script sources run, and what those scripts need <only those they need: `connection.view`, `secret.view`, `variable.view`, the permission of each Pivotly call the script makes>, and
its data group holds Read on exactly <report>'s sources, or, for a script or workflow, the rights it needs on each domain it reads or writes (Read, Insert, Update or Delete, with Direct Write for a write) (in a multi-tenant app, with a row rule on the run's tenant on
each view over a multi-tenant domain, unless the Technical Design's §10 records the exposure, as it always does for a function-backed view): everyone who runs
<report> sees what it shows. Everyone in <user groups> needs a live delegation to the account; it lets them run
anything the account may run. The delegation of <the tester's user group, as F30 defines it> is checked by the acceptance run; each of <the other user
groups, by name> needs its delegation from the administrator, who gives and verifies it (the account <service
account>, the report <report>): it doesn't block completion.*

<only for the app's base folder:> *Keep <folder> to the roles above: it holds the app's source and design
documents.*

### 5. Script and workflow settings and secrets
| Name | Type | Allowed for / scope | Value | Used by | For |
|---|---|---|---|---|---|
| `<name>` | setting (`env`) | scope `app` (label) / `global` (a workflow reads it) | <example value> | <script or workflow, in plain words> | <what it holds> |
| `<name>` | secret | allowed for script / workflow `<slug>` (approved) | set in the Portal; never shown | <script or workflow> | <why> |
| `<app_slug>-<name>` | setting (`env`) read by the app | scope `app` (label) | <example value> | <the page that reads it, in plain words> | <what it holds> |

*A script reads a setting by its name whatever its scope, so two active settings with the same name make its
value unpredictable.* <only when the app reads a setting:> *A setting the app reads is visible to every user of the
app: it never holds a secret.*

### 6. Connections
| Connection | System (connector) | Status | Used by | For |
|---|---|---|---|---|
| `<connection slug>` | <system> | missing (or not visible to the person who built the app) / inactive / not finished | <script> | <what it's for> |

### 7. Storage location
| Location | Why |
|---|---|
| `fsl-local` (Local Storage) | the app will likely open only from Pivotly's own storage |

### 8. Functional Area
| Area | Code | To do | Why |
|---|---|---|---|
| <name> | `<code>` (slug `fa-<code>`) | create and publish / re-enable and publish / publish | groups <App>'s items in the Portal; ask <user's name> to tag the items afterwards |

### 9. Other environments
| Environment | File | Where it is now | Once, before the first transport | Once, right after the first transport | To do after each transport |
|---|---|---|---|---|---|
| <environment> | `index.<environment>.html` (<size> bytes, SHA-256 <hash>), or "not built yet: it lacks <API address / tenant>"; the tenant to use there, when the user did not know it: <tenant name, or "to be given"> | <location › folder › v<N>> in <home environment> | <for a new app or a newly added environment:> the storage location `<storage location slug>` (same slug, enabled); <only what the app has, also what was already in place here; at an amend of an app already there, only what the change adds:> the user groups <names>, with their people; <when the pages make a call of F40's services role:> the platform role `app_<app>_services` with its permissions, assigned to them with no app and no tenant (D-303); the connections <slugs> (same slugs); the script and workflow settings and secrets <names> (same names, its own values); the app's settings <slugs> (same slugs, its own values; one holding the service account of a report, script or workflow a page runs comes after); the Functional Area `<code>`; the Run As accounts <names, or "as named here"> (same names and permissions) of its scripts, workflows and event rules; the event rules' tenant `<tenant slug>` | <only what the app has, also what was already in place here; at an amend of an app already there, only what the change adds:> the data groups <names> with their data access; the app roles <names> with their permissions, each assigned, and each one's data group; the access grants of the app roles on <the scripts, workflows, prompts, reports and processes its pages use, and the scripts its reports' script sources run, an item that runs as a service account, and such a report's source scripts, apart>; <only when a page runs a report, script or workflow as a service account:> that account, its role with its permissions and access grants (the item and, for a report, each script its script sources run), its data group, its variable and the delegations of <user groups>; <only when an automatic reaction runs as an account:> that account's role, with its access grant or its data group; the tenant roles, created bound to its tenant and assigned; the automatic runs, with the same Run As <only for a multi-tenant app:> and its tenant; the folder grants other than "Report Outputs"; `read` on "Report Outputs" once it exists | upload it to a new folder in `<storage location slug>` in <environment>, point the app at that folder, publish; a tenant "to be given": reply with it so the app is rebuilt |

**The setup file for your administrator:** <file name> (<PDF / Markdown: why not PDF>). It has every table above
with step-by-step Portal instructions.

## Decisions you put off
| # | What you put off | What the app does for now | To pick it up | Reference |
|---|---|---|---|---|
| <n> | <in plain words> | <in plain words> | reply "change <n>": I'll start a change to the app | <OI-…> |

## Keep these files
| What | Where | Why it matters |
|---|---|---|
| The app kit (design documents and source) | in Pivotly: <location › folder › v<N>> [<Portal folder link>]; and <your folder> | needed to change the app later |
| The copy I gave you | <your folder> | a second copy |
| The builds for the other environments | in Pivotly, beside the app: `index.<environment>.html` in <location › folder › v<N>> | needed in each environment after every transport |

<when the kit couldn't be stored, this row moves up to "What isn't working yet" with impact "Changes later
will be hard": **Only copy:** the app kit · <your folder> · Pivotly couldn't store it; without it, changing
the app later means rebuilding it.>

## Nothing left
<App> is live and nothing is left to do.

---

**Next** — choose "Wait and check" (recommended): tell me what's done ("all", or the numbers) and I'll check
what I can, then show this list again, until it's empty. Or "Finish now": the list is kept beside the app in
Pivotly (`<app_slug>-checklist-r<R>.md`); when your administrator is done, tell me, in this session or a new one,
and I'll check it. <when the checklist couldn't be stored in Pivotly:> It's only in your working folder and the
copy I gave you. You can also reply "fix <n>" or "change <n>".
