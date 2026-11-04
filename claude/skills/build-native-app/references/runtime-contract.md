# Runtime contract

## Scope

The browser-side contract of a generated app: how the Portal serves it, what is baked into it, how it talks
to the Portal page, how it sends requests and reads answers, and what the frame allows. Endpoint detail stays
in the scaffold helpers (`src/pivotly/api/`, P6) and `endpoints.md`. The shipped `src/pivotly/bridge.js`,
`PivotlyProvider.jsx` and `api/` helpers implement this contract (P5, P6); page code relies on them and never
re-implements them. Read it for LLD-2 and LLD-3, for scaffold work and when `verify` fails (P15).

## How the app is served

1. **Resolution first** (§2.2): the Portal opens the app at `/applications/<app_slug>`, resolves the
   published app and, on a failure, shows its own message without fetching the entry page (what each answer
   means: `troubleshooting.md`, "The app doesn't open — resolution step").
2. **Entry page lookup** (§2.2): the Portal fetches `GET /v3/native-apps/<app_slug>/app` with the token and
   `X-App-Slug`, never `X-Tenant-Id`. The route looks for a file named exactly the published
   `runtime_package.entry_file` (case-sensitive, untrimmed) directly inside the folder whose UUID is the
   published `runtime_package.path`. So `path` is the `v<N>/` folder's UUID, never a folder path, and
   `entry_file` is `index.html`, never renamed (P14); a `path` that is not a UUID gives 500 (check 4a). How the
   storage location and folders are chosen is in `folders.md` (D-32).
3. **Injected config** (§6.1): one inline script,
   `window.__PIVOTLY_RUNTIME_CONFIG__={"apiBaseUrl":"/api/v3","appSlug":"<app_slug>"}`, goes immediately
   before the **first** exact lowercase `</head>`. No such marker (only `</HEAD>`, or none): nothing is
   inserted and the global stays undefined. Several: the first wins, wherever it is (a script, a comment).
   Only `bridge.js` reads the global (P15); what a misplaced marker does is in "Dev and preview mode" below.
4. **A `blob:` frame with the Portal's origin** (§2.3, §6.3): the Portal page wraps the HTML in a `blob:` URL
   it creates, and the frame is sandboxed with `allow-same-origin`, so the document has the Portal's origin
   and shares its storage; none of the entry route's response headers apply, and no Content-Security-Policy
   restricts it.
5. **Relative URLs don't resolve** (§2.3): nothing resolves against a `blob:` URL except a fragment, so every
   request URL is absolute and every resource is inline. The injected `apiBaseUrl` is the fixed path
   `/api/v3`, relative and deployment-blind: never used (P1, P10).
6. **Assets aren't servable** (§2.2, §14, "Single-file apps"): the asset route reads `path` as a storage
   prefix, not a folder id, and needs a bearer token no `<script src>` sends. The build is one self-contained
   `index.html` with scripts, styles, fonts and images inline or as `data:` URLs (P14).
7. **Entry file read live** (§2.2, P14): looked up on every load and sent `no-store`; only the Portal's
   stored copy, used when the API does not answer within 6 s, differs (§3.7). So a new file always goes into
   a new `v<N>/`; a file replaced in place changes the live app at once.
8. **A published app stays served** (§2.2): disabling or deleting the app item does not deactivate its active
   published record; it stays servable and resolvable for callers who hold the permissions.
9. **Permissions to open an app** (§2.2, §3.3, F18): `app.resolve` for the Portal's resolution
   (`app.md` §10.1); `app.view` on the entry route, evaluated in the `X-App-Slug` context (check 2); and
   `app.access` for the path's app, checked with the user only, never with a tenant (check 6). Since the
   Portal sends no tenant, each must be granted for the app or platform-wide, not only through a tenant
   assignment.
10. **Slugs** (P16): app and page slugs match `^[a-z][a-z0-9_-]{0,99}$`. A path parameter over 100
    characters is not matched (route 404, §2.1), so a longer app slug never opens (A-22).

Nothing else is injected. The Portal's messages carry only `appSlug`, the token, `offline` and `offlinePageStatus`: no message carries a tenant or the user (the tenant is baked, P3; the user comes from `/v3/me`, P8).
§6.2's message table and §3.6 list no other field (D-97).

## Values baked at build

The API base (`VITE_PIVOTLY_API_BASE`), the app slug (`VITE_PIVOTLY_APP_SLUG`) and the tenant
(`VITE_PIVOTLY_DATA_TENANT_ID`) are baked into the bundle at build time and checked by the build
(`vite.config.js`) and by `verify`; nothing reads them at run time from anywhere else (P1, P2, P3). A build
that skipped `verify` shows "App configuration error" naming the problem (`src/pivotly/config.js`, P1).
Their sources, checks, the tenant, the calls that carry it and when each is asked are in `baked-values.md` (D-32, D-85).

## Portal bridge

The five messages (§6.2, §3.5); each is a plain object with `type`:

| Direction | `type` | Fields | Sent |
|---|---|---|---|
| app → Portal | `PIVOTLY_APP_READY` | `type` only (others ignored) | by the app at start, and again on Retry |
| app → Portal | `PIVOTLY_REFRESH_AUTH_TOKEN` | `type` only | by the app on a 401 |
| Portal → app | `PIVOTLY_APP_CONFIG` | `appSlug`; `authToken` (key present, value may be `undefined`); `offline`; `offlinePageStatus` | only in reply to each READY |
| Portal → app | `PIVOTLY_AUTH_TOKEN_UPDATED` | `token` (not `authToken`; may be `undefined`); `offline` | only in reply to each REFRESH |
| Portal → app | `PIVOTLY_OFFLINE_PAGE_STATUS` | `status` | when the Portal's offline-save status changes; not repeated on READY |

- **Triggers and order:** nothing reaches the app until it posts READY; the Portal never sends a config or a
  token unprompted, has no rate limit and answers every request message (§3.5 items 1–3, 7).
- **Refresh semantics** (both replies get their token the same way): the current token unchanged while it has more than 60 s left; otherwise a silent renewal and the new token; `undefined` when the silent renewal fails, or when a sign-in page was opened in the last 10 s; a renewal that needs the user sends the whole Portal page to sign-in, which unloads the app; a reply always arrives, its token `undefined` when there is none (§3.5). A refresh can therefore return the token the API just refused (§14, "Token handling").
- **`offline`:** `true` exactly when the browser reports no network as the reply is sent, independent of the
  token (§3.5 item 8).
- **`offlinePageStatus`:** `off`, `saving`, `saved`, `failed`, `unavailable` or `null` (§6.2), in
  `PIVOTLY_APP_CONFIG` and `PIVOTLY_OFFLINE_PAGE_STATUS`; the bridge exposes it read-only through
  `offlinePageStatus()` (F44).
- **Origins:** the Portal posts with `targetOrigin` set to its own origin, which is the app document's origin;
  its messages arrive with `event.source === window.parent` and `event.origin` equal to the app's
  `window.location.origin`. The Portal checks neither on what it receives (§3.5 item 9).

The app's rules (all in `bridge.js` and `PivotlyProvider.jsx`):

1. Handle a message only if `event.source === window.parent` and `event.origin` equals the origin fixed at
   start-up (`location.origin`); never take the origin from a message (P4).
2. Register the listener before sending `PIVOTLY_APP_READY` (P4).
3. The token lives in `bridge.js`, in memory only: never stored, logged or put in a URL (P5, P11).
4. Handshake timeout 15 s, this app's own limit: the Portal never times out and always replies. A later
   answer is still accepted, and the shell then resolves the app again, so the app recovers without a reload
   (P5 · §3.5, §14, "Token handling").
5. Retry on "Not signed in" or "Failed to load app": without a token, `reconnect()` sends READY again; with a
   token, the shell resolves the app again (P5).
6. Concurrent 401s share one refresh with a 15 s timeout; the request is retried once; a second 401 is final
   (P5).
7. 401 with `meta.code` `USER_NOT_IN_IAM`: no refresh, no retry; the app shows "Access not set up" (P5, §3.2).
8. A missing or `undefined` token means signed out at once; `offline` only shows an indicator (P5).
9. `appSlug` from the Portal is only compared with the baked slug; a mismatch is a configuration error and
   nothing is sent (P2).

Bridge status (`status()`, with `onStatusChange`, P5):

| Status | When |
|---|---|
| `connecting` | until the first answer or the timeout |
| `connected` | a token, the Portal not reporting `offline` |
| `offline` | a token while the Portal reports `offline` |
| `dev` | under the Vite dev server |
| `no-shell` | preview mode outside dev (the app shows sample data); no answer within the timeout; or no token (signed out, or a refresh that timed out or brought none) |

The last two `no-shell` cases show "Not signed in" with Retry. There is no `signed-out` status (P5).
`offlinePageStatus()` reads the Portal's offline-save status of the app (`off`, `saving`, `saved`, `failed`,
`unavailable` or null, §6.2) and changes nothing else (F44).

`PivotlyError` keeps `status`, `body` and `code` (`error_code`, else `meta.code`, `details.reasonCode` or
`meta.reason`). A 2xx answer whose envelope has `error: true` takes the envelope's `status` (§10.13 answers its
refusals with HTTP 200, §14, "Status codes"). Its `kind` (P5, D-97):

| `kind` | Meaning |
|---|---|
| `http` | a non-2xx response, or an envelope with `error: true` |
| `config` | a baked value is invalid or the Portal's `appSlug` differs, or a helper is called with arguments that do not fit, such as `resourceId` without `requiredLevel` in `permissions.js`; nothing is sent |
| `signed-out` | no token, or the refresh brought none |
| `not-in-iam` | 401 `USER_NOT_IN_IAM` |
| `unauthorized` | a 401 again after the retry |
| `preview` | `request` or `fetchRaw` called in preview mode; the helpers answer with sample data instead |
| `not-recorded` | from `reports.js`: a run answered with an `executionId` of `""`, so it cannot be polled (§10.17) |
| `no-file` | from `reports.js`: a finished run with no `downloadUrl` |

## Request rules

**URL** = API base + versioned path (§2.1): the base is scheme + host + any deployment prefix + base path
(`/api` by default), never a version, for example `https://<host>/<prefix>/api`; every path starts with
`/v3/` (P1, P15). Paths are case-sensitive; a trailing slash is accepted only by `GET /v3/me`,
`POST /v3/core-data-read` and `POST /v3/core-data-write`; a path parameter over 100 characters is an unknown
route (404). Encode each path segment with `seg(value)`.

**Headers** (§3, §3.1–§3.5):

| Header | Sent | What it does |
|---|---|---|
| `Authorization: Bearer <JWT>` | always, by the bridge (§3.5 is its only source) | checked first, even on unknown paths; scopes are not checked, the platform's permissions decide (§3.1) |
| `X-App-Slug` | always, the baked slug (P2) | selects which role assignments count: the app's own roles apply only when it names the app; compared exactly, any value accepted, a wrong one silently drops the app roles (§3.3) |
| `X-Tenant-Id` | only through `tenantHeaders()` in `src/pivotly/config.js` (P3) | sent only on process-engine calls on a multi-tenant domain, on report calls (run, status, download) and on a `withTenant` permission check; with it, an app role assigned without a tenant (the usual case) and any app or tenant role received through a group stop counting (platform roles count however they are received), while roles assigned for that tenant and permissions given directly to the user or their groups count (§3.3, §3.4). When it is baked: `baked-values.md`, "The tenant" |
| `Content-Type`, `Accept` | by the bridge, as below | how the body is read, and the answer asked for (§3, §4.4) |

Core-data read and write ignore `X-App-Slug` and `X-Tenant-Id` and take `parameters.app_slug` /
`parameters.tenant_id`, which `records.js` fills (§10.3, §10.4, P2, P3). An `X-Tenant-Id` that is not a UUID,
or is sent twice, answers 500 on every endpoint with a permission check (§3.4).

The bridge sets `Content-Type: application/json` for an object body: pass the object, never a JSON string, which goes as `text/plain` and is read as a string (400 on most endpoints, §4.4, §10.21; 500 on an attachment save, §10.7; ignored by a workflow run, §10.13). `FormData` and `Blob` bodies keep their own type (the browser sets the multipart boundary). `Accept: application/json` is sent unless the call sets its own (`downloadAttachment` sends `*/*`).

**CORS** (§3.8):
- The request's `Origin` must match the deployment's allow-list exactly; the list is a platform setting (an
  administrator's matter), refreshed at most every 5 minutes. Methods: `GET`, `POST`, `PUT`, `DELETE`,
  `PATCH`, `OPTIONS`.
- `Authorization, Content-Type, X-Render-Secret, X-Tenant-Id, X-App-Slug, X-Client-Id, X-Client-Secret` are allowed; any other custom request header fails the preflight (`Accept`, which the bridge sets, is CORS-safelisted).
- A disallowed origin's preflight answers 403 `Origin not allowed for CORS` (text/plain); a real request from
  it is still processed, only hidden from the script: a write may have happened, so never repeat it.
- No response header is exposed: `Content-Disposition` and `Retry-After` are unreadable; a download's name
  comes from the data, not the header (§14, "Files").
- Cookies are not used for authentication (§3.1); the bridge uses the default credentials mode (P5).

**Verbs** (P5): `get(path, query, opts)`, `post(path, body, opts)`, `put(path, body, opts)`,
`patch(path, body, opts)` and `del(path, opts)` over `request(path, {method, query, body, headers, raw,
signal})`; `fetchRaw(path, init, query)` resolves to the `Response`, as `request` does with `raw: true`;
for a failed one, `responseError(res)` is async: `throw await responseError(res)` gives the same `PivotlyError` (status, body, code).
Thrown without `await` it is a Promise with none of them, so `onError` sees no status and the shell's no-retry
rule for a 4xx (`src/main.jsx`) no longer applies (P5). `seg(value)` encodes one path segment.

**Envelopes** (§4): a success is `{data, meta, status, error: false, message?, pagination?}`; an error is
`{data: null, meta, status, error: true, message, details?, error_code?}`, `meta.traceId` when tracing is on
(§4.1, §4.2). A code can sit in `error_code`, `meta.code`, `details` or the `message` itself (§4.5). A 400
validation failure carries `details[]` of `{field, message, code}`, with `message` the single issue's text,
`Schema validation error` for several, or `Schema validation` when the operation checks the body (§4.4);
415 `Unsupported Media Type` and 413 `Request body is too large` have no `details`. Exceptions (§4, §4.3,
§4.1, §14, "Status codes"):

- §10.10 answers HTTP 202 with envelope `status` 200.
- §10.13 answers HTTP 200 for queued, timed-out, finished and schedule-armed runs (envelope `status` 202, or the
  status a declared response names) and for its refusals, which carry `error: true` with envelope `status` 422
  or 429 (the bridge throws them as `http` errors with the envelope's `status`, 422 or 429); its other failures
  keep their HTTP status.
- Prompt replies (§10.1, §10.2), the route 404 (A-22) and the other §4.3 bodies are not envelopes; the route
  404 is `{"message":"Route <METHOD>:<path> not found","error":"Not Found","statusCode":404}`.
- App and page resolve answer in the platform's own envelope `{result, message, error_code, error_message,
  error_detail, meta, data}`, with no `status` or `error` (`app.md` §10.1, `app-page.md` §10.1).

**401s** (§3.9; all enveloped, fixed `message`): `Missing bearer token`, `Invalid token format`,
`Unsecured tokens are not accepted`, `Token validation failed` (a fresh token fixes expiry, not a wrong
audience or issuer), and `Authenticated user was not found in IAM` with `meta.code` `USER_NOT_IN_IAM` (no token
fixes it: the user record must be created, §3.2). The bridge refreshes once on any other 401 (P5).

**403 has two shapes:** a missing claim is a bare `{"error":"…"}` (`Authorization failed. You don't have
access to perform this action.`, §3.3, §4.3), naming no permission; a refusal from inside the platform is an
envelope with its own message, some with an `error_code`: the §11.1 rows (`You do not have access to this
folder` on a file download, `EVENT_SUPPRESS_DENIED` on a record write, the script runner's message; §11.1,
§4.2, §4.5). Also from the sign-in and permission layers (§3.9): 500 `Failed to check authorization via …`
(the permission could not be evaluated) and 500 `Failed to fetch user by external subjects` / `Failed to fetch
user by email`.

## Endpoints

The index of every call an app may make, with its permission and helper, the async starts and how to follow
them, and what an app must not call are in `endpoints.md`; read it when writing or reviewing an API call
(P6, P7).

## Frame limits

The frame's sandbox is `allow-scripts allow-same-origin allow-forms allow-popups allow-downloads
allow-popups-to-escape-sandbox` (§6.3):

| In the frame | Consequence for the app |
|---|---|
| `alert`, `confirm`, `prompt`, `print`, `beforeunload` blocked (return at once) | in-app dialogs only (`components/ConfirmDialog.jsx`, P9) |
| form submission allowed | a form never submits the document: one without a target navigates the frame away and unloads the app (P9) |
| popups and `target="_blank"` allowed, not sandboxed | open other pages in a new tab |
| top-level navigation blocked | `target="_top"` or a `top.location` change does nothing |
| downloads allowed | save a file by fetching it through the bridge, then a `blob:` URL (P9) |
| cookies, local and session storage, IndexedDB, Cache API: the Portal origin's own, shared with the Portal and every native app (§2.3, §14, "Shared origin") | only prefixed keys and `appDbName` databases, as the storage rule says (P12) |

- **Shared storage** (P12, F44): never `localStorage.clear()` / `sessionStorage.clear()`; every key starts
  with `pivotly.app.<app_slug>.` (`src/pivotly/storage.js`); every IndexedDB database the app opens or deletes
  is named with `appDbName()`; no service worker, no Cache API, no listing of IndexedDB databases, never a
  stored token. Local storage is cleared at sign-out; IndexedDB survives it and a Portal update; an app's own
  Cache API caches are deleted when a new Portal worker activates (§6.3, §3.7).
- **Routing** (P13): in-memory or hash routing only; no path-based `pushState` / `replaceState`, no
  browser-history router, since nothing resolves against a `blob:` URL except a fragment (§2.3).
- **No run-time base source** (P10): no query parameter, storage key, injected `apiBaseUrl`, `ancestorOrigins` or referrer, and no localhost fallback. The baked base is the only one.

## Dev and preview mode

Three triggers make the app run on sample data (P11; `isPreview()` in `bridge.js`):

1. dev mode, `import.meta.env.DEV` (the Vite dev server; status `dev`);
2. no injected runtime config (`window.__PIVOTLY_RUNTIME_CONFIG__` undefined; status `no-shell`);
3. `window.__PIVOTLY_PREVIEW__ === true`.

In both modes the helpers answer from `src/pivotly/preview.js` and make no API calls; `request` and
`fetchRaw` throw a `preview` error; no configuration problem is reported, so the dev server runs without the
baked values, while the build still refuses invalid ones (P11, P5). The layout shows a "Preview · sample
data" badge (P11).

- **A live app whose runtime config was not injected** (no lowercase `</head>`, or the first one inside an
  HTML comment or a `<template>`, §6.1) runs in preview mode: sample data, the badge, no error (P11).
- **A live app whose first `</head>` is inside a script** (for example a full HTML document kept in a
  string): the inserted config cuts that script short: a SyntaxError, the rest shown as raw text, and no start
  when it is the app's bundle (§6.1, P11). `verify` parses every inline script after a simulated injection
  (P15).
- Never a token in a URL, storage or env: `verify` fails on `VITE_DEV_ACCESS_TOKEN`, `PIVOTLY_DEV_TOKEN`,
  `dev_token` or a JWT-shaped string (P11).

## What `verify` enforces

`npm run verify` runs `vite build`, which refuses missing or invalid baked values (`vite.config.js`), then
`scripts/verify.mjs` on the build, with the command `frontend.md`, "Baking and `verify`" gives; any failure
exits non-zero and blocks the upload (P15, F15):

- [ ] `dist/` holds only `index.html`, with no external or relative references.
- [ ] `index.html`: no UTF-8 BOM, no NUL byte; at least 5 KB (smaller is taken as truncated) and at most
      52,428,800 bytes (larger fails: the skill does not upload it, F16, D-97), with no warning below that,
      since Step 8 decides the upload path (F16, D-75).
- [ ] Exactly one each of `<!doctype html>`, `<html>`, `<head>`, `</head>` (lowercase), `<body>`, `</body>`,
      `</html>`; the first `</head>` after `<head>`, no `<body>` before it.
- [ ] A `<div id="root">` and an inline script; every inline script still parses after a simulated config
      injection; `<meta charset="utf-8">` near the top.
- [ ] No document tokens (`<head>`, `</head>`, `<!doctype html>`, …) in `src/` (print and export documents
      are built with DOM APIs).
- [ ] No literal `import.meta.env` and no unreplaced build placeholder (`%VITE_…%`, `__vite__`) in the bundle.
- [ ] Base baked, version-free and found in the bundle; slug baked and found; the data tenant valid if set and
      found in the bundle; the retired `VITE_PIVOTLY_TENANT_ID` not set; a tenant baked when `surface.json`
      lists `multi_tenant_domains` (and none when it lists none, P3); no localhost; no dev-token names or
      JWT-shaped strings.
- [ ] `src/pivotly/surface.json` present and valid JSON.
- [ ] In `src/`: no modal-dialog calls, history routing, storage clearing or unprefixed storage, IndexedDB
      database not named with `appDbName()`, database listing, service worker or Cache API (F44), direct
      `fetch`, run-time base sources, or reading `__PIVOTLY_RUNTIME_CONFIG__` outside `bridge.js`; request
      paths start with `/v3/`; outside `src/pivotly/`, no `X-Tenant-Id`, `tenantHeaders()` or `tenant_id`
      (only the helpers send the tenant, P3).
- [ ] `src/pivotly/bridge.js` present, with the sender check, `X-App-Slug` and `USER_NOT_IN_IAM` handling.
- [ ] The data-layer and UI checks: no context store that reads domains, no `all: true` read, no page reads in
      `App.jsx` or `src/shell/`; no private UI kit shadowing Mantine primitives (F15, F20).
- [ ] `src/pages/index.js` present, every page file in `src/pages/` registered in it as a literal key of
      `PAGES` (a spread, a computed key or a later write fails, F20).
- [ ] `src/pivotly/pageFields.json` present and a JSON object, with an entry (fields, each named once, and a
      `searchField` among them when set) for every `surface.json` page that `GenericPage` renders and that
      writes a domain (F15, D-49).
- [ ] The layout contract: `src/shell/Shell.jsx` exporting `Shell` and using `pages`, `navigate`, `children`,
      `connection` and `preview`; `App.jsx` rendering `<Shell>` around `<div data-pivotly-page>`; a valid
      `shell.json`; `surface.json` `shell.reads` declaring every shell hook read (F29, D-53, D-54).
- [ ] Reports: a `srcDoc` frame has `sandbox=""`; every report slug the code runs is declared in a page's
      reads (F30). Pages opened by `navigate`, `detailPage` or `formPage` are app pages (F31); no direct
      `resolvePicklist` in page code (F36); fonts, icons and the app's CSS as designed (F35); kept ported files
      listed in `ported.json` with their hash and waivers (F43).
- [ ] A warning only, not blocking: a plain `<TextInput>` whose label names a field `pageFields.json` types
      as a date, time, number or amount, or reads like one, should be a `TypedInput` (D-74).
- [ ] Then the render walk: every page, detail page and dialog renders with no runtime error or raw markup,
      on screen and uncovered at the default width and at 375 px, and the design's values match
      `design.json` (F34); required with `VERIFY_REQUIRE_BROWSER=1`; skipped without a browser, which is not
      a pass (F15).
