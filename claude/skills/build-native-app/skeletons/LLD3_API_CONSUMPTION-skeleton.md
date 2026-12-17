# Skeleton — Native App LLD-3 API-Consumption

Tailored from the Design Pipeline's LLD-3 (API/Triggers). A native app **authors no API and no triggers**
— it *consumes* the platform's core-data endpoints. This document is the **single owner of the endpoint
contract**: the endpoints the app calls, their request/response shapes and auth. The baked values (the API
base and the tenant) are LLD-2 §6a's — cite it, never restate them. The Scenario Walkthrough and the
Technical Design **reference** this contract; they never restate it.
Source-verified against `src/pivotly/bridge.js` and `src/pivotly/api/`.

**How to use:** substitute `<App>`. This is the *what* (the wire contract); LLD-2 owns the *when/how*
(behaviour) and cites this. Keep the endpoint set here and nowhere else — one owner, cited everywhere.

**Counter-check:** every endpoint/shape here matches `src/pivotly/api/`; every slug referenced in a call resolves
to a data-layer entry (LLD-1) that is published.

---

# Pivotly <App> — LLD-3: API-Consumption

## 1. Scope
The endpoints the app calls and their contracts. Not client behaviour (LLD-2), not the manifest (LLD-4).

## 2. Endpoint contract
The complete set the app uses:

| Purpose | Method + endpoint | Permission | Key request | Response |
|--------|-------------------|------------|-------------|----------|
| app resolve (always: the shell, at start-up) | `GET /v3/native-apps/{app_slug}/resolve` | `app.access`, checked inside the platform (403 `APP_ACCESS_DENIED`); no permission code (native-apps reference §2.2) | no body; `app_slug` is the baked slug | the platform's own envelope (§3); the shell reads `data.app` (`identity.name`; `pages[]`: `page_slug`, `label`, `visible`, `show_in_menu`, `display_order`), `data.claims`, `data.data_access`, `data.actions` |
| list / read | `POST /v3/core-data-read` | none at the request layer (data access rules) | `parameters`: `domain`, `system` (`core`), `app_slug`; `filters`, `select_cols`, `sort_col`/`sort_dir`, `limit`/`offset` (the helper's 100/0), `count_mode`, `expands`; `tenant_id` on a multi-tenant domain | `data` rows; `meta.total_records` (may be null), `meta.has_more` |
| write | `POST /v3/core-data-write` | none at the request layer (data access rules) | `parameters`: `domain`, `system` (`core`), `operation`, `latency` (`synchronous`), `app_slug`; `require_fww_lock` (the helper's `true`); `core_record_id` to target a record, or a new record's own UUID (`newRecordId()`); `version_token` as read, on an update or upsert; `tenant_id` on a multi-tenant domain; `data`: the record (an array for a bundle; a record with `_expands` is sent as an array of one) | `synchronous`: 201, `id`, `core_record_id` and the written attributes in `data` (not the whole record; `{}` for a bundle); other latencies: 202, `meta.tx_id` |
| view execute | `POST /v3/data-views/{slug}/execute` | Read on the view (LLD-1 §9); no permission code is checked | `parameters`: the view's declared parameters except `p_limit` / `p_offset` (they come from `limit` / `offset`); `limit` (1–1000), and only with it `offset` and `count_mode`, to read a page | `data`: every row without `limit`; with it one page, `meta.total_records` (may be null), `meta.has_more` |
| picklist, static or dynamic | `POST /v3/process-engine/picklist/resolve` | `picklist.resolve` | `slug`, `parameters`, `search`, `record_context`, `limit`/`offset` | `{ data:{ values:[...] } }` |
| static picklist, read first: only in an app that kept it (D-304; <the date of the answer>) | `GET /v3/picklists/{slug}/values` | `picklist.view` | — | `data`: `value`, `label`, `description`, in authored order |

Add a row for every other call the app makes: page resolve
(`GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve`; `app.access` and the page's
`required_claims` (`app-page.md` §10.1), checked inside the platform, 403 `PAGE_ACCESS_DENIED`; it reads `data.page`,
`data.data_access` and `data.actions`), naming every page that `GenericPage` renders and every page whose own
component calls `resolvePage`; and attachments, scripts, workflows, prompts, transactions, `/me`, the
process engine and reports (the run, its status, and for a PDF the file download
`GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}`: `folder.download` plus a `read` grant on the
shared "Report Outputs" folder), each with its path and permission copied from the index in
`references/endpoints.md`. Remove
the rows the app does not use (never app resolve). Keep this table the sole definition.

## 3. Request/response shapes
For each endpoint used, the exact request body the app sends and the shape it reads back. Most answer in
the standard envelope (LLD-0 C5 — cite it); name each exception the app meets: app and page resolve answer in
the platform's own envelope (`result`, `message`, `error_code`, `error_message`, `error_detail`, `meta`,
`data`; no `status` or `error`); prompt replies are raw objects (the queued 202
`{status, job_id, poll_url}`, the run result object, the run status; native-app reference §4, §10.1,
§10.2); the attachment download and a report's PDF are file streams, read as a Blob (§10.12, §10.9); a report
run answers in the standard envelope, its HTML inline in `data.htmlContent` (§10.21); a 403 for a missing claim has the
message `You do not have the <object_type>.<action> permission.` and no `error_code` (§3.4). Note the domain-write `core_record_id` targeting rule.

## 4. Auth & base
The token bridge (cite LLD-0 C5 / LLD-2 §6); the API base and the tenant as LLD-2 §6a records them (cite
it): URL = the base + the versioned path (every path carries `/v3`); `X-App-Slug` (the baked slug) on every
call, and `X-Tenant-Id` only on process-engine resolves and actions on a multi-tenant domain, on report runs,
their status reads and PDF downloads, and on a `withTenant` permission check, when a
tenant is baked (`tenantHeaders()`, P3); core-data read
and write ignore both headers and take `parameters.app_slug` and `parameters.tenant_id` (the helpers add the
tenant on the domains in `surface.json` `multi_tenant_domains`); **401 retried once** after one shared
refresh, never on `USER_NOT_IN_IAM`.

## 5. Error & status handling
The status codes the app distinguishes (auth vs validation vs not-found vs server) and how each surfaces to
the user (ties to LLD-2's error states).

## 6. Referenced by
List the consumers — LLD-2 (behaviour), the Scenario Walkthrough (one concrete instance), the TD runtime
section — confirming each **cites** this contract rather than restating it.
