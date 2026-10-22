# Troubleshooting

## Four rules first

1. **Read the real answer first.** The Portal shows "Unknown error" for every entry-page failure and only a title
   for most app-resolution failures (§3.7). Ask the user to open the browser's developer tools on the Portal tab,
   reload the app, and read the status and response body of the request whose address ends in
   `/native-apps/<app_slug>/app` (the entry page) or `/native-apps/<app_slug>/resolve` (the resolution). The rows
   are keyed on what they show; never guess a cause from "Unknown error" alone.
2. **Fixing the served file.** The skill never deletes, renames or overwrites a stored file: its files calls have
   no delete (F2), it never overwrites (F16), and the entry file is read live (§6.5). Every fix that changes the
   served file is: a new `v<N>/` folder → upload → landing check → `runtime_package.path` set to that folder's id
   (LLD-4, `manifests/app.json`) → in the build modes, the new kit (`upload.md`, "The app kit") → save the app →
   republish (F6, F16, F18). When a `v<N>/` folder that already passes the landing check exists (its file's size
   equal to the size recorded for that folder; a differing size or none recorded fails it, F16, D-52) and is the
   folder of the latest "Uploaded files" line (or the intake record's last "Version folder" line), never an older
   `v<N>/` and never a folder whose stored content cannot be read or whose entry file is missing (§3.7 rows 10–14a,
   the live folder included: then the new `v<N>/` itself), only repoint `path`, save, republish and, in the build
   modes, pack the kit again (D-44). Below, "the new `v<N>/` sequence" means this; with the same verified build it is a package fix (D-23), with a rebuilt file the full amend.
3. **Every fix names its kind** (F19, D-23, D-28). Repointing `path`, an `entry_file` correction, the same verified
   build into a new `v<N>/`, or a `runtime_services.data` correction is a package fix (the short amend); anything
   that changes the source or a baked value is the full amend; both run as `amend.md` says. Publishing or
   republishing, unchanged, an item the design already uses is a publish-only fix, not an amend. An app without a
   design set or source (a `plain_html` app, or one whose copies cannot be restored) makes a package fix's calls on
   their own cards without markers, and a full amend there is one of F28's paths (a corrected file is path 1;
   `update-without-source.md`, D-36). Every fix in the rows names one of these kinds; a grant, signing in again or
   an administrator's matter changes nothing in the app, and the row says so.
4. **A missing permission is a blocker** (F5, F18): name it and what it is needed for; a Pivotly administrator
   grants it or adjusts the role (F2); continue only after the user says it is granted.

## The app doesn't open — resolution step

What the Portal shows before the entry page (§3.7, `app.md` §10.1):

| Sees | Cause | What to do |
|---|---|---|
| "Access denied" (any 403), bare body | no `app.resolve` (§3.4) | a grant (F5, F18); no change to the app |
| "Access denied", `APP_ACCESS_DENIED` | no `app.access`, including access granted only through a tenant assignment (§3.7) | grant it without a tenant; no change to the app |
| "Not found" (404) | the app is not published | publish it, pages first: a publish-only fix (D-28) |
| "Not found" (404) | the slug is over 100 characters: it never opens (P16) | a slug cannot change (`app.md` §6.1): replacing it is a design change, a full amend (F19) |
| "Error" + a 401 message (`Missing bearer token`, `Token validation failed`, …) | the token was refused (§3.2) | sign in again; no change to the app |
| "Error" + `Authenticated user was not found in IAM` | no platform user record (§3.3) | an administrator creates or fixes it; no change to the app |
| "Error" + `Data source unresolved` | a domain in the app's `runtime_services.data` is not published | remove it from `runtime_services.data`, which stays empty, then save and republish: a package fix (F17, F19, F20) |
| "Error" + `Internal server error` | the platform could not check the token (for example the identity provider's key set is unreachable) or a platform fault (§3.2) | an administrator's matter; nothing in the app fixes it |
| "Error" + any other message, or none (`App resolve exception`, `Failed to check authorization via …`, `Failed to fetch user by …`, `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`) | a platform fault | an administrator's matter; no change to the app |

## The app doesn't open — entry page

"Failed to load app" / "Unknown error" for every failure; read the entry page's real answer (§3.7, §14.1). Rows
8–11 (the package checks) run before the access check: fix the package, and a 403 can still follow; rows 13–14a
(reading the stored content) run after it, which the caller has then passed (§3.7).

| Sees (status, message) | Cause | What to do |
|---|---|---|
| 401 `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed` (rows 1–4) | the token was refused; the Portal retried once | sign in again; no change to the app |
| 401 `USER_NOT_IN_IAM` (row 5) | no platform user record (§3.3) | an administrator creates it; no change to the app |
| 403 bare `{"error":"Authorization failed. …"}` (row 6) | no `app.view` | a grant (F5); no change to the app |
| 500 `Failed to check authorization via …` (row 7) | the permission check could not run (the Portal never sends `X-Tenant-Id`) | an administrator's matter; no change to the app |
| 404 `App "<app_slug>" has no active published record. not found` (row 8) | the app was never published | publish it, pages first: a publish-only fix (D-28) |
| 500 `Internal server error` (row 9) | the published `runtime_package.path` is not a UUID, or `path` / `entry_file` is missing (§6.5) | read the published values through `manage-app`; set `runtime_package` to F6's values (`path` the `v<N>/` folder's id, `entry_file` `index.html`), save, republish: a package fix |
| 500 `Internal server error` (row 13) | the stored content cannot be read (local storage) | the new `v<N>/` sequence; if it persists, an administrator checks the storage |
| 404 `Entry file not found` (row 10) | the published `entry_file` is not exactly `index.html` (case-sensitive, untrimmed) | correct it: a package fix (P14) |
| 404 `Entry file not found` (row 10) | no item named exactly `index.html` directly in the `path` folder, or it was deleted or renamed after publishing (§6.5) | repoint only to the folder of the latest "Uploaded files" line when it is not this one and passes its landing check; else the new `v<N>/` sequence (F16, D-52) |
| 404 `Entry file not found at path "…"`, another storage-service status, or 500 `Failed to parse blob URL: …` (rows 14, 14a) | cloud storage returned no content | the new `v<N>/` sequence |
| 409 `File storage path is missing` (row 11) | a folder, or an item without content, named `index.html` | the new `v<N>/` sequence |
| 403 `APP_ACCESS_DENIED` (row 12) | no `app.access` | a grant; no change to the app |
| 403 `APP_ACCESS_DENIED` (row 12) | the app cannot resolve completely | the fixes in "The app doesn't open — resolution step" above |
| `[object Object]` in the frame | an empty entry file (§3.7) | the new `v<N>/` sequence with the real build |

## Signed out, or calls rejected

| Sees | Cause | What to do |
|---|---|---|
| a 401 message; token `undefined`; a refresh returning the same token; the whole tab moving to sign-in (§3.2, §3.5, §6.3) | the session, not the app | sign in again; no change to the app |
| "Access not set up" | `USER_NOT_IN_IAM` (§3.3, P5) | an administrator creates the user record; no change to the app |
| "Connecting to Pivotly…" for up to 15 s, then "Not signed in" with Retry | no answer to `PIVOTLY_APP_READY` within the handshake timeout, or no token (P5) | sign in to the Portal and press Retry; a late answer is still accepted and the app recovers without a reload. If it persists while signed in, check the bridge is as shipped (listener first, sender check against `location.origin`, P4); restoring it is a full amend |
| "Failed to load app" with a message and Retry | the app's own resolve failed after it loaded | read the message against `publish.md`, "Publish and resolve answers"; each answer names its kind |
| "Failed to load app" with a bare 403 (`Authorization failed. …`) | the Portal's resolution, which sends no tenant, passed, so the headers the app sends caused it (a baked header tenant, or a supplied file's slug or tenant) | see "Permission answers that look wrong" below |
| "App configuration error … the Portal opened app "X" but this build is for "Y"" | the baked `VITE_PIVOTLY_APP_SLUG` is not the opened app's slug: `path` points at another app's build, or the build was baked with the wrong slug (P2) | repoint `path` to the folder of this app's latest "Uploaded files" line after its landing check (a package fix, F16, D-52), or rebuild with this app's slug and the new `v<N>/` sequence (a full amend, F19) |
| other "App configuration error" texts | wrong baked values | rebuild with the right ones (`baked-values.md`): a full amend |
| the user is signed out of the Portal after using the app | the app cleared or overwrote the Portal's storage (`localStorage.clear()` or unprefixed keys, §6.4) | prefix every key and never clear (P12): a full amend |

## Permission answers that look wrong

| Sees | Cause | What to do |
|---|---|---|
| a 403 or `isAuthorized:false` for a role the user has | claims are evaluated in the `X-App-Slug` context: a role assigned for another app, or only with a tenant the app does not send, does not count (§3.1, §3.4) | an administrator assigns it for this app: a grant, no change to the app. A build baked with another slug shows "App configuration error" instead (see "Signed out, or calls rejected" above) |
| allowed without `X-Tenant-Id`, 403 with it | the header tenant: with `X-App-Slug`, only that tenant's assignments for this app, plus platform roles, count (§3.4, P3) | assign the role with that tenant and the app slug, as `baked-values.md`, "The tenants" says (a grant, no change to the app); if the header tenant was baked only for a multi-tenant domain, switch it to records only (`VITE_PIVOTLY_DATA_TENANT_ID`, no header), on the user's yes; changing or unsetting a baked tenant is a rebuild, a full amend (F19, D-24) |
| "Access denied" on opening although the role is assigned (with a tenant) | 403 `APP_ACCESS_DENIED`: opening counts `app.access` only without a tenant (§3.7, §14.2) | grant it without a tenant (a grant, no change to the app), as "The app doesn't open — resolution step" above says |
| 500 `Failed to check authorization via …` on the app's calls | a malformed `X-Tenant-Id` (the build and `verify` refuse one, P3, P15, so only a supplied file sends one), or the permission check could not run | a corrected file (F28 path 1); else an administrator's matter, no change to the app |

## Page loads but behaves oddly

| Sees | Cause | What to do |
|---|---|---|
| relative URLs or assets fail | no relative URL resolves in the `blob:` frame (§2.3) | absolute API URLs, everything inlined: a full amend (F19) |
| dialogs do nothing | `alert` / `confirm` / `prompt` are blocked (§6.4, P9) | `ConfirmDialog.jsx`: a full amend |
| path routing throws | path-based `pushState` (§2.3, P13) | hash or in-memory routing: a full amend |
| a `target="_top"` link or a `top.location` change does nothing | navigating the Portal tab is blocked (§6.4) | open a new tab with `target="_blank"`: a full amend |
| garbled non-ASCII text | the blob has no charset (§2.3) | `<meta charset="utf-8">`: a full amend |
| a data view returns every row | views are not filtered by caller (§10.18) | filter it with its `p_` parameters: a full amend |
| a live app shows sample data with "Preview · sample data" | the runtime config was not injected: no lowercase `</head>`, or the first one inside an HTML comment or a `<template>` (§6.2, P11) | rebuild the file (on an app without a design set or source: a corrected file from the user, `update-without-source.md` path 1) so it has exactly one lowercase `</head>` and no HTML document inside its code (`verify` checks both, P15), then the new `v<N>/` sequence (a full amend, F19) |
| the app never starts; a SyntaxError and part of a script shown as raw text | the first `</head>` sits inside a script (for example a full HTML document kept in a string), so the inserted config cut that script short (§6.2) | rebuild the file (on an app without a design set or source: a corrected file from the user, `update-without-source.md` path 1) so it has exactly one lowercase `</head>` and no HTML document inside its code (`verify` checks both, P15), then the new `v<N>/` sequence (a full amend, F19) |
| data view 404 `No published function data view found for slug "<slug>". Publish the data view first. not found` | the view is not published (§10.18) | publish it through `manage-data-view`: a publish-only fix |
| data view 500 `Failed to execute data view "<slug>"` | it hides its cause: undeclared, missing or unconvertible `p_` parameters, a parameter that is an array of zero or several elements, or an error from the view's query (§10.18) | the page code or the view's definition changes: a full amend |
| the same 500 | the compiled view is gone after unpublishing a view published more than once (§14.9) | republish it: a publish-only fix |
| the same 500 | another slug differing only by a leading `dvw-` / `dvw_` or by `-` versus `_` shares its compiled view with other parameters (§14.9) | republish this view (a publish-only fix); keep such slugs apart |

## Old version shows up

| Sees | Cause | What to do |
|---|---|---|
| an older build after 6 s or offline | the Portal's service-worker copy (§6.1) | reload when online; no change to the app |
| a change appears without a republish | the entry file is read live on every load: a file replaced in place (§6.5) | the verified build into a new `v<N>/`: a package fix (F19) |

## Cross-origin errors

| Sees | Cause | What to do |
|---|---|---|
| a preflight fails on a custom header | only `Authorization, Content-Type, X-Render-Secret, X-Tenant-Id, X-App-Slug, X-Client-Id, X-Client-Secret` are allowed; `Accept`, which the bridge sets, is CORS-safelisted (§3.6) | remove the header in the page code: a full amend (F19) |
| preflight 403 `Origin not allowed for CORS` | the Portal's origin is not on the list (§3.6) | an administrator's matter; no change to the app |
| a response the browser blocked although the server acted | a request from an origin not on the list is still processed (§3.6) | an administrator fixes the list; no change to the app; never repeat the write |

## The app kit

`<app_slug>-kit.zip` in the app's live `v<N>/` folder (D-42):

| Sees | Cause | What to do |
|---|---|---|
| at an amend, no kit in the folder the Portal link opens | none was stored | fall back to the user's copies (F22), then `update-without-source.md` (F28); nothing in the app changes |
| `kit.py verify` exits 1: `KIT CHECK FAILED — …: do NOT restore or use this kit.` with each problem, or `… is not a readable zip` | an unreadable or incomplete zip, a missing or malformed `kit-manifest.json`, a size or hash that does not match, an unlisted, repeated or unsafe entry, an incomplete `design/` or a wrong `decks` list, or a folder id that differs from the live `runtime_package.path` | never unpack it; ask for the kit in the live folder, or fall back to the user's copies (F22), then `update-without-source.md` (F28) |
| only `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>` | the kit is not wrong by itself | step 0 shows both ids and asks which is right (`amend.md`, "Restoring the design set and source", F19) |
| `kit.py pack` exits 1: `… already exists — a kit is never overwritten` | an earlier kit, or the one downloaded at step 0, is in the working folder | rename it locally (for example `<app_slug>-kit.v<N>.zip`), never delete it, then pack again |
| `kit.py pack` exits 1: `DOCSET INCOMPLETE — the kit was not written` | the design set is incomplete | complete it (F11), then pack again |
| `kit.py unpack` exits 1: `--into … is not empty`, or verify's failures | a used folder, or a failing kit | pass a new or empty folder; verify's failures are handled as when `kit.py verify` exits 1 |
| `kit.py pack`, `verify` or `unpack` exits 2 | a usage error or a path outside the working folder | correct the call (F27) |
| the kit's landing check: nothing landed | the upload did not happen (a 403 is the F5 blocker, never this case) | upload it again into the same `v<N>/` |
| a `<app_slug>-kit (1).zip` or other `(n)` copy, a size that differs, or on a replacement the old kit's `id` | the removal step was skipped, so the Portal refused the upload, or a wrong file | the user removes every wrong `<app_slug>-kit` file and every `(n)` copy in the Files screen (on a replacement, the old kit too), so the folder holds no kit (the skill never deletes or overwrites), then uploads the kit again, as F16 says (D-43, D-44) |
