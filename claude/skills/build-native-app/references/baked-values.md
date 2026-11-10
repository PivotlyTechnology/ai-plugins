# Baked values

## The values and their sources

| Variable | Value and source |
|---|---|
| `VITE_PIVOTLY_API_BASE` | `api_base_url` from `pivotly_server_info` (the server's `PIVOTLY_API_BASE_URL`), a trailing `/` stripped, baked unchanged; it never holds the version, which every endpoint path carries (`/v3/...`). Absent → asked once per app at Step 4 for the base without the version; an answer that is not an absolute URL, ends in `/v<digits>` or names `localhost` or `127.0.0.1` is pointed out and asked again before it is recorded. It must be the public address a browser reaches; the injected `apiBaseUrl` is never used (§6.1, §2.3; P1, D-05). |
| `VITE_PIVOTLY_APP_SLUG` | The app's own slug from the app manifest, matching `^[a-z][a-z0-9_-]{0,99}$` (P16). Every request carries it as `X-App-Slug`; `PIVOTLY_APP_CONFIG.appSlug` is only compared with it. Core Data read and write ignore the header and take `parameters.app_slug`, which the helpers fill (§10.3, §10.4; P2, C-16). |
| `VITE_PIVOTLY_DATA_TENANT_ID` | Optional; see "The tenant" below (P3). |

## Validation and what a wrong value does

| Value | Checked | Wrong or missing |
|---|---|---|
| API base | An absolute URL, not ending in `/v<digits>`, not `localhost` or `127.0.0.1` | The build and `verify` fail; a build that skipped `verify` shows "App configuration error" at run time, naming the problem (`src/pivotly/config.js`, P1). |
| App slug | P16's pattern | The build refuses it and `verify` fails; at run time, "App configuration error"; a mismatch with `PIVOTLY_APP_CONFIG.appSlug` is a configuration error (`src/pivotly/config.js`, P2, P16). |
| Data tenant | empty, or a UUID after trimming: unset fails only when `multi_tenant_domains` lists a domain, and never shows the run-time error; a tenant set while it lists none fails too | Set but not a UUID: the build and `verify` fail; a build that skipped `verify` shows "App configuration error" at run time. Unset while a domain is listed, or set while none is: the build and `verify` fail (P3). |

## The tenant

The tenant is written out only here; other files point to this section (D-32). P3 in full (C-17, D-24, D-34, D-85):

- **One value:** `VITE_PIVOTLY_DATA_TENANT_ID`, default unset, used only when non-empty after trimming and a UUID, never taken from a message, storage or the URL. One build serves one tenant: the Portal passes no tenant to the app, so a build serves only the tenant baked into it (§6.1).
- **When it is baked:** when, and only when, the app uses a multi-tenant domain: a domain whose schema has `multi_tenant: true`, or with an FK to one, listed in `surface.json` `multi_tenant_domains` (F7, F20). At Step 3 it is raised as a `decision` (D-24): the tenant's UUID and its name, given once, or another domain. The name is shown in the role tables as "as you gave it: not checked by the skill", since no tool lists tenants. The UUID is checked as the build checks it; one that fails is pointed out and asked again before it is recorded.
- **As `parameters.tenant_id`:** on Core Data calls to the domains in `multi_tenant_domains`. The helpers add it; page code never does (F20). Core Data read and write ignore `X-Tenant-Id` and take the tenant only from `parameters.tenant_id` (`core-data.md` §3.2; `native-apps.md` §10.3, §10.4), and refuse those domains without it (`TENANT_REQUIRED`: `native-apps.md` §10.3, §10.4). The tenant also selects which roles' data access counts there (`core-data.md` §3.3).
- **As `X-Tenant-Id`, only on:** process-engine resolves and actions on a domain in `multi_tenant_domains` (§10.19 resolve, so each action's `authorized` is evaluated as the action is; §10.20 action, whose record save refuses such a domain without a tenant, `persist_failed`), and every report run (§10.17: the run's tenant for its record-read sources and `{{tenantId}}`), its status reads (§10.18) and its PDF download (§10.6), checked in the same context, through `tenantHeaders()` in `src/pivotly/config.js`. A button for either checks its permission with `checkMyPermission(code, { withTenant: true })`, which carries it too. No other call carries a tenant: the other reads and the app and page resolves go without it.
- **Why those calls' permissions are on the tenant role:** with `X-Tenant-Id`, an `app` role assigned without a tenant (the usual case, A-25) and any app or tenant role received through a group stop counting; platform roles, roles assigned for that tenant and permissions given directly to the user or their groups count (§3.2, §3.3; for roles received through a group, A-25). So the permissions of those calls (`report.execute` and `folder.download`, plus `data_view.execute` when a report the pages run has a `data-view` source, A-30; `simulator.resolve`, a process-engine action's `action.execute` or `simulator.execute` and its own permissions) are copied onto the tenant role; the `app` role keeps them for a plain check. Opening the app never uses a tenant: resolve counts no `tenant` role (§2.2, `app.md` §10.1), so the app role is always needed. The two roles are F40's, in `design-gate.md`.
- **A listed domain with no tenant** fails the build and `verify`; **a data tenant with no listed domain** fails them too (P3).
- **The retired `VITE_PIVOTLY_TENANT_ID`** (the former header tenant, sent on every call): the build and `verify` fail while it is set. Its UUID moves to `VITE_PIVOTLY_DATA_TENANT_ID` when the app lists a multi-tenant domain; otherwise it is just unset (an amend, F19; `troubleshooting.md`, "Permission answers that look wrong").
- **Set but invalid:** the build and `verify` fail, and the skill asks the user to correct it or leave it unset, in LLD-2 first (an amend, F19), never only in the build. A build that skipped `verify` with a tenant that is not a UUID shows "App configuration error" at run time (`src/pivotly/config.js`).
- **In index.html mode** nothing is baked: it is only a check of what the file sends, recorded in the intake record (F26). A call to a multi-tenant domain without `tenant_id` is flagged (F7). A file that sends `X-Tenant-Id` on every call is recorded with P3's consequence: on those calls the app's roles stop counting, so its users need a tenant role holding those permissions (F7, F26).

## How LLD-2 records them

LLD-2's baked values hold each value with its source: the API base from `pivotly_server_info` or the user's answer (read or asked at Step 4, P1, D-05), the app slug from the app manifest (P2), and the tenant's UUID with the name the user gave (P3). Steps 5 and 7 bake the recorded values, never a fresh read (P1).

## A recorded value the build refuses

A recorded value the build or `verify` refuses is pointed out, asked again and corrected in LLD-2 through an amend (F19) before the next build, never only in the build (P1, P3).
