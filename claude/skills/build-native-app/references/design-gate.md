# Design gate (Step 4)

Before any code (no scaffold copy, no package install for the app, no build; F12's deck dependencies, when a deck was chosen, are not the app's, D-111), author the full design set and take it through the delivery gate (F10, K-01). Steps 1–3, the storage location and folder included (or, while none is enabled, both recorded as waiting for the administrator, F5, D-136, D-147), are done before the gate starts (F10). Index.html mode skips the documents, not the wiring: it writes the intake record instead (F21, F26).

## Optional documents

Asked once per app at the start of Step 4, before the notice below, the same way in the port of a new app; never in index.html mode, never on an amend, and never in a full design gate run for a saved app (the port cycle of F19 step 0, F28 path 2; the user can still ask for a snapshot, "Snapshots" below) (F10, D-229, D-258). Documents 03, 05 and 06 are read by no later step, so they are optional snapshots, not part of the design set. Tell the user, in exactly these words:

"Before I write the design set: three more documents are optional. Each is a snapshot of the approved design, written after you approve it and kept only in this working folder or session: it is never part of the app kit, and later changes to the app don't update it. Each one you choose makes the design step longer, the two slide decks most, since they need a .pptx build."

followed by the three as a list:

- "03 Technical Design deck (.pptx, for technical leads)"
- "05 Functional Walkthrough (one run of the app, in plain words)"
- "06 Functional Design deck (.pptx, for end users and executives)"

then F37's **Next** block in exactly these words:

**Reply:** 'none', or the documents you want, for example '03 and 05'. **Then:** I'll write the design set (11 documents) and come back when it's ready for you to open.

Through the host's choice control when it offers a multi-select: the options 'None' (recommended, first) and the three documents, each with its one-line description above; any subset may be chosen, not all-or-nothing. Without a multi-select control, the **Next** block is written in text (F10, F37). The choice is written on the Implementation Checklist's §1 line "Snapshots chosen at Step 4" ("none" also when the question is not asked) and read back from there after the approval, so a session break before the approval keeps it; an amend never reads or changes that line (D-258, D-259).

## Before the first document

Before the first document is written, tell the user in one message, in exactly these words:

"Starting the design step: I'm now writing the app's design set (11 documents). This takes a while, often several minutes, and I'll come back when they're ready for you to open."

It waits for nothing, so it has no **Next** block (F37), and the authoring starts in the same turn (F10, D-102).

Index.html mode writes no design documents, so it gives no notice; an amend gives F19 step 4's notice instead. In a port the count stays 11: `00_SOURCE_ANALYSIS.md` was already written at Step 1b.

## The 11 documents

Write them in this order, each from its skeleton in `skeletons/`, as files `01_…`, `02_…`, `04_…`, `07_…`–`14_…` in `<docset>` (the numbers are kept, never renumbered) (F10, D-229):

| # | Document | Skeleton |
|---|---|---|
| 00 | Source Analysis (a port only) | `SOURCE_ANALYSIS-skeleton.md` |
| 01 | Technical Design | `TECHNICAL_DESIGN-skeleton.md` |
| 02 | Scenario Walkthrough | `SCENARIO_WALKTHROUGH-skeleton.md` |
| 04 | Functional Design | `FUNCTIONAL_DESIGN-skeleton.md` |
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
2. **Each report pair (F30, D-248).** The two published `html` reports from one template (§10.21, Outputs): output `html` for the preview, output `pdf` for the download; their parameters and where each value comes from (the page sends the values a default written `{{userId}}`, `{{tenantId}}` or `{{now}}` would fill in itself, rather than leaving them to the report's defaults, §10.21); their sources; and the grants they need: `report.execute` for every run, held through the app's services role (§3.3, §3.4; F40, D-303), an access grant (view and execute) on the report itself on the `app` role, so the run is recorded (§10.21, §3.3; F40, D-126; a report given Run As: on its account's `platform` role instead, with the grant on each script its script sources run, D-248), for a `data-view` source a read right on the view for the identity the report runs as (no permission code is checked for a data view, §10.21, §10.25; F40), and for the PDF `folder.download` (the services role too) plus a `read` grant on "Report Outputs" (§10.9), which this skill never grants. Raise one `decision` per report that names both risks: a `read` grant on "Report Outputs" lets a user download any report file in it whose id they hold (§10.9), and any holder of `report.execute` can read any run of the report by id (§10.22); the grants are an administrator's (F30). For a report whose data every app user may see and none of whose sources maps `app_slug`, that `decision` also offers Run As, the user-group path staying the default (F30, D-248): a service account made for this report alone, one per environment, with no tenant; its id in the Pivotly variable `<app_slug>-run-as-<name>`, read by `ReportView` as `runAsVariable` and sent as `run_as_id` (§3.4, §10.21); its own `platform` role, assigned only to it with no app and no tenant, holding `report.execute`, the access grants on the report and on each script its script sources run, and what those scripts need (F40, D-350); its data group with Read on exactly the report's sources, and the rights a script source needs on each domain it reads or writes (in a multi-tenant app, a row rule on the run's tenant for a data-view source over a multi-tenant domain, or that exposure recorded in the Technical Design's §10, always the exposure for a function-backed view, D-398); and a delegation for each user group whose `app` role opens a page that runs it: the tester's user group's (as F30 defines it, `data-layer.md`, "Reports") is a checklist row, the others are the administrator's to give and verify. The account never holds the app's roles. A report whose script source uses a connection or a secret is given Run As, or reads what a scheduled script wrote (`selection-and-gaps.md`, "Runs that use a connection or a secret", F7, D-347). The gate names its risks in exactly these words:
   "Run As shows everyone who runs this report what the service account sees: no data access or row rule of their own applies. A delegation is not tied to this report: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this report's permission and data."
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

- **A workflow:** its steps (each one connector operation, with the connection, settings and secrets it uses), its triggers and what the app sends and reads. Each step's connection is read through `manage-connection` (exists, active, its connector); one that is missing (or not visible to the user), inactive or unfinished is raised as a `decision` here, as `selection-and-gaps.md`, "Settings, secrets and connections", says (F7, D-360).
- **A prompt:** its template, variables, output contract and model.

Both are built in Phase 0 as `manage-workflow` / `manage-prompt` define them, never restated; neither is run or invoked by this skill (F2, F14). A workflow counts as usable only when published; a prompt once it exists, since invoke runs its saved definition, published or not (F7). Processes and file sets, which no skill owns, are listed in LLD-1 §6 with the state they need and confirmed by the user; until then they are `[to-confirm]` (F7, F8). For the settings each script reads (`selection-and-gaps.md`, "Settings, secrets and connections"), the design gate says, in exactly these words (F7):
A script reads a setting by its name whatever its scope, so two active settings with the same name make its value unpredictable.

## The label attribute of a lazily browsed picklist

For every `domain_query` picklist a lazy select browses (F36), the label attribute must never be null: the browse sends `*`, and a record whose label is null does not match unless the picklist has a `description_attribute` and that record's description is not null (`picklist.md` §10.1, A-19, D-79). In a domain this skill designs, the label attribute is `nullable: false`. In an existing domain whose label attribute is not `nullable: false`, raise a `decision` with three answers (F7):

1. make it `nullable: false` (a domain update in Phase 0; records already null stay out of the dropdown until their label is filled);
2. name a `description_attribute` that is always filled;
3. accept that such records cannot be picked from the dropdown.

## Who uses the app: roles and data access

In the build modes the design records who uses the app, and the design gate settles it with the user as one `decision` item (F11 phase 3, F40, D-71). In index.html mode there is no design set: F18 asks who must open the app before the acceptance run (F40).

**Where it is written.** The Functional Design's §8 "Who uses the app" (plain words), LLD-4 §7 "Roles" and LLD-1 §9 "Data access per role" (F40). The first two list each group of people (from the design, the handoff's personas or the user), the pages and actions it uses, and the role that gives them: a new role, or an existing one the user names, whose claims are read through `admin-roles-permissions`; only its own claims are relied on: a role it includes counts for a permission code only where it would count itself in the request's context under the including role's assignment (§3.3), and for an access grant within the inclusion limits whatever its app and tenant (§3.3), so the design never relies on included roles (F40, D-85). Both lists show a detail page beside the page that opens it: "Orders, and from it Order detail" in "Who uses the app"; `<detail_slug>.view` (opened from <page>) in LLD-4 §7's Pages row (F40).

**Each role:**

- **Scope.** Each user group's role is an `app` role (scope `app`, this app): it opens the app, since opening counts no `tenant` role (P3, `app.md` §10.2). For an app that uses a multi-tenant domain (F7), each group of people also gets a `tenant` role, assigned to each person in it directly, never to their user group (`roles-permissions.md` §3.5) (scope `tenant`, bound to the tenant LLD-2 records, shown with the name the user gave once, as "as you gave it: not checked by the skill"). The tenant role holds the data access for the multi-tenant domains (never on the `app` role, where it would apply to every tenant, a report's record source included: it maps the app's slug (P3, F30), so the `tenant` role reaches it, §10.21, §6.6; F40, D-126) and, as a copy, the own permissions of each process-engine action that runs on a multi-tenant domain: that call carries the tenant, and the app check then counts only a role assigned to the person directly for that tenant, besides platform roles (D-303); the `app` role keeps them too, since a plain permission check carries no tenant. `report.execute`, `folder.download`, `process.view` and `process.execute` are on neither, since they count only from platform roles (D-303). Which calls carry the tenant and why: `baked-values.md`, "The tenant" (P3, D-32, D-85). Resolve shows none of the tenant role's data access, so pages read those domains without gating on it (F20). Each person in that group of people gets both: the `app` role through their user group (assigned to a person directly, it gives no data access where a call reads with no app: a report's data-view source, a report's record source that doesn't map `app_slug`, and a process-engine action's record write, §10.21, §10.24, §6.6, D-249), the `tenant` role directly (D-85, D-203, D-213); the app manifest then carries `multi_tenant: true`, which makes the Portal's role screens offer tenant roles for the app (F17, `app.md` §6.2, D-96).
- **The starter roles (D-296).** Creating the app made two `app` roles (`app.md` §7, §8.4): `app_<app>_user` and `app_<app>_admin` (`<app>` is the app's slug without its leading `app-`, with `-` turned into `_`), scope `app`, this app, no tenant, each with `app.access`. Each gets a page's `<page_slug>.view` on the save that first adds that code to the app's permission list; a later removal takes nothing away, and a starter role whose code was changed gets no more page grants. The app's creator holds `app_<app>_user`; nobody holds `app_<app>_admin`, which has Manage on the app itself. So:
  - the user group that uses every page gets `app_<app>_user` itself: the administrator adds its other claims and grants and assigns it to that user group, never creating it again. LLD-4 §7 writes it as `app_<app>_user` (starter role: add its claims, don't create it);
  - every other user group gets an `app` role whose code is neither starter code: a role with that code is refused, even when the starter role was deleted;
  - `app_<app>_admin` is never given to the people who use the app;
  - when `app_<app>_user` is missing or its code was changed, that user group gets an `app` role of its own like the others.
- **The `app` role's claims, in four groups, each `allow`** (F40): opening the app (`app.access`, D-252); pages (each `<page_slug>.view`); actions (each action's claim); forms (each gated form's `<page_slug>-<form>-form.create` / `.edit`, F20, D-100). The platform services the pages' calls need are on the app's services role (next bullets), never on the `app` role (D-303). Never `*.*` or another wildcard claim: a `*.*` allow passes every code except `acl.override` that no more specific row denies (`roles-permissions.md` §3.5, D-288). A `deny` only where the design names one.
- **The app's services role (D-303).** A permission code a route checks counts only from platform roles assigned with no app and no tenant, directly or through a user group, whatever `X-App-Slug` and `X-Tenant-Id` say; only the app's own checks (`app.access`, page codes, action and form claims, and `checkMyPermission`) also count the app's roles. So the codes the pages' other calls need go on a single `platform` role per app, `app_<app>_services` (scope `platform`, no app, no tenant; not a starter role), assigned to every user group that uses the app, with no app and no tenant. It holds, each `allow`, never `*.*`, never `connection.view` or `secret.view` (F7, D-347), and only as the pages need them (F18, F30, F40):
  - `picklist.resolve` for every picklist (`picklist.md` §3; the picklist's app-user path serves only a Form App page, never a native one), and `picklist.view` too only when the app kept the published-values read, or its file, used as is, reads `/values` (§10.26, D-304);
  - `report.execute` and `folder.download` (F30);
  - `attachment.view` whenever the pages use attachments (the name check before an upload reads the list too), `attachment.create` and `attachment.download` when they add and download them, `attachment.delete` only when they remove or replace them (§10.10–§10.13, F20, D-308);
  - `transaction.view` when a page follows a queued write (§10.5);
  - `variable.view` when the app reads a Pivotly variable (D-116) or a script or workflow that runs as the person reads a setting (`python-sdk.md` §4.3, `variables-secrets.md` §10.2, D-389);
  - for the runs its pages start and follow, `prompt.execute` (§10.1, §10.2; an access grant never replaces it), `script_job.view` (§10.15, §10.16), `workflow.view` and `workflow_execution.view` (§10.17, §10.18);
  - `group.list` and `user_group.list` only when the design gate chose reading a user group's members in the app (`roles-permissions.md` §10.36, §10.43, D-130, D-241).

  When no call of the pages needs one of these codes, the app has no services role and no document names one. The role holds no access grant and no data access: those stay on the `app` and `tenant` roles.
- **What the services role reaches (D-303, D-308, D-309).** Its codes reach every item of their type on the platform, not only the app's, so the design gate raises these `decision` items, each in exactly these words, and LLD-4 §7 records each answer (F40):
  - For each prompt the pages run:
    The app's users get `prompt.execute` on a platform role, which lets them run every prompt on the platform that they may also view and that doesn't require access grants, not only <item>. Require access grants on <item>, so only roles with a grant can run it? Everyone else who runs it today then needs a grant too.
    Its answers: require access grants (recommended), turned on through `manage-prompt` in the save pass, with that skill's rule for the grant that goes with it, which never names the services role (the `app` role's grant then opens it); or leave it open, the reach recorded in the Technical Design's §10 Exceptions.
  - Once for an app whose pages run reports (D-309):
    The app's users get `report.execute` on a platform role, which lets them run every report on the platform, not only this app's. Requiring access grants on a report doesn't stop this: Pivotly still runs it, without a record. What it shows still depends on the data access of the person running it. Keep reports in the app?
    Its answers: keep them (recommended when the app needs them), the reach recorded in the Technical Design's §10 Exceptions; or leave them out, which drops `report.execute`, `folder.download` unless another call needs it, and the pages' report buttons. A report's access grants decide only whether its run is recorded (§10.21), so the `app` role's grants on the reports stay.
  - Once for an app whose pages use attachments (D-308):
    The app's users get `<attachment codes>` on a platform role. For attachments Pivotly checks only that permission, not access to the record, so anyone with it can <add, list, download, remove> attachments on any record on the platform whose ids they know, not only this app's. Keep attachments in the app?
    Its answers: keep them (recommended when the app needs them), the reach recorded in the Technical Design's §10 Exceptions; or leave out what it can do without, removing and replacing first, which drops `attachment.delete`. No access grant narrows it.
- **An app built before D-303** is one whose LLD-4 §7 puts one of these codes, `process.view` or `process.execute` on an `app` or `tenant` role, where they count for nothing since 2026-12-14, so those calls are refused. Its next amend's design gate adds the services role with every code above that its pages' calls need, if any, and the `app` role's access grant on every process its pages resolve or run, all for the administrator (F39), and offers to take the old codes off both roles, a yes adding a `confirm` row (`Who` `administrator`) to the checklist (F40, F45; `amend.md`, "Apps built before the permission rules"). An app in index.html mode has no LLD-4 and no design gate: F18's list, given before the acceptance run, names what its users need.
- **Folder grants** of the `app` role: for example `read` on "Report Outputs" (F30).
- **Access grants on items.** The process engine (§10.23, §10.24) and the caller's view right on a workflow (§10.17, §10.18) are decided per item in the request's context (§3.3): an access grant on the item to one of the person's roles decides first, and an item that requires access grants (its own setting, or its functional area's) is refused without one, so the `app` role gets the access grant (view; view and execute for a process action) on every process the pages resolve or run, since without one the claim decides and `process.view` and `process.execute` count only from platform roles (D-303), and on such a workflow: a grant carries no app and no tenant, and it counts from every role of the person, except roles reached through direct role assignments or user group memberships made for another app or another tenant than the request names, so the `app` role, assigned with no tenant, counts for it with `X-Tenant-Id` too (§3.3) (F40, D-120, D-126).
- **The runs the pages start** (F40, D-119), in these words:
  A run a page starts runs as the person using the app: the app sends no `run_as_id`, and the script's or workflow's publication names no default Run As account.
  Without `run_as_id` the run takes that account instead (§10.14, §10.17); a prompt has none (§10.1). In an app where a report, script or workflow a page runs is given Run As, that sentence, unchanged, is followed by "Except <items>, run as a service account." (F7, F30, D-119, D-248, D-348). F7 reads it (`selection-and-gaps.md`), and a script or workflow a page starts, or a script a report it runs has as a script source, whose publication names one is a `decision` at the design gate between (a) a separate script or workflow for the page's runs, with no default Run As account, the original kept for its schedules or, for a script, its event rules (the page or the report's source then names it), and (b) the default cleared and the item republished (F14; for a live app only in D-376's order, F19), when nothing else needs that account; LLD-1 §5 and §6.1 record the choice for each item, which stays `[to-author]` until it is settled.
- **A script or workflow that uses a connection or a secret** never runs as the person using the app: it has a service account and runs after a save through an event rule, started by the page as the account, or on a schedule, as `selection-and-gaps.md`, "Runs that use a connection or a secret" says; a `decision` when the first two both fit (F7, D-347). The Technical Design's §4 records each one's way and account. For one a page starts as a service account the gate says, in exactly these words, and the Technical Design's §10 records the accepted exposure (D-348):
  "Whoever uses <action> runs <item> as a service account, with that account's rights, not their own. A delegation is not tied to this action: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this item's permissions and data."
- **A schedule-only workflow.** A page never runs one (every trigger in its draft a schedule, at least one enabled, `workflow.md` §10.1): its call starts no run (§10.17). F7 reads each workflow a page starts for it, and the gate refuses that page action; a page that needs it run now gets a separate workflow with a `manual` trigger (`workflow.md` §6.5), designed in LLD-1 §6.1 and following the rule above, the original kept for its schedules (F7, D-121, D-122).
- **Queued runs.** When such a run is queued, the person's view and execute right on the item is decided again with no app: an access grant counts there through every role the person holds directly or through a user group with no tenant or the run's, whatever the app, the `app` role included, while a permission code counts only through platform roles assigned with no app and no tenant (§3.3). The same holds for the script source of a report a page runs, a report that runs as a service account apart (its sources run as that account, F30): it is queued like a §10.14 run, as the script's default Run As account when it has one, otherwise as the person, and refused the same way, which fails the report (§10.21). A report's script source is started by the person's action, so its script follows the same rule and the same `decision` as a page's run (it would otherwise run as the script's default Run As account, §10.21) (F40, D-119, D-120, D-126).
- **Follow-up tasks (D-250).** A page never relies on the tasks a process-engine action queues (`action.md` §6.2) to run a script or workflow: such a task is queued with no Run As account sent, as the script's published default Run As account, else the person using the app, decided with no app and the tenant of `X-Tenant-Id`; a refused one is skipped without a trace while the action succeeds, and whether anything runs it is not settled (§10.24, §3.3, §14.6). A page that needs that run starts it itself after the action, as a page run. So a task of an action a page runs gets no access grant and no default Run As question; for each `script` or `workflow` task an existing action has, the design gate asks F7's question (`selection-and-gaps.md`, "Follow-up tasks"): remove it, keep it not relied on, or the page doesn't start that run; each answer is recorded in LLD-1 §6.3 (F7, F40).
- **The `app` role's access grants.** So each user group's `app` role holds an access grant with view and execute on exactly the scripts, workflows and prompts the pages run, the reports they run (F30; an item that runs as a service account gets its grant, and a report's source scripts theirs, on that account's role instead, D-248, D-348), and the scripts those reports' script sources run (item access grants, `roles-permissions.md` §6.8, never a broad claim such as `script.execute`); app users get no `platform` role besides the services role, which holds no access grant (D-126, D-303). The Functional Design's §8 says the `app` role's access grants in plain words, and LLD-4 §7 lists them (F40, D-119, D-120, D-126).
- **Runs on a schedule.** A script or workflow that runs on a schedule, with no person starting it, runs as its schedule's `run_as_id`, else its publication's default Run As account, else, for a script, the user who last saved the schedule (`script.md` §10.12; a workflow's fired run takes the schedule's Run As account, else the publication's default, `workflow.md` §6.5.3): the design names a service account for it, set as the schedule's `run_as_id` (F14 step 4a) or, for a workflow, as its schedule trigger's `config.run_as_id` (F14 step 4b), and a scheduled run without one is not designed; the access grant on the item (view and execute) goes to a platform role of its own, assigned only to that account with no app and no tenant (never an `app` role) (grants go to roles, `roles-permissions.md` §6.7). That role also holds the permission the Run As checks ask of the account, which counts only from platform roles assigned without context (§6): `script_job.create` for a script's schedule (`script.md` §6.4, §10.12, §10.13; §10.14) or `workflow.execute` for a workflow's schedule (`workflow.md` §6.3, §6.5.3; §10.17); without it the schedule's save is refused with 403 `RUN_AS_NOT_AUTHORIZED`. Only that `platform` role holds it, never an `app` role (D-122).
- **What the item itself needs (D-350).** Every call of a run acts as the run's account, so that role also holds `connection.view`, `secret.view` and `variable.view` as the item uses connections, secrets and settings (`python-sdk.md` §4.2–§4.4), and the permission of each Pivotly call a script makes (`python-sdk.md` §5.6), such as `attachment.create` to save an attachment (`python-sdk.md` §6.5); and its data group holds the rights on each domain the script reads or writes, since Core Data decides for that account (`python-sdk.md` §6.2). The same holds for the account of a reaction's script (which needs no `script_job.create`), of a script or workflow a page starts as an account, and of a Run As report's source scripts; a script that runs as the person needs the person's own rights. These, with a Run As report's `report.execute` (F30, D-248), are the only exceptions to the item-access-grants rule: only such an account's `platform` role holds them, never an `app` role (F40, D-119, D-120, D-121, D-122, D-126, D-248).
- **Detail pages.** A role that gets a page also gets every detail page that page opens (F31): its `<page_slug>.view` and the data access it needs (LLD-1 §9), unless the design says otherwise, which is raised as a `decision`. A form page (a `page` form) is the exception: its `<page_slug>.view` is granted per role only when the design says so (F40, D-100).
- **Modal and inline forms.** Each is raised as a `decision`: gated, with its `.create` / `.edit` codes granted per role, or open to everyone who can see the page (F20, F40, D-100), in these words, said in that form's phase-3 block (D-109):
  A form code only decides who can open the form; saving is still decided by the record action and the data access. Gate this form, or leave it open to everyone who can see the page?
  A gate covers only the modes it names: a form gated for `create` alone leaves its edit mode open to everyone who can see the page, so the design gates both modes when both need it (D-100).
- **Assignment.** An `app` role to a user group; the services role to every user group that uses the app, with no app and no tenant (D-303); a `tenant` role to each person directly, each a member of that tenant, since a user group's `tenant` roles never count for permission checks and a user group's `app` roles do not count when a tenant is sent (`roles-permissions.md` §3.5). When the record names only a team: for the `app` role, a user group of the people in <team>, which the administrator makes; for a `tenant` role, "each person in <team>" (F40, D-213).

The design gate says, in exactly these words, with the who-uses-the-app item at phase 3, and LLD-4 §7 writes it (D-71, D-109):
A role's scope, app and tenant can't be changed after it is created, so they are settled now.

**Data access per role (LLD-1 §9)**, derived from the pages each role uses; a data set is a published domain or data view (`data-access-control.md` §1, F40):

| The pages… | Grant |
|---|---|
| read a domain | Read on it |
| run a data view (the app's helper, §10.25) | Read on the view, granted for no tenant, on the user group's `app` role (no permission code is checked, §10.25, D-249), since the run checks the caller's read right on the view, decided with `X-App-Slug` as the app (P2 sends it) and no tenant, where the app's `app` roles assigned with no tenant and every role held through a user group count, and a `tenant` or `platform` role assigned to the person directly does not (§6.6, §10.25), and leaves out the output columns they may not read and, on a view that is not function-backed, the rows the row rules of their own grants on the view exclude |
| run a report with a data-view source (D-249) | Read on the view on the user group's `app` role, for the identity the report runs as: the source checks that identity's read right on the view and leaves out the output columns it may not read, decided with no app and the run's tenant, where direct platform roles assigned with no app and no tenant count and every role held through a user group counts, a `tenant` or `app` role assigned to the person directly does not (§10.21, §6.6), and, for one data group and the same target, a grant for the run's tenant wins over a tenant-wide one (`data-access-control.md` §1.2) |
| use a data view that feeds a form, a `data_view` picklist or a process-engine source | Read on the view (that read checks it; column grants narrow what it returns) |
| use a view's source domains for the view's sake | nothing (A-20, D-249) |
| add records | Insert and Direct Write |
| edit records | Update and Direct Write |
| delete records | Delete |
| show a `domain_query` picklist's label (F36) | Read on its domain |
| run a report with a record source | Read on its domain in the `app` role's data group, as for a data view: it reads with the run's tenant and no app, where direct platform roles assigned with no app and no tenant count and every role held through a user group counts, and a `tenant` or `app` role assigned to the person directly does not; on a multi-tenant domain it maps `app_slug` from the report's guarded `app_slug` parameter (P3), so that app's `app` roles, its `tenant` roles for the run's tenant and roles held through a user group count, platform roles do not, and the Read stays on the `tenant` role (§10.21, §6.6; P3, F30, D-126) |
| start a script that reads or writes a domain, or rely on an event rule that writes to one | the same rights on it for the account it runs as, in a data group of that account's role (D-350) |
| run a process-engine action that writes | a `decision`: the record is saved with no app (§10.24); option: platform-scope data access (D-85, D-94) |
| need Purge, Override or Suppress Events | never, unless the design names them; then a `decision` naming them as elevated rights (`data-access-control.md` §1.1) and recommending them on as few data sets and roles as possible |

Grants are at Data Set level only, never Global; no Area grant on the app's Functional Area code while the Portal saves area grants under the `fa-` slug, which never matches (F42, D-85). An attribute a role must not see gets an attribute exception that takes its read right away (on an `include` grant, the exception's Read ticked, since a ticked flag flips the grant's default, `data-access-control.md` §1.1, §6.5); a masked attribute stays masked unless the design says otherwise. A row rule the design needs (F7's requests, or F30's on a data view) is recorded with its grant in LLD-1 §9 and is the administrator's, like the grant: the checklist's `data-group` row names it, and is done only when the rule is there (`data-access-control.md` §10.2, D-374). Roles whose grants, row rules and exceptions are identical share one data group; otherwise each role has its own (F40).

**Each data view the app runs** is raised as its own `decision`, in exactly these words (F40, D-249):
Anyone with Read on this view gets the rows it returns, read with the access of the data group it was published for rather than their own; only the output columns they may read are returned, and the only rows taken away are those the row rules of their own grants on the view exclude; on a function-backed view no row rule applies.
Its answers: keep it; narrow it with a parameter (which narrows the rows but is not access control, F20); or read the domain directly so data access applies (§10.25, D-249).

**A view over a multi-tenant domain (D-246).** For a view F7 flags (one the app runs, or a `data_view` picklist reads, whose source domains include a multi-tenant one), the same `decision` also gets, after that sentence, the exposure in exactly these words:
This view reads a multi-tenant domain, and the app reads it with no tenant: every app user, of every tenant, sees the rows of every tenant it returns, and a row rule that limits rows to the user's tenant shows them none (on a function-backed view no row rule applies).
(§10.25: `X-Tenant-Id` does not narrow the rows, and P3 sends none there; a picklist's resolve carries none either, F7; the row rule, D-246.) Its answers are then: read the domain directly through the Core Data helpers, which add the baked `tenant_id` (P3, §6.6; recommended for a row-level view; the domain then becomes one the app uses, so P3's tenant is asked at Step 3, D-24); a report record source that maps `app_slug` (P3, F30; recommended for an aggregation, which F9 keeps out of the browser); or keep it, the exposure accepted and recorded in the Technical Design's §10 Exceptions and LLD-1 §4. A view only a `data_view` picklist reads gets its own `decision` with that sentence, and its answers are: the options read through the Core Data helpers (P3), or keep it. A parameter naming the tenant is never offered, since a parameter is not access control (F20) (F40, D-246).

This skill creates no role, claim, data group or grant: `admin-roles-permissions` and `admin-data-access-control` draft Portal instructions and read only; an administrator makes them, and the closing summary lists them (F39, F40).

## Typed fields

LLD-1 §2 records each attribute's input and format: from its data type and the currency, percentage and decimals the design shows; the field specs carry them as `input` (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`, for a typed value an attribute stores as text) and `format` (`{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }`) (F41, D-74). A `text` attribute whose label, placeholder or sample values say it holds a date, a time, a date-time, a number, an amount or a percentage is raised as a `decision` (F41):

1. change the attribute's type (for a new domain in its design; for an existing one an update in Phase 0, with the warning that the values already stored must convert);
2. keep it as text with its `input` set.

## Attachment choices

For each domain the app attaches files to, ask at this step and record in LLD-1 §2, as F20 says (`data-layer.md`, "Attachments", D-127, D-129):

1. a parent folder, recommended `<app_slug> files`, or none;
2. a sub-folder or none;
3. a name already on the record: `rename` (the default; the page offers `nextFreeName()`) or `rename or replace` (it also offers to replace the file);
4. whether its pages remove attachments. Replace or removal puts `attachment.delete` on the app's services role only, and only when a page of that domain removes or replaces attachments: the call checks only that permission (§10.13), so a holder can remove any attachment whose ids it knows (F20, D-308).

Once per app that uses attachments, the attachments `decision` in "Who uses the app: roles and data access" above is raised too, with its two answers (F40, D-308).

## Reference-key defaults

For each domain the app inserts into, an attribute whose `default_value` has `source` `refkey` takes the next key from the generator its `value` names, published for exactly the tenant the write carries, whatever the domain's `multi_tenant`, with no fallback either way (`core-data.md` §6.4, F7, D-297). Page code sends no tenant on a domain without tenants, so that generator must be published with no tenant. On a domain in `multi_tenant_domains` (F20) the helpers send the baked tenant (P3), and a record the app writes as a child (`_expands`) of one there takes its parent's tenant, whatever its own domain's `multi_tenant` (`core-data.md` §6.3.2, D-396), but generators published through the Portal carry no tenant, so no generator is found and every insert fails (D-302). Raise it as a `decision` before building, with two ways: change the domain's default through `manage-domain`, so the app or a process supplies the key, or have a platform administrator publish the generator under each environment's tenant outside the Portal API (P17). The app's inserts into that domain stay blocked until one is done. No tool reads generators, so for each such attribute:

1. record in LLD-1 §2 the generator and the tenant it must be published for;
2. add a `confirm` row to the completion checklist for the administrator: the generator published for that tenant (on a multi-tenant domain or for such a child, the way the user chose).

A generator not found fails the insert and nothing is written: a single write answers 500 `DEFAULT_REFKEY_FAILED`; inside a bundle or `_expands` the whole write rolls back with 400 `BUNDLE_FAILED` or `COMPOUND_FAILED`, and an `_expands` child uses the parent's tenant (`troubleshooting.md`, "Page loads but behaves oddly", D-302).

## Sign out control

Ask whether the app shows a Sign out control (D-128): none by default, since the user signs out with the Portal's own control. A control calls `signOutOfPortal()`: it clears the Portal's sign-in in every tab of this browser; it does not end the identity-provider session, so on a shared device the Portal's own Sign out is the one to use; it relies on the Portal's `logout-trigger` key, not a message the Portal offers apps, so a Portal change can break it (§3.7, §6.2, §6.3, P12). The `decision` says all of this, and a yes is recorded as `"signOut": true` in `src/pivotly/shell.json` and in LLD-2 §6 (in generate mode the default layout then shows it at the foot of the menu, with its confirmation, D-133), without which `verify` fails a `signOutOfPortal()` call outside `src/pivotly/storage.js` and the shipped `if (settings.signOut === true)` guard (D-141, D-181).

## People pickers and team directories

For a page that lists the members of a role (a people picker, an assignee list, a team directory), raise F7's `decision` once per app, each option with its risk, as `selection-and-gaps.md`, "People pickers and team directories", gives them: reading the members of the user group LLD-1 §5 names for the role in the app (the default), or dropping the feature; the choice is recorded in LLD-1 §5 (F7, D-130, D-241).

## Public reference data

For each feature that shows data from a public outside system, raise F7's `decision` between on demand and scheduled, as `selection-and-gaps.md`, "Public reference data", gives it; record it in LLD-1 §5 (F7, D-131).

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

The tracker `pivotly-open-issues.md` is created first, with `issues.py init --feature <app_slug>` (F10, F27). Once the whole design set is written (the LLDs and documents 12–14), never after each LLD, run the close-out passes (guide compliance, security review, reconcile) and log each finding with `issues.py add --class <class> --source <where found> --title "…"`, where `--source` names the document or pass that found it, never `<src>`, which names the app source (F27); their judgment findings are left as `decision` items for the delivery gate's phase 3 (F10, D-106, D-108). Every `decision` the design gate raises (for example who uses the app, each modal or inline form's gate and each data view, F40; each report's risks, F30; a process-engine write, D-85; a missing, inactive or unfinished connection, how each script or workflow that uses a connection or a secret runs (F7, D-347), a label attribute that can be null and a script or workflow a page starts, or a script a report's script source runs, whose publication names a default Run As account, F7, F40; each existing `script` or `workflow` task of a process-engine action a page runs, F7, D-250; the reach of each prompt the pages run, of their reports and of their attachments, F40, D-303, D-308, D-309; a detail page a role does not get, F31; reading role members, F7, D-130; each feature showing public reference data, F7, D-131; elevated rights; the offline level, F44; a `text` attribute holding a typed value, F41; a `domain_query` label's read grant, F36; a scaffold limit, F33) is logged with `issues.py add --class decision` as it is raised while the documents are written, so the documents cite its OI id; like every `decision`, it is settled at the delivery gate's phase 3 (F10, D-109, D-110).

Every `issues.py` command in this file is called as `python3 <skill>/scripts/issues.py …`, with `--file <docset>/pivotly-open-issues.md` when `<docset>` is not the working folder (see "Where the scripts run from" below).

The three tiers of `skeletons/issue-taxonomy.md` (F10):

| Tier | Finding | What happens |
|---|---|---|
| mechanical | exactly one correct fix | fixed, its item closed |
| recommendation | a consistency, propagation or alignment fix with a likely-correct answer, confidence above 90 % | applied, logged as `recommendation` with the confidence and reason, and closed: `issues.py close <id> --resolution "auto-applied recommendation (confidence NN%): <what>"`, so the user can review or override it |
| everything else | any other judgment finding, and every design decision or security risk acceptance whatever the confidence | logged as `decision` and escalated with a recommended default, never applied |

Apply every mechanical fix and every high-confidence recommendation the passes found, then run the passes again, until nothing mechanical and no high-confidence recommendation remains; never rerun them after each single fix. This is the iteration rule of `skeletons/issue-taxonomy.md` (F10, D-104); `issues.py gate` exits 1 while an open mechanical issue remains.

## The consistency check

After the close-out passes (F10): every mapped data source, picklist, claim and action is a checklist item and resolves to a published or `[to-author]` item, and `issues.py phase0` shows nothing open except the `decision` items that phase 3 of the delivery gate settles and its handover group (D-135); before the approval it shows nothing else open (F10, F11).

## Snapshots

Each document the user chose under "Optional documents" (or asks for before the approval) is written after the design approval (phase 5, 'approve') and before Step 5, from the approved set, into `<docset>/snapshots/` (never the top of `<docset>`), and delivered in one message that waits for nothing (F10, D-229). Its first line (for a deck, on its title slide) is "Snapshot of the design approved on <YYYY-MM-DD>. Not part of the app kit and not updated when the app changes."; for one asked for later, "Snapshot of the design as of <YYYY-MM-DD>. Not part of the app kit and not updated when the app changes."

- **Asked for later** ("make the decks"): written from the latest approved set into `<docset>/snapshots/`. In a later session whose working folder holds no current design set, that set is first restored by F19 step 0's restore alone (`amend.md`, "Restoring the design set and source"), without starting an amend: no retire move or its message, no `system` decision, no completion check, no question about changes. When a snapshot of the same document is already there, ask before writing and overwrite it only on the user's yes (a no keeps the earlier one and writes nothing), so only the latest is kept (D-255).
- **Asked for during an amend:** noted, and written after the amend's delta approval (F19 step 5), from that newly approved set (an earlier one replaced only on the user's yes; the amend itself never updates `snapshots/`). The note lasts only for this session, and the user is told so when it is noted (after a break they ask again) (D-255).

A snapshot is never part of the design set, the delivery gate, the close-out passes, the tracker or the app kit, and amends never update it or ask the question. A failed snapshot never blocks Step 5: say what failed (F10).

**A chosen deck** (03, 06; F12, D-09): built with the pptx capability when the host has it; it counts as built only when that capability's own validation passes it. Trying includes installing what the pptx capability's own instructions ask for (its dependencies, in the session's scratch space); only a dependency that cannot be installed is a failure to show (D-110). Fall back to a Markdown deck (`03_….md` / `06_….md`, one slide per section, separated by `---`) only after trying a .pptx build on this host and showing that it fails, never assumed from the host's name. A Markdown fallback is stated in the snapshot's delivery message (what was tried for .pptx and why it failed); it gates nothing. If no file can be written at all, say so and go on. Outlines are in `skeletons/presentation-skeletons.md`.

## The delivery gate

Run `python3 <skill>/scripts/check_docset.py <docset>` (with `--port` in a port, so `00_SOURCE_ANALYSIS.md` is required and delivered first) and deliver exactly the files it lists (F11, F27, F43, K-02). On exit 0 it prints the absolute paths to deliver; on exit 1 it names every missing, empty or invalid file: fix them, never present a partial set. A successful delivery call is not receipt. If delivery fails, retry, then fall back (an index file, or the paths); never continue on undelivered documents (F11).

**Not approvable while** a mapping row is unmapped, `issues.py phase0` lists an open `decision` or `confirm` item outside its handover group (a `handover` item an earlier build or amend left (titled `handover · `) never blocks the approval; the completion check offers it as a checklist row when the app's folder holds no checklist, F45 point 5, D-135, D-140, D-146, D-182), a line of the Implementation Checklist's §5.1 is unchecked, or the tracker has an open mechanical issue. The checklist's §5.2 lines (every reference published) are not part of the approval; they are checked before the build (F11, F14).

The gate runs in five phases (F11, D-65):

1. **Present.** The files `check_docset.py` lists, in their own turn, asking only whether they all opened; the file list is in a message the user sees before the choice control asks (F37, D-109). In handoff mode `check_handoff.py` has passed with `--pending` first, and the fidelity map's substitutes and elements not built are delivered with `Accepted` reading `pending`, none asked about before this turn (F33). The turn ends, in exactly these words, with <n> and <m> filled in (F37):
   **Next** — **Reply:** 'opened', or name any file that didn't open. **Then:** I'll go through the <n> open design decisions and the <m> places where the build differs from the design with you, update the documents with your answers, review them again and present the updated set for your approval.
   <m> counts the fidelity map's `pending` rows. When <m> is 0, or outside handoff mode, leave out "and the <m> places where the build differs from the design"; when <n> is 0 and <m> is not, leave out "<n> open design decisions and the". With no open item, the **Then:** line is exactly:
   **Then:** I'll ask you to approve the design.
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
4. **Review.** Each answer is applied: the documents it changes updated keystone-first, the item closed with `issues.py close <id> --resolution "<the answer>"`, a deferred one with its note as the Implementation Checklist's §5.1 allows. Then the documents are reviewed again: the close-out passes and the consistency check until `issues.py phase0` shows nothing open outside its handover group (a new decision they raise goes back to phase 3), and `check_docset.py` passes. In handoff mode each fidelity-map answer is written in its row (`yes`, or the row rebuilt as designed, or logged as a `decision`) and `check_handoff.py` passes without `--pending` (F11, F33).
5. **Present again, for approval.** The whole set `check_docset.py` lists, delivered again with one line per document saying what changed (or "unchanged"), those lines in a message the user sees before the choice control asks (F37, D-109); this turn asks for approval and waits, ending with exactly this **Next** block:
   **Reply:** 'approve', or tell me what to change. **Then:** after 'approve', the frontend and the preview on sample data; after a change, I update the documents, review them and present the set again.
   Wait for 'approve' or changes. After 'approve', the chosen snapshots are written and delivered ("Snapshots" above, F10, D-229), then Step 5. A change the user asks for goes through phases 4 and 5 again (through phase 3 when it raises a decision) (F11).

With no open item (no open `decision` or `confirm` item outside the handover group and no `pending` fidelity-map row), phases 3 to 5 are skipped and the approval is asked right after receipt, with the same approval **Next** block (F11).

**The choice control (F37, D-67, D-104).** The delivery, design-decision and approval stops are asked through the host's choice control when it has one, as `SKILL.md`, "Safety and gates", says. Through the control the delivery options are 'Opened' and 'Something didn't open', the design-decision options 'One at a time' and 'Apply all', and the approval options 'Approve' and 'Change something'. Each of these stops shows what it asks about (the files, the item blocks, what changed) in its own message the user sees before the choice control asks; the control carries only the options. (D-109)

## What approval unlocks

The approval, first or after a change, unlocks only the preview (F11); the build has no approval of its own.

The preview approval (5a) and a completed Phase 0 (the Implementation Checklist's §5.2) come before the build; each Phase 0 save and publish, and every later write, has its own approval, unless the user confirms a "Save and publish all" run of the plan (F11, F13, F14, F38).

That run, its confirmation and its note: `SKILL.md`, "Running a plan: one at a time or all" (F38, D-68). Index.html mode has no design set and no preview; there Phase 0 gates Step 9 (F14, F21, F26).

## Where the scripts run from

Call every script with `python3`, the interpreter its first line names (many hosts have no `python`); where `python3` is missing or only a stub (a Windows Store alias that prints "Python was not found"), call the host's Python 3 by its other name (`python`, `py -3`), the same for every script of the session (F27, D-109). Run the seven working-folder scripts, `check_docset.py`, `issues.py`, `check_delta.py`, `kit.py`, `check_handoff.py`, `check_html.py` and `checklist.py`, from the local working directory (F24) that holds the docset and the app source, calling each by its full path (`python3 <skill>/scripts/check_delta.py <docset>`); every path they take (`<docset>`, `--src`, `--file`, a kit file, `--into`, the file `check_html.py` reads) must be inside that folder (F27).

| Placeholder | Means |
|---|---|
| `<skill>` | this skill's folder, the one holding `SKILL.md` |
| `<docset>` | the folder holding the design set and `pivotly-open-issues.md` |
| `<app folder>` | the scaffold copy (F13), the folder holding `package.json` |
| `<src>` | `<app folder>/src` |

`kit.py`'s `--src` is `<app folder>` itself, never `<src>`. `issues.py` reads `./pivotly-open-issues.md` unless given `--file`: when `<docset>` is not the working directory itself, pass `--file <docset>/pivotly-open-issues.md`, the tracker `check_delta.py` reads. Run `check_surface.py` from the app folder (`python3 scripts/check_surface.py …`); every argument must be an existing `.json` file inside it (F27).

Exit codes (F27):

- **Exit 2, every script:** a bad call: missing or wrong arguments, as its argument parser refuses them (but `issues.py add` without `--class`, `--source` or `--title`, or an `issues.py` call naming an unknown issue id, stops with exit 1), and a path outside the folder it runs from (each resolves its path arguments).
- **Exit 2, for `check_docset.py`, `check_handoff.py`, `check_html.py`, `check_surface.py`, `checklist.py` and `kit.py` also:** an input file or folder that is missing or cannot be read. `check_delta.py` stops with exit 2 when `<docset>` is not a folder. A kit that is not a readable zip is exit 1: the kit itself is wrong.
- `issues.py` reads a missing tracker as empty, so `phase0` and `gate` pass on it: pass `--file <docset>/pivotly-open-issues.md` whenever `<docset>` is not the working folder.

A path outside that folder stops the script with exit 2: say so and move the file or change folder; never work around the check (F27).

## LLD-2's "Offline" section

LLD-2's "Offline" section names the offline level (online-only, the default for every app; offline reading; offline edits), the `decision` that chose it, and says in plain words what the user sees offline (for online-only, what the platform alone gives) (F44 point 2). For offline reading or edits it also records the answer to the shared-device question, "Will more than one person use this app in the same browser?", asked once before either is built: a yes keeps the app online-only, saying why; a no builds the level, and the answer and that risk are recorded in LLD-2 (F44 point 3). The app manifest's `offline` follows the level, recorded in LLD-4 (F44 point 2). Offline is raised only when the description or a change asks for it, a port finds offline features, a user reports offline behaviour, or a live `offline: true` is not in the design; it is never an intake field (F44). The levels, the question's answers and what each level builds: `offline.md` (F44).
