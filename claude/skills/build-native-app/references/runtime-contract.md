# Runtime contract of a generated app

## Scope

The browser-side contract of a generated app: how the Portal serves it, what it bakes, how it talks to the Portal and the API, and what the frame allows. Endpoint detail stays in the scaffold helpers (`src/pivotly/api/`) and `endpoints.md`.

## How the app is served

1. **Lookup.** The entry route serves the file named exactly `runtime_package.entry_file` (case-sensitive) found directly in the folder whose UUID is `runtime_package.path`; a missing file answers 404 `Entry file not found` (§2.2 step 5). `entry_file` is `index.html`, the home environment's build, never renamed; `path` is the `v<N>/` folder's UUID (P14).
2. **Read live.** The Portal resolves the app, then fetches the entry file once per visit of the app address, with `X-App-Slug` and no `X-Tenant-Id` (§2.3). The file is looked up on every load and sent `no-store` (§2.2); only the Portal's stored copy, used when the API does not answer within 6 seconds, differs (§3.7). So a new file always goes into a new `v<N>/` (P14).
3. **The injected config.** One script, `window.__PIVOTLY_RUNTIME_CONFIG__={"apiBaseUrl":"/api/v3","appSlug":"<app_slug>"}`, is inserted just before the first `</head>`, matched exactly in lower case; it is used even inside a comment or a script string; a file with no lower-case `</head>` is served without it; a second one is left alone (§6.1). A classic script earlier in `<head>` cannot see it (§6.1). `apiBaseUrl` is never used (P1; see "Values baked at build" below).
4. **The frame.** The HTML is shown from a `blob:` address with the Portal's origin (§6.3). Relative URLs don't resolve there, and the asset route cannot serve a published package's files, so each build is one self-contained HTML file: scripts, styles, images and fonts inline (§6.3, §6.5, §2.2, P14). Declare `<meta charset="utf-8">` in the first 1024 bytes: the document arrives without a character set (§6.1).
5. **Lifetime.** A disabled or soft-deleted app keeps being served while its published record is active; permanently deleting the app removes its publication, so the page answers 404 (§2.2).
6. **Opening permissions.** `app.access` alone opens the app (§2.2), checked for the app with no tenant, the Portal's resolve included (`app.md` §10.2). No `app.resolve` is checked (§2.2). `app.view` would only pass step 3 another way: the entry route then still checks `app.access` at step 7, and the assets route doesn't (§2.2), so F40 grants only `app.access` (D-252). Each page resolve needs `app.access` and the page's `required_claims` (`app-page.md` §10.1). An app slug longer than 100 characters matches no route (§2.2), hence P16's pattern `^[a-z][a-z0-9_-]{0,99}$`.

Nothing else is injected. The Portal's messages carry only `appSlug`, the token, `offline` and `offlinePageStatus`: no message carries a tenant or the user (the tenant is baked, P3; the user comes from `/v3/me`, P8).

## Values baked at build

The API base (P1), the app slug (P2) and the data tenant (P3) are compiled into each environment's build from its env file, checked by the build and `verify`, and read at run time only from the bundle (`src/pivotly/config.js`). Their sources, checks, the tenant, the calls that carry it and when each is asked are in `baked-values.md` (D-32, D-85).

## Portal bridge

### Messages (§6.2)

| Direction | `type` | Fields | Sent |
|---|---|---|---|
| app → Portal | `PIVOTLY_APP_READY` | only `type` | at start, and again by `reconnect()` |
| Portal → app | `PIVOTLY_APP_CONFIG` | `appSlug`, `authToken` (string, or absent), `offline`, `offlinePageStatus` | once per READY, never unasked |
| app → Portal | `PIVOTLY_REFRESH_AUTH_TOKEN` | only `type` | when a call answers 401 |
| Portal → app | `PIVOTLY_AUTH_TOKEN_UPDATED` | `token` (string, or absent), `offline` | in answer to every refresh request |
| Portal → app | `PIVOTLY_OFFLINE_PAGE_STATUS` | `status` | unasked, whenever the offline-save status changes |

- **Order.** The Portal listens before the frame exists, so an early READY is not lost; it reads its token again for each answer. An offline-status message sent before the app listens is lost; the next `PIVOTLY_APP_CONFIG` carries the current value (§6.2).
- **Token fields.** `authToken` in the config, `token` in the update: a string, or a key present with an undefined value, never `null` (§3.6). No message says why it is absent (§6.2).
- **Refresh semantics.** A refresh request gets the current token unchanged while it has more than 60 s left; otherwise a silent renewal and the new token; `undefined` when the renewal fails; when it fails because the user must sign in again, the Portal page also starts an interactive sign-in, at most once every 10 s, a full-page redirect that unloads the app, so its in-memory state is lost; a reply always arrives, its token `undefined` when there is none (§3.6, §6.4). Replies carry no request id (§6.4).
- **`offline`** says only that the browser reported no network when the message was built; it says nothing about the token or the API (§3.6, §6.2). Offline never changes which token is handed over: offline too, the Portal answers with the stored token while it has more than 60 s left, then with none (§3.6).
- **`offlinePageStatus`**: `off`, `saving`, `saved`, `failed`, `unavailable`, or `null` before the app is resolved; it covers the Portal pages only (§6.2). `offlinePageStatus()` exposes it read-only and changes nothing else (F44, `src/pivotly/bridge.js`).
- **Origins.** The Portal posts with `targetOrigin` = its origin; its messages arrive with `event.origin` = the Portal's origin and `event.source` = the parent window (§6.2). The Portal reads only `type` from the app's messages and checks neither their origin nor their source (§6.2), so the app makes its own sender check on every message it receives (P4).

### The app's rules (`src/pivotly/bridge.js`)

1. One module owns the token, in memory only: never stored, logged or put in a URL (P5).
2. A message is handled only when `event.source === window.parent` and `event.origin` equals the origin fixed at start-up (the document's own `location.origin`), never one taken from a message; the listener is registered before `PIVOTLY_APP_READY` is sent (P4).
3. Handshake timeout 15 s, this app's own limit, since the Portal never times out and always replies (P5 · §6.2, §6.4). A later answer is still accepted, and the shell then resolves the app again, so it recovers without a reload (P5).
4. "Not signed in" and "Failed to load app" offer Retry: without a token, `reconnect()` sends READY again; with a token, the shell resolves the app again (`src/pivotly/PivotlyProvider.jsx`, P5).
5. Concurrent 401s share one refresh with a 15 s timeout; the call is retried once; a second 401 is final (P5).
6. 401 with `USER_NOT_IN_IAM` in `meta.code`: no refresh, no retry; the app shows its request-access state, "Access not set up" (P5, §3.4).
7. A missing or `undefined` token means signed out at once; `offline` only shows an indicator (P5).
8. A record read, a record save, a permission check and `/v3/me` fail when no answer has come after 30 s (`timeLimit()`, this app's own limit, D-390). Runs, reports, uploads, downloads and a bundle sent as an array have no such limit (P5).

### Bridge status (`status()`, `onStatusChange`, P5)

| Status | When |
|---|---|
| `connecting` | until the first answer or the timeout |
| `connected` | with a token |
| `offline` | with a token while the Portal reports `offline` |
| `dev` | under the Vite dev server |
| `no-shell` | preview mode outside dev (the app shows sample data); no answer within the timeout; or no token (signed out, or a refresh that timed out or brought none). The last two show "Not signed in" with Retry |

There is no `signed-out` status. `offlinePageStatus()` reads the Portal's offline-save status of the app (`off`, `saving`, `saved`, `failed` or `unavailable`, §6.2; null until the Portal has sent one) and changes nothing else.

### `PivotlyError` (P5, D-97)

It keeps `status`, `body` and `code` (`error_code`, else `meta.code`, `details.reasonCode` or `meta.reason`). A 2xx answer whose envelope has `error: true` takes the envelope's `status` (§10.17 answers its refusals with HTTP 200, §14.7, "Behaviours a caller must account for").

| `kind` | Meaning |
|---|---|
| `http` | a non-2xx response, or an envelope with `error: true` |
| `config` | a baked value is invalid or the Portal's `appSlug` differs, or a helper is called with arguments that do not fit, such as `resourceId` without `requiredLevel` in `permissions.js`; nothing is sent |
| `signed-out` | no token, or the refresh brought none |
| `not-in-iam` | 401 `USER_NOT_IN_IAM` |
| `unauthorized` | a 401 again after the retry |
| `no-answer` | no answer within 30 s to a record read or save, a permission check or `/v3/me`: `code` `NO_ANSWER`, `status` 0, and a save may still have been done (D-390); `coreDataWrite` returns it as `{ ok: false, … }` saying the outcome is unknown (P5) |
| `preview` | `request` or `fetchRaw` called in preview mode; the helpers answer with sample data instead |
| `not-recorded` | from `reports.js`: a run answered with an `executionId` of `""`, so it cannot be polled |
| `no-file` | from `reports.js`: a finished run whose `downloadUrl` is missing or not a file download address |
| `script` | from `scripts.js` `scriptOutput()`: the script did not finish with `success`, or did not print its result as JSON |

## Request rules

- **URL** = baked base + versioned path (`/v3/...`); request paths always start with `/v3/` (§2.1, P1, P15).
- **Verbs** (P5): `get(path, query, opts)`, `post(path, body, opts)`, `put(path, body, opts)`, `patch(path, body, opts)` and `del(path, opts)` over `request(path, {method, query, body, headers, raw, signal})`; `fetchRaw(path, init, query)` resolves to the `Response`, as `request` does with `raw: true`. For a failed one: `responseError(res)` is async: `throw await responseError(res)` gives the same `PivotlyError` (status, body, code). Thrown without `await` it is a Promise with none of them, so `onError` sees no status and the shell's no-retry rule for a 4xx (`src/main.jsx`) no longer applies (P5). `seg(value)` encodes one path segment. Default credentials mode; no direct `fetch` outside the bridge (P5, P15).

| Header | Sent | What it does |
|---|---|---|
| `Authorization: Bearer <JWT>` | every call | identifies the user; never selects an app or a tenant (§3.1, §3.2) |
| `X-App-Slug` | every call, the baked slug (P2) | an app's roles count only on requests that send its slug (§3.3), while the codes of the app's services role count only from platform roles, with it or without (F40, D-303) |
| `X-Tenant-Id` | only on process-engine calls on a multi-tenant domain, on report calls (run, status, download) and on a `withTenant` permission check (P3) | with it, an app role assigned without a tenant (the usual case) and any app or tenant role received through a user group stop counting (platform roles count however they are received), while that app's app roles and tenant roles assigned for that tenant count; a person holds permissions only through the claims of their roles (§3.3). A value that is not a UUID makes checked calls fail with 500 (§3.2). When it is baked: `baked-values.md`, "The tenant" |
| `Content-Type`, `Accept` | see below | — |

- Core Data read and write ignore both context headers and take `parameters.app_slug` and `parameters.tenant_id`, which the helpers fill (§10.3, §10.4, P2, P3).
- **Body headers.** The bridge sets `Content-Type: application/json` for an object body: pass the object, never a JSON string, which goes as `text/plain`, a type no endpoint in the reference says it accepts (the reference names `application/json`, and `multipart/form-data` or `application/json` for an attachment save, §3.2, §10.10). `FormData` and `Blob` bodies keep their own type (the browser sets the multipart boundary). `Accept: application/json` is sent unless the call sets its own (`downloadAttachment` sends `*/*`).
- **CORS** (§3.5). `Authorization`, `Content-Type`, `X-Tenant-Id` and `X-App-Slug`, plus headers used only by platform services and the headers browsers always allow, are allowed; any other custom request header fails the preflight (`Accept`, which the bridge sets, is CORS-safelisted). The app's requests carry the Portal's origin, so they pass wherever the Portal's own calls do. No response header beyond the safelist is readable, so `Content-Disposition` of a download is not (§3.5).

### Envelopes and their exceptions

- Standard success `{data, meta, status, error: false, message?, pagination?}` and error `{data: null, meta, status, error: true, message, details?, error_code?}`; the envelope `status` can differ from the HTTP status (§4).
- §10.14 answers HTTP 202 with envelope `status` 200; §10.17 answers HTTP 200 for queued, timed-out, finished and schedule-armed runs (envelope `status` 202, or the status a declared response names) and for its refusals, which carry `error: true` with envelope `status` 422 or 429 (the bridge throws them as `http` errors with the envelope's `status`, 422 or 429); its other failures keep their HTTP status (§4, §3.5, §14.7, "Behaviours a caller must account for").
- Not envelopes: prompt replies (§10.1, §10.2), the route 404 (§2.2, A-22) and the other non-envelope bodies (§3.5, §10.9, §10.12).
- App and page resolve answer in the platform's own envelope `{result, message, error_code, error_message, error_detail, meta, data}`, with no `status` or `error` (`app.md` §10.2, `app-page.md` §10.1), except each resolve's authentication failures and its 500 `Internal server error`, which come in the standard envelope (`app.md` §10.2; `app-page.md` §4.2, §10.1).

### 401 and 403

- **401** (§3.4), standard envelope: `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed`: the token is missing or bad, so the bridge refreshes once and retries (P5); `Authenticated user was not found in IAM` with `USER_NOT_IN_IAM` in `meta.code`: the token is valid but no platform user matches it, so a fresh token cannot fix it (§3.4).
- **403**, outside the resolves' own refusals (`APP_ACCESS_DENIED`, `app.md` §10.2; `PAGE_ACCESS_DENIED`, `app-page.md` §10.1), comes in two kinds, both in the standard envelope: a missing claim is 403 `You do not have the <object_type>.<action> permission.` with no `error_code` (§3.4); a refusal from inside the platform is an envelope with its own message, some with an `error_code`: the endpoints' own rows (`You do not have access to this folder` on a file download, §10.9; `EVENT_SUPPRESS_DENIED` on a record write, §10.3, §11; the script runner's message; §4).

## Endpoints

The index of every call an app may make with its helper, the async starts and what an app must not call are in `endpoints.md`; read it when writing or reviewing an API call (P6, P7).

## Frame limits

- **Sandbox** (§6.3): `alert`, `confirm`, `prompt` and `print` do nothing, so confirmations are in-app dialogs (`components/ConfirmDialog.jsx`); a form never submits the document, since a form without a target navigates the frame away and unloads the app; a file is saved by fetching it through the bridge, then a `blob:` URL (P9).
- **Shared storage** (§6.3, §3.7): the frame's `localStorage`, `sessionStorage`, IndexedDB, Cache Storage and cookies are the Portal origin's, shared with the Portal and every other app. Every key the app writes starts with this app's prefix `pivotly.app.<app_slug>.` (`src/pivotly/storage.js`); a key outside it, another app's included, is never written or removed, apart from `signOutOfPortal()` under the design gate's Sign out control (it clears the Portal's sign-in in every tab of this browser, not the identity-provider session) and F44's one-time move of an old source key, never a Portal key. Never `localStorage.clear()` / `sessionStorage.clear()`, never a stored token. `verify` checks it through `scripts/storage-keys.mjs`, never waived for a ported file (P12, D-128). Every IndexedDB database is named with `appDbName`; no service worker, Cache API or database listing (F44).
- **Routing**: in-memory or hash routing only; no path-based `pushState` / `replaceState`, no browser-history router: the document URL is a `blob:` URL against which relative paths cannot be resolved (P13, §6.3); in-app navigation is not reflected in the Portal address, and a Portal reload starts the app again from its entry file (§2.3).
- **No run-time base source**: no query parameter, storage key, injected `apiBaseUrl`, `ancestorOrigins` or referrer, and no localhost fallback (P10); the baked base is the only one, since neither the injected value nor any message carries the API's host (§2.1, P1).

## Dev and preview mode

- **Three triggers** (`isPreview()` in `bridge.js`, P11): the Vite dev server (`import.meta.env.DEV`), no injected runtime config, or `window.__PIVOTLY_PREVIEW__ === true`.
- **What they do**: sample data from `src/pivotly/preview.js`, no API calls; the shell shows a "Preview · sample data" badge; dev mode runs without valid baked values, which the build still refuses (P11, `src/pivotly/bridge.js`).
- **A live app whose runtime config was not injected** (no lowercase `</head>`, or the first one inside an HTML comment or a `<template>`, §6.1) runs in preview mode: sample data, the badge, no error (P11).
- **A first `</head>` inside a script** cuts that script short: a SyntaxError, the rest of it shown as raw text, and no start when it is the app's bundle (§6.1, P11); `verify` parses every inline script after a simulated injection (P15).
- Never a token in a URL, storage or env: `verify` fails on `VITE_DEV_ACCESS_TOKEN`, `PIVOTLY_DEV_TOKEN`, `dev_token` or a JWT-shaped string (P11).

## What `verify` enforces

`npm run verify`, on every built file (P15):

1. `dist/` holds only `index.html` and one `index.<environment>.html` per other complete environment, and each passes every check below, with no external or relative references.
2. `index.html`: no UTF-8 BOM and no NUL byte; at least 5 KB (smaller is taken as truncated) and at most 52,428,800 bytes (larger fails: the skill does not upload it, F16), with no warning below that.
3. Exactly one each of `<!doctype html>`, `<html>`, `<head>`, `</head>` (lowercase), `<body>`, `</body>` and `</html>`; the first `</head>` after `<head>`, with no `<body>` before it; a `<div id="root">` and an inline script, every inline script still parsing after a simulated config injection; no document tokens (`<head>`, `</head>`, `<!doctype html>`, …) in `src/` (print and export documents are built with DOM APIs); `<meta charset="utf-8">` near the top.
4. No literal `import.meta.env` and no unreplaced build placeholder (`%VITE_…%`, `__vite__`) in the bundle.
5. Base baked, version-free and found; slug baked and found; the data tenant valid if set and found; the retired `VITE_PIVOTLY_TENANT_ID` not set; a tenant baked when `surface.json` lists `multi_tenant_domains`; no localhost; no dev-token names or JWT-shaped strings.
6. `src/pivotly/surface.json` present and valid JSON.
7. In `src/`: no modal-dialog calls, history routing, storage clearing or unprefixed storage; no `signOutOfPortal()` call outside `src/pivotly/storage.js` and the shipped `if (settings.signOut === true)` guard while `src/pivotly/shell.json` doesn't set `"signOut": true` (a `"signOut"` that isn't a boolean also fails, D-128, D-141, D-188); no direct `fetch`, run-time base sources, or reading `__PIVOTLY_RUNTIME_CONFIG__` outside `bridge.js`; request paths start with `/v3/`.
8. `src/pivotly/bridge.js` present, with the sender check, `X-App-Slug` and `USER_NOT_IN_IAM` handling; the data-layer and UI checks.
9. `src/pages/index.js` present, every page file in `src/pages/` registered in it, each as a literal key of `PAGES` (a spread, a computed key or a later write fails, F20).
10. `src/pivotly/pageFields.json` present and a JSON object, with an entry (fields, each named once, and a `searchField` among them when set) for every `surface.json` page that `GenericPage` renders and that writes a domain (F15, D-49).
11. App code (`src/` outside `src/pivotly/`) that writes a record shows a refused write through `writeErrorText` or `isForbidden` imported from `src/pivotly/access.js`.
12. The forms of each page `GenericPage` renders are wired in its `pageFields.json` entry as `surface.json` declares them, checked both ways (F20, D-100).
13. `package-lock.json` present and in step with `package.json`; no `html-sink`, `code-eval`, `url-scheme` or `remote-code` finding in `src/` (never waived) and no remote `import()` in the bundle.
14. The dependency audit: no known issue in any package the user has not accepted; a skipped audit is not a pass (D-103, D-394).
15. The render walk, required with `VERIFY_REQUIRE_BROWSER=1`; skipped without a browser, which is not a pass (F15).
