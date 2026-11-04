# Troubleshooting

1. **Read the real answer first.** The Portal shows "Failed to load app" with "Unknown error" for every
   entry-page failure, and for an app-resolution failure a title with a fixed text ("Access denied", "Not
   found") or the error's message, else `Failed to resolve.` (§2.2, §11.2). When the host has a browser tool
   on the Portal tab, read it there (F23); otherwise ask the user to open the browser's developer tools on the
   Portal tab, reload the app, and read the status and response body of the request whose address ends in
   `/native-apps/<app_slug>/app` (the entry page) or `/native-apps/<app_slug>/resolve` (the resolution). The
   rows are keyed on what they show; never guess a cause from "Unknown error" alone.
2. **Fixing the served file.** The skill never deletes, renames or overwrites a stored file: its files calls
   have no delete (F2), it never overwrites (F16), and the entry file is read live (§2.2). Every fix that
   changes the served file is: a new `v<N>/` folder → upload → landing check → `runtime_package.path` set to
   that folder's id (LLD-4, `manifests/app.json`) → in the build modes, the new kit (`upload.md`, "The app
   kit") → save the app → republish (F6, F16, F18). When a `v<N>/` folder that already passes the landing
   check exists (its file's size equal to the size recorded for that folder; a differing size or none recorded
   fails it, F16, D-52) and is the folder of the latest "Uploaded files" line (or the intake record's last
   "Version folder" line), never an older `v<N>/` and never a folder whose stored content cannot be read or
   whose entry file is missing (§2.2 checks 4–7, the live folder included: then the new `v<N>/` itself), only
   repoint `path`, save, republish and, in the build modes, pack the kit again (D-44).
   Below, "the new `v<N>/` sequence" means this; with the same verified build it is a package fix (D-23), with a rebuilt file the full amend.
3. **Every fix names its kind** (F19, D-23, D-28). Repointing `path`, an `entry_file` correction, the same
   verified build into a new `v<N>/`, or a `runtime_services.data` correction is a **package fix** (the short
   amend); anything that changes the source or a baked value is the **full amend**; both run as `amend.md`
   says. Publishing or republishing, unchanged, an item the design already uses is a **publish-only fix**, not
   an amend. An app without a design set or source (a `plain_html` app, or one whose copies cannot be restored) makes a package fix's calls on their own cards without markers, and a full amend there is one of F28's
   paths (a corrected file is path 1; `update-without-source.md`, D-36). Every fix in the rows names one of
   these kinds; a grant, signing in again or an administrator's matter changes **nothing in the app**, and the
   row says so.
4. **A missing permission is a blocker** (F5, F18): name it and what it is needed for; a Pivotly
   administrator grants it or adjusts the role (F2); continue only after the user says it is granted.

Each section below is one table: what the user or app sees → cause → what to do. Read it at the
acceptance run (F18), at an amend (F19), and whenever the user says the app doesn't open.

## The app doesn't open — resolution step

What the Portal shows before it fetches the entry page (§2.2, §11.2; the resolve answers are `app.md` §10.1).

| The Portal shows | Cause | What to do |
|---|---|---|
| "Access denied" / `You do not have access to this app.` (any 403) | a bare `{"error": …}` body: no `app.resolve` (§3.3) | a grant (the blocker, F5, F18); no change to the app |
| same | `APP_ACCESS_DENIED`: no `app.access` for this app, including access granted only through a tenant assignment (resolve counts no tenant, `app.md` §10.1) | grant `app.access` for the app, without a tenant: a grant, no change to the app |
| "Not found" / `This app could not be found.` (404) | the app is not published (`app.md` §10.1) | publish it, pages first: a **publish-only fix** (F18) |
| same | its slug is over 100 characters, which never opens (route 404, §2.1, A-22) | a slug cannot change (`app.md` §6.1): replacing it is a design change and a **full amend** (P16) |
| "Error" + `Missing bearer token`, `Token validation failed` or another 401 message (§3.1, §3.9) | the Portal's sign-in is missing or expired | sign in again; no change to the app |
| "Error" + `Authenticated user was not found in IAM` | no platform user for this identity (§3.2) | an administrator creates or fixes the user record; no change to the app |
| "Error" + `Data source unresolved` | a domain in the app's `runtime_services.data` is not published (`app.md` §10.1) | when the layout reads it (`surface.json` `shell.reads`, F20, F29): publish it through its skill and open the app again, a **publish-only fix** (D-28); otherwise remove it from `runtime_services.data`, then save and republish: a **package fix** (F17, F19, F29) |
| "Error" + `Internal server error` | the platform could not check the token (for example the identity provider's key set is unreachable, §3.9), or a platform fault | an administrator's matter; nothing in the app fixes it |
| "Error" + any other message, or none (`Failed to resolve.`): `App resolve exception`, `Failed to check authorization via …`, `Failed to fetch user by …`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE` | a platform fault (§3.9, `app.md` §10.1) | an administrator's matter; no change to the app |

## The app doesn't open — entry page

The Portal shows "Failed to load app" / "Unknown error" whatever failed (§14, "Token handling"); read the
entry request's status and message (rule 1). Checks run in this order and the first failure ends the request
(§2.2, §11.2):

| Check | Status and message | Cause | What to do |
|---|---|---|---|
| 1 | 401 (`Missing bearer token`, `Token validation failed`, …) | sign-in missing or expired (§3.1) | sign in again; no change to the app |
| 1 | 401 `Authenticated user was not found in IAM` | no platform user record (§3.2) | an administrator creates it; no change to the app |
| 1 | 500 `Failed to fetch user by external subjects` / `Failed to fetch user by email`, or `Internal server error` while the published `path` is a UUID (else check 4a) | the user lookup or the token check could not run, for example the identity provider's key set is unreachable (§3.9) | an administrator's matter; no change to the app |
| 2 | 403 bare `{"error": …}` | no `app.view` in this app's context (§3.3) | a grant (F5, F18); no change to the app |
| 2 | 500 `Failed to check authorization via …` | the permission check could not run, as the Portal never sends `X-Tenant-Id` (so not a bad tenant, §3.4) | an administrator's matter; no change to the app |
| 3 | 404 `App "<app_slug>" has no active published record. not found` | the app is not published | publish the app, pages first: a **publish-only fix** (F18) |
| 4a | 500 `Internal server error` | the published `runtime_package.path` is not a UUID | read the published values through `manage-app`; set `runtime_package` to F6's values (`path` the `v<N>/` folder's id, `entry_file` `index.html`), save, republish: a **package fix** (F6) |
| 4 | 404 `Entry file not found` | the published `entry_file` is not exactly `index.html` (case-sensitive, untrimmed) | correct it: a **package fix** (F6) |
| 4 | same | no item named exactly `index.html` directly in the `path` folder, or it was deleted or renamed after publishing | repoint only to the folder of the latest "Uploaded files" line when it is not this one and passes its landing check; else the new `v<N>/` sequence (F16, D-52) |
| 5 | 409 `File storage path is missing` | an item named `index.html` with no stored content | the new `v<N>/` sequence (F16) |
| 6 | 403 `{"result":"error","error_code":"APP_ACCESS_DENIED","message":"Access denied"}` | no `app.access` for this app (checked with the user only, never a tenant) | a grant (F5, F18); no change to the app |
| 6 | same | the app cannot resolve completely (a shell data source, say) | the fixes in "The app doesn't open — resolution step" |
| 7 | 404 `Entry file not found at path "…".`, or a storage-specific 404 or 500 | the stored content cannot be read | the new `v<N>/` sequence; if it persists, an administrator checks the storage |

Keep apart check 4's 404 `Entry file not found` and check 7's 404 `Entry file not found at path "…".`. Checks
3, 4a, 4 and 5 (the package checks) run before the access check (check 6): fix the package, and a 403 can
still follow; check 7 (reading the stored content) runs after it, which the caller has then passed (§2.2).

## Signed out, or calls rejected

| The app shows | Cause | What to do |
|---|---|---|
| a 401 (`Missing bearer token`, `Invalid token format`, `Token validation failed`) on a call, or `Not signed in to Pivotly` | the token is missing or expired, the refresh returned the same token while it had more than 60 s left, or the token is `undefined` (§3.1, §3.5, P5) | sign in again; no change to the app |
| the whole Portal tab moves to sign-in | a renewal needed the user: the Portal sends the whole page to sign-in, which unloads the app (§3.5) | sign in, then open the app again; no change to the app |
| "Access not set up" | 401 `USER_NOT_IN_IAM` (in `meta.code`): signed in but no platform user; no token fixes it (§3.2, P5) | an administrator creates the user record; no change to the app |
| "Connecting to Pivotly…" for up to 15 s, then "Not signed in" with Retry | no answer to `PIVOTLY_APP_READY` within the handshake timeout, or no token (P5) | sign in to the Portal and press Retry; a late answer is still accepted and the app recovers without a reload. If it persists while signed in, check that the bridge is as shipped: listener first, sender check against `location.origin` (P4); restoring it is a **full amend** |
| "Failed to load app" with a message and Retry | the app's own resolve failed after it loaded | read the message against `publish.md`, "Publish and resolve answers"; each resolve answer there names its kind |
| same, with a bare 403 (`Authorization failed. …`) | the Portal's own resolution, which sends no tenant, passed, so the headers the app sends caused it (a supplied file's slug or tenant; a built app's own resolve carries no tenant, P3) | see "Permission answers that look wrong" |
| "App configuration error … the Portal opened app "X" but this build is for "Y"" | the baked `VITE_PIVOTLY_APP_SLUG` is not the opened app's slug: `path` points at another app's build, or the build was baked with the wrong slug (P2) | repoint `path` to the folder of this app's latest "Uploaded files" line after its landing check (a **package fix**, F16, D-52), or rebuild with this app's slug and follow the new `v<N>/` sequence (a **full amend**, F19) |
| another "App configuration error" text, ending "Rebuild the app with the correct values." | wrong baked values (`src/pivotly/config.js`, P2) | rebuild with the right ones: a **full amend** (F19) |
| the user is signed out of the Portal after using the app | the app cleared or overwrote the Portal's storage: `localStorage.clear()` or unprefixed keys (§6.3, P12) | prefix every key and never clear: a **full amend** (F19) |

## Permission answers that look wrong

| What happens | Cause | What to do |
|---|---|---|
| a 403, or `isAuthorized:false`, for a role the user has | claims are evaluated in the `X-App-Slug` context: a role assigned for another app, or only with a tenant the app does not send, does not count (§3.3, P2) | an administrator assigns it for this app: a grant, no change to the app. A build baked with another slug shows "App configuration error" instead: see "Signed out, or calls rejected" |
| a report run (or its status read or PDF download), or a process-engine resolve or action on a multi-tenant domain, refused (403), or a button's `withTenant` permission check answering `isAuthorized:false`, although the app role holds its permission | those calls carry `X-Tenant-Id` (P3, D-97), with which an app role assigned without a tenant (the usual case) does not count (§3.3, §3.4) | the permission belongs on the user's tenant role too, as `baked-values.md`, "The tenant" says: a grant, no change to the app |
| an app built with the retired `VITE_PIVOTLY_TENANT_ID`: its calls refused, and its rebuild now fails | every call carried `X-Tenant-Id`, so the app role counted on none of them (P3) | move its UUID to `VITE_PIVOTLY_DATA_TENANT_ID` when the app lists a multi-tenant domain and give its users the two roles of F40, otherwise just unset it: a rebuild and a **full amend** (F19, D-24, D-85) |
| a page or layout of a multi-tenant domain shows no records | the read itself decides (F20): the user's tenant role lacks that domain's data access | a grant; no change to the app |
| "Access denied" on opening the app although the role is assigned (with a tenant) | 403 `APP_ACCESS_DENIED`: opening counts `app.access` only without a tenant (§2.2) | grant it without a tenant, as "The app doesn't open — resolution step" says: a grant, no change to the app |
| 500 `Failed to check authorization via …` on the app's calls | the permission could not be evaluated (§3.4, §14, "Headers"); the build's own tenant check is P15 | sent with an `X-Tenant-Id` that is not a UUID (only a supplied file can send one: the build and `verify` refuse it, P3): a corrected file, F28 path 1; with no header, or a UUID one (any built app): the permission check could not run, an administrator's matter, no change to the app |

## Page loads but behaves oddly

| What happens | Cause | What to do |
|---|---|---|
| requests or images fail to load; a `new URL(…)` throws | relative URLs or separate assets: nothing resolves against the `blob:` document, and assets are not servable (§2.3, §14, "Single-file apps") | absolute API URLs on the baked base, everything inlined: a **full amend** (F19) |
| a confirm or alert does nothing | modal dialogs are blocked in the frame (§6.3, §14, "Shared origin") | in-app dialogs (`ConfirmDialog.jsx`, P9): a **full amend** (F19) |
| navigation throws or lands nowhere | path routing in a `blob:` document (§2.3) | hash or in-memory routing (P13): a **full amend** (F19) |
| a link with `target="_top"` or a `top.location` change does nothing | navigating the Portal tab is blocked (§6.3) | open a new tab with `target="_blank"` instead: a **full amend** (F19) |
| garbled non-ASCII text | no charset declared, and the `blob:` document has none of its own (P15) | `<meta charset="utf-8">`: a **full amend** (F19) |
| a data view returns every row | data views run without the caller's identity or tenant and with no row limit (§10.21, §14, "Scope of reads") | filter it with its `p_` parameters: the page code or the view changes, a **full amend** (F19) |
| a live app shows sample data with a "Preview · sample data" badge | the runtime config was not injected: no lowercase `</head>`, or the first one sits inside an HTML comment or a `<template>` (§6.1); the app then runs in preview mode (P11) | rebuild the file (on an app without a design set or source: a corrected file from the user, `update-without-source.md` path 1) so it has exactly one lowercase `</head>` and no HTML document inside its code (`verify` checks both, P15), then the new `v<N>/` sequence (a **full amend**, F19) |
| the app never starts: a SyntaxError in the console and part of a script shown as raw text | the first `</head>` sits inside a script, for example in a full HTML document kept in a string, so the inserted config cut that script short (§6.1) | rebuild the file (on an app without a design set or source: a corrected file from the user, `update-without-source.md` path 1) so it has exactly one lowercase `</head>` and no HTML document inside its code (`verify` checks both, P15), then the new `v<N>/` sequence (a **full amend**, F19) |
| data view 404 `No published function data view found for slug "<slug>". Publish the data view first.` | the view is not published (§10.21) | publish it through `manage-data-view`: a **publish-only fix** (D-28) |
| data view 500 `Failed to execute data view "<slug>"` (it hides its cause) | undeclared, missing or unconvertible `p_` parameters (§10.21); a parameter value that is an array of zero or several elements (`data-view.md` §10.2); or an error raised by the view's own query (§10.21) | the page code or the view's definition changes: a **full amend** (F19) |
| same | the compiled view is gone after unpublishing a view that was published more than once (§10.21, `data-view.md` §9.2) | republish it: a **publish-only fix** (D-28) |
| same | another slug that differs only by a leading `dvw-` / `dvw_` or by `-` versus `_` shares its compiled view, with other parameters (`data-view.md` §7.3) | republish this view: a **publish-only fix** (D-28); keep such slugs apart |

## Old version shows up

| What happens | Cause | What to do |
|---|---|---|
| an older version opens | the Portal's service worker served its stored copy because the API did not answer within 6 s, or the browser is offline (§3.7) | reload when online; no change to the app |
| a different file is served than the one published | the entry file is read live on every load (§2.2): a file replaced in place is served at once | put the verified build into a new `v<N>/`: a **package fix** (F19) |

## Cross-origin errors

| What happens | Cause | What to do |
|---|---|---|
| a call fails its preflight after a header was added | a custom request header outside the allowed list (`Authorization`, `Content-Type`, `X-Render-Secret`, `X-Tenant-Id`, `X-App-Slug`, `X-Client-Id`, `X-Client-Secret`); `Accept`, which the bridge sets, is CORS-safelisted (§3.8) | remove it in the page code: a **full amend** (F19) |
| every call fails its preflight (403 `Origin not allowed for CORS`) | the Portal's origin is not on the API's allow-list (§3.8) | an administrator's matter; no change to the app |
| a call shows a network error, yet the record changed | a request from an origin not on the list is still processed; the browser only hides the answer (§3.8) | an administrator fixes the list; no change to the app; never repeat the write |

## The app kit

`<app_slug>-kit.zip` in the app's live `v<N>/` folder (D-42); the `kit.py` commands as F27 gives them, run
from the working folder.

| What happens | Cause | What to do |
|---|---|---|
| at an amend, no kit in the live `runtime_package.path` folder's listing | no kit to restore from | fall back to the user's copies (F22), then F28; nothing in the app changes |
| `kit.py verify` exits 1: `KIT CHECK FAILED — …: do NOT restore or use this kit.` with each problem, or `… is not a readable zip` | an unreadable or incomplete zip, a missing or malformed `kit-manifest.json`, a size or hash that does not match, an unlisted, repeated or unsafe entry, an incomplete `design/` or a wrong `decks` list, or a folder id that differs from the live `runtime_package.path` | never unpack it; ask the user for the kit in the live folder, or fall back as above |
| the only problem is exactly `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>` | the kit is not wrong by itself | F19 step 0 shows both ids and asks which is right (`amend.md`) |
| `kit.py pack` exits 1: `… already exists — a kit is never overwritten` | an earlier kit is in the working folder | rename it locally, for example `<app_slug>-kit.v<N>.zip`, never delete it; then pack again (F16) |
| `kit.py pack` exits 1: `DOCSET INCOMPLETE — the kit was not written` | the design set is incomplete | complete it (F11), then pack again |
| `kit.py unpack` exits 1: `--into … is not empty`, or verify's failures | a used folder, or a bad kit | pass a new or empty folder; verify's failures as above |
| `kit.py pack`, `verify` or `unpack` exits 2 | a usage error or a path outside the working folder | correct the call (F27) |
| the kit's landing check fails: nothing landed | the upload did not happen (a 403 is the F5 blocker, never this case) | as F16 says for a failed upload, into the same `v<N>/` |
| the kit's landing check fails: a `<app_slug>-kit (1).zip` or other `(n)` copy beside it, a size that differs from the packed file, or on a replacement the old kit's `id` | the removal step was skipped, so the Portal refused the upload | the user removes every wrong `<app_slug>-kit` file and every `(n)` copy in the Files screen (on a replacement, the old kit too), so the folder holds no kit (the skill never deletes or overwrites); then the kit is uploaded again, as F16 says (D-43, D-44, D-75) |

## Reports

The Preview or Download PDF button of a page (`ReportView.jsx`, F30; the calls carry the baked tenant,
`baked-values.md`, "The tenant"). Its alerts are titled "The preview did not run" or "The PDF was not
downloaded".

| What happens | Cause | What to do |
|---|---|---|
| "You do not have permission to run this report…" (a 403 with a bare body) | no `report.run` (§10.17); a bare 403 on the download: no `folder.download` (§10.6) | an administrator grants it; no change to the app |
| "The PDF was created, but you cannot open the shared Report Outputs folder…" | 403 `You do not have access to this folder`: no `read` grant on "Report Outputs" (§10.6, §11.1) | an administrator's grant; no change to the app |
| "Check the report inputs: …" | 400 `Parameter validation failed`: the page sends a wrong or missing parameter (§10.17) | fix the page: a **full amend** (F19) |
| "This report is not published yet." | 404 `Report has not been published` (§10.17) | publish it through `manage-report`: a **publish-only fix** (D-28) |
| 400 `Unsupported render combination` | the report's type and output are not an allowed pair (§7.7, §10.17); each printable view is an `html` report with output `html` or `pdf` (F30) | correct it through `manage-report` as a design change: a **full amend** (D-28); a report changed outside the skill is one of step 0's outside changes (D-48) |
| a failed run, keyed on its `error.code` (§10.18, §7.7, §11.3) | `EXE.SOURCE_FAILED` (with `sourceKey`): that source, published through its skill (a publish-only fix) or with its definition changed (a full amend); `EXE.RENDER_FAILED`, `EXE.STORAGE_UPLOAD_FAILED`, `EXE.STORAGE_FOLDER_FAILED`, `EXE.STORAGE_RECORD_FAILED`, `EXE.PIPELINE_ERROR`: an administrator's matter, no change to the app; `EXE.ASSET_UNAVAILABLE`: the report's image, a design change (a full amend) (§10.18); `EXE.CONTEXT_SIZE_EXCEEDED`: narrow the parameters or the sources (a full amend); `EXE.ABORTED`: run it again | as in the cause |
| a synchronous 500 `Internal server error` | it carries no code and no execution id, so it cannot be looked up (§11.1, §10.17) | run the report queued (`startReport`) and read its error (§10.18), then key on it |
| `The report run could not be recorded: the result cannot be polled` (`not-recorded`, `reports.js`) | the run answered an `executionId` of `""`: it could not be recorded and cannot be polled (§10.17); a storage failure, or a concurrency rule in the report's saved definition that refuses a new record | a storage failure: an administrator's matter, no change to the app; a concurrency rule: correct it through `manage-report`, a design change, a **full amend** (D-97) |
| Download PDF says "The report run returned no file to download" (`no-file`, `reports.js`), or `"<slug>" is not a report with pdf output.` (`ReportView.jsx`) | the finished run has no `downloadUrl` naming a file (§10.6, §10.17), so the report produced no file | its output is not `pdf` (each downloadable view is an `html` report with output `pdf`, F30): correct it through `manage-report` as a design change, a **full amend**; otherwise an administrator's matter, no change to the app (D-97) |
| a 500 with a `Render Engine …` message | the rendering service (§10.17) | an administrator's matter; no change to the app |
| an empty preview, `"<slug>" is not an HTML report with html output, so it has no preview.`, or a PDF from an `interactive` report | only `html` reports are used (F30) | a design change: a **full amend** (F19) |
| the same figures for every user | a data-view source runs without the user's identity (§10.21, F30, D-56) | a design matter: a **full amend** (F19) |

## Offline

| What happens | Cause | What to do |
|---|---|---|
| offline, the browser's error page or "Unknown error" instead of the app | the app opens offline only on a browser where it was opened online before while the Portal's worker controlled the page, only from a production Portal and only when the API base path is `/api` (§3.7) | open it online once; no change to the app |
| data, saves and actions fail offline in an online-only app | expected: data reads and writes are never kept (§3.7) | nothing changes |
| an app built for offline reading or edits, but its Portal pages are not saved for offline use (`offlinePageStatus()` `off`, §6.2) | its published `offline` is `false` (`app.md` §6.2, §6.8) | a manifests-only amend sets it, then the republish (D-95) |
| "Not signed in" while offline | the stored sign-in expired; no renewal offline (§3.5, §3.6) | sign in again when online; no change to the app |
| another user's menu or pages shown offline | the Portal's copies belong to the browser, and survive only when that user did not sign out (§3.7) | sign out; the Portal's matter, no change to the app |
| an app's own Cache API data gone after a Portal update, or a service worker it registered | either breaks F44: Cache API caches are deleted when a new Portal worker activates, and a worker would replace the Portal's (§6.3) | move the data onto IndexedDB through `appDbName`: a **full amend** (F44, D-94) |
| kept data not shown, a conflict, or a queue that does not empty | the app's own offline layer (F44) | read `offline.md` |
