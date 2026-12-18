# Runtime contract

## Scope

The browser-side contract of a generated app: how the Portal serves and frames it, what reaches it by message, how it calls the API, what the frame forbids and what `verify` enforces (P1–P16). Endpoint detail stays in the scaffold helpers (`src/pivotly/api/`, P6) and in `endpoints.md`. Read this file when writing LLD-2 and LLD-3, when changing the scaffold, and when `verify` fails.

## How the app is served

| Step | What happens | Source |
|---|---|---|
| Portal route | The app runs at `<Portal base path>/applications/<app_slug>`, which needs a Portal sign-in. The Portal first resolves the app (`GET /v3/native-apps/<app_slug>/resolve`) and shows its own message when that fails; then it fetches the entry route `GET /v3/native-apps/<app_slug>/app` once, with its token, `Accept: text/html` and `X-App-Slug`, and no `X-Tenant-Id` (a 401 gets one forced renewal and one repeat). | §2.3, §6.4 |
| Entry page lookup | The entry route reads only the published record: an active published app with this exact slug (case-sensitive; a slug over 100 characters matches no route, so such an app never opens, P16, A-22), then a live item whose parent is the folder id in `runtime_package.path` and whose name equals `runtime_package.entry_file` exactly (case-sensitive, untrimmed). `path` is the `v<N>/` folder's UUID and `entry_file` is `index.html`, never renamed (P14). A `path` that is not a UUID answers 500; no matching item answers 404 `Entry file not found`; an item with no stored content answers 409. | §2.2 steps 4–6, P14 |
| Injection | The served text is the file decoded as UTF-8 with one script inserted: `<script>window.__PIVOTLY_RUNTIME_CONFIG__={"apiBaseUrl":"/api/v3","appSlug":"<app_slug>"};</script>`. It goes immediately before the **first** exact lowercase `</head>`, wherever that text sits (inside a comment, a `<template>` or a script string too). No lowercase `</head>` (`</HEAD>` included): nothing is inserted and the global is undefined. Several: only the first gets it. `apiBaseUrl` is always the literal `/api/v3` and is never used (P1, P10). | §6.1 |
| The frame | The Portal wraps the text in a `blob:` URL of type `text/html` and shows it in an iframe with the sandbox tokens `allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-popups-to-escape-sandbox`. The document's origin is the Portal page's origin; its address is `blob:<Portal origin>/<random id>`. | §6.3 |
| Relative URLs don't resolve | Paths relative to the page (`assets/app.js`, `/api/v3/me`) cannot be resolved against its `blob:` document URL (§6.3, §6.5). Every API call is an absolute URL on the baked base, and is cross-origin whenever the Portal and the API hosts differ (§3.5). | §6.3, §6.1, §6.5, P13 |
| Assets aren't servable | The asset route never finds a file of a published package, and an element URL (`<script src>`, `<img src>`) cannot carry the bearer token. So the build is one self-contained `index.html`: scripts, styles, images and fonts inlined. | §2.2, §6.5, P14 |
| Entry file read live | The file's bytes are read from the file store on every request and sent `Cache-Control: no-store`. Replacing it under the same name changes what users load at once, without publishing; deleting it fails the app with 404 `Entry file not found`. Only the Portal's stored copy, used when the API does not answer within 6 seconds, differs (§3.7). So a new file always goes into a new `v<N>/` folder. | §2.2, §6.5, P14 |
| A disabled app keeps being served | Publishing records the folder id and the file name, not the file. Disabling the app, or saving it in any other way, leaves its publication as it is, so the page keeps being served; there is no unpublish. Permanently deleting the app removes its publication, so the page answers 404 (the Portal's resolve answers 404 first). | §2.2, §2.3 |

Permissions needed to open an app, each by its code:

| Code | Checked by | Context |
|---|---|---|
| `app.access` | opens the app alone (§2.2): the Portal's resolve (403 `APP_ACCESS_DENIED`, `app.md` §10.2), the entry route's step 3 for a caller without `app.view`, and its step 7 (§2.2) | the path's app and **no tenant**: only that app's app roles assigned without a tenant, or platform roles assigned without context, grant it; a grant received only through a tenant-scoped assignment never satisfies it (§2.2). Step 6 also answers `APP_ACCESS_DENIED` when a data source the app declares (`runtime_services.data`) cannot be resolved, or when the decision itself fails (§2.2) |
| `app.view` | never granted (D-252): it would only pass the entry route's step 3 another way (the entry route then still checks `app.access` at step 7; the assets route doesn't, §2.2), so F40 grants only `app.access` | the app named by `X-App-Slug`, else the path's (§2.2) |

No `app.resolve` is checked (§2.2, D-252).

Nothing else is injected. The Portal's messages carry only `appSlug`, the token, `offline` and `offlinePageStatus`: no message carries a tenant or the user (the tenant is baked, P3; the user comes from `/v3/me`, P8).

## Values baked at build

The API base (`VITE_PIVOTLY_API_BASE`, the value LLD-2 records, P1), the app slug (`VITE_PIVOTLY_APP_SLUG`, P2) and, only for an app that uses a multi-tenant domain, the tenant (`VITE_PIVOTLY_DATA_TENANT_ID`, P3) are baked into the bundle at build time, each environment's from its own env file (P17, `baked-values.md`, "Environments"), and are its only source of them; the build (`vite.config.js`, `scripts/envs.mjs`) and `verify` check each one, and a build that skipped `verify` shows "App configuration error" at run time (`src/pivotly/config.js`). In index.html mode nothing is baked (P3). Their sources, checks, the tenant, the calls that carry it and when each is asked are in `baked-values.md` (D-32, D-85).

## Portal bridge

`src/pivotly/bridge.js` is the one module that holds the token, in memory only (P5). The five message types (§6.2, §7):

| Direction | `type` | Fields | Sent when |
|---|---|---|---|
| app → Portal | `PIVOTLY_APP_READY` | none read | at start-up, after the listener is registered; again on Retry without a token (`reconnect()`) |
| Portal → app | `PIVOTLY_APP_CONFIG` | `appSlug`, `authToken` (string or `undefined`), `offline`, `offlinePageStatus` | only in answer to `PIVOTLY_APP_READY`, once per READY; never unprompted |
| app → Portal | `PIVOTLY_REFRESH_AUTH_TOKEN` | none read | on a 401 (one shared refresh) |
| Portal → app | `PIVOTLY_AUTH_TOKEN_UPDATED` | `token` (string or `undefined`), `offline` | only in answer to `PIVOTLY_REFRESH_AUTH_TOKEN`; never pushed, even after a background renewal |
| Portal → app | `PIVOTLY_OFFLINE_PAGE_STATUS` | `status` | unprompted, each time the offline-save status changes, even before READY; a change sent before the app listens is not sent again, but the current value rides in each later `PIVOTLY_APP_CONFIG` |

The token field is `authToken` in `PIVOTLY_APP_CONFIG` and `token` in `PIVOTLY_AUTH_TOKEN_UPDATED`; every listed field is always present, and only the two token fields can be `undefined`; there are no other message types in either direction (§6.2). The offline-save status (`off`, `saving`, `saved`, `failed`, `unavailable`) arrives in `PIVOTLY_APP_CONFIG`'s `offlinePageStatus` and in `PIVOTLY_OFFLINE_PAGE_STATUS`'s `status`; the bridge exposes it read-only through `offlinePageStatus()` and nothing else depends on it (F44).

Refresh semantics (what a token field holds): the current token unchanged while it has more than 60 s left; otherwise a silent renewal and the new token; `undefined` when the renewal fails; when it fails because the user must sign in again, the Portal page also starts an interactive sign-in, at most once every 10 s, a full-page redirect that unloads the app, so its in-memory state is lost; a reply always arrives, its token `undefined` when there is none (§3.6, §6.4). The reply can therefore carry the very token the API just refused; requests that arrive during a renewal share its result, and there is no rate limit (§6.4).

`offline` is `true` when the browser reports no network at the moment the message is built; the browser can report online while the API is unreachable, and `offline` never changes which token is handed over (§3.6). Origins: the Portal posts every message to the frame with the target origin set to its own origin, so the app receives them with `event.origin` equal to the Portal origin and `event.source` equal to `window.parent`; the Portal reads only `type` from the app's messages and checks neither origin nor source (§6.2).

The app's rules for handling them:

1. Handle a message only when `event.source === window.parent` and `event.origin` equals the origin fixed at start-up (the document's own `location.origin`); never take the origin from a message (P4).
2. Register the listener before sending `PIVOTLY_APP_READY` (P4).
3. The handshake timeout is 15 s, this app's own limit, since the Portal never times out and always replies (P5 · §6.2, §6.4). A later answer is still accepted and the shell then resolves the app again, so the app recovers without a reload.
4. "Not signed in" and "Failed to load app" offer Retry: without a token, `reconnect()` sends READY again; with a token, the shell resolves the app again (`src/pivotly/PivotlyProvider.jsx`, P5).
5. Concurrent 401s share one refresh with a 15 s timeout; the request is retried once and a second 401 is final. A 401 whose `meta.code` is `USER_NOT_IN_IAM` gets no refresh and no retry: the app shows a request-access state ("Access not set up") (P5, §3.1, §3.4).
6. A missing or `undefined` token means signed out at once; `offline` only shows an indicator. Default credentials mode; errors keep the HTTP status and body (P5).
7. `PIVOTLY_APP_CONFIG.appSlug` is only compared with the baked slug; a mismatch is a configuration error (P2).

Bridge status (`status()`, with `onStatusChange`, P5):

| Status | When |
|---|---|
| `connecting` | until the first answer or the timeout |
| `connected` | with a token |
| `offline` | with a token while the Portal reports `offline` |
| `dev` | under the Vite dev server |
| `no-shell` | preview mode outside dev (the app shows sample data); no answer within the timeout; or no token (signed out, or a refresh that timed out or brought none). The last two show "Not signed in" with Retry. |

There is no `signed-out` status. `offlinePageStatus()` reads the Portal's offline-save status of the app (`off`, `saving`, `saved`, `failed` or `unavailable`, §6.2; null until the Portal has sent one) and changes nothing else.

`PivotlyError` keeps `status`, `body` and `code` (`error_code`, else `meta.code`, `details.reasonCode` or `meta.reason`). A 2xx answer whose envelope has `error: true` takes the envelope's `status` (§10.17 answers its refusals with HTTP 200, §14.7, "Behaviours a caller must account for"). Its `kind` (P5, D-97):

| `kind` | Meaning |
|---|---|
| `http` | a non-2xx response or an envelope with `error: true` |
| `config` | a baked value is invalid or the Portal's `appSlug` differs, or a helper is called with arguments that do not fit, such as `resourceId` without `requiredLevel` in `permissions.js`; nothing is sent |
| `signed-out` | no token, or the refresh brought none |
| `not-in-iam` | 401 `USER_NOT_IN_IAM` |
| `unauthorized` | a 401 again after the retry |
| `no-answer` | no answer within 30 s to a record read or save, a permission check or `/v3/me`: `code` `NO_ANSWER`, `status` 0, and a save may still have been done (D-390) |
| `preview` | `request` or `fetchRaw` called in preview mode; the helpers answer with sample data instead |
| `not-recorded` | from `reports.js`: a run answered with an `executionId` of `""`, so it cannot be polled |
| `no-file` | from `reports.js`: a finished run with no `downloadUrl` |

The 30 s (`timeLimit()` in `bridge.js`) is this app's own limit (P5, D-390). `coreDataWrite` returns such a save as `{ ok: false, … }` with its own text, that it may already be done. After a save it says only that the outcome is unknown, never that nothing was saved, so a failed create is checked with `wasSaved` as after any lost answer (F20, D-327). Runs, reports, uploads, downloads and a bundle sent as an array have no such limit, since they can take longer.

## Request rules

URL = the baked absolute base (`VITE_PIVOTLY_API_BASE`, no version, no trailing `/`) + the versioned endpoint path, for example `https://<host>/<prefix>/api` + `/v3/me` (§2.1, P1). The deployment sets the host, any prefix and the base path; nothing the app receives at run time states them (§2.1).

| Header | Set by | What it does |
|---|---|---|
| `Authorization: Bearer <token>` | the bridge, every request | required on every endpoint; no endpoint is public and no cookie is read (§3.1) |
| `X-App-Slug` | the bridge, every request, the baked slug (P2) | the permission check's app context: an app's roles count only on requests that send its slug; without it a request is judged on platform permissions alone (§3.3). The codes of the app's services role count only from platform roles, with it or without (F40, D-303) |
| `X-Tenant-Id` | `tenantHeaders()` in `src/pivotly/config.js`, only when a tenant is baked | sent only on process-engine calls on a multi-tenant domain, on report calls (run, status, download) and on a `withTenant` permission check (P3). With it, an app role assigned without a tenant (the usual case) and any app or tenant role received through a user group stop counting (platform roles count however they are received), while that app's app roles and tenant roles assigned for that tenant count (a person holds permissions only through the claims of their roles) (§3.3). A value that is not a UUID fails the permission check with 500 (§3.3, §3.4). When it is baked: `baked-values.md`, "The tenant". |
| `Content-Type`, `Accept` | the bridge (below) | body type and answer type |

Core Data read and write (§10.3, §10.4) ignore both context headers and take `parameters.app_slug` and `parameters.tenant_id` from the body; the helpers fill them (P2, P3; §6.6, §10.4).

The bridge sets `Content-Type: application/json` for an object body: pass the object, never a JSON string, which goes as `text/plain`, a type no endpoint in the reference says it accepts (the reference names `application/json`, and `multipart/form-data` or `application/json` for an attachment save, §3.2, §10.10). `FormData` and `Blob` bodies keep their own type (the browser sets the multipart boundary). `Accept: application/json` is sent unless the call sets its own (`downloadAttachment` sends `*/*`).

CORS (§3.5): the API accepts an origin only by exact match against the deployment's allowed-origin list (re-read at most every 5 minutes); the app's origin is the Portal page's. `Authorization`, `Content-Type`, `X-Tenant-Id` and `X-App-Slug`, plus headers used only by platform services and the headers browsers always allow, are allowed; any other custom request header fails the preflight (`Accept`, which the bridge sets, is CORS-safelisted). No response header is exposed, so only the safelisted ones (`Content-Type`, `Content-Length` and the like) can be read: a file name in `Content-Disposition` cannot. A preflight from an origin not on the list answers 403 `Origin not allowed for CORS`; every app call carries `Authorization`, so the browser sends a preflight first and, when it fails, does not send the call itself.

Verbs (P5): `get(path, query, opts)`, `post(path, body, opts)`, `put(path, body, opts)`, `patch(path, body, opts)` and `del(path, opts)` over `request(path, {method, query, body, headers, raw, signal})`, which resolves to the parsed body. `fetchRaw(path, init, query)` resolves to the `Response`, as `request` does with `raw: true`; for a failed one, `responseError(res)` is async: `throw await responseError(res)` gives the same `PivotlyError` (status, body, code). Thrown without `await` it is a Promise with none of them, so `onError` sees no status and the shell's no-retry rule for a 4xx (`src/main.jsx`) no longer applies (P5). `seg(value)` encodes one path segment.

```js
const res = await fetchRaw(`/v3/attachments/${seg(fileId)}/download`, { headers: { Accept: '*/*' } });
if (!res.ok) {
  throw await responseError(res);
}
```

Envelopes (§4): most answers are `{data, meta, status, error, message?}` (success adds `pagination` where a read pages; an error adds `error_code` and `details` where given). The envelope's `status` usually equals the HTTP status; where they differ the bridge goes by the HTTP status, except for a 2xx answer whose envelope has `error: true` (above). Exceptions (§4, §3.5, §14.7, "Behaviours a caller must account for"):

- §10.14 answers HTTP 202 with envelope `status` 200.
- §10.17 answers HTTP 200 for queued, timed-out, finished and schedule-armed runs (envelope `status` 202, or the status a declared response names) and for its refusals, which carry `error: true` with envelope `status` 422 or 429 (the bridge throws them as `http` errors with the envelope's `status`, 422 or 429); its other failures keep their HTTP status.
- Prompt replies (§10.1, §10.2), the route 404 (§2.2, A-22) and the other non-envelope bodies (§3.5, §10.9, §10.12) are not envelopes.
- App and page resolve answer in the platform's own envelope `{result, message, error_code, error_message, error_detail, meta, data}`, with no `status` or `error` (`app.md` §10.2, `app-page.md` §10.1), except each resolve's authentication failures and its 500 `Internal server error`, which come in the standard envelope (`app.md` §10.2; `app-page.md` §4.2, §10.1).

401s (§3.1, §3.4), all in the standard envelope:

| Message | Means | The bridge |
|---|---|---|
| `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed` (expiry included; the reason is not returned) | the token was refused | one shared refresh, one retry; a second 401 is final (`unauthorized`); no token after the refresh is `signed-out` |
| `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`) | the token is valid but no platform user record matches it; a new token cannot fix it | no refresh, no retry (`not-in-iam`) |

Outside the resolves' own refusals (`APP_ACCESS_DENIED`, `app.md` §10.2; `PAGE_ACCESS_DENIED`, `app-page.md` §10.1), **403** comes in two kinds, both in the standard envelope: a missing claim is 403 `You do not have the <object_type>.<action> permission.` with no `error_code` (§3.4); a refusal from inside the platform is an envelope with its own message, some with an `error_code`: the endpoints' own rows (`You do not have access to this folder` on a file download, §10.9; `EVENT_SUPPRESS_DENIED` on a record write, §10.3, §11; the script runner's message; §4). Not every access refusal is a 403: a record read without data access is 400 with `error_code` `P0001` and message `READ_ACCESS_DENIED` (§10.4, §11). A permission check that itself fails (an `X-Tenant-Id` that is not a UUID, for example) is 500 with a message naming an internal permission routine (§3.4).

## Endpoints

The index of every call the app may make, the async starts (each a new run, never repeated to retry) and what an app must not call are in `endpoints.md` (P6, P7); read it when writing or reviewing an API call.

## Frame limits

| Limit | Consequence for the app | Source |
|---|---|---|
| No `allow-modals` | `alert`, `confirm`, `prompt`, `print` and leave-page dialogs do nothing: confirmations are in-app dialogs (`components/ConfirmDialog.jsx`) | §6.3, P9 |
| `allow-forms` | a submitted form without a target navigates the frame's document away and unloads the app: a form never submits the document | §6.3, P9 |
| `allow-downloads` | a file is saved by fetching it through the bridge, then a `blob:` URL | §6.3, P9 |
| `allow-popups`, `allow-popups-to-escape-sandbox` | `target="_blank"` and `window.open` work, unsandboxed | §6.3 |
| No `allow-top-navigation` | `target="_top"` or a `top.location` change does nothing | §6.3 |
| Shared storage | local storage, session storage, IndexedDB, the Cache API and cookies are the Portal origin's, shared with the Portal (its sign-in included) and every other native app. Never `localStorage.clear()` / `sessionStorage.clear()`; apart from the two exceptions below, every key the app writes starts with this app's prefix `pivotly.app.<app_slug>.` (`src/pivotly/storage.js`); a key outside that prefix, another app's included, is never written or removed, since the Portal's own keys are there, its sign-in and sign-out signals among them (§3.7). The two exceptions: `signOutOfPortal()` in `storage.js` writing `logout-trigger` to `localStorage`, only when the design gate records a Sign out control (it clears the Portal's sign-in in every tab of this browser; it does not end the identity-provider session, so on a shared device the Portal's own Sign out is the one to use), and F44's one-time move in `src/port/migrate.js` removing an old key of the source app, never a Portal key §6.3 names (`persist:root`, a key starting `oidc.`, `login-trigger`, `logout-trigger`, `portal:signed-out`, `oauth-result`, or a key the Portal's pages use for their own display settings) and never another app's. `verify` (`scripts/storage-keys.mjs`) fails any other key written or removed through `localStorage`, `sessionStorage` or an alias of either (a call, a bracket or property assignment or a `delete`, with the key as a literal or a constant of the same file) and any use of `Storage.prototype`; `ported.json` cannot waive it (D-128); every IndexedDB database the app opens or deletes is named with `appDbName()`; no service worker, no Cache API, no listing of IndexedDB databases, never a stored token. Portal sign-out clears local and session storage; a Portal worker update deletes every other Cache API cache | §3.7, §6.3, P12, F44, D-128 |
| Routing | in-memory or hash routing only; no path-based `pushState` / `replaceState` and no browser-history router (the page's document URL is a `blob:` URL, against which paths relative to the page cannot be resolved) | §6.3, §6.1, §6.5, P13 |

No run-time base source: the bundle reads no query parameter, storage key, injected `apiBaseUrl`, `ancestorOrigins` or referrer for the API base, and has no localhost fallback (P10).

## Dev and preview mode

The three preview triggers, all read by `isPreview()` in `bridge.js` (P11): dev mode (`import.meta.env.DEV`, the Vite dev server); no injected runtime config (`window.__PIVOTLY_RUNTIME_CONFIG__` undefined); `window.__PIVOTLY_PREVIEW__ === true`.

What they do (P11): the helpers serve sample data from `src/pivotly/preview.js` and make no API calls (`request` and `fetchRaw` throw a `preview` error); the bridge sends no message; the baked values are not checked at run time (`configProblems()` is empty), though `vite build` still refuses wrong ones; the layout shows a "Preview · sample data" badge. Status is `dev` under the dev server, `no-shell` otherwise. Never a token in a URL, storage or env: `verify` fails on `VITE_DEV_ACCESS_TOKEN`, `PIVOTLY_DEV_TOKEN`, `dev_token` or a JWT-shaped string (P11).

A live app whose runtime config was not injected (no lowercase `</head>`, or the first one inside an HTML comment or a `<template>`, §6.1) runs in preview mode: sample data, the badge, no error (P11). A live app whose first `</head>` is inside a script gets the injected config in the middle of that script, which is cut short: a SyntaxError, the rest of it shown as raw text, and no start when it is the app's bundle (§6.1, P11). `verify` catches both: exactly one lowercase `</head>`, no document tokens in `src/`, and every inline script parsed after a simulated injection (P15).

## What `verify` enforces

`npm run verify` (P15) fails unless:

- [ ] `dist/` holds only `index.html` and one `index.<environment>.html` per other complete environment (P17), and each of them passes every check below; with no external or relative references.
- [ ] `index.html` has no UTF-8 BOM and no NUL byte; is at least 5 KB (smaller is taken as truncated) and at most 52,428,800 bytes (larger fails: the skill does not upload it, F16, D-97), with no warning below that, since Step 8 decides the upload path (F16, D-75).
- [ ] Exactly one each of `<!doctype html>`, `<html>`, `<head>`, `</head>` (lowercase), `<body>`, `</body>` and `</html>`; the first `</head>` after `<head>`, with no `<body>` before it.
- [ ] A `<div id="root">` and an inline script; every inline script still parses after a simulated config injection.
- [ ] No document tokens (`<head>`, `</head>`, `<!doctype html>`, …) in `src/`: print and export documents are built with DOM APIs.
- [ ] `<meta charset="utf-8">` near the top.
- [ ] No literal `import.meta.env` and no unreplaced build placeholder (`%VITE_…%`, `__vite__`) in the bundle.
- [ ] Base baked, version-free and found in the bundle; slug baked and found; the data tenant valid if set and found in the bundle; the retired `VITE_PIVOTLY_TENANT_ID` not set; a tenant baked when `surface.json` lists `multi_tenant_domains` (P1–P3).
- [ ] No localhost; no dev-token names or JWT-shaped strings (P11).
- [ ] `src/pivotly/surface.json` present and valid JSON.
- [ ] In `src/`: no modal-dialog calls, history routing, storage clearing or unprefixed storage, a `signOutOfPortal()` call outside `src/pivotly/storage.js` and the shipped `if (settings.signOut === true)` guard while `src/pivotly/shell.json` doesn't set `"signOut": true` (a `"signOut"` that isn't a boolean also fails, D-128, D-141, D-188), direct `fetch`, run-time base sources, or reading `__PIVOTLY_RUNTIME_CONFIG__` outside `bridge.js` (P9, P10, P12, P13).
- [ ] Request paths start with `/v3/`.
- [ ] `src/pivotly/bridge.js` present, with the sender check, `X-App-Slug` and `USER_NOT_IN_IAM` handling (P2, P4, P5).
- [ ] The data-layer and UI checks.
- [ ] `src/pages/index.js` present, every page file in `src/pages/` registered in it, each as a literal key of `PAGES` (a spread, a computed key or a later write fails, F20).
- [ ] `src/pivotly/pageFields.json` present and a JSON object, with an entry (fields, each named once, and a `searchField` among them when set) for every `surface.json` page that `GenericPage` renders and that writes a domain (F15, D-49).
- [ ] App code (`src/` outside `src/pivotly/`) that writes a record shows a refused write through `writeErrorText` or `isForbidden` imported from `src/pivotly/access.js`, and the forms of each page `GenericPage` renders are wired in its `pageFields.json` entry as `surface.json` declares them, checked both ways (F20, D-100).
- [ ] `package-lock.json` present and in step with `package.json` (D-103).
- [ ] No `html-sink`, `code-eval`, `url-scheme` or `remote-code` finding in `src/`, never waived, and no remote `import()` in the bundle (D-103).
- [ ] Then the dependency audit: no known issue in any package that the user has not accepted; a skipped audit is not a pass (D-103, D-394).
- [ ] Then the render walk: required with `VERIFY_REQUIRE_BROWSER=1`; skipped without a browser, which is not a pass (F15).
