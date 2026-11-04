# Baked values

## The values and their sources

Steps 5 and 7 bake exactly the values LLD-2 records, never others; this file is the only place they are
listed (P1, D-32):

| Variable | Source |
|---|---|
| `VITE_PIVOTLY_API_BASE` | `pivotly_server_info` `api_base_url` (the server's `PIVOTLY_API_BASE_URL`), trailing `/` stripped, otherwise unchanged. Absent → asked once per app at Step 4, without the version. An answer that is not an absolute URL, ends in `/v<digits>` or names `localhost` (or `127.0.0.1`) is pointed out and asked again before it is recorded, never changed silently: it must be the public address a browser reaches (P1, D-05) |
| `VITE_PIVOTLY_APP_SLUG` | the app's slug, from the app manifest; matches `^[a-z][a-z0-9_-]{0,99}$` (P2, P16) |
| `VITE_PIVOTLY_DATA_TENANT_ID` | the tenant, only for a multi-tenant domain: see "The tenant" below (P3) |

The base never contains the version: every endpoint path carries it (`/v3/...`). The injected `apiBaseUrl`
is never used: it has no host (§6.1, §2.3, P1). The slug goes out as `X-App-Slug` on every request, so this
app's roles count (§3.3, P2, C-16); Core Data read and write ignore that header and take
`parameters.app_slug`, which the helpers fill (§10.3, §10.4, P2). `PIVOTLY_APP_CONFIG.appSlug` is only
compared with the baked slug; a mismatch is a configuration error (P2).

## Validation and what a wrong value does

| Variable | Valid | Wrong |
|---|---|---|
| `VITE_PIVOTLY_API_BASE` | set; an absolute URL; not ending in `/v<digits>`; not `localhost` or `127.0.0.1` (P1) | the build and `verify` fail; a build that skipped `verify` shows "App configuration error" at run time, naming the problem (`src/pivotly/config.js`, P1) |
| `VITE_PIVOTLY_APP_SLUG` | matches `^[a-z][a-z0-9_-]{0,99}$` (P16) | the build and `verify` fail; at run time an App configuration error (P16) |
| `VITE_PIVOTLY_DATA_TENANT_ID` | unset, or a UUID after trimming; set exactly when `surface.json` `multi_tenant_domains` is not empty (P3, F20) | the build and `verify` fail; with a tenant that is not a UUID, a build that skipped `verify` shows "App configuration error" at run time (P3) |
| `VITE_PIVOTLY_TENANT_ID` | unset (retired, P3) | the build and `verify` fail |

## The tenant

P3 (C-17, D-24, D-34, D-85), in its words; other files point here (D-32).

**One optional baked value, `VITE_PIVOTLY_DATA_TENANT_ID`**, used only when non-empty after trimming and a
UUID, never taken from a message, storage or the URL; set but invalid: the build and `verify` fail and the
skill asks the user to correct it or leave it unset, in LLD-2 first (an amend, F19), never only in the build.
Default: unset. One build serves one tenant: the Portal passes no tenant to the app, so a build serves only
the tenant baked into it.

**It is baked when, and only when, the app uses a multi-tenant domain** (F7): a domain whose schema has
`multi_tenant: true`, or whose FK targets one, listed in `surface.json` `multi_tenant_domains` (F20). At
Step 3 it is asked as a `decision` (D-24): the tenant's UUID and its name, given once, or another domain
instead. The name is shown in the role tables as "as you gave it: not checked by the skill", since no tool
lists tenants. The UUID is checked as the build checks it and, if it fails, pointed out and asked again before
it is recorded (P3).

**It is sent:**

1. as `parameters.tenant_id` on Core Data calls to the domains in `multi_tenant_domains` (F20), added by the
   helpers (`DATA_TENANT_ID`, `src/pivotly/config.js`), never by page code. Core Data read and write ignore
   `X-Tenant-Id` and take the tenant only from `parameters.tenant_id` (`core-data.md` §3.2; `native-apps.md` §10.3, §10.4):
   `core-data.md` §3.2 states that its write and read endpoints read neither header (D-97). They refuse those
   domains without it (`TENANT_REQUIRED`: `native-apps.md` §10.3, §10.4). The tenant sent also selects whose
   data-access rights count (`core-data.md` §3.3).
2. as `X-Tenant-Id` only on the calls that need it: process-engine resolves and actions on a domain in
   `multi_tenant_domains` (§10.19 resolve, so each action's `authorized` is evaluated as the action is;
   §10.20 action, whose record save refuses such a domain without a tenant, `persist_failed`) and every
   report run, its status reads and its PDF download (§10.17 run: the run's tenant for its record-read
   sources and `{{tenantId}}`; §10.18 status and the §10.6 download, checked in the same context), through
   `tenantHeaders()` in `src/pivotly/config.js`. A button for any of them checks its permission with
   `checkMyPermission(code, { withTenant: true })`, which carries it too, in the same context (P3).

No other call carries a tenant: the other reads and the app and page resolves go without it (P3).

**Why the tenant role holds those permissions.** With `X-Tenant-Id`, an `app` role assigned without a tenant
(the usual case, A-25) and any app or tenant role received through a group stop counting; platform roles,
roles assigned for that tenant and permissions given directly to the user or their groups count (§3.3,
§3.4). So the permissions of those calls (`report.run` and `folder.download`, plus `data_view.run` when a
report the pages run has a `data-view` source, A-30; `simulator.resolve`, a process-engine action's
`action.run` or `simulator.run` and its own permissions) are copied onto the tenant role; the `app` role
keeps them for a plain check (F40). Opening the app never uses a tenant: resolve counts no `tenant` role
(§2.2, `app.md` §10.1), so the app role is always needed (F40). Both roles per group are designed as F40 says
(`design-gate.md`, "Who uses the app: roles and data access").

**Build checks.** A listed domain with no tenant baked fails the build and `verify`; so does a data tenant
set while `multi_tenant_domains` is empty (P3, F20). `VITE_PIVOTLY_TENANT_ID`, the former header tenant sent
on every call, is retired: the build and `verify` fail while it is set, with the instruction to move its UUID
to `VITE_PIVOTLY_DATA_TENANT_ID` when the app lists a multi-tenant domain, and otherwise just to unset it (an
amend, F19; `troubleshooting.md`, "Permission answers that look wrong"). A build that skipped `verify` with a
tenant that is not a UUID shows "App configuration error" at run time (`src/pivotly/config.js`, P3).

**Index.html mode:** nothing is baked (F26); only what the file sends is checked and recorded in the intake
record (F7, F26). A file that sends `X-Tenant-Id` on every call is recorded with P3's consequence: on those
calls the app's roles stop counting, so its users need a tenant role holding those permissions (F7).

## How LLD-2 records them

LLD-2 §6a holds one line per value, with its source (P1, P3, D-32):

| Value | Recorded |
|---|---|
| the API base | the value, without the version, and its source: `pivotly_server_info`, or the user's answer (P1) |
| the app slug | `VITE_PIVOTLY_APP_SLUG`, the app's slug from its manifest (P2, P16) |
| the tenant | "none", or `VITE_PIVOTLY_DATA_TENANT_ID` = the UUID given at Step 3 with the tenant's name, "as you gave it: not checked by the skill", and the `multi_tenant_domains` (each with `multi_tenant: true` or an FK to one), citing LLD-1 (P3) |

Steps 5 and 7 bake the recorded values, never others (P1). A recorded value the build or `verify` refuses is
pointed out, asked again and corrected in LLD-2 through an amend (F19) before the next build, never only in
the build (P1, P3).
