# Design gate (Step 4)

Read at Step 4, and again when the user asks for a snapshot later (F10). This is the design gate (K-01) and its delivery-verified approval (K-02, D-65). Steps 1–3 are done before the gate starts: the storage location and folder chosen, or, while none is enabled, both recorded as waiting for the administrator (F5, D-136, D-147). Index.html mode skips the documents, not the wiring (F21, F26); it never builds, and there Phase 0 gates Step 9 (F14).

## Optional documents

Asked once per app, at the start of Step 4, before the notice in "Before the first document" below (F10, D-229). Never asked in index.html mode, on an amend, or in a full design gate run for a saved app (the port cycle of F19 step 0, F28 path 2), where the user can still ask for a snapshot (D-258). The port of a new app asks it the same way. Documents 03, 05 and 06 are read by no later step, so they are optional snapshots, never part of the design set (F10).

Say, in exactly these words:

Before I write the design set: three more documents are optional. Each is a snapshot of the approved design, written after you approve it and kept only in this working folder or session: it is never part of the app kit, and later changes to the app don't update it. Each one you choose makes the design step longer, the two slide decks most, since they need a .pptx build.

followed by the three as a list:

- 03 Technical Design deck (.pptx, for technical leads)
- 05 Functional Walkthrough (one run of the app, in plain words)
- 06 Functional Design deck (.pptx, for end users and executives)

then this **Next** block:

**Reply:** 'none', or the documents you want, for example '03 and 05'. **Then:** I'll write the design set (11 documents) and come back when it's ready for you to open.

| Host | How it is asked |
|---|---|
| Choice control with a multi-select | Options 'None' (recommended, first) and the three documents, each with its one-line description above; any subset may be chosen, not all-or-nothing (F37's one exception, D-229) |
| No multi-select | The **Next** block written in text |

The choice is written on the Implementation Checklist's §1 line "Snapshots chosen at Step 4": the documents chosen, or "none" (also when the question is not asked, D-258). It is read back from there after the approval, so a session break before the approval keeps it; an amend never reads or changes that line (D-259).

## Before the first document

Then, before the first document is written, tell the user in one message, in exactly these words:

Starting the design step: I'm now writing the app's design set (11 documents). This takes a while, often several minutes, and I'll come back when they're ready for you to open.

It waits for nothing, so it has no **Next** block (F37), and the authoring starts in the same turn (D-102).

Index.html mode writes no design documents, so it gives no notice; an amend gives F19 step 4's notice instead. In a port the count stays 11: `00_SOURCE_ANALYSIS.md` was already written at Step 1b.

Before any code: no scaffold copy, no package install for the app and no build; F12's deck dependencies, when a deck was chosen, are not the app's (F10, D-111).

## The design set

Authored in full from `skeletons/`, in this order, as files `01_…`, `02_…`, `04_…`, `07_…`–`14_…`; the numbers are kept, never renumbered (F10, D-229):

| # | Document | Skeleton | Owns (F10) |
|---|---|---|---|
| 00 | Source Analysis, `00_SOURCE_ANALYSIS.md` (a port only: written at Step 1b, first in the set, F43) | `SOURCE_ANALYSIS-skeleton.md` | the study of the source |
| 01 | Technical Design | `TECHNICAL_DESIGN-skeleton.md` | the data and capability mapping (§5, the traceability spine) and § Exceptions (§10, the only waiver path) |
| 02 | Scenario Walkthrough | `SCENARIO_WALKTHROUGH-skeleton.md` | one run, call by call |
| 04 | Functional Design | `FUNCTIONAL_DESIGN-skeleton.md` | plain words; §8 "Who uses the app" |
| 07 | LLD-0 Keystone | `LLD0_KEYSTONE-skeleton.md` | slugs and values |
| 08 | LLD-1 Data Layer | `LLD1_DATA_LAYER-skeleton.md` | domains, picklists, views, scripts, workflows, prompts, §9 data access per role, event rules |
| 09 | LLD-2 Client Runtime | `LLD2_CLIENT_RUNTIME-skeleton.md` | runtime: §6 (Sign out), §6a baked values, §9 Offline |
| 10 | LLD-3 API Consumption | `LLD3_API_CONSUMPTION-skeleton.md` | endpoints |
| 11 | LLD-4 Manifests | `LLD4_MANIFESTS-skeleton.md` | manifests; §7 Roles |
| 12 | Implementation Checklist | `IMPLEMENTATION_CHECKLIST-skeleton.md` | the gates: §5.1 before the approval, §5.2 before the build |
| 13 | App Maintainer Guide | `APP_MAINTAINER_GUIDE-skeleton.md` | how to change the app |
| 14 | Testing Strategy | `TESTING_STRATEGY-skeleton.md` | `verify`, `check_surface.py`, the acceptance run |
| — | `pivotly-open-issues.md`, the tracker | created first: `python3 <skill>/scripts/issues.py init --feature <app_slug>` (F27) | the open items (OI ids) |

In a port the set is delivered with `check_docset.py <docset> --port`, which requires `00_SOURCE_ANALYSIS.md` (F43). LLD-2 follows `runtime-contract.md`, and LLD-3's rows follow `endpoints.md`.

### Pages, layout and look

The Technical Design's §4 holds one row per page and, as each policy says:

1. **Layout** (F29, D-53, D-55). Generate mode: the `src/pivotly/shell.json` settings (`layout` `header` or `sidebar`, `logo`, `icons`, `user`, `signOut`), confirmed in the design set; any other layout wish (a user block, data in the menu, another arrangement) is recorded as a gap in the open items, and handoff mode is offered in exactly this sentence: "Describe mode builds the standard layout: a top bar or a full-height side menu, your logo, an icon beside each page, and your name in the menu; anything else in the layout needs a design, a Claude Design handoff or a source with its own layout." The other build modes: each element of the design's layout and where it is built under `src/shell/`, and every shell read with its claim (a view read always declares one, `<app_slug>.<name>`). How the layout is built: `frontend.md`, "The layout (`src/shell/Shell.jsx`)".
2. **Detail pages** (F31, D-58). Each with what opens it (the page, and the row click or action) and the params it opens with (`id`, `mode`), the same in `surface.json` (`"show_in_menu": false`, `"params"`), the app's `pages[]` and `preview.js`.
3. **Forms**: see "Forms and detail pages" below.
4. **Look**, in handoff mode (F35, D-62): the font and its source (an `@fontsource/<font>` subset of the weights used, the handoff's font files, the user's upload, or the named stand-in), the colour scheme (`light`, `dark` or `auto`), what goes in `src/styles/app.css` and in each CSS module, `src/pivotly/design.json`, and each icon replaced or left out. In every build mode §4 records which colours are used and where they came from (the user's, or Pivotly's default, F35).
5. **"Handoff files" table** (the Technical Design's section 4.1, handoff mode, F32, D-59). Every file of the handoff, read in full before the pages are derived: the file (its path inside the handoff), its kind (`design source`, `static html`, `screenshot`, `screenshot (rendered)`, `readme`, `asset`, `other`), how it was read (`yes — <how>`), what was taken from it, and for a screenshot the page or pages it shows.
6. **Design fidelity map** (the Technical Design's section 4.2, handoff mode, F33, D-60). One subsection per page, detail pages included, headed by its `page_slug` in backticks; one row per element of the screen, with the columns Element, In the design, Built with, Status, Reason, Accepted. Statuses: `exact`, `same look, other means`, `substitute`, `not built`; `exact` and `same look, other means` count as matching. Only a forced change is a substitute or not built; a scaffold limit that forces one is raised as a `decision`. A date, time, number or amount the design draws as a plain text box is built with `TypedInput`: `same look, other means` (F41). Each substitute and element not built is written with Accepted `pending` and delivered so, never asked about before the documents are delivered, then settled with the design decisions after receipt (F11 phase 3); `yes` is written only on the user's answer, and a refused one is built as designed or logged as a `decision`.
7. **Handoff check** (F33). `python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder> --pending` passes before the documents are first delivered, and the same command without `--pending` at the review before approval (a line of the Implementation Checklist's §5.1).
8. **Dynamic picklists** (F36, D-63). Each dynamic picklist a page uses, with its source type: a `data_view` one's saved value is shown as stored when it is outside the loaded pages; a `domain_query` one's label is read from its domain, and that read grant is raised as a `decision`.

### Reports

Each printable view is a pair of published `html` reports from one template, output `html` for the preview and output `pdf` for the download (F30, D-248). §4 records each pair, its parameters and where each value comes from (sent explicitly by the page, never left to a `{{userId}}`, `{{tenantId}}` or `{{now}}` default, §10.21), its sources, and the grants it needs; for a record source on a multi-tenant domain its `app_slug` parameter, `enum` and mapping (P3). How the pages run them: `data-layer.md`, "Reports".

Each report gets one `decision` naming both risks: the "Report Outputs" grant lets a user download any report file in that folder whose id they hold (§10.9), and any holder of `report.execute` can read any run of the report by id (§10.22); the grants are an administrator's (F2, F18).

**Run As** (F30, D-248). For a report whose data every app user may see and none of whose sources maps `app_slug`, that `decision` also offers Run As; the user-group path stays the default. When chosen, §4 records:

| Part | What |
|---|---|
| Account | a service account made for this report alone, one per environment: never one a schedule, script, workflow, event rule or another report runs as, never an existing account; it never holds the app's `app` or `tenant` roles |
| Variable | `<app_slug>-run-as-<name>`, holding the account's id in each environment (LLD-2's values table), read with `variable.view` on the services role |
| Role | a platform role of its own, assigned only to that account with no app and no tenant (never an `app` role): `report.execute`, the access grant on the report (view and execute) and, for a script source, the grant on its script and what that script needs (F40, D-350) |
| Data group | Read on exactly the report's data-view sources and record-source domains, and the rights a script source needs on each domain it reads or writes; in a multi-tenant app, a data-view source over a multi-tenant domain gets a row rule on the run's tenant, or the exposure is recorded in TD §10; a function-backed view always takes the record, since row rules are not applied to it (§10.25, D-398) |
| Delegations | one per user group whose `app` role opens a page that runs the report: the tester's user group's (among those user groups, the one of the person the Testing Strategy names for the report's acceptance check; asked when that person is in none or in several) is F45's `delegation` checklist row; each other one is the administrator's, named in ADMIN_SETUP and the Still-to-do list, and blocks nothing |

The gate names, in exactly these words: "Run As shows everyone who runs this report what the service account sees: no data access or row rule of their own applies. A delegation is not tied to this report: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this report's permission and data."

## The manifest check before LLD-4

Before LLD-4 is presented, its manifests pass the check `publish.md`, "Check before every card", describes (F17). Its `runtime_package.path` holds the base folder's id at design time, replaced by the `v<N>/` folder's id after each landing check that passes (F6, D-04).

## Missing workflows and prompts

A workflow or prompt the app needs that is missing is designed in LLD-1 §6 and settled at the design gate (F7, D-77): a workflow's steps (each one connector operation, with the connection, settings and secrets it uses), its triggers, what the app sends (the trigger data `runWorkflow(slug, data)` sends; trigger data made only of the keys `wait`, `timeoutMs`, `version`, `maxSteps` or `runAsVariable` is refused, so give the workflow another input name) and what it reads; a prompt's template, variables, output contract and model. Built as `manage-workflow` / `manage-prompt` define them, never restated here.

## Label attributes of lazy selects

The label attribute of each `domain_query` picklist a lazy select browses must never be null (F7, A-19, D-79): in a domain this skill designs it is `nullable: false`. In an existing domain where it is not, F7's `decision` has three answers: make it `nullable: false` (a domain update in Phase 0; records already null stay out of the dropdown until their label is filled), name a `description_attribute` that is always filled, or accept that such records cannot be picked from the dropdown.

## Who uses the app: roles and data access

In the build modes the design records who uses the app, and the gate settles it with the user as one `decision` item at phase 3 (F40, D-71). It is written in the Functional Design's §8 "Who uses the app" (plain words), LLD-4 §7 "Roles" and LLD-1 §9 "Data access per role". This skill creates no role, claim, data group or grant: `admin-roles-permissions` and `admin-data-access-control` draft Portal instructions and only read; an administrator makes them, and the closing summary lists them (F39, F40).

### Roles and claims

1. Each group of people (from the design, the handoff's personas or the user), the pages and actions it uses, and the role that gives them: a new role, or an existing one the user names, its claims read through `admin-roles-permissions`. Only its own claims are relied on, never a role it includes (§3.3, D-85).
2. Each user group's role is an `app` role (scope `app`, this app), assigned to the user group (D-213): it opens the app, since opening counts no `tenant` role (P3, `app.md` §10.2). When the record names only a team: for the `app` role, a user group of the people in <team>, which the administrator makes (D-213).
3. Its claims, all `allow`, under these headings: opening the app (`app.access`, D-252); pages (each `<page_slug>.view`); actions (each action's claim); forms (each gated form's `<page_slug>-<form>-form.create` / `.edit`, F20, D-100). The platform services the pages' calls need are on the services role only, never on the `app` role (see "The services role and its decisions" below, D-303). Never `*.*` or another wildcard claim (a `*.*` allow passes every code except `acl.override` that no more specific row denies, `roles-permissions.md` §3.2, D-288); a `deny` only where the design names one.
4. Its folder grants (for example `read` on "Report Outputs", F30) and the access grants on items F40 names (the runs, processes and workflows below).
5. Say, with the who-uses-the-app item at phase 3, in exactly these words: "A role's scope, app and tenant can't be changed in the Portal after it is created, so they are settled now." Write it in LLD-4 §7 too (D-71, D-109).

### Runs the pages start

The design says, in these words: "A run a page starts runs as the person using the app: the app sends no `run_as_id`, and the script's or workflow's publication names no default Run As account." In an app where a report, script or workflow a page runs is given Run As, that sentence (unchanged) is followed by "Except <items>, run as a service account." (F40, D-119, F7, F30, D-248, D-348).

- **Default Run As `decision`** (F7, F40). Without `run_as_id` a run takes the publication's default Run As account (§10.14, §10.17; a prompt has none, §10.1). For a script or workflow a page starts, and a script a report's script source runs, whose publication names one: a `decision` between (a) a separate script or workflow for the page's runs, with no default Run As account, the original kept for its schedules or, for a script, its event rules, so the page (or the report's source, through `manage-report`) then names the new item; and (b) the default cleared and the item republished (F14; for a live app only in D-376's order, F19), when nothing else needs that account. LLD-1 §5 and §6.1 record the choice per item, which stays `[to-author]` until it is settled.
- **Report sources.** A report's script source is started by the person's action, so its script follows the same rule and the same `decision` (§10.21, D-120). It is queued like a §10.14 run, as the script's default Run As account when it has one, otherwise as the person, and refused the same way, which fails the report (§10.21); a report given Run As apart: its sources run as that account (F30).
- **When a run is queued** the person's view and execute right on the item is decided again with no app: an access grant counts through every role the person holds directly or through a user group with no tenant or the run's, whatever the app, the `app` role included; a permission code counts only through platform roles assigned with no app and no tenant (§3.3).
- **Access grants.** So each user group's `app` role holds an access grant with view and execute on exactly the scripts, workflows and prompts the pages run, the reports they run, and the scripts those reports' script sources run (item access grants, `roles-permissions.md` §6.8, never a broad claim such as `script.execute`); an item that runs as a service account, and such a report's source scripts, get theirs on that account's role instead (F7, F30, D-348), and app users get no `platform` role besides the services role, which holds no access grant (D-126, D-303).
- **Connections and secrets.** How each script or workflow that uses a connection or a secret runs (never as the person using the app) is designed as `selection-and-gaps.md`, "Settings, secrets and connections" says (F7, D-347). For one a page starts as a service account, the gate says, in exactly these words: "Whoever uses <action> runs <item> as a service account, with that account's rights, not their own. A delegation is not tied to this action: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this item's permissions and data." (F7, D-348)
- **Process-engine tasks** (D-250). A page never relies on the tasks a process-engine action queues to run a script or workflow (§10.24, §14.6): such a task gets no access grant and no default Run As question, and a page that needs the run starts it itself after the action, as a page run. For each existing `script` or `workflow` task of an action a page runs, a `decision` with F7's three answers: remove it (through `manage-action`, with the user's yes, then the action published again), keep it not relied on, or the page doesn't start that run (the task stays, not relied on); each answer recorded in LLD-1 §6.3.
- **Workflows run only by schedules** (F7, D-121). A page's call to a schedule-only workflow (every trigger a schedule, at least one not disabled) starts no run (§10.17): the gate refuses that page action, and a page that needs it run now gets a separate workflow with a `manual` trigger, designed in LLD-1 §6.1, the original kept for its schedules.
- **Processes and workflows.** The `app` role holds the access grant on every process the pages resolve or run (view; view and execute for a process action), in place of `process.view` and `process.execute`, which count only from platform roles (D-303), and on a workflow that requires access grants (§10.17, §10.18). A grant carries no app and no tenant, so the `app` role, assigned with no tenant, counts for it with `X-Tenant-Id` too (§3.3).

### Scheduled runs

A script or workflow that runs on a schedule, with no person starting it, runs as its schedule's `run_as_id`, else its publication's default Run As account, else, for a script, the user who last saved the schedule (`script.md` §10.12; a workflow's fired run takes the schedule's Run As account, else the publication's default, `workflow.md` §6.5.3; F40's fallback order). So the design names a service account for it, set as the schedule's `run_as_id` (F14 step 4a) or, for a workflow, as its schedule trigger's `config.run_as_id` (F14 step 4b); a scheduled run without one is not designed. Its access grant (view and execute) goes on a platform role of its own, assigned only to that account with no app and no tenant (never an `app` role), which also holds the permission the Run As checks ask of the account: `script_job.create` for a script's schedule or `workflow.execute` for a workflow's schedule (`script.md` §6.4, `workflow.md` §6.3; §3.4, §10.14, §10.17); these and what the item itself needs are the only exceptions to the item-access-grants rule, never on an `app` role (F40, D-119, D-120, D-121, D-122, D-126).

**What the item itself needs** (F40, D-350): that role also holds `connection.view`, `secret.view` and `variable.view` as the item uses connections, secrets and settings, and the permission of each Pivotly call a script makes (such as `attachment.create` to save an attachment); its data group holds the rights on each domain the script reads or writes. The same holds for the account of an event rule's script (which needs no `script_job.create`), of a script or workflow a page starts as an account, and of a Run As report's source scripts; a script that runs as the person needs the person's own rights.

### Forms and detail pages

- A role that gets a page also gets every detail page that page opens: its `<page_slug>.view` and the data access it needs (LLD-1 §9), unless the design says otherwise, which is raised as a `decision` (F31, F40).
- A form page (a `page` form, F20) is the exception: its `<page_slug>.view` is granted per role only when the design says so (D-100).
- Each modal or inline form is raised as a `decision`: gated, with its `.create` / `.edit` codes granted per role, or open to everyone who can see the page. In that form's phase-3 block say, in exactly these words: "A form code only decides who can open the form; saving is still decided by the record action and the data access. Gate this form, or leave it open to everyone who can see the page?" A gate covers only the modes it names: a form gated for `create` alone leaves its edit mode open, so the design gates both modes when both need it (F20, F40, D-100, D-109).
- The Technical Design's §4 lists each form a page shows: its name, kind (`page`, `modal`, `inline`), modes (`create`, `edit`) and gated or open (D-100), the same as `surface.json` `forms[]` (F20); the stock `RecordCrud` New / Edit dialog is a `modal` form (D-109).
- Both lists show a detail page beside the page that opens it: "Who uses the app" in plain words ("Orders, and from it Order detail"), LLD-4 §7's Pages row as `<detail_slug>.view` (opened from <page>) (F40).

### Data access per role

LLD-1 §9 derives each role's data access from the pages it uses; a data set is a published domain or data view (`data-access-control.md` §1, F40):

| The pages | Grant |
|---|---|
| read a domain | Read on it |
| run a data view (the app's helper, §10.25) | Read on the view, granted for no tenant, on the user group's `app` role; no permission code is checked (§10.25, D-249). The run checks the caller's read right on the view with `X-App-Slug` as the app (P2 sends it) and no tenant: the app's `app` roles assigned with no tenant and every role held through a user group count, a `tenant` or `platform` role assigned to the person directly does not (§6.6, §10.25) |
| run a report with a data-view source | Read on the view on the user group's `app` role, for the identity the report runs as, decided with no app and the run's tenant: direct platform roles assigned with no app and no tenant and every role held through a user group count, a `tenant` or `app` role assigned to the person directly does not (§10.21, §6.6); for one data group and the same target, a grant for the run's tenant wins over a tenant-wide one (`data-access-control.md` §1.2) (D-249) |
| feed a form, a `data_view` picklist or a process-engine source from a view | Read on the view (column grants narrow what it returns) |
| a view's source domains | nothing for the view's sake (A-20, D-249) |
| add records | Insert and Direct Write |
| edit | Update and Direct Write |
| delete | Delete |
| look up a `domain_query` picklist's label (F36) | Read on its domain |
| run a report with a record source | Read on its domain in the `app` role's data group, the `app` role held through the user group (the source reads with the run's tenant and no app); on a multi-tenant domain, Read in the `tenant` role's data group, with P3's `app_slug` parameter and mapping (§10.21, §6.6; P3, F30, D-126) |
| write through a process-engine action | a `decision` (platform-scope data access), since the record is saved with no app (§10.24; D-85, D-94) |
| Purge, Override, Suppress Events | never, unless the design names them; then a `decision` naming them as elevated rights (`data-access-control.md` §1.1), recommending them on as few data sets and roles as possible |

Grants are at Data Set level only, never Global; no Area grant on the app's Functional Area code while the Portal saves area grants under the `fa-` slug, which never matches (F42, D-85). An attribute a role must not see gets an attribute exception that takes its read right away (on an `include` grant, the exception's Read ticked, `data-access-control.md` §1.1, §6.5); a masked attribute stays masked unless the design says otherwise. Identical roles share one data group (see "Row rules" below).

### Multi-tenant apps

For an app that uses a multi-tenant domain (F7), each group of people gets two roles, listed side by side (F40, P3, D-85):

| | `app` role | `tenant` role |
|---|---|---|
| Assigned | to their user group (D-213) | assigned to each person in it directly, never to their user group (§3.3, `roles-permissions.md` §6.6); for a team, "each person in <team>" (D-213) |
| Scope | `app`, this app | `tenant`, bound to the tenant LLD-2 records, its name shown "as you gave it: not checked by the skill" |
| Holds | every claim (P3, D-85), the data access of the domains that are not multi-tenant, and the process-engine actions' own permissions for a plain check | the multi-tenant domains' data access (never on the `app` role, where it would apply in every tenant, a report's record source included, §10.21, §6.6, D-126) and a copy of each multi-tenant process-engine action's own permissions, since that call carries the tenant |

The report codes stay on the services role, and `process.view` / `process.execute` are on neither role (D-303). Each person gets both: the `app` role through their user group (assigned to a person directly, it gives no data access where a call reads with no app: a report's data-view source, a report's record source that doesn't map `app_slug`, a process-engine action's record write, §10.21, §10.24, §6.6, D-249) and the `tenant` role directly (D-203, D-213). The app manifest then carries `multi_tenant: true` (F17, D-96). The tenant itself, and which calls carry it: `baked-values.md`, "The tenant" (P3, D-32).

### Data views

Each data view the app runs is raised as its own `decision`, in exactly these words: "Anyone with Read on this view gets the rows it returns, read with the access of the data group it was published for rather than their own; only the output columns they may read are returned, and the only rows taken away are those the row rules of their own grants on the view exclude; on a function-backed view no row rule applies." Its answers: keep it; narrow it with a parameter (which narrows the rows but is not access control, F20); or read the domain directly so data access applies (§10.25, F40, D-249).

For a view F7 flags (one the app runs, or a `data_view` picklist reads, whose source domains include a multi-tenant one), the same `decision` adds, after that sentence, in exactly these words: "This view reads a multi-tenant domain, and the app reads it with no tenant: every app user, of every tenant, sees the rows of every tenant it returns, and a row rule that limits rows to the user's tenant shows them none (on a function-backed view no row rule applies)." Its answers are then: read the domain directly through the Core Data helpers, which add the baked `tenant_id` (P3, §6.6; recommended for a row-level view; the domain becomes one the app uses, its tenant asked at Step 3, D-24); a report record source that maps `app_slug` (P3, F30; recommended for an aggregation, which F9 keeps out of the browser); or keep it, the exposure accepted and recorded in the Technical Design's §10 Exceptions and LLD-1 §4. A view only a `data_view` picklist reads gets its own `decision` with that sentence, answered: the options read through the Core Data helpers (P3), or keep it. A parameter naming the tenant is never offered, since a parameter is not access control (F20, D-246).

## Starter roles

Creating the app made two starter roles (F40, D-296; `app.md` §7, §8.4): `app_<app>_user` and `app_<app>_admin` (`<app>` the slug without its leading `app-`, `-` turned into `_`), scope `app`, this app, no tenant, each with `app.access`; each gets a page's `<page_slug>.view` on the save that first adds that code to the catalog. The creator holds `app_<app>_user`; nobody holds `app_<app>_admin`, which has Manage on the app item.

1. The user group that uses every page gets `app_<app>_user` itself: the administrator adds its other claims and grants and assigns it, never creating it again.
2. Every other user group gets an `app` role whose code is neither starter code: a role with that code is refused (409), even when the starter role was deleted.
3. `app_<app>_admin` is never given to the people who use the app.
4. When `app_<app>_user` is missing or its code was changed, that user group gets an `app` role of its own like the others.

## Reference-key defaults

For each domain the app inserts into, an attribute whose `default_value` has `source` `refkey` takes the next key from the generator its `value` names, published for exactly the tenant the write carries, with no fallback (`core-data.md` §6.4, F7, D-297): page code sends no tenant on a domain without tenants, so that generator must be published with no tenant. No tool reads generators: each is recorded in LLD-1 §2 with the tenant it needs and becomes a `confirm` row of the completion checklist for the administrator (F45).

On a domain in `multi_tenant_domains`, where the helpers send the baked tenant, and on any domain the app writes as a child (`_expands`) of a record in one, which takes its parent's tenant (`core-data.md` §6.3.2, D-396), no generator is found, because generators published through the Portal carry no tenant (D-302): every insert fails. That is F7's gap, raised as a `decision` before building, with two ways: change the domain's default through `manage-domain`, so the app or a process supplies the key; or have a platform administrator publish the generator under each environment's tenant outside the Portal API (P17), recorded as a `confirm` row. The app's inserts into that domain stay blocked until one is done.

## The services role and its decisions

A permission code a route checks counts only from platform roles assigned with no app and no tenant, directly or through a user group, whatever `X-App-Slug` and `X-Tenant-Id` say; only the app's own checks (`app.access`, page codes, action and form claims, `checkMyPermission`) also count the app's roles (F40, D-303). So the codes the pages' other calls need go on one platform role per app, `app_<app>_services` (scope `platform`, no app, no tenant; not a starter role), assigned to every user group that uses the app with no app and no tenant. For an app built before D-303, see the repair at the end of this section.

| Code (each `allow`, as the pages need them, F18, F30) | When |
|---|---|
| `picklist.resolve` for every picklist | always when the app has picklists (`picklist.md` §3) |
| `picklist.view` | only when the app kept the published-values read, or its file, used as is, reads `/values` (§10.26, D-304) |
| `report.execute`, `folder.download` | the pages run reports |
| `attachment.view`; `attachment.create`, `attachment.download`; `attachment.delete` | whenever the pages use attachments; when they add and download them; only when they remove or replace them (§10.10–§10.13, F20, D-308) |
| `transaction.view` | a page follows a queued write (§10.5) |
| `variable.view` | the app reads a Pivotly variable (D-116), or a script or workflow that runs as the person reads a setting (`python-sdk.md` §4.3, `variables-secrets.md` §10.2, D-389) |
| `prompt.execute` | a page runs a prompt (§10.1, §10.2; an access grant never replaces it) |
| `script_job.view`; `workflow.view`, `workflow_execution.view` | the pages start and follow script runs (§10.15, §10.16); workflow runs (§10.17, §10.18) |
| `group.list`, `user_group.list` | only when the design gate chose reading a user group's members in the app (`user-groups.md` §10.1, §10.13, D-130, D-241) |

Never `*.*`, and never `connection.view` or `secret.view` (F7, D-347). The role holds no access grant and no data access. When no call of the pages needs one of these codes, the app has no services role and no document names one.

Its codes reach every item of their type on the platform, so:

1. **Each prompt the pages run** gets a `decision`, in exactly these words: "The app's users get `prompt.execute` on a platform role, which lets them run every prompt on the platform that they may also view and that doesn't require access grants, not only <item>. Require access grants on <item>, so only roles with a grant can run it? Everyone else who runs it today then needs a grant too." Answers: require access grants (recommended), turned on through `manage-prompt` in the save pass, with that skill's rule for the grant that goes with it, which never names the services role (the `app` role's grant then opens it); or leave it open, the reach recorded in the Technical Design's §10 Exceptions.
2. **Reports**, once per app whose pages run them (D-309), in exactly these words: "The app's users get `report.execute` on a platform role, which lets them run every report on the platform, not only this app's. Requiring access grants on a report doesn't stop this: Pivotly still runs it, without a record. What it shows still depends on the data access of the person running it. Keep reports in the app?" Answers: keep them (recommended when the app needs them), the reach recorded in the Technical Design's §10 Exceptions; or leave them out, which drops `report.execute`, `folder.download` unless another call needs it, and the pages' report buttons. The `app` role's access grants on the reports stay: they decide only whether a run is recorded (§10.21).
3. **Attachments**: see "Attachments" below.

LLD-4 §7 records each answer. **Repair (F40):** an app built before D-303 is one whose LLD-4 §7 puts one of these codes, `process.view` or `process.execute` on an `app` or `tenant` role, where they count for nothing. Its next amend's design gate adds the services role with every code its pages' calls need, and the `app` role's access grant on every process its pages resolve or run, all for the administrator (F39), and offers to take the old codes off both roles; a yes adds a `confirm` row (`Who` `administrator`) to the checklist (F45).

## Typed attributes

LLD-1 §2 records each attribute's input and format, from its data type and the currency, percentage and decimals the design shows (F41, D-74). A `text` attribute whose label, placeholder or sample values say it holds a date, a time, a date-time, a number, an amount or a percentage is raised as a `decision`: change the attribute's type (for a new domain in its design; for an existing one an update in Phase 0, with the warning that the values already stored must convert), or keep it as text with its `input` set.

## Attachments

For each domain the app attaches files to, asked at this step and recorded in LLD-1 §2 (F20, D-127, D-129):

1. A parent folder or none: recommended `<app_slug> files`, the same on every upload, never the name of the package's base folder (`folders.md`), since these folders are matched by name. A port offers the source's values.
2. A sub-folder or none (for example one per record, its name built from record values through `folderName()`).
3. A name already on the record: `rename` (the default) or `rename or replace` (D-129).
4. Whether its pages remove attachments; replace or removal puts `attachment.delete` on the app's services role only (F20).

Once per app that uses attachments, F40's `decision` (D-308), in exactly these words: "The app's users get `<attachment codes>` on a platform role. For attachments Pivotly checks only that permission, not access to the record, so anyone with it can <add, list, download, remove> attachments on any record on the platform whose ids they know, not only this app's. Keep attachments in the app?" Answers: keep them (recommended when the app needs them), the reach recorded in the Technical Design's §10 Exceptions; or leave out what it can do without, removing and replacing first, which drops `attachment.delete`. No access grant narrows it.

## Sign out

A `decision`: whether the app shows a Sign out control (D-128). The default is none: the user signs out with the Portal's own control. The `decision` says all of this: a control calls `signOutOfPortal()`, which clears the Portal's sign-in in every tab of this browser; it does not end the identity-provider session, so on a shared device the Portal's own Sign out is the one to use; it relies on the Portal's `logout-trigger` key, not a message the Portal offers apps, so a Portal change can break it (§3.7, §6.2, §6.3, P12).

A yes is recorded as `"signOut": true` in `src/pivotly/shell.json` and in LLD-2 §6; in generate mode the default layout then shows it at the foot of the menu, under the user's name, asking "Sign out of Pivotly?" first (D-133). Without that setting, `verify` fails a `signOutOfPortal()` call outside `src/pivotly/storage.js` and the shipped `if (settings.signOut === true)` guard (D-141, D-181).

## People pickers and public reference data

**People pickers and team directories** (F7, D-130, D-241). For a page that lists the members of a role (a people picker, an assignee list, a team directory), one `decision` per app, recorded in LLD-1 §5:

| Answer | What it means | Risk |
|---|---|---|
| Read the user group in the app (default) | the page lists the members of the user group LLD-1 §5 names for the role, code `<app_slug>-<role_code>`, through `listUserGroupMembers` (`user-groups.md` §10.1, §10.13); the services role holds `group.list` and `user_group.list` | everyone with the services role can call the two routes outside the app too and list every user group and its members, emails included: only for an app whose users may see the whole directory, recorded as an accepted exposure in the Technical Design's §10 Exceptions and ADMIN_SETUP. Only that user group's members are listed (never someone who holds the role another way), not filtered by tenant, of every status, service accounts included |
| Drop the feature | a free text field, or the signed-in user only (`/me`) | the page offers no list of the role's people |

**Public reference data** (F7, D-131). For each feature that shows data from a public outside system (weather, tides, map images, a supplier's catalogue), a `decision`, recorded in LLD-1 §5; the browser never fetches it:

1. **On demand:** the page runs a script (`runScript`, mode `immediate`) that calls the outside system and prints the data once, as JSON: one request and reply per view, not a live feed; each view starts a script job, kept in its job history; a run is stopped at the installation's script time limit (30 seconds by default) with nothing it printed kept.
2. **Scheduled:** a scheduled script writes the data per place into a domain the pages read, as fresh as its last run.

## Baked values

LLD-2's baked values are read or asked and recorded at this step, with their sources, as `baked-values.md` says: read it then (P1, P2, P3, D-32). The API base is read from `pivotly_server_info` (or asked) and recorded with its source in LLD-2 (P1); each environment settled at Step 3 gets its own LLD-2 table, the home one first, and nothing about environments is asked here (`baked-values.md`, "Environments", P17 point 5); the app slug is the same in every environment (P2); the tenant: `baked-values.md`, "The tenant" (P3).

## This step's stop besides the gate

The API base when it must be asked, as `baked-values.md` says (P1).

## Single-owner facts

Every fact has one owning document and is cited elsewhere: slugs and values → LLD-0; endpoints → LLD-3; runtime → LLD-2; manifests → LLD-4; the Technical Design's data and capability mapping is the traceability spine and § Exceptions the only waiver path (F10). Dropping or substituting an approved config item is always a decision for the user (F10).

## Close-out passes and the tracker

1. **The tracker** is created first: `python3 <skill>/scripts/issues.py init --feature <app_slug>` (F10, F27).
2. **Every `decision` the design gate raises** is logged as it is raised while the documents are written, so the documents cite its OI id: `python3 <skill>/scripts/issues.py add --class <class> --source <where found> --title "…"`, never `<src>` as the source, which names the app source (F27). For example F40's who uses the app, each modal or inline form's gate and each data view; F30's report risks; a process-engine write; F7's workflow connection and nullable label attribute; a detail page a role does not get (F31); elevated rights; F44's offline level; F41's typed text; F36's label read; a scaffold limit (F33). Each is settled at phase 3 like every `decision` (D-109, D-110).
3. **The close-out passes** (guide compliance, security review, reconcile) run once the whole design set is written (the LLDs and documents 12–14), never after each LLD (F10, D-106, D-108). Findings go in the three tiers of `skeletons/issue-taxonomy.md`:

| Tier | Handling |
|---|---|
| Mechanical (exactly one correct fix) | fixed, item closed |
| Recommendation (a consistency, propagation or alignment fix, confidence above 90 %) | applied, logged as `recommendation` with the confidence and reason, closed with `issues.py close <id> --resolution "auto-applied recommendation (confidence NN%): <what>"` |
| Everything else, and every design decision or security risk acceptance whatever the confidence | logged as `decision` with a recommended default, escalated, never applied |

Their judgment findings are left as `decision` items for the delivery gate's phase 3 (D-106). Their iteration, in exactly these words (D-104): Apply every mechanical fix and every high-confidence recommendation the passes found, then run the passes again, until nothing mechanical and no high-confidence recommendation remains; never rerun them after each single fix.

## The consistency check

Then: every mapped data source, picklist, claim and action is a checklist item and resolves to a published or `[to-author]` item, and `issues.py phase0` shows nothing open except the `decision` items phase 3 settles and its handover group (F10, D-135).

## Snapshots

Each document chosen under "Optional documents" (or asked for before the approval) is written after the design approval (phase 5's 'approve') and before Step 5, from the approved set, into `<docset>/snapshots/`, never the top of `<docset>`, and delivered in one message that waits for nothing (F10, D-229). The Functional Walkthrough follows `skeletons/FUNCTIONAL_WALKTHROUGH-skeleton.md`; the decks follow `skeletons/presentation-skeletons.md` (F12).

- A snapshot is never part of the design set, the delivery gate, the close-out passes, the tracker or the app kit; amends never update it or ask the question. A failed snapshot never blocks Step 5: say what failed.
- Its first line (a deck's title slide): "Snapshot of the design approved on <YYYY-MM-DD>. Not part of the app kit and not updated when the app changes." For one asked for later: "Snapshot of the design as of <YYYY-MM-DD>. Not part of the app kit and not updated when the app changes."
- **Asked for later** ("make the decks"): written from the latest approved set into `<docset>/snapshots/`. In a later session whose working folder holds no current design set, that set is first restored by F19 step 0's restore alone (`amend.md`, "Restoring the design set and source"), without starting an amend: no retire move or its message, no `system` decision, no completion check, no question about changes. When a snapshot of the same document is already there, ask; overwrite it only on a yes (a no keeps the earlier one and writes nothing), so only the latest is kept (D-255).
- **Asked for during an amend**: noted, and written after the amend's delta approval (F19 step 5), from that newly approved set; an earlier one is replaced only on the user's yes, and the amend itself never updates `snapshots/`. The note lasts only for this session, and the user is told so when it is noted: after a break they ask again (D-255).

### Decks

A chosen deck (03, 06) is built as a .pptx with the host's pptx capability first; it counts as built only when that capability's own validation passes it (F12, D-09). Trying includes installing what the pptx capability's own instructions ask for (its dependencies, in the session's scratch space); only a dependency that cannot be installed is a failure to show (D-110). Only after trying on this host and showing that it fails (never assumed from the host's name) comes the Markdown fallback, `03_….md` / `06_….md`, one slide per section separated by `---`; it is stated in the snapshot's delivery message (what was tried for .pptx and why it failed) and gates nothing. If no file can be written at all, say so and go on.

## The delivery gate

**Approval conditions** (F11, K-02). The set is not approvable while:

1. a row of the Technical Design's §5 mapping is unmapped;
2. `issues.py phase0` lists an open `decision` or `confirm` item outside its handover group. An open `handover` item an earlier build or amend left, which `issues.py phase0` lists apart, never blocks the approval (D-135); the completion check offers it as a checklist row when the app's folder holds no checklist (F45 point 5, D-140, D-146, D-176);
3. a line of the Implementation Checklist's §5.1 is unchecked;
4. the tracker has an open mechanical issue.

The §5.2 lines (every reference published) are not part of the approval; they are checked before the build (F14).

**Delivery.** Run `python3 <skill>/scripts/check_docset.py <docset>` (with `--port` in a port, so `00_SOURCE_ANALYSIS.md` is required and delivered first, F43) and deliver exactly the files it lists. A successful delivery call is not receipt. If delivery fails, retry, then fall back (an index file, or the paths); never continue on undelivered documents (F11).

**The five phases** (F11):

1. **Present.** The files, in their own turn, asking only whether they all opened; in handoff mode `check_handoff.py` has passed with `--pending` first, and the fidelity map's `pending` rows are delivered so, none asked about before this turn (F33). The turn ends, in exactly these words, with <n> and <m> filled in (F37): "**Next** — **Reply:** 'opened', or name any file that didn't open. **Then:** I'll go through the <n> open design decisions and the <m> places where the build differs from the design with you, update the documents with your answers, review them again and present the updated set for your approval." <m> counts the `pending` rows; when <m> is 0, or outside handoff mode, the words "and the <m> places where the build differs from the design" are left out; when <n> is 0 and <m> is not, the words "<n> open design decisions and the" are left out; with no open item, its **Then:** line is exactly "**Then:** I'll ask you to approve the design." Through the choice control: the delivery options 'Opened' and 'Something didn't open'.
2. **Receipt.** The user confirms; a file that did not open is delivered again.
3. **The design decisions.** The open `decision` and `confirm` items, and in handoff mode the `pending` rows (F33), in one message, one block per item as F37 lays it out: the bold numbered title "<n>. OI-<k> · <short title>", then **Found:** (what must be decided, and the document and section that raised it; for a `confirm`, the fact to check and how it was found), **Default:** (the suggested answer, and what it changes where) and, only when there is a real alternative, **Other option:** (or **Other options:**), each on its own line; never an item's id, decision and answer on one line. In handoff mode the message has two parts, each under its own bold heading: "Design decisions" (the OI items) and "Where the build differs from the design" (each `pending` row titled "<n>. <page>: <element>", **Found:** what the design shows and where, **Default:** substitute or not built, with what is built instead and why, **Other option:** only when the element can be built as designed at a cost the user may choose), numbered on across both, with one **Next** block for both, in exactly these words: "**Reply:** 'one at a time' to go through them one by one, 'apply all' to accept every suggested answer, or change some first, for example 'OI-3: B, then apply all'. **Then:** I'll update the documents with your answers, review them again and present the updated set for your approval." Through the choice control: the design-decision options 'One at a time' and 'Apply all'. One at a time: each item in its own turn, with why it matters and its options, the suggested one first, **Reply:** 'accept', another option or the user's own answer, **Then:** the next item (k of n). A suggested answer is never applied without the user's reply.
4. **Review.** Each answer is applied: the documents it changes updated keystone-first, the item closed with `issues.py close <id> --resolution "<the answer>"` (a deferred one with its note, as the Implementation Checklist's §5.1 allows). Then the close-out passes and the consistency check run again until `issues.py phase0` shows nothing open outside its handover group (a new decision they raise goes back to phase 3), and `check_docset.py` passes; in handoff mode each fidelity-map answer is written in its row (`yes`, the row rebuilt as designed, or logged as a `decision`) and `check_handoff.py` passes without `--pending` (F33).
5. **Present again, for approval.** The whole set `check_docset.py` lists, delivered again with one line per document saying what changed (or "unchanged"); the turn asks for approval and waits, ending with exactly this **Next** block: "**Reply:** 'approve', or tell me what to change. **Then:** after 'approve', the frontend and the preview on sample data; after a change, I update the documents, review them and present the set again." Through the choice control: the approval options 'Approve' and 'Change something'. After 'approve', the chosen snapshots are written and delivered (see "Snapshots" above), then Step 5. A change goes through phases 4 and 5 again (through phase 3 when it raises a decision).

With no open item (no open `decision` or `confirm` item outside the handover group and no `pending` row), phases 3 to 5 are skipped and the approval is asked right after receipt, with the same approval **Next** block.

The delivery, design-decision and approval stops are asked through the host's choice control when it has one, as `SKILL.md`, "Safety and gates", says (F37, D-67); this file names only each stop's own options (D-104), with this one addition, in exactly these words (D-109): Each of these stops shows what it asks about (the files, the item blocks, what changed) in its own message the user sees before the choice control asks; the control carries only the options.

## What approval unlocks

Only the preview (F11). In exactly these words: The preview approval (5a) and a completed Phase 0 (the Implementation Checklist's §5.2) come before the build; each Phase 0 save and publish, and every later write, has its own approval, unless the user confirms a "Save and publish all" run of the plan (F11, F13, F14, F38).

The build has no approval of its own; the "Save and publish all" choice is F38's (D-68): `SKILL.md`, "Running a plan: one at a time or all".

## Where the scripts run from

Call every script with `python3`, the interpreter its first line names; where `python3` is missing or only a stub (a Windows Store alias that prints "Python was not found"), call the host's Python 3 by its other name (`python`, `py -3`), the same for every script of the session (F27, D-109). A command a script prints for the next step (such as `check_delta.py`'s `issues.py` line, which starts with the quoted path of the Python that ran it) is a POSIX-shell command: run it in a POSIX shell (Git Bash on Windows), or in PowerShell with `& ` before it, unless a path in it holds an apostrophe (`'`, `’` or `‘`): then only a POSIX shell (D-111, D-112, D-113).

| Scripts | Run from | Paths |
|---|---|---|
| the seven working-folder scripts: `check_docset.py`, `issues.py`, `check_delta.py`, `kit.py`, `check_handoff.py`, `check_html.py`, `checklist.py` | the local working directory (F24) that holds the docset and the app source, each called by its full path (`python3 <skill>/scripts/check_delta.py <docset>`) | every path they take (`<docset>`, `--src`, `--file`, a kit file, `--into`, the file `check_html.py` reads) must be inside that folder; `kit.py`'s `--src` is `<app folder>` itself (the folder holding `package.json`), never `<src>` |
| `check_surface.py` | the app folder (`python3 scripts/check_surface.py …`) | every argument an existing `.json` file inside it |

`<skill>` is this skill's folder (the one holding `SKILL.md`), `<docset>` the folder holding the design set and `pivotly-open-issues.md`, `<app folder>` the scaffold copy (F13) and `<src>` is `<app folder>/src`. `issues.py` reads a missing tracker as empty, so `phase0` and `gate` pass on it: pass `--file <docset>/pivotly-open-issues.md` whenever `<docset>` is not the working folder.

Each script stops with exit 2 on a bad call: missing or wrong arguments (as its argument parser refuses them; `issues.py add` without `--class`, `--source` or `--title`, or an `issues.py` call naming an unknown issue id, stops with exit 1), a path outside the folder it runs from (each resolves its path arguments), and for `check_docset.py`, `check_handoff.py`, `check_html.py`, `check_surface.py`, `checklist.py` and `kit.py` also an input file or folder that is missing or cannot be read (a kit that is not a readable zip is exit 1: the kit itself is wrong). `check_delta.py` stops with exit 2 when `<docset>` is not a folder (F27). A path outside that folder stops the script with exit 2: say so and move the file or change folder; never work around the check (F27).

## LLD-2's Offline section

LLD-2's "Offline" section names the level (online-only, the default; offline reading; offline edits), says in plain words what the user sees offline, and, for offline reading or edits, records the shared-device answer and its risk, all as `offline.md` says (F44). The level is raised only when the description or a change asks for it, a port finds offline features, a user reports offline behaviour, or a live `offline: true` is not in the design; the level chosen is a `decision` (F44 point 2), and the app manifest's `offline` follows it (F17, D-95).

## Connections that are missing, inactive or unfinished

A connection a script or a workflow step uses that is missing, inactive or not finished is raised as a `decision` in each place the design names it (F7, D-360), as `selection-and-gaps.md`, "Settings, secrets and connections" says. Missing can also mean the user may not see it: it then answers as if it didn't exist, or 403 `ACCESS_DENIED` when restricted (`connection.md` §3.3), so the question says both; inactive (`enabled: false`) is also what a connection deleted through its connector, or disconnected by the person who signed in, shows (`connection.md` §6.4); one nobody finished connecting in the Portal answers the script 404 (`python-sdk.md` §4.4). For a setting a script reads, the gate says, in exactly these words: "A script reads a setting by its name whatever its scope, so two active settings with the same name make its value unpredictable." (`variables-secrets.md` §10.2, F7)

## Row rules

A row rule the design needs (F7's way (a), or F30's on a data view) is recorded with its grant in LLD-1 §9 and is the administrator's, like the grant: the `data-group` row of the checklist names it and is done only when the rule is there (`data-access-control.md` §10.2, F40, D-374). Roles share one data group only when their grants, row rules and exceptions are all identical; otherwise each role has its own (F40, D-374).
