# Troubleshooting

Each table reads: what the user or the app sees → cause → what to do. Four rules come first and apply to every row.

1. **Read the real answer first.** The Portal shows "Failed to load app" with "Unknown error" for every entry-page failure, and for an app-resolution failure a title with a fixed text ("Access denied", "Not found"), or "Error" with the response's message, else `Failed to resolve.` (§2.3, §7.3). When the host has a browser tool on the Portal tab, read the answer there (F23); otherwise ask the user to open the browser's developer tools on the Portal tab, reload the app, and read the status and response body of the request whose address ends in `/native-apps/<app_slug>/app` (the entry page) or `/native-apps/<app_slug>/resolve` (the resolution). The rows are keyed on what those show; never guess a cause from "Unknown error" alone (§14.11, "The entry file is read live").
2. **Fixing the served file.** The skill never deletes, renames or overwrites a stored file: its files calls have no delete (F2), it never overwrites (F16), and the entry file is read live (§2.2). Every fix that changes the served file is: a new `v<N>/` folder → upload → landing check → `runtime_package.path` set to that folder's id (LLD-4, `manifests/app.json`) → save the app → republish and the app's link (F18; an app not live yet: neither, Step 10 publishes it and gives the link, F19; `publish.md`, "The app's link") → in the build modes, the new kit, the last upload (`upload.md`, "The app kit", D-81); in index.html mode and for an app without a design set or source, a fresh record kit instead (D-91) (F6, F16, F18). When a `v<N>/` folder that already passes the landing check exists (its file's size equal to the size recorded for that folder; a differing size or none recorded fails it, F16, D-52) and is the folder of the latest "Uploaded files" line (or the intake record's last "Version folder" line), never an older `v<N>/` and never a folder whose stored content cannot be read or whose entry file is missing (§2.2 checks 4–7, the live folder included: then the new `v<N>/` itself), only repoint `path`, save, republish, give the app's link (F18, D-102) and, in the build modes, pack the kit again (D-44). Below, "the new `v<N>/` sequence" means this; with the same verified build it is a package fix (D-23), with a rebuilt file the full amend.
3. **Every fix names its kind** (F19, D-23, D-28). Repointing `path`, an `entry_file` correction, the same verified build into a new `v<N>/`, or a `runtime_services.data` correction is a package fix (the short amend); anything that changes the source or a baked value is the full amend; both run as `amend.md` says. Publishing or republishing, unchanged, an item the design already uses is a publish-only fix, not an amend: it runs as `amend.md`, "The publish-only fix", says, and one of the app ends with the app's link (`publish.md`, "The app's link", F18, D-102). An app without a design set or source (a `plain_html` app, or one whose copies cannot be restored) makes a package fix's calls on their own cards without markers, and a full amend there is one of F28's paths (a corrected file is path 1; `update-without-source.md`, "The four paths", D-36). Every fix in the rows names one of these kinds; a grant, signing in again or an administrator's matter changes nothing in the app, and the row says so.
4. **A missing permission is a blocker** (F5, F18): name it and what it is needed for; a Pivotly administrator grants it or adjusts the role (F2); never work around it; continue only after the user says it is granted, by repeating the refused call once (refused again: stop again). For a refused files call the permission is named as `folders.md`, "Permissions and a refused files call" says.

## The app doesn't open — resolution step

What the Portal shows before it fetches the entry page (§2.3, §7.3; the answers are `app.md` §10.1's).

| Sees | Cause | What to do |
|---|---|---|
| "Access denied"; resolve 403 with the bare body `{"error":"Authorization failed. You don't have access to perform this action."}` | no `app.resolve` (§3.4) | a grant (rule 4, F18); no change to the app |
| "Access denied"; resolve 403 `APP_ACCESS_DENIED` | no `app.access` for this app, including access granted only through a tenant assignment: resolve counts no tenant role (§3.3, `app.md` §10.1) | a grant of `app.access` without a tenant (F18); no change to the app |
| "Not found"; resolve 404 `APP_NOT_FOUND` | the app is not published (§2.2) | publish it, pages first (F18): a publish-only fix |
| "Not found"; a 404 whose body is the unknown-route body, not the resolve's | the app slug is over 100 characters, so it never opens (A-22, P16) | a slug cannot change (`app.md` §6.1), so replacing it is a design change and a full amend (P16) |
| "Error" + a 401 message (`Missing bearer token`, `Token validation failed`, …) | the token was refused (§3.1) | sign in again; no change to the app |
| "Error" + `Authenticated user was not found in IAM` | no platform user record matches the signed-in user (§3.1) | an administrator creates or fixes the user record; no change to the app |
| "Error" + `Data source unresolved` | a domain in the app's `runtime_services.data` is not published (`app.md` §10.1) | when the layout reads it (`surface.json` `shell.reads`, F20, F29): publish it through its skill and open the app again, a publish-only fix (D-28); otherwise remove it from `runtime_services.data`, then save and republish: a package fix (F17, F19, F29) |
| "Error" + `Internal server error` | the platform could not check the token, for example the identity provider's key set is unreachable, or a platform fault (§3.1, §11) | an administrator's matter; nothing in the app fixes it |
| "Error" + any other message, or none (`App resolve exception`, `Failed to check authorization via …`, `Failed to fetch user by …`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`), or `Failed to resolve.` | a platform fault (`app.md` §10.1, §11) | an administrator's matter; no change to the app |

## The app doesn't open — entry page

"Failed to load app" / "Unknown error": read the entry route's status and message (rule 1). The checks run in this order (§2.2, §11).

| Check · status and message | Cause | What to do |
|---|---|---|
| 1 · 401 `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed` | the token was refused, after the Portal's one forced renewal (§2.3) | sign in again; no change to the app |
| 1 · 401 `Authenticated user was not found in IAM` | no platform user record (§3.1) | an administrator creates the user record; no change to the app |
| 1 · 500 `Failed to fetch user by external subjects` / `Failed to fetch user by email` | the platform database was unavailable | an administrator's matter; no change to the app |
| 2 · 403 bare body | no `app.view` (§2.2) | a grant (rule 4); no change to the app |
| 2 · 500 `Failed to check authorization via …` | the permission check could not run, as the Portal never sends `X-Tenant-Id` (§2.3), so not a bad tenant | an administrator's matter; no change to the app |
| 3 · 404 `App "<app_slug>" has no active published record. not found` | the app has no published record | publish the app, pages first (F18): a publish-only fix |
| 4 · 500 `Internal server error`, and the published `runtime_package.path` is not a UUID | a folder path or other non-UUID value was published (F6) | read the published values through `manage-app`; set `runtime_package` to F6's values (`path` the `v<N>/` folder's id, `entry_file` `index.html`), save, republish: a package fix |
| 1 or 7 · 500 `Internal server error` with a UUID `path` | check 1 (the identity provider's key set unreachable), or check 7 (the stored content cannot be read); never assume check 7 alone | check 1: an administrator's matter, no change to the app; check 7: the new `v<N>/` sequence |
| 4 · 404 `Entry file not found` | the published `entry_file` is not exactly `index.html` (case-sensitive, untrimmed); or no item named exactly `index.html` directly in the `path` folder, or it was deleted or renamed after publishing (§2.2); or the app was published with no runtime package | the wrong `entry_file`: correct it, a package fix; no such item: repoint only to the folder of the latest "Uploaded files" line when it is not this one and passes its landing check, else the new `v<N>/` sequence (F16, D-52); no runtime package: set F6's values, save, republish, a package fix |
| 5 · 409 `File storage path is missing` | an item named `index.html` with no stored content (a folder, for example) | the new `v<N>/` sequence |
| 6 · 403 `APP_ACCESS_DENIED` (`{"result":"error",…,"message":"Access denied"}`) | no `app.access` for this app without a tenant; or the app cannot resolve completely (its shell data sources, §2.2) | a grant, no change to the app; or the fixes of "The app doesn't open — resolution step" |
| 7 · 404 `Entry file not found at path "…".`, or a storage-specific 404 or 500 while reading the stored content | the stored content cannot be read; on a location other than `fsl-local` the storage may never serve it (F5) | the new `v<N>/` sequence; if it persists, an administrator checks the storage |
| 200, and the frame shows only `[object Object]` | the entry file is empty (§2.3) | the new `v<N>/` sequence |

Checks 3, 4 and 5 (the package checks) run before the access check (check 6): fix the package, and a 403 can still follow. Check 7 (reading the stored content) runs after it, which the caller has then passed (§2.2). A file replaced or deleted in the folder changes the answer at once, without publishing (§14.11, "The entry file is read live").

## Signed out, or calls rejected

| Sees | Cause | What to do |
|---|---|---|
| 401 `Missing bearer token`, `Token validation failed`, … on the app's calls, after the bridge's one refresh and retry | the token is refused or expired (§3.1, P5) | sign in to the Portal again; no change to the app |
| "Access not set up" (401 with `meta.code` `USER_NOT_IN_IAM`) | no platform user record matches the token; a new token never fixes it (§3.1, P5) | an administrator creates the user record; no change to the app |
| a refresh answers with the same token, or with `undefined` | the Portal hands over its stored token unchanged while it has more than 60 s left, even right after a 401; `undefined` when the renewal failed (§3.6, §6.4) | sign in again; no change to the app |
| the whole Portal tab goes to the sign-in page | a renewal needed the user, so the Portal page itself went to sign-in, which unloads the app (§6.4) | sign in again; no change to the app |
| "Connecting to Pivotly…" for up to 15 s, then "Not signed in" with Retry | no answer to `PIVOTLY_APP_READY` within the handshake timeout, or no token (P5) | sign in to the Portal and press Retry; a late answer is still accepted and the app recovers without a reload. If it persists while signed in, check that the bridge is as shipped: listener first, sender check against `location.origin` (P4); restoring it is a full amend |
| "Failed to load app" with a message and Retry (the app's own state, not the Portal's "Unknown error") | the app's own resolve failed after it loaded | read the message against `publish.md`, "Publish and resolve answers"; each resolve answer there names its kind |
| the same, with a bare 403 `Authorization failed. …` | the Portal's own resolution, which sends no tenant, passed, so the headers the app sends caused it (a supplied file's slug or tenant; a built app's own resolve carries no tenant, P3) | see "Permission answers that look wrong" |
| "App configuration error … the Portal opened app "X" but this build is for "Y"" | the baked `VITE_PIVOTLY_APP_SLUG` is not the opened app's slug: `path` points at another app's build, or the build was baked with the wrong slug (P2) | repoint `path` to the folder of this app's latest "Uploaded files" line after its landing check (a package fix, F16, D-52), or rebuild with this app's slug and follow the new `v<N>/` sequence (a full amend, F19) |
| other "App configuration error" texts | wrong baked values (`src/pivotly/config.js`) | rebuild with the right ones, corrected in LLD-2 first: a full amend |
| a page's call fails with `Not signed in to Pivotly` | no token, or a refresh that brought none (`bridge.js`) | sign in to the Portal again; no change to the app |
| the user is signed out of the Portal after using the app | the app cleared or overwrote the Portal's storage, which the frame shares: `localStorage.clear()` or unprefixed keys (§6.3, P12) | prefix every key and never clear (P12): a full amend |

## Permission answers that look wrong

| Sees | Cause | What to do |
|---|---|---|
| a 403 or `isAuthorized:false` for a role the user has | claims are evaluated in the `X-App-Slug` context: a role assigned for another app, or only with a tenant the app does not send, does not count (§3.3; §14.4, "App-granted permissions need `X-App-Slug`"; P2) | an administrator assigns it for this app: a grant, no change to the app. A build baked with another slug shows "App configuration error" instead, see "Signed out, or calls rejected" |
| a report run (or its status read or PDF download), or a process-engine resolve or action on a multi-tenant domain, refused with 403; or a button's `withTenant` permission check answering `isAuthorized:false`, although the app role holds its permission | those calls carry `X-Tenant-Id` (P3, D-97), with which an app role assigned without a tenant (the usual case) does not count (§3.2, §3.3) | the permission belongs on the user's tenant role too: a grant, no change to the app, as `baked-values.md`, "The tenant" says |
| an app built with the retired `VITE_PIVOTLY_TENANT_ID` | every call carried `X-Tenant-Id`, so the app role counted on none of them, and its rebuild now fails (the build and `verify`, P3, P15) | move its UUID to `VITE_PIVOTLY_DATA_TENANT_ID` when the app lists a multi-tenant domain and give its users the two roles of F40, otherwise just unset it; a rebuild and a full amend (F19, D-24, D-85) |
| a page or the layout of a multi-tenant domain shows no records | the read itself decides (F20), so the user's tenant role lacks that domain's data access (§10.4) | a grant, no change to the app; it can take up to 15 minutes to apply (§10.4) |
| "Access denied" on opening the app although the role is assigned (with a tenant) | 403 `APP_ACCESS_DENIED`: opening counts `app.access` only without a tenant (§2.2; §14.5, "Where the context headers are not used") | grant it without a tenant: a grant, no change to the app, as "The app doesn't open — resolution step" says |
| 500 `Failed to check authorization via …` on the app's calls | sent with an `X-Tenant-Id` that is not a UUID (only a supplied file can send one: the build and `verify` refuse it, P3): a corrected file, F28 path 1; with no header, or a UUID one (any built app): the permission check could not run, an administrator's matter, no change to the app | as the cause says for each case (§3.2; §14.3, "A bad `X-Tenant-Id` answers 500") |
| a button, a form or its Save disabled with "You don't have permission to perform this action."; that sentence in place of the list (Edit and Delete disabled, New still working); or that sentence after a Save or a Delete | a missing form code (`<page_slug>-<form>-form.create` / `.edit`), the form page's `<page_slug>.view`, the record action's claim, the domain's data access (Read for the list, Edit and Delete; Insert and Direct Write to add; Update and Direct Write to edit; Delete to delete, the Portal's names, F40), or the record's row rules (`ROW_SCOPE_DENIED`, §10.3) (F20, F40, D-100, A-31; on a multi-tenant domain only the claim is checked first and the write decides) | a grant, no change to the app; a data-access grant can take up to 15 minutes to apply (§10.4). The message never says which check failed, so read the page resolve's `actions` (each `enabled`) and `data_access` in the browser's developer tools, or the user's role through `admin-roles-permissions` |
| a report's Preview and Download PDF disabled with "You don't have permission to perform this action." | the user lacks `report.execute` (`ReportView`'s `allowed`, from `checkMyPermission('report.execute')`, F30; with a baked tenant, on the tenant role, P3) | a grant, no change to the app; check the user's `report.execute` through `admin-roles-permissions` |
| `domain disabled` (403) on a read or write | the domain was published disabled; a disabled domain shows its own error, never the permission sentence (§3.4, §10.3) | an administrator enables it again; no change to the app |

## Page loads but behaves oddly

| Sees | Cause | What to do |
|---|---|---|
| images, styles or scripts missing; calls to relative URLs failing | a `blob:` document resolves no relative URL and package assets are not served (§2.3, §6.5) | absolute API URLs, everything inlined: a full amend (F19) |
| dialogs doing nothing | `alert`, `confirm`, `prompt` and `print` are blocked (§6.3, P9) | `ConfirmDialog.jsx`: a full amend (F19) |
| the app goes blank after a form is sent | the form submitted the document, which navigates the frame away and unloads the app (§6.3, P9) | never submit the document: handle the form in the page code, a full amend (F19) |
| path routing throwing | nothing resolves against a `blob:` URL except a fragment (§2.3, P13) | hash or in-memory routing: a full amend (F19) |
| a link with `target="_top"` or a `top.location` change doing nothing | the app shares the Portal's origin but navigating the Portal tab is blocked (§6.3; §14.14, "The app shares the Portal's origin") | open a new tab with `target="_blank"` instead: a full amend (F19) |
| garbled non-ASCII text | the frame's document takes its encoding from the document itself (§6.1) | `<meta charset="utf-8">`: a full amend (F19) |
| a data view returning every row | a view returns every row its query selects, whoever calls (§10.21; §14.42, "Data views run without the caller's data access") | filter it with its `p_` parameters, in the page code or the view: a full amend (F19) |
| a live app showing sample data with a "Preview · sample data" badge | the runtime config was not injected: no lowercase `</head>`, or the first one sits inside an HTML comment or a `<template>` (§6.1); the app then runs in preview mode (P11) | rebuild the file (on an app without a design set or source: a corrected file from the user, `update-without-source.md` path 1) so it has exactly one lowercase `</head>` and no HTML document inside its code (`verify` checks both, P15), then the new `v<N>/` sequence (a full amend, F19) |
| an app that never starts, with a SyntaxError in the console and part of a script shown as raw text | the first `</head>` sits inside a script, for example in a full HTML document kept in a string, so the inserted config cut that script short (§6.1) | rebuild the file (on an app without a design set or source: a corrected file from the user, `update-without-source.md` path 1) so it has exactly one lowercase `</head>` and no HTML document inside its code (`verify` checks both, P15), then the new `v<N>/` sequence (a full amend, F19) |
| data view 404 `No published function data view found for slug "<slug>". Publish the data view first. not found` | the view is not published (§10.21) | publish it through `manage-data-view`: a publish-only fix |
| data view 500 `Failed to execute data view "<slug>"`, which hides its cause (§10.21) | undeclared, missing or unconvertible `p_` parameters, a parameter value that is an array of zero or several elements, or an error raised by the view's own query (`data-view.md` §10.2) | the page code or the view's definition changes: a full amend |
| the same 500 | the compiled view gone after unpublishing a view that was published more than once (`data-view.md` §9.2) | republish it: a publish-only fix |
| the same 500 | another slug that differs only by a leading `dvw-` / `dvw_` or by `-` versus `_` shares its compiled view, with other parameters (`data-view.md` §7) | republish this view, a publish-only fix; keep such slugs apart |

## Old version shows up

| Sees | Cause | What to do |
|---|---|---|
| an older build after about 6 s, or while offline | the Portal's service-worker copy, used when the API does not answer within 6000 ms or the network fails (§3.7) | reload when online; no change to the app |
| a different file served without any publish | the entry file is read live on every load, so a file replaced in place in the live folder is served at once (§2.2) | the verified build into a new `v<N>/`: a package fix (F19) |

## Cross-origin errors

| Sees | Cause | What to do |
|---|---|---|
| a preflight failure naming a request header | a custom request header outside the allowed list (`Authorization`, `Content-Type`, `X-Render-Secret`, `X-Tenant-Id`, `X-App-Slug`, `X-Client-Id`, `X-Client-Secret`; `Accept`, which the bridge sets, is CORS-safelisted) (§3.5) | remove it in the page code: a full amend (F19) |
| preflight 403 `Origin not allowed for CORS` | the Portal's origin is not on the deployment's allowed-origin list (§3.5) | an administrator's matter (a change can take up to 5 minutes to apply); no change to the app |
| preflight 400 `Invalid Preflight Request` | an allowed origin whose preflight lacks `Access-Control-Request-Method` (§3.5) | a proxy or client problem, never the origin list; no change to the app |
| a response the browser blocked although the server acted | a request from an origin not on the list is still processed; only its answer is hidden (§3.5) | an administrator fixes the list; no change to the app; never repeat the write |

## The app kit

`<app_slug>-kit.zip` in the app's live `v<N>/` folder (D-42).

| Sees | Cause | What to do |
|---|---|---|
| at an amend, no kit in the live `runtime_package.path` folder's listing | the kit was not stored, or not packed yet | fall back to the user's copies (F22), then F28; nothing in the app changes |
| `kit.py verify` exits 1: `KIT CHECK FAILED — …: do NOT restore or use this kit.` with each problem, or `… is not a readable zip` | any problem verify lists: an unreadable or incomplete zip, a missing or malformed `kit-manifest.json`, a size or hash that does not match, an unlisted, repeated or unsafe entry, an incomplete `design/` or a wrong `decks` list, or a folder id that differs from the live `runtime_package.path` | never unpack it; ask the user for the kit in the live folder, or fall back as above |
| the only problem is exactly `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>` | the kit is not wrong by itself | F19 step 0 shows both ids and asks which is right (`amend.md`) |
| `kit.py pack` exits 1: `… already exists — a kit is never overwritten` | an earlier kit is in the working folder | rename it locally, for example `<app_slug>-kit.v<N>.zip`, never delete it; then pack again |
| `kit.py pack` exits 1: `DOCSET INCOMPLETE — the kit was not written` | the design set is incomplete | complete the design set (F11), then pack again |
| `kit.py unpack` exits 1: `--into … is not empty`, or verify's failures | the target folder holds files, or the kit fails verify | pass a new or empty folder; for verify's failures, as above |
| `kit.py pack`, `verify` or `unpack` exits 2 | a usage error or a path outside the working folder | correct the call (F27) |
| the kit's landing check fails: nothing landed | the upload did not happen (a 403 in one of F16 (b)'s forms is never this case but the F5 blocker; a `VERIFIER_INVALID` 403 means a new verifier and a new link, and a second one for the same file the choice, as F16 says, D-111, D-112, D-113) | as F16 says for a failed upload, into the same `v<N>/` |
| the kit's landing check fails: a `<app_slug>-kit (1).zip` or other `(n)` copy beside it, a size that differs from the packed file, or on a replacement the old kit's `id` | a second copy or a wrong file; on a replacement, the removal step was skipped, so the Portal refused the upload | the user removes every wrong `<app_slug>-kit` file and every `(n)` copy in the Files screen (on a replacement, the old kit too), so the folder holds no kit (the skill never deletes or overwrites), then the kit is uploaded again, as F16 says (D-43, D-75) |

## Reports

The stock `ReportView` shows each failure in an alert titled "The preview did not run" or "The PDF was not downloaded", with a text made from `reportProblem`'s answer (the permission, folder, parameter and not-published texts among them); the rows are keyed on those texts too (F30, D-56).

| Sees | Cause | What to do |
|---|---|---|
| Preview fails: 403 bare body, `You do not have permission to run this report. …` | no `report.execute` (§10.17) | an administrator grants it; no change to the app |
| Download PDF fails: bare 403, `You do not have permission to run this report or to download report files. …` | no `folder.download`, or no `report.execute` for the run, since Download runs the report first (§10.6, §10.17) | an administrator grants the missing one; no change to the app |
| the PDF was created but 403 `You do not have access to this folder` (`The PDF was created, but you cannot open the shared Report Outputs folder. …`) | no `read` grant on "Report Outputs" (§10.6) | an administrator's grant; no change to the app |
| 400 `Parameter validation failed` (`Check the report inputs: …`) | the page sends a wrong or missing parameter (§10.17) | fix the page: a full amend |
| 404 `Report has not been published not found` (`This report is not published yet.`) | the report is not published (§10.17) | publish it through `manage-report`: a publish-only fix |
| 400 `Unsupported render combination` | the report's type and output are not an allowed pair (§7.7); each printable view is an `html` report with output `html` or `pdf` (F30) | correct it through `manage-report` as a design change, a full amend (D-28); a report changed outside the skill is one of step 0's outside changes (D-48) |
| a failed run, keyed on its `error.code` (§10.18, §7.7, §11) | `EXE.SOURCE_FAILED` (with `sourceKey`): that source, published through its skill (a publish-only fix) or with its definition changed (a full amend); `EXE.RENDER_FAILED`, `EXE.STORAGE_UPLOAD_FAILED`, `EXE.STORAGE_FOLDER_FAILED`, `EXE.STORAGE_RECORD_FAILED`, `EXE.PIPELINE_ERROR`: an administrator's matter, no change to the app; `EXE.ASSET_UNAVAILABLE`: the report's image, a design change (a full amend) (§10.18); `EXE.CONTEXT_SIZE_EXCEEDED`: narrow the parameters or the sources (a full amend); `EXE.ABORTED`: run it again | as the cause says for each code |
| a synchronous 500 `Internal server error` | a wait-mode failure, which carries no code and no execution id, so it cannot be looked up (§11, §10.17) | run the report queued (`startReport`) and read its error (§10.18), then key on it |
| an `executionId` of `""` (`The report run could not be recorded …`) | the run could not be recorded and cannot be polled (§10.17): a storage failure, or a concurrency rule in the report's saved definition that refuses a new record | the storage failure: an administrator's matter, no change to the app; the concurrency rule: correct it through `manage-report`, a design change and a full amend (D-97) |
| Download PDF: "The report run returned no file to download" (`no-file`, `reports.js`), or in `ReportView` `"<slug>" is not a report with pdf output.` | the finished run has no `downloadUrl` naming a file (§10.6, §10.17), so the report produced no file | its output is not `pdf` (each downloadable view is an `html` report with output `pdf`, F30): correct it through `manage-report` as a design change, a full amend; otherwise an administrator's matter, no change to the app (D-97) |
| a 500 with a `Render Engine …` message | the rendering service failed (§11) | an administrator's matter; no change to the app |
| an empty preview or a PDF from an `interactive` report, or `"<slug>" is not an HTML report with html output, so it has no preview.` | only `html` reports are used (F30) | a design change: a full amend |
| the same figures for every user | a data-view source runs without the user's identity (§14.42, "Data views run without the caller's data access") | a design matter (F30): change the sources, a full amend |

`This report is not published yet.`, `Check the report inputs: …` and `The report run could not be recorded …` are `reportProblem`'s texts for the 404, the 400 and the `""` execution id above.

## Offline

| Sees | Cause | What to do |
|---|---|---|
| offline, the browser's error page or "Unknown error" | the app opens offline only on a browser where it was opened online before while the Portal's worker controlled the page, only from a production Portal and only when the API base path is `/api` (§3.7, F44) | open it online once; no change to the app |
| data, saves and actions failing offline in an online-only app | expected: only the Portal route, the resolves and the entry file are kept (§3.7, F44, D-94) | nothing changes |
| an app built for offline reading or edits whose Portal pages are not saved for offline use (`offlinePageStatus()` `off`) | its published `offline` is `false` (§6.2; `app.md` §6.2, §6.8) | a manifests-only amend sets it, then the republish (D-95) |
| "Not signed in" while offline | the sign-in expired: no token is handed over offline once the stored one has 60 s or less left (§3.6, §6.4) | sign in again when online; no change to the app |
| another user's menu or pages shown offline | the Portal's copies belong to the browser, not the user, and survive only when that user did not sign out (§3.7) | sign out; the Portal's matter, no change to the app |
| an app's own Cache API data gone after a Portal update, or a service worker it registered | a Portal worker update deletes every other cache, and an app's worker replaces the Portal's (§6.3); this breaks F44 | a full amend onto IndexedDB through `appDbName` (F44) |
| kept data not shown, a conflict, or a queue that does not empty | the app's own offline reading or edits (F44) | read `offline.md` |

## Build and dependency checks

| Sees | Cause | What to do |
|---|---|---|
| `verify` stops on `lockfile:` | a `package-lock.json` missing or out of step with `package.json` (D-103) | `npm install`, keep the lockfile it writes, then `npm ci`; never delete it (F13) |
| `verify` stops on a security rule (`html-sink`, `code-eval`, `url-scheme`, `remote-code`), with the file and the fix in the message | the source breaks the rule (D-103) | fix it in the source as the message says: a full amend; never waived (F15, F43) |
| `verify` stops on `audit:`: a high or critical advisory in a package that ships | a known vulnerability in a package the app ships (D-103) | the "update packages" amend (`amend.md`, "Packages at an amend", F19), or the accepted risk: a `decision` in LLD-2 §8a and its GHSA id in `src/pivotly/audit-accepted.json` |
| `verify` stops on `audit: npm audit did not run (…)` | the audit could not reach the npm registry (D-103) | give it network access and run `verify` again; or set `VERIFY_SKIP_AUDIT=1`, which is not a pass: tell the user and ask before the upload (F15) |
| `verify` warns `audit SKIPPED` | `VERIFY_SKIP_AUDIT=1` was set, so the audit did not run (D-103) | tell the user and ask before the upload (F15) |
| `npm ci` refuses because `package.json` and the lockfile differ | the lockfile is out of step (D-103) | `npm install` once (F13) |
| `verify` warns about the Node version | another Node major; Node 26 is the pinned LTS (D-103) | not blocking |
| a date picker that throws when a date is picked (`… is not a function`), after an app moved to Mantine 8 or later | page code calling `Date` methods on a picker's value, or a `TypedInput` from before D-103 | page code: rewrite it as `frontend.md`, "Packages and security checks", says; a `TypedInput`: the step-0 refresh replaces it. A full amend either way (F19, D-103) |
| a stored date shown one day early, in any app built before D-103 | its `TypedInput` predates the fix | the step-0 refresh replaces it: a full amend (F19, D-103) |
