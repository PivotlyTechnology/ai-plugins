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

*Data access changes take up to 15 minutes to apply.*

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
<the folder grants table, and the base-folder note>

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

---

When this is done, tell <user's name>; they'll ask the build to check it. It will check: <what "Wait and check"
can verify for these items, for example each role's permissions, each data group's access, each connection's
status, and a test run of each script (with their approval)>.
