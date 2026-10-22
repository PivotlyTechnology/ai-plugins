# Runtime contract

## Scope

The browser-side contract of a generated app: how it is served, what is baked into it, the Portal bridge, the
request rules, the frame's limits, dev and preview mode and what `verify` enforces. Endpoint detail stays in the
scaffold helpers and `endpoints.md`.

## How the app is served

- **Entry page lookup:** the published `runtime_package.path` must be a folder's UUID (anything else: 500), and
  `entry_file` the exact name of a file directly in it, case-sensitive and untrimmed (`index.html`; missing: 404
  `Entry file not found`). `file_storage_location_slug` is not used to find the file; keep exactly one item of that
  name in the folder (§6.5, P14).
- **Injected config:** the API inserts
  `<script>window.__PIVOTLY_RUNTIME_CONFIG__={"apiBaseUrl":"/api/v3","appSlug":"<app_slug>"};</script>`
  immediately before the first exact, lowercase `</head>`; nothing else changes. `</HEAD>` or `</head >` do not
  match; no `</head>` means the page is served unchanged with no config; a first `</head>` inside a comment, script
  string or template gets the script there (§6.2). The token is not in it (§3.5).
- **`apiBaseUrl` is unusable:** always `/api/v3`, a path with no host that includes the version and ignores the
  deployment's base path and prefix (§2.2). The app uses its baked absolute base (P1, P10).
- **The frame:** the Portal downloads the HTML and shows it from `blob:<Portal origin>/<id>`; the document's origin
  is the Portal's. No relative URL resolves (only `#…`), so relative `src`/`href`, `fetch('/api/…')` and path-based
  `pushState` fail; absolute, `data:` and app-made `blob:` URLs work (§2.3, §6.1). Declare
  `<meta charset="utf-8">` near the top: the blob has no charset (§2.3).
- **One self-contained file:** the platform's asset route cannot serve stored files, and tags cannot send
  `Authorization`: scripts and styles inline, images and fonts as `data:` URLs or inline SVG (§6.5, P14).
- **Read live:** the entry file is read from storage on every load: replacing, renaming or deleting it takes effect
  on the next load without republishing (§6.5).
- **A published app stays served:** disabling or deleting the app definition does not stop it; there is no
  unpublish. Only removing `app.view` or app access stops users (§6.5).
- **Opening an app** needs `app.resolve` and app access (`app.access`, evaluated without a tenant: a tenant-only
  assignment does not count) for the app resolve, and `app.view` and app access for the entry page; an
  unresolvable shell data source gives 403 `APP_ACCESS_DENIED` (§3.7). An app slug over 100 characters never opens
  (§3.7, P16).

## Values baked at build

The API base, the app slug and the two tenants are baked into the bundle at build, and the build and `verify` check
them (P1, P2, P3). Their sources, checks, the tenant scopes, the header tenant's warning and when each is asked are in `baked-values.md` (D-32).

## Portal bridge

The four message types (§6.3):

| Type | Direction | Fields |
|---|---|---|
| `PIVOTLY_APP_READY` | app → Portal | `type` |
| `PIVOTLY_APP_CONFIG` | Portal → app | `appSlug`, `authToken` (key always present, may be `undefined`), `offline` |
| `PIVOTLY_REFRESH_AUTH_TOKEN` | app → Portal | `type` |
| `PIVOTLY_AUTH_TOKEN_UPDATED` | Portal → app | `token` (not `authToken`; may be `undefined`), `offline` |

- **Triggers and order:** the Portal answers each READY with one CONFIG and each REFRESH with one UPDATED, never
  unprompted; replies to repeated requests may arrive out of order; no rate limit (§3.5, §6.3). The Portal may
  first renew its session silently; a renewal through a hidden sign-in frame is limited to 10 s (§6.3).
- **Refresh semantics:** the current token unchanged while it is unexpired with more than 60 s left; otherwise a silent renewal and the new token; `undefined` whenever no usable token can be had: no sign-in session, a failed renewal, a renewed token with 60 s or less left, or an interactive sign-in, which moves the whole tab to the sign-in page (§3.5). So after
  a 401 the same token can come back. The Portal never pushes a token (§3.5).
- **`offline`:** `navigator.onLine === false` in the Portal at sending time, independent of the token (§3.5).
- **Origins:** Portal messages come from `window.parent` with `event.origin` equal to the app's own
  `location.origin`; the Portal does not check who sends it a message (§3.5).

The app's rules:

- Handle a message only if `event.source === window.parent` and `event.origin` equals the origin fixed at start-up
  (`location.origin`); never take the origin from a message; register the listener before sending
  `PIVOTLY_APP_READY` (P4).
- `src/pivotly/bridge.js` owns the token, in memory only (P5).
- Handshake timeout 15 s, above the Portal's silent renewal of up to 10 s (P5 · §3.5, §6.3); a later answer is
  still accepted and the shell resolves the app again, without a reload (P5).
- "Not signed in" and "Failed to load app" offer Retry: without a token `reconnect()` sends READY again; with one,
  the shell resolves the app again (P5).
- Concurrent 401s share one refresh with a 15 s timeout; retry once; a second 401 is final. `USER_NOT_IN_IAM` (in
  `meta.code`, §3.3): no refresh, no retry, a request-access state. A missing or `undefined` token means signed out
  at once; `offline` only shows an indicator (P5).

**Bridge status** (`status()`, with `onStatusChange`, P5): `connecting` until the first answer or the timeout;
`connected` with a token; `offline` with a token while the Portal reports `offline`; `dev` under the Vite dev
server; `no-shell` in three cases: preview mode outside dev (sample data), no answer within the timeout, or no
token (signed out, or a refresh that timed out or brought none). The last two show "Not signed in" with Retry.
There is no `signed-out` status.

**`PivotlyError`** keeps `status`, `body` and `code` (`error_code`, else `meta.code`). Its `kind` (P5):

| `kind` | When |
|---|---|
| `http` | a non-2xx response, or an envelope with `error: true` |
| `config` | a baked value is invalid or the Portal's `appSlug` differs; nothing is sent |
| `signed-out` | no token, or the refresh brought none |
| `not-in-iam` | 401 `USER_NOT_IN_IAM` |
| `unauthorized` | a 401 again after the retry |
| `preview` | `request` or `fetchRaw` called in preview mode; the helpers answer with sample data instead |

## Request rules

- **URL:** the baked base + the versioned path (`/v3/...`); the base never contains the version; paths are
  case-sensitive and a trailing slash is significant (§2.1, P1).
- **Headers** (§3.1):
  - `Authorization: Bearer <JWT>` on every call (§3.1, §3.2).
  - `X-App-Slug: <app_slug>` on every call: selects which app's role assignments count; a wrong one is not an
    error but a different permission answer (§3.1, §3.4, P2). `PIVOTLY_APP_CONFIG.appSlug` is only compared with
    the baked slug: a mismatch is a `config` error (P2).
  - `X-Tenant-Id`: with `X-App-Slug` it limits role claims to the assignments made for that tenant and this app
    plus platform roles, so app roles assigned without a tenant stop counting (§3.4); a non-UUID gives 500 (§3.1).
    When it is baked: `baked-values.md`, "The tenants" (P3).
  - Core-data read and write ignore both headers and take `parameters.app_slug` / `parameters.tenant_id`, which the
    helpers fill (§10.3, §10.4, P2, P3).
- **Body headers:** The bridge sets `Content-Type: application/json` for an object body: pass the object, never a JSON string, which goes as `text/plain` and is read as a string (400 on most endpoints, §3.1, §10.4; 500 on an attachment save, §10.6; ignored by a workflow run, §10.12). `FormData` and `Blob` bodies keep their own type (the browser sets the multipart boundary). `Accept: application/json` is sent unless the call sets its own (`downloadAttachment` sends `*/*`).
- **CORS** (§3.6): the Portal's origin must be on the allow-list (exact match); no response header is exposed
  (`Retry-After`, `Content-Disposition` are unreadable); `Authorization, Content-Type, X-Render-Secret, X-Tenant-Id, X-App-Slug, X-Client-Id, X-Client-Secret` are allowed; any other custom request header fails the preflight (`Accept`, which the bridge sets, is CORS-safelisted).
- **Verbs** (P5): `get(path, query, opts)`, `post(path, body, opts)`, `put(path, body, opts)`,
  `patch(path, body, opts)` and `del(path, opts)` over `request(path, {method, query, body, headers, raw,
  signal})`; `fetchRaw(path, init, query)` resolves to the `Response`, as `request` does with `raw: true`; for a
  failed one: `responseError(res)` is async: `throw await responseError(res)` gives the same `PivotlyError` (status, body, code).
  Thrown without `await` it is a Promise with none of them, so `onError` sees no status and the shell's no-retry
  rule for a 4xx (`src/main.jsx`) no longer applies (P5). `seg(value)` encodes one path segment. Default
  credentials mode (P5).
- **Envelopes** (§4): `{data, meta, status, error, message}` (plus `error_code`, `details` on errors). Exceptions
  (§4, §4.3): §10.9 answers HTTP 202 with envelope `status` 200; §10.12 answers HTTP 200 for queued, timed-out,
  finished and schedule-armed runs (envelope `status` 202, or the status a declared response names) and for its
  refusals, which carry `error: true` with envelope `status` 422 or 429 (thrown as `http` errors with `status`
  200); its other failures keep their HTTP status; prompt replies (§10.1, §10.2), the route 404 and the other §4.3
  bodies are not envelopes; app and page resolve answer in `{result, message, error_code, error_message,
  error_detail, meta, data}`, with no `status` or `error` (`app.md` §10.1, `app-page.md` §10.1).
- **401s:** `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation
  failed` (§3.2): refresh and retry once; `USER_NOT_IN_IAM` (§3.3): a request-access state (P5).
- **403 has two shapes:** a missing claim is a bare `{"error":"…"}` (§3.4, §4.3): the user lacks a claim in this
  app's context; a platform refusal is an envelope with `error_code`, for example `FORBIDDEN`, `PERMISSION_DENIED`
  or `TENANT_MISMATCH` (§4.2, §4.4).

## Endpoints

The index of every call, the async starts and what an app must not call are in `endpoints.md`: read it when
writing or reviewing an API call. Each capability has its helper under `src/pivotly/api/` (P6), and no §13 endpoint
is called except rows 7–9 (P7).

## Frame limits

- `sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads
  allow-popups-to-escape-sandbox"`: `alert`, `confirm`, `prompt` and `print` are blocked; use in-app dialogs
  (`components/ConfirmDialog.jsx`); no top navigation (§6.4, P9).
- Storage is the Portal's (same origin), shared with its sign-in session: never `localStorage.clear()` /
  `sessionStorage.clear()`; every key starts with `pivotly.app.<app_slug>.` (`src/pivotly/storage.js`) (§6.4, P12).
- Routing is in-memory or hash only; no path-based `pushState` / `replaceState` (§2.3, P13).
- No run-time base source: no query parameter, storage key, injected `apiBaseUrl`, `ancestorOrigins` or referrer,
  and no localhost fallback (P10).

## Dev and preview mode

- Preview mode has three triggers: dev mode (`import.meta.env.DEV`), no injected runtime config, or
  `window.__PIVOTLY_PREVIEW__ === true` (`isPreview()` in `bridge.js`). Both modes serve sample data from
  `src/pivotly/preview.js` and make no API calls (P11).
- A live app whose runtime config was not injected (no lowercase `</head>`, or the first one inside an HTML comment
  or a `<template>`, §6.2) runs in preview mode: sample data, a "Preview · sample data" badge, no error (P11).
- A first `</head>` inside a script cuts that script short: a SyntaxError, the rest shown as raw text, and no start
  when it is the app's bundle (§6.2); `verify` parses every inline script after a simulated injection (P11, P15).
- Never a token in a URL, storage or env (P11).

## What `verify` enforces

`npm run verify` fails unless (P15):

- [ ] `dist/` holds only `index.html`, with no external or relative references.
- [ ] `index.html` has no UTF-8 BOM and no NUL byte, is at least 5 KB and at most 52,428,800 bytes (above 5,242,880
  a warning names the manual upload path).
- [ ] Exactly one each of `<!doctype html>`, `<html>`, `<head>`, `</head>` (lowercase), `<body>`, `</body>`,
  `</html>`; the first `</head>` after `<head>` with no `<body>` before it; a `<div id="root">` and an inline
  script; every inline script still parses after a simulated config injection.
- [ ] No document tokens in `src/` (print and export documents use DOM APIs); `<meta charset="utf-8">` near the top.
- [ ] No literal `import.meta.env` and no unreplaced build placeholder (`%VITE_…%`, `__vite__`) in the bundle.
- [ ] The base baked, version-free and in the bundle; the slug baked and found; each tenant valid if set, the data
  tenant in the bundle, the two the same UUID when both are set, a tenant baked when `surface.json` lists
  `multi_tenant_domains`; no localhost (P1, P2, P3).
- [ ] No `VITE_DEV_ACCESS_TOKEN`, `PIVOTLY_DEV_TOKEN`, `dev_token` or JWT-shaped string.
- [ ] `src/pivotly/surface.json` present and valid JSON.
- [ ] In `src/`: no modal-dialog calls, history routing, storage clearing or unprefixed storage, direct `fetch`,
  run-time base sources, or reading `__PIVOTLY_RUNTIME_CONFIG__` outside `bridge.js`; request paths start with
  `/v3/`.
- [ ] `src/pivotly/bridge.js` present, with the sender check, `X-App-Slug` and `USER_NOT_IN_IAM` handling.
- [ ] The data-layer and UI checks (`frontend.md`, "Baking and `verify`").
- [ ] `src/pages/index.js` present, every page file in `src/pages/` registered as a literal key of `PAGES` (a
  spread, a computed key or a later write fails).
- [ ] `src/pivotly/pageFields.json` present and a JSON object, with an entry (fields, each named once, and a
  `searchField` among them when set) for every `surface.json` page `GenericPage` renders that writes a domain.
- [ ] The render walk passes (required with `VERIFY_REQUIRE_BROWSER=1`; skipped without a browser, which is not a
  pass).
