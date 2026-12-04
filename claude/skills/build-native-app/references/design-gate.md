# Design gate (Step 4)

Before any code (no scaffold copy, no package install for the app, no build; F12's deck dependencies are not the app's, D-111), author the full design set and take it through the delivery gate (F10, K-01). Steps 1–3, the storage location and folder included, are done before the gate starts (F10). Index.html mode skips the documents, not the wiring: it writes the intake record instead (F21, F26).

## Before the first document

Before the first document is written, tell the user in one message, in exactly these words:

"Starting the design step: I'm now writing the app's design set (14 documents, two of them slide decks). This takes a while, often several minutes, and I'll come back when they're ready for you to open."

It waits for nothing, so it has no **Next** block (F37), and the authoring starts in the same turn (F10, D-102).

Index.html mode writes no design documents, so it gives no notice; an amend gives F19 step 4's notice instead. In a port the count stays 14: `00_SOURCE_ANALYSIS.md` was already written at Step 1b.

## The 14 documents

Write them in this order, each from its skeleton in `skeletons/`, as files `01_…`–`14_…` in `<docset>` (F10):

| # | Document | Skeleton |
|---|---|---|
| 00 | Source Analysis (a port only) | `SOURCE_ANALYSIS-skeleton.md` |
| 01 | Technical Design | `TECHNICAL_DESIGN-skeleton.md` |
| 02 | Scenario Walkthrough | `SCENARIO_WALKTHROUGH-skeleton.md` |
| 03 | Technical Design deck | `presentation-skeletons.md`, outline A |
| 04 | Functional Design | `FUNCTIONAL_DESIGN-skeleton.md` |
| 05 | Functional Walkthrough | `FUNCTIONAL_WALKTHROUGH-skeleton.md` |
| 06 | Functional Design deck | `presentation-skeletons.md`, outline B |
| 07 | LLD-0 Keystone | `LLD0_KEYSTONE-skeleton.md` |
| 08 | LLD-1 Data Layer | `LLD1_DATA_LAYER-skeleton.md` |
| 09 | LLD-2 Client Runtime | `LLD2_CLIENT_RUNTIME-skeleton.md` |
| 10 | LLD-3 API Consumption | `LLD3_API_CONSUMPTION-skeleton.md` |
| 11 | LLD-4 Manifests | `LLD4_MANIFESTS-skeleton.md` |
| 12 | Implementation Checklist | `IMPLEMENTATION_CHECKLIST-skeleton.md` |
| 13 | App Maintainer Guide | `APP_MAINTAINER_GUIDE-skeleton.md` |
| 14 | Testing Strategy | `TESTING_STRATEGY-skeleton.md` |
| — | `pivotly-open-issues.md` (the tracker) | created first, with `issues.py init --feature <app_slug>` (F27) |

In a port (F43), `00_SOURCE_ANALYSIS.md`, written at Step 1b, comes first in the set and is delivered with `check_docset.py <docset> --port`, which then requires it (and fails while its "Feature choices" or "What the user told us" section still holds a skeleton placeholder) (F11, F43).

**What the Technical Design's §4 records** besides the pages:

1. **The layout (F29, D-53, D-55).** Generate mode: the `src/pivotly/shell.json` settings, filled from the description and confirmed here: `layout` (`header`: a top bar with the app name, the menu on the left; `sidebar`: no top bar, a full-height menu with the logo and the app name at its top), `logo` (`null`, or a logo file the user gives, embedded as a `data:image/…` URI, never a link), `icons` (`page_slug` → a name `src/pivotly/icons.jsx` offers) and `user` (`true` by default: the signed-in user's name at the foot of the menu). Any other layout wish (a user block, data in the menu, another arrangement) is recorded as a gap in the open items, and handoff mode is offered, in this sentence:
   Describe mode builds the standard layout: a top bar or a full-height side menu, your logo, an icon beside each page, and your name in the menu; anything else in the layout needs a design, a Claude Design handoff or a source with its own layout.
   The other build modes: each element of the design's layout (menu, branding, top bar or none, user block, data in the menu, the phone layout) and where it is built under `src/shell/`, and every shell read with its claim: `{ "kind": "domain" | "view", "slug": …, "claim": … }`; a view read always declares one, `<app_slug>.<name>`, listed in the app's `security.claims`, and each shell domain is published before the app (F14, F29). A layout element that is not built is explained by its own reason (describe mode's standard layout, a gap the user accepted, or a runtime rule), never by the platform or the Portal's frame. When the user asks why the layout differs from the design, say this sentence first (F29):
   The layout around the pages is this app's own code (`src/shell/Shell.jsx`); the Portal's frame adds no header, menu or breakpoint.
   How the layout is built: `frontend.md`, "The layout (`src/shell/Shell.jsx`)".
2. **Each report pair (F30, D-56).** The two published `html` reports from one template (§7.5): output `html` for the preview, output `pdf` for the download; their parameters and where each value comes from (the page sends the values a default written `{{userId}}`, `{{tenantId}}` or `{{now}}` would fill in itself, rather than leaving them to the report's defaults, §10.18); their sources; and the grants they need: `report.execute` for every run (§3.3, §3.4), an access grant (view and execute) on the report itself on the `app` role, so the run is recorded (§10.18, §3.3; F40, D-126), for a `data-view` source no `data_view.execute` but a read right on the view for the identity the report runs as (§10.18, F40), and for the PDF `folder.download` plus a `read` grant on "Report Outputs" (§10.7), which this skill never grants. Raise one `decision` per report that names both risks: a `read` grant on "Report Outputs" lets a user download any report file in it whose id they hold (§10.7), and any holder of `report.execute` can read any run of the report by id (§10.19); the grants are an administrator's (F30).
3. **Each detail page (F31, D-58).** What opens it (the page, and the row click or action) and its params (`id`, `mode`), the same as in `surface.json` (`"show_in_menu": false`, `"params"`) and `preview.js` (`params[<page_slug>]`). A form the design shows as a page is a detail page; a role gets its `<page_slug>.view` only when the design grants it (F31, F40, D-100).
4. **Each form a page shows (D-100):** its name, its kind (`page`, `modal` or `inline`), its modes (`create`, `edit` or both) and whether it is gated or open, the same as in `surface.json` `forms[]` (F20); the stock `RecordCrud` New / Edit dialog is a `modal` form (D-109). How each modal or inline form is settled: see "Who uses the app: roles and data access" below.
5. **In handoff mode, the look (F35, D-62):** the font and its source (in this order: an open font on npm, `@fontsource/<font>` subset files of the weights used; the handoff's font files under `src/styles/fonts/`; the user's upload; else a named stand-in, also named in the fidelity map), the colour scheme (`design.json` `colorScheme` `light` or `dark` for a design with only that one, `auto` otherwise), what goes in `src/styles/app.css` (only the `@font-face` rules, Mantine CSS variables per colour scheme and `body` basics) and in each CSS module, and `src/pivotly/design.json` (`colorScheme`, `width`, and `expect`: `pageBackground`, `bodyFont`, `headingFont`, `primaryColor`, `radius`, `menuWidth`, F34). Every icon replaced or left out is named too (F35). The font question and the styling order: `frontend.md`, "Fonts, icons and styling".
6. **In handoff mode, the "Handoff files" table (F32, D-59)**, the Technical Design's §4.1: every file of the handoff is listed first, then read in full (a large file in chunks, every screenshot viewed; nothing sampled), one row each: | File | Kind | Read | Taken from it | Page |. File is its path inside the handoff; Kind is `design source`, `static html`, `screenshot`, `screenshot (rendered)`, `readme`, `asset` or `other`; Read is `yes — <how>`; Page names, for a screenshot, the page or pages it shows. The design source (`.dc.html`) and the static HTML are the authority for the layout, menu, colours, CSS values, fonts, icon SVGs and styling; the README gives intent, roles and notes, and its screens table is never the page list. A screen with no screenshot gets one rendered from the static HTML at the design's width with Playwright, listed as `screenshot (rendered)`. Files that disagree are open items, each with the design source's version as the default (F32).
7. **In handoff mode, the design fidelity map (F33, D-60)**, the Technical Design's §4.2: one subsection per page, detail pages included, headed by its `page_slug` in backticks, one row per element of the screen (layout parts, page background, headings, fonts, colours, icons, tables with their headers, density and row actions, forms as a page or a dialog, sections or tabs, cards, badges, empty states, buttons), with the columns | Element | In the design | Built with | Status | Reason | Accepted |.
   - Status is `exact`, `same look, other means`, `substitute` or `not built`; `exact` and `same look, other means` count as matching. A date, time, number or amount drawn as a plain text box is built with `TypedInput` styled to match: `same look, other means` (F41).
   - Only a forced change is a substitute or not built: what Mantine, the theme or CSS can build as designed is built so, and a scaffold limit that forces a change is raised as a `decision` (F10).
   - Each substitute and each element not built is written with its reason and `Accepted` reading `pending`, and delivered so. It is never asked about before the documents are delivered; the user answers among the design decisions, after receipt (F11 phase 3). `Accepted` reads `yes` only on the user's answer; a refused one is built as designed or, when it cannot be, logged as a `decision` (F10, F33).
   - Describe mode has no map (there is no design); the source and index.html modes keep their own code (F33).
8. **Each dynamic picklist a page uses (F36, D-63)**, with its source type. A saved value outside the loaded pages shows its label from one lookup: a `data_view` picklist's value is shown as stored (named here); a `domain_query` picklist's label is read from its domain, the record its `source` names, so that read grant is raised as a `decision` (F36).

**The handoff check (F33).** Before the documents are first delivered (F11 phase 1), this passes:

```
python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder> --pending
```

At the review before approval (F11 phase 4) the same command runs without `--pending`; that run is a line of the Implementation Checklist's §5.1 (F27, F33). It fails (exit 1) when a file of the handoff is not in §4.1 or not marked as read, a row names a file the handoff lacks (other than a rendered screenshot), a kind is unknown, a screenshot names no page or a page with no section, a map row has an unknown status, a substitute or element not built has no reason or no acceptance (`pending` passes only with `--pending`, which counts and names it as awaiting the user), or a section has no rows. Exit 2: bad usage, a missing or unreadable file, or a path outside the working folder (F27, F33). At Step 7 it runs again with `--surface` and `--design` (F33).

## The manifest check before LLD-4

Before LLD-4 is presented, the app and page manifests it holds pass the check in `publish.md`, "Check before every card" (F17), not restated here. `runtime_package.path` follows F6 (D-04): LLD-4 records the base folder's id at design time; the saved `path` is the id (a UUID) of the `v<N>/` folder the file is uploaded into, written into LLD-4 after every landing check that passes (first upload and each amend's upload); never a folder path and never the base folder's id in a saved manifest, and no self-check or later review turns the UUID into a folder path (F6).

## Workflows and prompts the app needs

A workflow or prompt the app needs that is missing is designed in LLD-1 §6 and settled at the design gate (F7, D-77):

- **A workflow:** its steps (each one connector operation, with the connection it uses), its triggers and what the app sends and reads. Each step's connection is read through `manage-connection` (exists, active, its connector); a missing or inactive one is raised as a `decision` here (F7).
- **A prompt:** its template, variables, output contract and model.

Both are built in Phase 0 as `manage-workflow` / `manage-prompt` define them, never restated; neither is run or invoked by this skill (F2, F14). A workflow counts as usable only when published; a prompt once it exists, since it has no publication step (F7). Processes and file sets, which no skill owns, are listed in LLD-1 §6 with the state they need and confirmed by the user; until then they are `[to-confirm]` (F7, F8). For the settings each script reads (`selection-and-gaps.md`, "Settings, secrets and connections"), the design gate says, in exactly these words (F7):
A script reads a setting by its name whatever its scope, so two active settings with the same name make its value unpredictable.

## The label attribute of a lazily browsed picklist

For every `domain_query` picklist a lazy select browses (F36), the label attribute must never be null: the browse sends `*`, and a record whose label is null does not match unless the picklist has a `description_attribute` and that record's description is not null (`picklist.md` §10.1, A-19, D-79). In a domain this skill designs, the label attribute is `nullable: false`. In an existing domain whose label attribute is not `nullable: false`, raise a `decision` with three answers (F7):

1. make it `nullable: false` (a domain update in Phase 0; records already null stay out of the dropdown until their label is filled);
2. name a `description_attribute` that is always filled;
3. accept that such records cannot be picked from the dropdown.

## Who uses the app: roles and data access

In the build modes the design records who uses the app, and the design gate settles it with the user as one `decision` item (F11 phase 3, F40, D-71). In index.html mode there is no design set: F18 asks who must open the app before the acceptance run (F40).

**Where it is written.** The Functional Design's §8 "Who uses the app" (plain words), LLD-4 §7 "Roles" and LLD-1 §9 "Data access per role" (F40). The first two list each group of people (from the design, the handoff's personas or the user), the pages and actions it uses, and the role that gives them: a new role, or an existing one the user names, whose claims are read through `admin-roles-permissions`; only its own claims count, and what it shows through included roles is displayed but never applied, so the design never relies on it (F40, D-85). Both lists show a detail page beside the page that opens it: "Orders, and from it Order detail" in "Who uses the app"; `<detail_slug>.view` (opened from <page>) in LLD-4 §7's Pages row (F40).

**Each role:**

- **Scope.** Each group's role is an `app` role (scope `app`, this app): it opens the app, since opening counts no `tenant` role (P3, `app.md` §10.1). For an app that uses a multi-tenant domain (F7), each group also gets a `tenant` role beside it (scope `tenant`, bound to the tenant LLD-2 records, shown with the name the user gave once, as "as you gave it: not checked by the skill"). The tenant role holds the data access for the multi-tenant domains (never on the `app` role, where it would apply to every tenant, a report's record source included: it maps the app's slug (P3, F30), so the `tenant` role reaches it, §10.18, §6.6; F40, D-126) and a copy of the permissions of the calls that carry the tenant (`report.execute`, and `folder.download` for its PDF, when its pages run a report; `process.view`, and for an action `process.execute` and its own permissions, when it runs on a multi-tenant domain); the `app` role keeps every claim, since a plain permission check carries no tenant. Which calls carry it and why: `baked-values.md`, "The tenant" (P3, D-32, D-85). Resolve shows none of the tenant role's data access, so pages read those domains without gating on it (F20). Each person in the group gets both roles, and the app manifest then carries `multi_tenant: true`, which makes the Portal's role screens offer tenant roles for the app (F17, `app.md` §6.5.2, D-96).
- **Claims, in five groups, each `allow`** (F40): opening the app (`app.resolve`, `app.access`, `app.view`); pages (each `<page_slug>.view`); actions (each action's claim); forms (each gated form's `<page_slug>-<form>-form.create` / `.edit`, F20, D-100); platform services (`picklist.view` and `picklist.resolve` for a static picklist (its values, §10.23, and their resolve fallback, `picklist.md` §3, D-109, D-110), `picklist.resolve` for a dynamic picklist, `data_view.execute`, `report.execute`, `folder.download`, `variable.view` when the app reads a Pivotly variable (D-116), `process.view` when a page resolves a process and `process.execute` too when it runs a process action (§10.20, §10.21), and for the runs its pages start and follow `prompt.execute` (§10.1, §10.2), `script_job.view` (§10.12, §10.13), `workflow.view` and `workflow_execution.view` (§10.14, §10.15), as its pages need them, F18, F30). Never `*.*` or another wildcard claim: it makes its holders platform administrators (`roles-permissions.md` §3.3). A `deny` only where the design names one.
- **Folder grants:** for example `read` on "Report Outputs" (F30).
- **Access grants on items.** The process engine (§10.20, §10.21) and the caller's view right on a workflow (§10.14, §10.15) are decided per item in the request's context (§3.3, §14.1): an access grant on the item to one of the person's roles decides first, and an item that requires access grants (its own setting, or its functional area's) is refused without one, so for such a process or workflow the `app` role gets the access grant (view; view and execute for a process action) in place of the claim: a grant carries no app and no tenant, and it counts from every role of the person, except roles reached through direct role assignments or group memberships made for another app or another tenant than the request names, so the `app` role, assigned with no tenant, counts for it with `X-Tenant-Id` too (§3.3) (F40, D-120, D-126).
- **The runs the pages start** (F40, D-119), in these words:
  A run a page starts runs as the person using the app: the app sends no `run_as_id`, and the script's or workflow's publication names no default Run As account.
  Without `run_as_id` the run takes that account instead (§10.11, §10.14); a prompt has none (§10.1). F7 reads it (`selection-and-gaps.md`), and a script or workflow a page starts, or a script a task of its process-engine actions runs or a report it runs has as a script source, whose publication names one is a `decision` at the design gate between (a) a separate script or workflow for the page's runs, with no default Run As account, the original kept for its schedules or event rules (the page, the action's task or the report's source then names it), and (b) the default cleared and the item republished (F14), when nothing else needs that account; LLD-1 §5 and §6.1 record the choice for each item, which stays `[to-author]` until it is settled.
- **A schedule-only workflow.** A page never runs one (every trigger in its draft a schedule, at least one enabled, `workflow.md` §10.1): its call starts no run (§10.14). F7 reads each workflow a page starts for it, and the gate refuses that page action; a page that needs it run now gets a separate workflow with a `manual` trigger (`workflow.md` §6.5), designed in LLD-1 §6.1 and following the rule above, the original kept for its schedules (F7, D-121, D-122).
- **Queued runs and the tasks.** When such a run is queued, the person's view and execute right on the item is decided again with no app: an access grant counts there through every role of the person, the `app` role included, while a permission code counts only through platform roles assigned with no app and no tenant (§3.3, §14.1). The same holds for the tasks a page's process-engine action queues (§14.1): they are queued after the save as the person using the app, a script task as the script's default Run As account when it has one, each subject to that item's view and execute decision, decided the same way, and a task that cannot be queued, or is refused, does not fail the call (§10.21); a task runs a workflow or a script, or sends a notification (`action.md` §6.2). The same holds for the script source of a report a page runs: it is queued like a §10.11 run, as the script's default Run As account when it has one, otherwise as the person, and refused the same way, which fails the report (§10.18). A script task and a report's script source are started by the person's action, so their script follows the same rule and the same `decision` as a page's run (it would otherwise run as the script's default Run As account, §10.18, §3.3); a workflow task runs as the person using the app whatever the workflow names (§3.3), so it raises no such `decision` and needs only the `app` role's grant (F40, D-119, D-120, D-126).
- **The `app` role's access grants.** So each group's `app` role holds an access grant with view and execute on exactly the scripts, workflows and prompts the pages run, the reports they run (F30), the scripts and workflows those tasks run and the scripts those reports' script sources run (item access grants, `roles-permissions.md` §6.8, never a broad claim such as `script.execute`); app users get no `platform` role (D-126). The Functional Design's §8 says the `app` role's access grants in plain words, and LLD-4 §7 lists them (F40, D-119, D-120, D-126).
- **Runs on a schedule.** A script or workflow that runs on a schedule, with no person starting it, runs as its schedule's `run_as_id`, else its publication's default Run As account, else, for a script, the user who last saved the schedule (`script.md` §3.4; a workflow's fired run takes the schedule's Run As account, else the publication's default, `workflow.md` §6.5.3): the design names a service account for it, set as the schedule's `run_as_id` (F14 step 4a) or, for a workflow, as its schedule trigger's `config.run_as_id` (F14 step 4b), and a scheduled run without one is not designed; the access grant on the item (view and execute) goes to a platform role of its own, assigned only to that account with no app and no tenant (never an `app` role) (grants go to roles, `roles-permissions.md` §6.8). That role also holds the permission the Run As checks ask of the account, which counts only from platform roles assigned without context: `script_job.create` for a script's schedule (`script.md` §3.4, §10.12, §10.13; §10.11) or `workflow.execute` for a workflow's schedule (`workflow.md` §6.3, §6.5.3; §10.14); without it the schedule's save is refused with 403 `RUN_AS_NOT_AUTHORIZED`. It is the one exception to the item-access-grants rule above: only that account's platform role holds it, never an `app` role (F40, D-119, D-120, D-121, D-122, D-126).
- **Detail pages.** A role that gets a page also gets every detail page that page opens (F31): its `<page_slug>.view` and the data access it needs (LLD-1 §9), unless the design says otherwise, which is raised as a `decision`. A form page (a `page` form) is the exception: its `<page_slug>.view` is granted per role only when the design says so (F40, D-100).
- **Modal and inline forms.** Each is raised as a `decision`: gated, with its `.create` / `.edit` codes granted per role, or open to everyone who can see the page (F20, F40, D-100), in these words, said in that form's phase-3 block (D-109):
  A form code only decides who can open the form; saving is still decided by the record action and the data access. Gate this form, or leave it open to everyone who can see the page?
  A gate covers only the modes it names: a form gated for `create` alone leaves its edit mode open to everyone who can see the page, so the design gates both modes when both need it (D-100).
- **Assignment.** An `app` role to a group; a `tenant` role to each person directly, each a member of that tenant, since a group's `tenant` roles never count for permission checks and a group's `app` roles do not count when a tenant is sent (`roles-permissions.md` §3.3). When the record names only a team: "each person in <team>" (F40).

The design gate says, in exactly these words, with the who-uses-the-app item at phase 3, and LLD-4 §7 writes it (D-71, D-109):
A role's scope, app and tenant can't be changed after it is created, so they are settled now.

**Data access per role (LLD-1 §9)**, derived from the pages each role uses; a data set is a published domain or data view (`data-access-control.md` §1, F40):

| The pages… | Grant |
|---|---|
| read a domain | Read on it |
| run a data view (the app's helper, §10.22) | Read on the view, granted for no tenant, on the group's `app` role, and the claim `data_view.execute`, since the run checks the caller's read right on the view, decided without app or tenant, where roles received through a group count and a `tenant` or `app` role assigned to the person directly does not, and leaves out the output columns they may not read (§6.6, §10.22) |
| run a report with a data-view source (D-80) | Read on the view on the group's `app` role, for the identity the report runs as: the source checks that identity's read right on the view and leaves out the output columns it may not read, decided with no app and the run's tenant, where direct platform roles assigned with no app and no tenant count and every role held through a group counts, a `tenant` or `app` role assigned to the person directly does not, and a rule for the run's tenant is preferred over a general one; no `data_view.execute` (§10.18, §6.6) |
| use a data view that feeds a form, a `data_view` picklist or a process-engine source | Read on the view (that read checks it; column grants narrow what it returns) |
| use a view's source domains for the view's sake | nothing (A-20, D-80) |
| add records | Insert and Direct Write |
| edit records | Update and Direct Write |
| delete records | Delete |
| show a `domain_query` picklist's label (F36) | Read on its domain |
| run a report with a record source | Read on its domain in the `app` role's data group, as for a data view: it reads with the run's tenant and no app, where direct platform roles assigned with no app and no tenant count and every role held through a user group counts, and a `tenant` or `app` role assigned to the person directly does not; on a multi-tenant domain it maps `app_slug` from the report's guarded `app_slug` parameter (P3), so that app's `app` roles, its `tenant` roles for the run's tenant and roles held through a user group count, platform roles do not, and the Read stays on the `tenant` role (§10.18, §6.6; P3, F30, D-126) |
| run a process-engine action that writes | a `decision`: the reference does not say which app-scope data access counts (§10.21); option: platform-scope data access (D-85, D-94) |
| need Purge, Override or Suppress Events | never, unless the design names them; then a `decision` naming them as elevated rights (`data-access-control.md` §1.2) and recommending them on as few data sets and roles as possible |

Grants are at Data Set level only, never Global; no Area grant on the app's Functional Area code while the Portal saves area grants under the `fa-` slug, which never matches (F42, D-85). An attribute a role must not see gets an attribute exception that takes its read right away (on an `include` grant, the exception's Read ticked, since a ticked flag flips the grant's default, `data-access-control.md` §1.2, §6.2); a masked attribute stays masked unless the design says otherwise. Roles whose grants and exceptions are identical share one data group; otherwise each role has its own (F40).

**Each data view the app runs** is raised as its own `decision`, in exactly these words (F40, D-80):
Anyone with `data_view.execute` and Read on this view gets every row it returns, read with the access of the data group it was published for rather than their own; only the output columns they may read are returned.
Its answers: keep it; narrow it with a parameter (which narrows the rows but is not access control, F20); or read the domain directly so data access applies (§10.22, D-80).

This skill creates no role, claim, data group or grant: `admin-roles-permissions` and `admin-data-access-control` draft Portal instructions and read only; an administrator makes them, and the closing summary lists them (F39, F40).

## Typed fields

LLD-1 §2 records each attribute's input and format: from its data type and the currency, percentage and decimals the design shows; the field specs carry them as `input` (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`, for a typed value an attribute stores as text) and `format` (`{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }`) (F41, D-74). A `text` attribute whose label, placeholder or sample values say it holds a date, a time, a date-time, a number, an amount or a percentage is raised as a `decision` (F41):

1. change the attribute's type (for a new domain in its design; for an existing one an update in Phase 0, with the warning that the values already stored must convert);
2. keep it as text with its `input` set.

## LLD-2's baked values

Read `baked-values.md` at this step: LLD-2's baked values are read or asked now and recorded with their sources as it says (P1–P3). The API base (`VITE_PIVOTLY_API_BASE`) is read from `pivotly_server_info` `api_base_url`, or asked (P1); the app slug (`VITE_PIVOTLY_APP_SLUG`) is the app manifest's (P2); the tenant is recorded only when the app uses a multi-tenant domain, as `baked-values.md`, "The tenant" says (P3, D-32). Steps 5 and 7 bake exactly the values LLD-2 records, never a fresh read; a recorded value the build refuses is corrected in LLD-2 first (an amend, F19), never only in the build (P1, P3).

## This step's stop besides the gate

The API base, when `pivotly_server_info` has no `api_base_url`: asked once per app, as `baked-values.md` says (P1). It is an open answer, asked in text, never through the choice control (F37). The answer is checked before it is recorded, as the build checks it: an absolute URL that does not end in `/v<digits>` and names neither `localhost` nor `127.0.0.1` (the public address a browser reaches); an answer that fails is pointed out and asked again, never changed silently (P1). The question ends with F37's **Next** block: **Reply:** the base address without the version, for example `https://<host>/<prefix>/api`. **Then:** I record it in LLD-2 and go on with the design set.

## Single-owner facts

Every fact has one owning document and is cited elsewhere (F10):

| Fact | Owner |
|---|---|
| slugs and values | LLD-0 |
| endpoints | LLD-3 |
| runtime | LLD-2 |
| manifests | LLD-4 |

The Technical Design's data and capability mapping is the traceability spine, and TD § Exceptions the only waiver path (F10). A contract change lands in LLD-0 first, then in every document that cites it (`skeletons/issue-taxonomy.md`). Dropping or substituting an approved config item is always a decision for the user (F10).

## Close-out passes and the tracker

The tracker `pivotly-open-issues.md` is created first, with `issues.py init --feature <app_slug>` (F10, F27). Once the whole design set is written (the LLDs and documents 12–14), never after each LLD, run the close-out passes (guide compliance, security review, reconcile) and log each finding with `issues.py add --class <class> --source <where found> --title "…"`, where `--source` names the document or pass that found it, never `<src>`, which names the app source (F27); their judgment findings are left as `decision` items for the delivery gate's phase 3 (F10, D-106, D-108). Every `decision` the design gate raises (for example who uses the app, each modal or inline form's gate and each data view, F40; each report's risks, F30; a process-engine write, D-85; a missing or inactive workflow connection, a label attribute that can be null and a script or workflow a page starts, or a script a task of its process-engine actions runs or a report's script source runs, whose publication names a default Run As account (never a workflow task's), F7, F40; a detail page a role does not get, F31; elevated rights; the offline level, F44; a `text` attribute holding a typed value, F41; a `domain_query` label's read grant, F36; a scaffold limit, F33) is logged with `issues.py add --class decision` as it is raised while the documents are written, so the documents cite its OI id; like every `decision`, it is settled at the delivery gate's phase 3 (F10, D-109, D-110). Decks 03 and 06 are required and built with the pptx capability when the host has it; a .pptx counts as built only when that capability's own validation passes it (`check_docset.py` checks only the zip signature: the optional `scripts/office/validate.py` it calls is not shipped) (F12).

Every `issues.py` command in this file is called as `python3 <skill>/scripts/issues.py …`, with `--file <docset>/pivotly-open-issues.md` when `<docset>` is not the working folder (see "Where the scripts run from" below).

The three tiers of `skeletons/issue-taxonomy.md` (F10):

| Tier | Finding | What happens |
|---|---|---|
| mechanical | exactly one correct fix | fixed, its item closed |
| recommendation | a consistency, propagation or alignment fix with a likely-correct answer, confidence above 90 % | applied, logged as `recommendation` with the confidence and reason, and closed: `issues.py close <id> --resolution "auto-applied recommendation (confidence NN%): <what>"`, so the user can review or override it |
| everything else | any other judgment finding, and every design decision or security risk acceptance whatever the confidence | logged as `decision` and escalated with a recommended default, never applied |

Apply every mechanical fix and every high-confidence recommendation the passes found, then run the passes again, until nothing mechanical and no high-confidence recommendation remains; never rerun them after each single fix. This is the iteration rule of `skeletons/issue-taxonomy.md` (F10, D-104); `issues.py gate` exits 1 while an open mechanical issue remains.

## The consistency check

After the close-out passes (F10): every mapped data source, picklist, claim and action is a checklist item and resolves to a published or `[to-author]` item, and `issues.py phase0` shows nothing open except the `decision` items that phase 3 of the delivery gate settles; before the approval it shows nothing open (F10, F11). A Markdown deck's `confirm` item is logged only after this check (F12).

## Decks

Decks 03 and 06 are required (F12, D-09); outlines are in `skeletons/presentation-skeletons.md`.

1. **.pptx first:** built with the pptx capability when the host has it; it counts as built only when that capability's own validation passes it (F12). Trying includes installing what the pptx capability's own instructions ask for (its dependencies, in the session's scratch space); only a dependency that cannot be installed is a failure to show (F12, D-110).
2. **Markdown fallback** only after trying a .pptx build on this host and showing that it fails, never assumed from the host's name: `03_….md` / `06_….md`, one slide per section, separated by `---`. `check_docset.py` accepts either form, exactly one per deck. If no file can be written at all, stop and say so: the gate cannot pass (F12).
3. **Its `confirm` item:** log one per Markdown deck in the gate's presentation turn, after the consistency check (an open `confirm` makes `phase0` non-empty, so logging it earlier fails the check): `issues.py add --class confirm --source deck --title "Deck 03 is Markdown: <why .pptx failed>"`. In that turn, say which deck format was used, what was tried for .pptx and why it failed, and ask whether the user accepts the Markdown deck through F37's deck variant of the receipt question (see "The delivery gate" below, phase 1), so the item is settled in that turn: it is not counted in <n> and not gone through again in phase 3. On a yes, close it (`issues.py close <id> --resolution "user accepted the Markdown deck"`) before asking for approval. If the user does not accept, it stays open and the gate cannot pass: offer to retry the .pptx, for example on a host with a presentation capability (F11, F12).
4. **On amends** a deck keeps its format and is never switched silently. On a host that can build a .pptx, offer to upgrade a Markdown deck; only on a yes replace the Markdown file with the .pptx. When an amend changes a .pptx deck and this host cannot build one (shown as above), say so and ask: replace it with a Markdown deck (the `confirm` item and its acceptance, as for a new build), or keep the .pptx unchanged and out of date as a deferred item: `issues.py add --class confirm --source deck --title "Deck 03 .pptx is out of date: <why it was not rebuilt>"`, then `issues.py defer <id> --note "rebuild on a host that builds .pptx"` (a deferred item does not block the gate). On a later amend on a host that can build a .pptx, offer to rebuild it, and close the item on a yes (F12, D-09).

## The delivery gate

Run `python3 <skill>/scripts/check_docset.py <docset>` (with `--port` in a port, so `00_SOURCE_ANALYSIS.md` is required and delivered first) and deliver exactly the files it lists (F11, F27, F43, K-02). On exit 0 it prints the absolute paths to deliver; on exit 1 it names every missing, empty or invalid file: fix them, never present a partial set. A successful delivery call is not receipt. If delivery fails, retry, then fall back (an index file, or the paths); never continue on undelivered documents (F11).

**Not approvable while** a mapping row is unmapped, `issues.py phase0` lists an open `decision` or `confirm` item, a line of the Implementation Checklist's §5.1 is unchecked, or the tracker has an open mechanical issue. The checklist's §5.2 lines (every reference published) are not part of the approval; they are checked before the build (F11, F14).

The gate runs in five phases (F11, D-65):

1. **Present.** The files `check_docset.py` lists, in their own turn, asking only whether they all opened; the file list is in a message the user sees before the choice control asks (F37, D-109). In handoff mode `check_handoff.py` has passed with `--pending` first, and the fidelity map's substitutes and elements not built are delivered with `Accepted` reading `pending`, none asked about before this turn (F33). The turn ends, in exactly these words, with <n> and <m> filled in (F37):
   **Next** — **Reply:** 'opened', or name any file that didn't open. **Then:** I'll go through the <n> open design decisions and the <m> places where the build differs from the design with you, update the documents with your answers, review them again and present the updated set for your approval.
   <m> counts the fidelity map's `pending` rows. When <m> is 0, or outside handoff mode, leave out "and the <m> places where the build differs from the design"; when <n> is 0 and <m> is not, leave out "<n> open design decisions and the". With no open item, the **Then:** line is exactly:
   **Then:** I'll ask you to approve the design.
   When a Markdown deck is used (F12), the **Reply:** part is instead exactly:
   **Reply:** 'opened, and the Markdown deck is fine', or name any file that didn't open, or say 'I want a .pptx'.
   (through the choice control: 'Opened, and the deck is fine', 'Something didn't open', 'I want a .pptx'); that answer settles each Markdown deck's `confirm` item, which is not counted in <n> (F37).
2. **Receipt.** The user confirms; a file that did not open is delivered again (F11).
3. **The design decisions.** The open `decision` and `confirm` items, and in handoff mode the fidelity map's `pending` rows (F33), are gone through with the user. One message summarises them, one block per item as F37 lays it out, never one line or one paragraph per item, and never an item's id, decision and answer on one line:
   - the bold numbered title "<n>. OI-<k> · <short title>";
   - **Found:** what must be decided, and the document and section that raised it (for a `confirm`, the fact to check and how it was found);
   - **Default:** the suggested answer, and what it changes where;
   - **Other option:** (or **Other options:**), only when there is a real alternative;
   each on its own line. In handoff mode the message has two groups, each under its own bold heading, "Design decisions" (the OI items) and "Where the build differs from the design" (each `pending` row, titled "<n>. <page>: <element>", then **Found:** what the design shows and where, **Default:** substitute or not built, with what is built instead and why, and **Other option:** only when the element can be built as designed at a cost the user may choose), numbered on across both groups, with one **Next** block for both (F11, F33). It ends with exactly this **Next** block:
   **Reply:** 'one at a time' to go through them one by one, 'apply all' to accept every suggested answer, or change some first, for example 'OI-3: B, then apply all'. **Then:** I'll update the documents with your answers, review them again and present the updated set for your approval.
   That message is sent, and seen by the user, before the choice control asks: the control carries only the options, never the item blocks (F37, D-109).
   One at a time: each item in its own turn, with why it matters and its options, the suggested one first; **Reply:** 'accept', another option or the user's own answer; **Then:** the next item (k of n). A suggested answer is never applied without the user's reply (F10, F11).
4. **Review.** Each answer is applied: the documents it changes updated keystone-first, the item closed with `issues.py close <id> --resolution "<the answer>"`, a deferred one with its note as the Implementation Checklist's §5.1 allows. Then the documents are reviewed again: the close-out passes and the consistency check until `issues.py phase0` shows nothing open (a new decision they raise goes back to phase 3), and `check_docset.py` passes. In handoff mode each fidelity-map answer is written in its row (`yes`, or the row rebuilt as designed, or logged as a `decision`) and `check_handoff.py` passes without `--pending` (F11, F33).
5. **Present again, for approval.** The whole set `check_docset.py` lists, delivered again with one line per document saying what changed (or "unchanged"), those lines in a message the user sees before the choice control asks (F37, D-109); this turn asks for approval and waits, ending with exactly this **Next** block:
   **Reply:** 'approve', or tell me what to change. **Then:** after 'approve', the frontend and the preview on sample data; after a change, I update the documents, review them and present the set again.
   Wait for 'approve' or changes. A change the user asks for goes through phases 4 and 5 again (through phase 3 when it raises a decision) (F11).

With no open item (no open `decision` or `confirm` item and no `pending` fidelity-map row), phases 3 to 5 are skipped and the approval is asked right after receipt, with the same approval **Next** block (F11).

**The choice control (F37, D-67, D-104).** The delivery, design-decision and approval stops are asked through the host's choice control when it has one, as `SKILL.md`, "Safety and gates", says. Through the control the delivery options are 'Opened' and 'Something didn't open' (with a Markdown deck, phase 1's variant above), the design-decision options 'One at a time' and 'Apply all', and the approval options 'Approve' and 'Change something'. Each of these stops shows what it asks about (the files, the item blocks, what changed) in its own message the user sees before the choice control asks; the control carries only the options. (D-109)

## What approval unlocks

The approval, first or after a change, unlocks only the preview (F11); the build has no approval of its own.

The preview approval (5a) and a completed Phase 0 (the Implementation Checklist's §5.2) come before the build; each Phase 0 save and publish, and every later write, has its own approval, unless the user confirms a "Save and publish all" run of the plan (F11, F13, F14, F38).

That run, its confirmation and its note: `SKILL.md`, "Running a plan: one at a time or all" (F38, D-68). Index.html mode has no design set and no preview; there Phase 0 gates Step 9 (F14, F21, F26).

## Where the scripts run from

Call every script with `python3`, the interpreter its first line names (many hosts have no `python`); where `python3` is missing or only a stub (a Windows Store alias that prints "Python was not found"), call the host's Python 3 by its other name (`python`, `py -3`), the same for every script of the session (F27, D-109). Run the six working-folder scripts, `check_docset.py`, `issues.py`, `check_delta.py`, `kit.py`, `check_handoff.py` and `check_html.py`, from the local working directory (F24) that holds the docset and the app source, calling each by its full path (`python3 <skill>/scripts/check_delta.py <docset>`); every path they take (`<docset>`, `--src`, `--file`, a kit file, `--into`, the file `check_html.py` reads) must be inside that folder (F27).

| Placeholder | Means |
|---|---|
| `<skill>` | this skill's folder, the one holding `SKILL.md` |
| `<docset>` | the folder holding the design set and `pivotly-open-issues.md` |
| `<app folder>` | the scaffold copy (F13), the folder holding `package.json` |
| `<src>` | `<app folder>/src` |

`kit.py`'s `--src` is `<app folder>` itself, never `<src>`. `issues.py` reads `./pivotly-open-issues.md` unless given `--file`: when `<docset>` is not the working directory itself, pass `--file <docset>/pivotly-open-issues.md`, the tracker `check_delta.py` reads. Run `check_surface.py` from the app folder (`python3 scripts/check_surface.py …`); every argument must be an existing `.json` file inside it (F27).

Exit codes (F27):

- **Exit 2, every script:** a bad call: missing or wrong arguments, as its argument parser refuses them (but `issues.py add` without `--class`, `--source` or `--title`, or an `issues.py` call naming an unknown issue id, stops with exit 1), and a path outside the folder it runs from (each resolves its path arguments).
- **Exit 2, for `check_docset.py`, `check_handoff.py`, `check_html.py`, `check_surface.py` and `kit.py` also:** an input file or folder that is missing or cannot be read. `check_delta.py` stops with exit 2 when `<docset>` is not a folder. A kit that is not a readable zip is exit 1: the kit itself is wrong.
- `issues.py` reads a missing tracker as empty, so `phase0` and `gate` pass on it: pass `--file <docset>/pivotly-open-issues.md` whenever `<docset>` is not the working folder.

A path outside that folder stops the script with exit 2: say so and move the file or change folder; never work around the check (F27).

## LLD-2's "Offline" section

LLD-2's "Offline" section names the offline level (online-only, the default for every app; offline reading; offline edits), the `decision` that chose it, and says in plain words what the user sees offline (for online-only, what the platform alone gives) (F44 point 2). For offline reading or edits it also records the answer to the shared-device question, "Will more than one person use this app in the same browser?", asked once before either is built: a yes keeps the app online-only, saying why; a no builds the level, and the answer and that risk are recorded in LLD-2 (F44 point 3). The app manifest's `offline` follows the level, recorded in LLD-4 (F44 point 2). Offline is raised only when the description or a change asks for it, a port finds offline features, a user reports offline behaviour, or a live `offline: true` is not in the design; it is never an intake field (F44). The levels, the question's answers and what each level builds: `offline.md` (F44).
