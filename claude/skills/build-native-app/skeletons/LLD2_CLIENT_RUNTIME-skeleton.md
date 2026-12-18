# Skeleton — Native App LLD-2 Client Runtime & Data-Access

Tailored from the Design Pipeline's LLD-2 (Worker/Service). A native app has **no worker tier** — this is
its analog: the **browser-side runtime** that decides *when* and *how* data is fetched, cached, and shown.
It is **source-verified against `src/pivotly/bridge.js` and `src/pivotly/api/`**: those modules are authoritative; this document
summarizes and explains it, and must never state a behaviour the code doesn't implement.

**How to use:** substitute `<App>`. Describe behaviour and policy (the *why* and *when*); the endpoint
contract (the *what*) belongs to LLD-3 — cite it, don't restate it. Cite LLD-0 C5/C7 (envelope, identity)
and C10 (limits).

**Counter-check:** every behaviour here matches the bridge and `api/` modules; `npm run verify`'s headless render is the
mechanical proof the described runtime actually mounts and runs.

---

# Pivotly <App> — LLD-2: Client Runtime & Data-Access

## 1. Scope
The client-side data-access behaviour — loading, caching, pagination, dynamic options, auth handling. Not
the endpoint contract (LLD-3), not the manifest (LLD-4).

## 2. Loading model (on-demand)
**Domains, data_views, and picklists all resolve on demand and are never loaded at app start or held in a global
store (K-09).** Only the active page mounts; its list/view runs when the page is navigated to; a field's options load
when its control opens. **The shell / router-parent issues no page reads** (it must not gate first paint on
data). Data the layout shows on every screen (menu counts, a list in the menu) is a **declared shell read**
(`surface.json` `shell.reads` and the app's `runtime_services.data`), read on demand in a component under
`src/shell/` through `useShellDomainList` / `useShellView`, which run only when the app resolve allows it (F29)
— not a shell preload. List each shell read here with its claim. State what triggers each fetch. **Strict exception:** load-at-start only if a user requirement demonstrably requires it —
evaluated as necessary, recorded under TD § Exceptions, marked `// pivotly-eager-load-exception: <reason>`.

## 3. Caching & dedupe (TanStack Query)
Page data is fetched **through the reusable hooks in `src/pivotly/hooks.js`** (`useDomainList`, `useView`,
`usePicklist`, `useFkLabels`, `useRecordWrite`) — **never** a bespoke global context store that eagerly loads
whole domains (K-09). State the query-key scheme; **short** `staleTime` for record lists vs **long** for
option/label maps; picklist queries keyed by slug so table and form **share one fetch**; the invalidation rule (a
write invalidates the affected list/query — cross-screen "live" updates come from invalidation, not a shared
mutable store). Reference the freshness windows in LLD-0 C10.

## 4. Pagination
`coreDataRead` lists paginate (`limit`/`offset`, `hasMore`, a total only when counted). A data view returns
every row unless it is read in pages (`executeView` / `useView` `limit` 1–1000, `offset`, `countMode`;
native-apps §10.25, §5); a whole view over the deployment's limit is refused (`DATA_VIEW_TOO_MANY_ROWS`), so a
view that backs a list pages. State the default page size (C10).

## 5. Dynamic picklists
Lazy + **server-side** search through `LazySelect` / `useLazyOptions` (over picklist resolve, F36; never a full
client-side preload); static picklists
preload their values. Debounce/'min chars' behaviour if any.

## 6. Auth bridge & failure handling
The handshake sequence (`PIVOTLY_APP_READY` → `PIVOTLY_APP_CONFIG` with `authToken`; a refresh is
`PIVOTLY_REFRESH_AUTH_TOKEN` → `PIVOTLY_AUTH_TOKEN_UPDATED` with `token`); source+origin validation of host
messages; **401 retried exactly once** then a reauth state; config-error surfaced when the API base is
missing. Cite LLD-0 C5.

**Sign out** (D-128): "none" (the default: the user signs out with the Portal's own control), or the design
gate's Sign out control: where it is (in generate mode, the default layout's place: the foot of the menu,
under the user's name, asking "Sign out of Pivotly?" first, D-133), that it calls `signOutOfPortal()` (`"signOut": true` in
`src/pivotly/shell.json`), and that it clears the Portal's sign-in in every tab of this browser but does not end
the identity-provider session, so on a shared device the Portal's own Sign out is the one to use.

## 6a. Baked values
One table per environment (D-114, D-115), the home one first (marked **home**: `pivotly_server_info`
`environment`, written to `src/pivotly/environments.json`), then every other one, each named as
`pivotly_server_info` lists it in `environment_urls` or as the user added it (development and production when the
server lists none); each is written to its env file, `.env.<environment>`, and built as `dist/index.html` (home) or
`dist/index.<environment>.html`. Each table says where the environment came from: listed by the server, or added by
the user (with the API and Portal addresses the user gave). One line each, with its source: `VITE_PIVOTLY_API_BASE`
(the value, without the version; from `environment_urls`, or for the home one `api_base_url` when the server lists
none, or the user's answer), `VITE_PIVOTLY_APP_SLUG` (the same in every environment), the tenant: "none", or, when
the app uses a multi-tenant domain, `VITE_PIVOTLY_DATA_TENANT_ID` = that environment's UUID the user gave at Step 3
(one per environment, asked together), with the tenant's name "as you gave it: not checked by the skill" (P3), or
"for your administrator" when the user did not know it, and every `VITE_APP_<NAME>` value of the app's own
that differs per environment (a plain value, D-116: what it is for, never a secret). An environment whose API base,
or tenant for a multi-tenant app, is not yet known is marked **incomplete**, names what it lacks, and is not built until
it is given (Still to do); an app value not yet known is left empty there and listed in Still to do (P17 point 8). It is sent as `parameters.tenant_id` on Core Data calls to the domains
in `surface.json` `multi_tenant_domains`, and as `X-Tenant-Id` only on process-engine resolves and actions on those domains,
on report runs, their status reads and PDF downloads, and on a `withTenant` permission check (P3); a process-engine action's own permissions are on the tenant role too, the report codes only on the services role (LLD-4 §7, D-303). Never
`VITE_PIVOTLY_TENANT_ID` (retired). List
`multi_tenant_domains` (each domain with `multi_tenant: true`, or whose FK targets one) and cite LLD-1.

**Values the app reads (D-116).** One row per Pivotly `env` variable the app reads with `getVariable`: its slug
(`<app_slug>-<name>`), internal or plain, what it holds (never a secret; for a report, script or workflow a page runs as a
service account, that account's id, D-248, D-348) and the page that reads it. Each
environment's administrator sets it there under the same slug (Still to do, sections 5 and 9 of the administrator
file); the app's services role carries `variable.view` (D-303). A secret the app needs is listed with the script or workflow that uses it (LLD-1 §5, §6.1),
never here.

## 7. State & rendering rules
Loading/empty/error states per surface; persistent dialogs (`closeOnClickOutside={false}`) so in-progress
edits aren't lost. **Pages and the layout are composed from Mantine primitives + a `createTheme` override
(`src/pivotly/theme.js`, `buildTheme(tokens)`, with `components` for what the tokens cannot reach)** — never a parallel hand-rolled UI kit or page-level inline `style={{}}` (K-09); a
high-fidelity handoff is honored *through* Mantine so a11y, light/dark theming, and typed inputs are preserved.
Styling goes, first choice first: theme tokens, the theme's `components`, Mantine style props, a CSS module
beside the page or layout file, and `src/styles/app.css` only for `@font-face`, Mantine CSS variables per colour
scheme and `body` basics (D-62). Navigation: `navigate(page_slug, params)` and `back()`, in memory; each detail
page and the params it reads (D-58). Selects over a domain or data view page through `LazySelect` /
`useLazyOptions` (D-63).

## 8. Verification
List each behaviour above against the bridge / `api/` symbol that implements it (the source-verification
table), and note that `npm run verify` renders the app headless to prove it mounts without runtime error.

## 8a. Packages (D-103)
The package set the app builds with: the scaffold's `package-lock.json` (React, Mantine and Vite majors) or,
for an app kept on its earlier set at an amend, its own; each dependency the app adds, with why; at each amend
whose refresh found the scaffold's dependencies different, the choice ("move to the new package set" or "keep
this app's versions") and its date; each "update packages" amend; each package updated for a known issue
(from, to, and the patch's age when under 7 days, D-395); each accepted audit advisory (GHSA id,
package, why, date), the same as `src/pivotly/audit-accepted.json`; and the Node version the app was built on.

## 9. Offline
The level (F44): **online-only** (the default) / **offline reading** / **offline edits**, with the `decision`
that chose it. What the user sees offline, in plain words: the app opens only on a browser where it was opened
online before, from a production Portal, with the Offline indicator; online-only: data, saves and actions fail
until the connection is back, and data already on screen stays until a reload; offline use ends when the
sign-in expires ("Not signed in"). For offline reading or edits, also: the answer to "Will more than one person
use this app in the same browser?" and the risk it leaves; each `appDbName` database and what it keeps (its
sources, its owner from `/v3/me`, its saved time; deleted when another user opens the app online); for edits,
the domains queued (each with `track_versions`, LLD-1), the `core_record_id` made for an insert, the
`version_token` and `subversion` check and the conflict choices, the permission check before sending (LLD-4), where the user
sees a refused edit and its Edit, Retry and Discard (F44 point 5), and what is never queued. The app manifest's `offline` (LLD-4) follows the level: `true` for offline reading or offline edits, `false`
for online-only (D-95).
