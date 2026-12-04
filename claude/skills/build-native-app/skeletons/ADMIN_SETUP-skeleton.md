# Skeleton — Setup for your Pivotly administrator (the file the user forwards)

Made at the end of the pipeline (F39) from the administrator part of `STILL_TO_DO-skeleton.md`: the same
tables, with step-by-step Portal instructions under each. Given to the user only, as a PDF when the host can
make one, otherwise as Markdown (F39); a Markdown copy is kept with the design set. Never uploaded to Pivotly.

**How to use:** keep only the sections that have something in them, in this order. The Portal steps come from
`admin-data-access-control` (data groups) and `admin-roles-permissions` (roles, permissions, folder grants);
the steps for settings, secrets, connections and the storage location are written by this skill and say when
the Portal's exact steps aren't documented. Never write a secret's value or a credential.

---

# <App> — setup for your Pivotly administrator

**App:** <App> (`<app-slug>`) · **Asked for by:** <user's name> · **Date:** <YYYY-MM-DD>

<One short paragraph: what <App> is for, who uses it, and what this setup lets them do.>

## Why this is needed
| Who | What they can't do yet |
|---|---|
| <group of people> | <in plain words> |

## 1. Data groups
<the tables of section 1, as in the message>

**Steps in the Portal** (Admin › Data Groups):
1. <step, drafted by admin-data-access-control>

*A data-access change made in Pivotly can take up to 15 minutes to apply.*

## 2. Roles
<the roles table, and the note for `tenant` roles>

**Steps in the Portal** (Admin › Roles):
1. <step, drafted by admin-roles-permissions; a role's scope, app and tenant can't be changed after it is
   created>

## 3. Permissions per role
<one table per role>

*For a role of <App> (scope `app` or `tenant`), the role editor offers only the permissions <App> lists; every
permission above is on that list.*

**Steps in the Portal:**
1. <step, drafted by admin-roles-permissions>

## 4. Folder grants
<the folder grants table, the item grants table, the scheduled-run note and the base-folder note>

**Steps in the Portal:**
1. <step, drafted by admin-roles-permissions>

## 5. Script settings and secrets
<the settings and secrets table, and the note on names>

**Steps in the Portal:**
1. For each setting: create a variable of type `env` with the name and value shown, scope `app`
   (`<app-slug>`).
2. For each secret: create a variable of type `secret` with the name shown and set its value; then allow it
   for the script named: in System → Admin → Variables, the **Allowed Secrets** tab, **Add New Allowed Secret**
   (Consumer Type Script, Consumer Slug `<script slug>`, Variable Slug the secret), then **Save**. It is approved
   at once unless the platform requires secret approval; then it stays pending, and the Portal cannot approve it
   (`variables-secrets.md` §1.4, §6.6).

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
<the table of section 9, as in the message>

<keep each line below only when the app has it, read from the design, not only from sections 1–8. For a new app or
a newly added environment, keep the storage location always; for a change to an app already in that environment,
keep only what the change adds, and read "the first transport" as the transport that brings the change>

**Before the first transport, once, in each other environment.** The transport moves the app's config items between
environments that mirror each other: what it doesn't carry must already be there under the same names, set up the
same way. It never moves storage locations, connections or tenants, and roles, role assignments, data groups, folder
grants, settings, secrets, schedules and the accounts items run as are not config items. So confirm, or create, each
of these there, under the same names, with that environment's own values where they differ, including what was
already in place here and so is not in sections 1–8:
- [ ] Storage location: `<storage location slug>`, with the same slug, enabled (the app's file is kept there).
- [ ] Connections: <each connection slug a script or workflow step uses>, each with the same slug: the same connector
  and name, and for an OAuth connection the same signed-in account (the slug is built from them).
- [ ] Script settings and secrets: <names>, each with the same name and that environment's value, each secret allowed
  for its script.
- [ ] The app's settings: <the `env` variables the app reads>, each with the same slug and that environment's value
  (every user of the app can read them: never a secret).
- [ ] Functional Area `<code>`, published there, unless the release that brings the app includes it.
- [ ] Run As accounts: <the accounts the app's scripts, workflows and event rules run as, by name; when not known: "as
  each of them names it in <home environment>">: the same accounts, under the same names and with the same
  permissions as in <home environment>.
- [ ] <only for an event rule with a tenant:> Tenant `<tenant slug>`: there, under the same slug.

<only when a Run As account or a tenant can't be the same there:> Tell <user's name> before the transport.

**Right after the first transport, once, before the steps below** (hidden attributes need the app's domains there,
and the role editor offers the app's permissions only once the app is there):
- [ ] Data groups: <names>, each with its data access: <as in section 1; for a group already in place here, its
  grants and hidden attributes written out here>.
- [ ] App roles: <the new ones, and the existing ones the app uses>, each assigned to its groups or people (section 2),
  with its permissions <as in section 3; for a role already in place here, written out here>.
- [ ] Access grants of the app roles: view and execute on <the scripts, workflows, prompts and reports its pages run, the scripts and workflows its process actions' tasks run and the scripts its reports' script sources run> (section 4), on the app roles of the groups that run them (section 2); for each scheduled run, a platform role of its own, assigned only to its service account with no app and no tenant (never an app role), with view and execute on that scheduled script or workflow and the permission its Run As checks ask of the account: `script_job.create` (a script) or `workflow.execute` (a workflow), the only permission outside the access grants, on no app role.
- [ ] Access grants on processes and workflows that require them: <each, with its app role> (section 4), on the app roles (a grant carries no app and no tenant).
- [ ] Data group of each role: <role → data group>. The Portal can't assign a data group to a role: a platform
  administrator does.
- [ ] Tenant roles: created there bound to <that environment's tenant> (in the Portal a role's tenant can't be changed
  after it is created), and assigned to each person, each a member of that tenant (section 2).
- [ ] Automatic runs: <each scheduled script and when it runs>, set up there with the same Run As account.
  <only for a multi-tenant app:> Its tenant: <that environment's tenant>.
  The Portal's steps for schedules aren't documented: ask <user's name> if the Portal doesn't show them.
- [ ] Folder grants: <each grant of section 4 other than on the app's base folder, which stays here, and on "Report
  Outputs", which has its own line>.
- [ ] "Report Outputs": `read` for <the roles that download reports>. The folder appears with the first stored report:
  run one PDF report there first, then give the grant.

The app's own folder there needs no grant: opening the app needs only the app's permissions (`app.resolve`,
`app.view`, `app.access`).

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
