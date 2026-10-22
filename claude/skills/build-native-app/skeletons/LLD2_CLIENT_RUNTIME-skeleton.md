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
store (D-42).** Only the active page mounts; its list/view runs when the page is navigated to; a field's options load
when its control opens. **The shell / router-parent issues no domain/view/picklist reads** (it must not gate first
paint on data). Always-visible chrome (sidebar badges / header counts) is fed by a **dedicated chrome component that
reads ONE small aggregation `dv_*` view on demand** (`useView`, cached across pages) — not a shell preload. State
what triggers each fetch. **Strict exception:** load-at-start only if a user requirement demonstrably requires it —
evaluated as necessary, recorded under TD § Exceptions, marked `// pivotly-eager-load-exception: <reason>`.

## 3. Caching & dedupe (TanStack Query)
Page data is fetched **through the reusable hooks in `src/pivotly/hooks.js`** (`useDomainList`, `useView`,
`usePicklist`, `useFkLabels`, `useRecordWrite`) — **never** a bespoke global context store that eagerly loads
whole domains (D-35/D-42). State the query-key scheme; **short** `staleTime` for record lists vs **long** for
option/label maps; picklist queries keyed by slug so table and form **share one fetch**; the invalidation rule (a
write invalidates the affected list/query — cross-screen "live" updates come from invalidation, not a shared
mutable store). Reference the freshness windows in LLD-0 C10.

## 4. Pagination
`coreDataRead` and non-aggregation views paginate by default (page/limit + total); aggregations fetch
unpaginated. State the default page size (C10).

## 5. Dynamic picklists
Lazy + **server-side** search via `resolvePicklist` (never a full client-side preload); static picklists
preload their values. Debounce/'min chars' behaviour if any.

## 6. Auth bridge & failure handling
The handshake sequence (`PIVOTLY_APP_READY → CONFIG → TOKEN_UPDATED`); source+origin validation of host
messages; **401 retried exactly once** then a reauth state; config-error surfaced when the API base is
missing. Cite LLD-0 C5.

## 6a. Baked values
One line each, with its source: `VITE_PIVOTLY_API_BASE` (the value, without the version; from `pivotly_server_info`
`api_base_url` or the user's answer), `VITE_PIVOTLY_APP_SLUG`, and the tenants. Roles assigned per tenant: the
user's yes or no to "Are this app's roles assigned per tenant?", or "answered at Step 3" when a multi-tenant domain
chose every call; a yes bakes its UUID as `VITE_PIVOTLY_TENANT_ID` (every call). Each tenant: "none", or the UUID
with the scope the user confirmed — **records only** (`VITE_PIVOTLY_DATA_TENANT_ID`: sent only as
`parameters.tenant_id` on Core Data calls to the domains in `surface.json` `multi_tenant_domains`) or **every call**
(`VITE_PIVOTLY_TENANT_ID`: also `X-Tenant-Id` on every request; record that the user was given the warning: "a role
assigned with that tenant and the app slug must exist and be given to the app's users, or allowed calls become
403s"). List
`multi_tenant_domains` (each domain with `multi_tenant: true`, or whose FK targets one) and cite LLD-1.

## 7. State & rendering rules
Loading/empty/error states per surface; persistent dialogs (`closeOnClickOutside={false}`) so in-progress
edits aren't lost. **Pages are composed from Mantine primitives + a `createTheme` override (`src/pivotly/theme.js`,
`buildTheme(tokens)`)** — never a parallel hand-rolled UI kit or page-level inline `style={{}}` (D-43); a
high-fidelity handoff is honored *through* Mantine so a11y, light/dark theming, and typed inputs are preserved.

## 8. Verification
List each behaviour above against the bridge / `api/` symbol that implements it (the source-verification
table), and note that `npm run verify` renders the app headless to prove it mounts without runtime error.
