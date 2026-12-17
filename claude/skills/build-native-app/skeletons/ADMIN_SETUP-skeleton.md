# Skeleton — Setup for your Pivotly administrator (the file the user forwards)

Made whenever the build stops for an administrator's item (D-136: at Step 8 with no storage location enabled,
when a save or publish is refused for the user's own permissions, or when an amend waits for the services role, D-304, or for a run moved to a service account, D-363) and again at the end of the pipeline (F39),
from the `administrator` rows of the completion checklist (F45) and the administrator part of
`STILL_TO_DO-skeleton.md`: the same tables, with step-by-step Portal instructions under each. Also made on request
after a completion check, from the rows still open (D-140). Always under the same name: each copy replaces the one
before. Given to the user only, as a PDF when the host can make one, otherwise as Markdown (F39); a Markdown copy
is kept with the design set. This file is never uploaded to Pivotly; its items are, as the checklist's rows (D-139).

**How to use:** keep only the sections that have something in them, in this order. The Portal steps come from
`admin-data-access-control` (data groups) and `admin-roles-permissions` (roles, permissions, folder grants);
the steps for the service account, settings, secrets, connections and the storage location are written by this
skill and say when the Portal's exact steps aren't documented. Never write a secret's value or a credential. Each
item carries its checklist ID, `C-<n>`: after its name, or in a table as the first cell of its row, so the
administrator and the user can name it. In a copy that replaces an earlier one, keep each item the checklist marks
done and mark it **Done** (<YYYY-MM-DD>).

---

# <App> — setup for your Pivotly administrator

**App:** <App> (`<app-slug>`) · **Asked for by:** <user's name> · **Date:** <YYYY-MM-DD> · **Checklist:**
revision <R>
<only when it replaces an earlier copy:> · **Replaces:** the copy of <YYYY-MM-DD>; items marked **Done** are already in
place

<One short paragraph: what <App> is for, who uses it, and what this setup lets them do.>

<only in a copy made before the end of the pipeline:> **Do first:** <the items the build is waiting for, by section,
and why>. The rest can be done at any time.

<only when a save or publish was refused for <user's name>'s own permissions (F18):>
## Your own access
<user's name> can't save or publish <App>'s pages or the app: the Portal refused it (<the refused call, in plain
words>). Either way works:
- **Recommended: save and publish it yourself.** The manifest files come with this file (`manifests/`: one per page,
  and `app.json`). Save and publish each page, then the app, through Claude with the Pivotly plugin
  (`manage-app-page`, then `manage-app`); the Portal's own steps for this aren't documented. Then tell <user's
  name>: the build checks the live pages and app against the files. Each later change to <App> stops here again
  until <user's name> holds the permissions.
- **Or give <user's name> the permissions** <only those missing:> `app` `create`, `edit` and `publish`; `app_page`
  `create`, `edit` and `publish`, the `app_page` ones in a role that applies outside any app or tenant. The build
  then saves and publishes itself.

**Steps in the Portal** (for the permissions):
1. <step, drafted by admin-roles-permissions>

## Why this is needed
| Who | What they can't do yet |
|---|---|
| <group of people> | <in plain words> |

## 1. Data groups
<the tables of section 1, as in the message, with only the `C-<n>` in the first cell>

**Steps in the Portal** (Admin › Data Groups):
1. <step, drafted by admin-data-access-control>

*A data-access change made in Pivotly can take up to 15 minutes to apply.*

## 2. Roles
<the roles table, the note for `tenant` roles, the user-group code note and the system note>

<when a user group gets the starter role (D-296):> *`app_<app>_user` already exists: it was made with <App> and
already holds `app.access` and the view code of each page. Don't create it again: add the permissions in section 3
to it and assign it to <user group>. Don't give `app_<app>_admin` to <App>'s users: it can change and delete <App>
itself.*

<when the pages make a call of F40's services role (D-303):> *Create the platform role `app_<app>_services`
(scope `platform`, no app, no tenant) with the permissions in section 3, or add the ones it lacks if it already
exists, and assign it to <user groups> with no app
and no tenant. These permissions count only from platform roles: on <App>'s own roles they do nothing.*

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

**Steps in the Portal** (Admin › Roles):
1. <step, drafted by admin-roles-permissions; a role's scope, app and tenant can't be changed after it is
   created>

## 3. Permissions per role
<one table per role>

*For a role of <App> (scope `app` or `tenant`), the role editor lists <App>'s own permissions and the platform's,
which stay locked unless you hold `role_permission.manage`. Every permission above on such a role is one of <App>'s
own. <when the pages make a call of F40's services role:> `app_<app>_services` is a platform role, so it takes the platform's permissions; they do nothing on <App>'s
own roles (D-303).*

<only when the design gate chose reading a user group's members in the app (D-241):> *`group.list` and
`user_group.list` on `app_<app>_services` let everyone with it list every user group and its members, emails included,
not only <App>'s: accepted at the design gate (Technical Design §10).*

<only when the checklist has the row for it, after <App>'s runs moved to a service account (D-363):> *Once <actions> have passed the
acceptance checks, not before, take `connection.view` and `secret.view` off `app_<app>_services`: <App>'s users no longer need
them. Done when you say so (a `confirm` row).*

<only for a ported app that read role members in the app (D-241):> *Take `role.list` and `user_role.list` off <role>
and give `group.list` and `user_group.list` to `app_<app>_services` (D-303); assign <role> to user group <user group> (code
`<app_slug>-<role_code>`) and move the people who held it directly into that user group. Done when you say so (a
`confirm` row).*

<only when the checklist has the row for it, for an app built before D-303:> *Take <codes> off <role>: on <App>'s own
roles they do nothing. Done when you say so (a `confirm` row).*

<only when the checklist has the row for it, after <App> switched from the published values to resolve (D-304):> *Once <App>'s dropdowns have passed the
acceptance checks, not before, take `picklist.view` off <role>: <App> no longer needs it. Done when you say so (a
`confirm` row).*

**Steps in the Portal:**
1. <step, drafted by admin-roles-permissions>

## 4. Folder grants
<the folder grants table, the item grants table, the scheduled-run note, the report Run As note and the base-folder note>

**Steps in the Portal:**
1. <step, drafted by admin-roles-permissions>

## 5. Script settings and secrets
<only when a scheduled run, an automatic reaction, a script or a report's Run As (D-248) uses a service account; the paragraph "The service
account." only for the scheduled runs' and reactions' account; the steps "create the service account" once for each
account that doesn't exist yet (the Run As account of a report, script or workflow a page runs is always new):>
**The service account.** One service account (a non-person account) for <the scheduled runs and automatic reactions that use it>.
It holds only <its role> (section 2). Tell <user's name> its username and its id (a UUID, the `id` of the account in the users
list): schedules and automatic reactions are set up with the id.

**Steps in the Portal: create the service account** (**Platform → Admin → Users**):
1. Click **Add New User**. The dialog "Create New User" opens.
2. Fill in **Username** (`<suggested>`; only lowercase letters, numbers, hyphens and underscores), **Email** (no other
   user may have it), **Display Name** and **Status** active, and tick **Service Account** (it can't be changed later).
3. Click **Save User**. You should see "Created successfully!"; if it fails, "Failed to save user. Please try again."
   and the server's message. Needs `users` / `create` (the Portal checks it before the dialog opens) and `user` /
   `create` (the save).
4. **Its role.** Click the account in **Users**, open the **Roles** tab, click **Assign Role**, choose <its role> in
   **Select Role** and confirm. You should see "Role assigned successfully". Give it no other role.

<only when a schedule runs as the account:> **Delegation.** <the person who saves the schedules> needs a live
delegation to the account: without it the schedule's save is refused (`RUN_AS_NOT_DELEGATED`). Anyone else who saves
the schedules needs a live delegation to the account too, given to them directly or through a user group. It is given in
**Platform → Admin → Service account delegations**; the Portal's steps there aren't documented.

<only when a report runs as a service account (D-248), or a page starts a script or workflow as one (D-348), which is then
named in <report>'s place here and below:> **The service account for <report>.** A new service account
used only for <report> (the steps "create the service account" above; not the scheduled runs' account),
holding only <its role>.

<only when a report, script or workflow a page runs runs as the account (D-248, D-348):> **Delegation for <report>.** Everyone who runs <report> needs a live
delegation to the account, given once to each of <user groups> (for a report, the user groups whose role opens <pages>; for a script or workflow, those whose role may use <action>): without it
it is refused (`RUN_AS_NOT_DELEGATED`). A delegation lets them run as the account anything it may run, so the
account holds only this item's permissions and data. Give it, then check it with a run of <report> from <App> by a
member of each: <each user group by name, with the account and the report>. <the tester's user group, as F30 defines it> is checked by the
acceptance run; the others are yours to give and check, and the app is complete without them. It is given in
**Platform → Admin → Service account delegations**; the Portal's steps there aren't documented. The account's id goes in this environment's Pivotly variable
`<app_slug>-run-as-<name>` (the app's settings, below).

<only when an automatic reaction runs as an account:> **Publishing the reaction.** <the person who publishes it> needs
`event_rule` / `view`, `publish` and `assign_run_as` through a `platform` role (assigned with no app and no tenant), never through one of <App>'s roles
(`roles-permissions.md` §3.5): without `assign_run_as` the publish is refused (`EVENT_RUN_AS_NOT_AUTHORIZED`). Anyone else who publishes it needs them too. Pivotly doesn't
check the account's own rights then: give it <its role> first, or the reaction fails when it fires.

<the settings and secrets table, and the note on names>

**Steps in the Portal: settings and secrets** (**Platform → Settings → Variables**)**.**
1. For each setting: create a variable of type `env` with the name and value shown, and the scope shown: `app`
   (`<app-slug>`), or `global` when a workflow reads it (a workflow reads no other scope).
2. For each secret: create a variable of type `secret` with the name shown and set its value; then allow it
   for the script or workflow named: the **Allowed Secrets** tab, **Add New Allowed Secret** (Consumer Type Script or
   Workflow, Consumer Slug `<script or workflow slug>`, Variable Slug the secret), then **Save**. It is approved
   at once unless the platform requires secret approval; then it stays pending, and the Portal cannot approve it
   (`variables-secrets.md` §1.4, §6.4).

## 6. Connections
<the connections table>

**Steps in the Portal** (Admin › Connections): create or reactivate each connection listed, for the system
named, and sign in to that system when asked.

## 7. Storage location
Enable the storage location `fsl-local` (Local Storage).

## 8. Functional Area
<the Functional Area table>

**Steps in the Portal:**
1. <create the area with the slug and code shown, no parent unless named, or re-enable the disabled one; publish it>

## 9. Other environments
<the table of section 9, as in the message, with only the `C-<n>` in the first cell>

<keep each line below only when the app has it, read from the design, not only from sections 1–8. For a new app or
a newly added environment, keep the storage location always; for a change to an app already in that environment,
keep only what the change adds, and read "the first transport" as the transport that brings the change>

**Before the first transport, once, in each other environment.** The transport moves the app's config items between
environments that mirror each other: what it doesn't carry must already be there under the same names, set up the
same way. It never moves storage locations, connections or tenants, and roles, role assignments, data groups, folder
grants, settings, secrets, schedules and the accounts items run as are not config items. So confirm, or create, each
of these there, under the same names, with that environment's own values where they differ, including what was
already in place here and so is not in sections 1–8:
- [ ] User groups: <the user groups of section 2, and those already in place here>, each created there if it is missing, with its people; a user group a
  page lists keeps the code `<app_slug>-<role_code>` there too (D-241).
- [ ] <when the pages make a call of F40's services role (D-303):> Platform role `app_<app>_services`: the same code, with
  its permissions <as in section 3; for a role already in place here, written out here>, scope `platform`, assigned to <user groups> with no app and no tenant. Without it <App>
  opens there, but its <dropdowns, reports, values and runs> are refused.
- [ ] Storage location: `<storage location slug>`, with the same slug, enabled (the app's file is kept there).
- [ ] Connections: <each connection slug a script or workflow step uses>, each with the same slug: the same connector
  and name, and for an OAuth connection the same signed-in account (the slug is built from them).
- [ ] Script settings and secrets: <names, those a workflow reads included>, each with the same name and scope and that
  environment's value, each secret allowed for its script or workflow.
- [ ] The app's settings: <the `env` variables the app reads, except one holding the service account of a report, script or workflow a page runs: it is set after the transport>, each with the same slug and that environment's value
  (every user of the app can read them: never a secret).
- [ ] Functional Area `<code>`, published there, unless the release that brings the app includes it.
- [ ] Run As accounts: <the accounts the app's scripts, workflows and event rules run as, by name; when not known: "as
  each of them names it in <home environment>">: the same accounts, under the same names and with the same
  permissions as in <home environment>.
- [ ] <only for an event rule with a tenant:> Tenant `<tenant slug>`: there, under the same slug.

<only when a Run As account or a tenant can't be the same there:> Tell <user's name> before the transport.

**Right after the first transport, once, before the steps below** (hidden attributes need the app's domains there,
and the role editor offers the app's permissions only once the app is there):
- [ ] Data groups: <names>, each with its data access: <as in section 1; for a data group already in place here, its
  grants, row rules and hidden attributes written out here>.
- [ ] App roles: <the new ones, and the existing ones the app uses>, each assigned to its user groups (section 2),
  with its permissions <as in section 3; for a role already in place here, written out here>.
- [ ] Access grants of the app roles: view and execute on <the scripts, workflows, prompts and reports its pages run (except an item that runs as a service account, and such a report's source scripts: their grants are on that account's role, D-248, D-348) and the scripts its reports' script sources run> (section 4), on the app roles of the user groups that run them (section 2); for each scheduled run, a platform role of its own, assigned only to its service account with no app and no tenant (never an app role), with view and execute on that scheduled script or workflow and the permission its Run As checks ask of the account: `script_job.create` (a script) or `workflow.execute` (a workflow), and what the item itself needs <only those it needs: `connection.view`, `secret.view`, `variable.view`, the permission of each Pivotly call its script makes>, the only permissions outside the access grants, on no app role; for each script an automatic reaction runs, the same role without `script_job.create`; for each automatic reaction that writes a record itself, a platform role of its own for its account, with a data group holding <Insert / Update / Delete> and Direct Write on <domain>, and no access grant.
- [ ] Access grants on each process the pages resolve or run, and on workflows that require them: <each, with its app role> (section 4), on the app roles (a grant carries no app and no tenant).
- [ ] Data group of each role: <role → data group>. Assign it on the role's Data Groups tab (it needs
  `role_data_group.create`, `data-access-control.md` §1.4.11).
- [ ] Tenant roles: created there bound to <that environment's tenant> (in the Portal a role's tenant can't be changed
  after it is created), and assigned to each person, each a member of that tenant (section 2).
- [ ] <only when a report runs as a service account (D-248), or a page starts a script or workflow as one (D-348: that item in <report>'s place, with `script_job.create` or `workflow.execute` in place of `report.execute`):> The service account of <report>, created there if it is
  missing: its platform role with `report.execute` and view and execute on <report> and on each script its script sources
  run, what those scripts need <only those they need: `connection.view`, `secret.view`, `variable.view`, the permission of each Pivotly call the script makes>, its data group (for a script or workflow, its rights on each domain it reads or writes), its id in the variable `<app_slug>-run-as-<name>`,
  and a live delegation to it for each of <user groups> (as in section 5; for an account already in place here, written
  out here). Without the delegation every run of <report> is refused (`RUN_AS_NOT_DELEGATED`).
- [ ] Automatic runs: <each scheduled script and when it runs>, set up there with the same Run As account, by someone who
  has a live delegation to that account.
  <only for a multi-tenant app:> Its tenant: <that environment's tenant>.
  The Portal's steps for schedules aren't documented: ask <user's name> if the Portal doesn't show them.
- [ ] Folder grants: <each grant of section 4 other than on the app's base folder, which stays here, and on "Report
  Outputs", which has its own line>.
- [ ] "Report Outputs": `read` for <the roles that download reports>. The folder appears with the first stored report:
  run one PDF report there first, then give the grant.
- [ ] <only when a report the pages run lists image assets:> Report images: <each report and its asset keys>. Each
  `assets[].fileId` names a file of one environment, so the transported report still names the file in <home
  environment>: upload each image there to `fsl-local` (PNG, JPEG, GIF, WebP or SVG, at most 2 MiB) in <the
  images' folder>, give `read` on that folder to <the roles that run the report>, set that report's
  `assets[].fileId` to the new file's id and publish the report there. Saving and publishing check each image
  against the person doing it: a folder they can't read fails with `ASSET_FORBIDDEN`, a file of another tenant
  than the one sent (with none sent, any file that has a tenant) with `ASSET_FILE_NOT_FOUND`; on a run, an image
  that can't be embedded fails the run (`EXE.ASSET_UNAVAILABLE`).

The app's own folder there needs no grant: opening the app needs only `app.access`.

The build can't reach <environment>, so it checks none of this there: you check it there. Opening the app in
<environment> after the first transport (step 4 below) shows only that it loads: then have someone from each group
of users open the pages they use;
<only when the app has scripts or workflows:> run once each action that calls a script or a workflow;
<only when the app has automatic runs:> after each automatic run's first time, check that it ran and its schedule is
still on.

**Steps in <environment>, after each transport that brings the app** (until the transport carries the app's
file and the Portal serves the file of its own environment):
1. Download `index.<environment>.html` from the <home environment> folder named in the table, and check its size and
   SHA-256 against the table.
2. In <environment>'s Portal, upload it as `index.html` into a new folder for this version, in the storage location
   `<storage location slug>` (the app is read from the storage its file is in; another storage location may not
   serve it).
3. Point the app's runtime package at that folder (its id as `runtime_package.path`, `entry_file` `index.html`).
   The transport locks the app: the lock is lifted for this change and set again after it.
4. Publish the app, then open it in <environment> to check that it loads.

The next transport sets the app back to the <home environment> folder: repeat these steps after every transport.

A tenant marked "to be given": send <user's name> the tenant's name and ID for that environment; the app is rebuilt
with it, and the new file replaces the one in the table.

<only for an environment not built yet:> Don't transport the app to <environment> until <user's name> sends its file:
until then nobody can open the app there, and there is no file for these steps.

---

When this is done, tell <user's name>; they'll ask the build to check it. It will check, in <home environment> only
(each other environment of section 9 is checked there by its administrator, as section 9 says): <what "Wait and
check" can verify for these items, for example each role's permissions, each data group's access, each connection's
status, and a test run of each script (with their approval)>.
