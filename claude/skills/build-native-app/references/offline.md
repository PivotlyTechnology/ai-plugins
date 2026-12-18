# Offline

Read when offline comes up: the description asks for it (Steps 2–4), a port finds offline features (Step 1b), an
amend adds offline, a user reports offline behaviour, or the live app has an `offline: true` the design does not
record (an amend's step 0, or the manifest at Step 9, D-95). It applies to every build mode that builds code; in
index.html mode the file is fixed, and a file that keeps data or edits offline is checked against "Shared devices",
"Offline reading", "Offline edits" and "What an app never does" below at Step 3, like any other call it makes (F44,
D-94, F26).

## What the platform gives offline

F44 point 1 (D-86):

1. **The Portal's copies.** In a production Portal build, the Portal's service worker keeps, from visits made while
   it controlled the Portal page, the Portal's route, the app and page resolve answers and the app's entry file, and
   serves them when the network fails or takes over 6 seconds (§3.7). It matches the `/api/v3/native-apps/` segment
   anywhere in the request path, which the Portal always sends after its configured API URL, so these copies are
   kept on any deployment; page loads of the Portal's `/applications/{app_slug}…` route are matched separately (§3.7,
   backend-confirmed 2026-12-12).
2. **Reopening.** An app opened online on a browser therefore reopens offline, with the claims and pages of that
   earlier visit, while the Portal still hands it a token. The bridge then reports `offline`, a snapshot taken at
   each reply (§3.6, §6.2), and the layout shows the Offline indicator (P5).
3. **Nothing else is kept.** Every write, upload and action fails offline at once; a read waits until the connection
   is back (the query library holds it, so its page keeps showing that it loads) or fails (D-367); data a page
   loaded stays on screen only until a reload (the query cache is in memory). The worker never keeps data reads or
   writes (§3.7).
4. **The token.** The Portal hands over its stored token while it has more than 60 s left, then `undefined`, and the
   app shows "Not signed in" (P5, §3.6, §6.4): offline use ends when the sign-in expires (the identity provider sets
   how long it lasts; the reference does not state it, §3.6). With no stored sign-in the Portal shows nothing
   offline (§3.6).
5. **Whose copies.** They belong to the browser profile, not the user (§3.7). Sign-out, in any tab, deletes them and
   clears `localStorage` (except `persist:root` and `portal:signed-out`) and `sessionStorage`, so an app's
   `appStorage` data goes too; IndexedDB survives sign-out and worker updates (§3.7, §6.3).
6. **Worker updates.** Each new worker version deletes every other cache, an app's included; the worker runs only
   in production builds, so offline cannot be tried in the preview or on a dev server (§3.7, §6.3).
7. **No identity.** The bridge carries no user identity (§3.6, §6.2).
8. **Saving pages ahead.** An app published with `offline: true` has its Portal pages saved for offline use when it
   is opened, and `offlinePageStatus()` reports that save (`off`, `saving`, `saved`, `failed`, `unavailable`, §6.2).
   `offline` is a key of the app manifest (`app.md` §6.2, §9.1), set as "The manifest's `offline`" below says.

## The three levels

Online-only (the default for every app), offline reading, offline edits (F44 point 2). Online-only builds nothing
more.

Offline is raised only when the description or a change asks for it (field work, no signal, offline use), a port
finds offline features (F43), a user reports offline behaviour, or a live `offline: true` is not in the design; it is
never an intake field. Offline reading is built when the user asks for it; offline edits only after their own block.
The level chosen is a `decision` recorded in LLD-2 (F10, F44), whose "Offline" section names the level and says in
plain words what the user sees offline (for online-only, what "What the platform gives offline" above describes).

The levels' block, laid out as F37 says:

**<n>. Offline**
**Found:** what was asked, and where
**Default:** offline reading only
**Other option:** offline edits, with the limits in "Offline edits" below (only inserts, and updates or deletes on domains with `track_versions`; conflicts settled by the user; what is never queued)

Asked on its own, outside the design gate's summary, it ends with F37's **Next** block: **Reply:** 'offline reading'
(recommended) or 'offline edits'; **Then:** the shared-devices question, then the level recorded in LLD-2.

## The manifest's `offline`

The app manifest's `offline` follows the level and is always sent: `true` for offline reading or offline edits,
`false` for online-only (F44 point 2, F17). In index.html mode it comes from the "Offline level" line of the intake
record's "1. App", set at the Step 3 checks or by the question below; online-only when it has none.

Publish copies it and the Portal reads it from the published app (`app.md` §9.1), so a change of `offline` alone is a
manifests-only amend with a republish and no rebuild (F19, D-95).

A live `offline: true` that the design does not record (set outside this skill) is shown with what it does and asked
about once before it is changed; the answer sets the level and the manifest together (D-95).

## Shared devices

Before offline reading or edits are built, ask once, in exactly these words (F44 point 3):

"Will more than one person use this app in the same browser?"

| Answer | Then |
|---|---|
| Yes | the app stays online-only; say why: the Portal's copies and this app's kept data belong to the browser, and an app opened offline cannot tell who is signed in (§3.6, §3.7) |
| No | the level is built; the answer and that risk are recorded in LLD-2 |

## Offline reading

F44 point 4:

- Kept in IndexedDB, in a database named with `appDbName(name)` from `src/pivotly/storage.js`
  (`pivotly.app.<app_slug>.<name>`); never `localStorage` for records, never the Cache API (P12).
- Only data a page already reads, through the same calls and access, within F20's bounded reads. Such a read is made
  with `{ networkMode: 'always' }` (the third argument of `useDomainList`), since offline the query library otherwise
  never calls the read function, and that function gives the kept copy when the call fails for lack of a connection
  (D-381). Rows of a domain in `multi_tenant_domains` keep their tenant.
- Each kept set records when it was saved, and a page showing kept data says "Saved <time>".
- The owner is the user id from `/v3/me` (§10.19, `useMe()`), recorded while online. Opening the app online as another
  user deletes this app's kept data first, never the queue of "Offline edits" below (D-392).
- Never the token.

## Offline edits

F44 point 5. Core Data has no idempotency key, and outside first-write-wins attributes a stale write overwrites
without warning (`core-data.md` §3.5, §10.1, "Runtime behaviour"), so:

1. **What is queued.** A queue in an `appDbName` database, each entry holding its owner, its time, the call, and for
   an update or delete the record's `version_token` and `subversion` as the user saw them. Only inserts, and updates
   or deletes on domains with `track_versions`.
2. **Inserts.** An insert carries a `core_record_id` the app made (`newRecordId()`) and is sent with
   `latency: synchronous` (only a synchronous write answers 409). A replay answered 409, or 400 `BUNDLE_FAILED` for an
   insert with child records (F20, D-318), reads that record with `coreDataRead` by id, never `wasSaved` (which also
   answers false when its read fails, D-391), and marks the entry sent when it is there.
3. **Updates and deletes.** Before one is sent, the record is read and its `version_token` and `subversion` compared
   (an update of an attribute that doesn't count for versioning changes only `subversion`, `core-data.md` §6.1). A
   different one is a conflict the user settles (keep mine, keep theirs, edit), never sent unasked; the write is then
   sent with the token just read (F20, D-315, D-320).
4. **Child records.** An update with child records (`_expands`) is queued only when each child's domain meets the
   same conditions. Its entry also keeps each existing child's `version_token` and `subversion`, compared and settled
   the same way and sent with that child's own token just read, and each new child's own `core_record_id`. Before any
   comparison its new children are read by that id: one that is there means the whole entry was saved (it is saved
   whole or not at all), so the entry is marked sent (D-318, D-321).
5. **Already saved.** After the record is read and before any comparison, an update whose values the record (and each
   child it names) already holds, and a delete whose record is gone, are marked sent. An update whose record is gone
   is refused, not sent, since the platform can store a change to a deleted record and answer success (`core-data.md`
   §10.1, D-391). Values are compared as stored: an empty text equals `null`; dates and numbers by value.
6. **Order.** The entries of one record are settled in order: while an earlier one is unsent, the later ones wait,
   and after it is sent the next one is compared with the versions the record has then. A record whose own insert is
   still queued is edited by changing that insert's values, also after a refusal; only when a try's outcome is not
   known (no answer, 500, 502, 503 or 504) is the insert sent again first, and the edit made once it is marked sent
   (D-339, D-391).
7. **Sending.** Only online, with a fresh token, after a live check of the permission (`checkMyPermission`, §10.20),
   one at a time in order. A round starts when the app opens, when the browser fires `online`, when the bridge has a
   token again (`onStatusChange`, P5), when an entry is added and when the user asks for it; online here is
   `navigator.onLine`, not the bridge's `offline`, a snapshot (§6.2). One round runs at a time. An insert that failed
   in any way is first looked up by its id, as in point 2, and marked sent when it is there.

Any other failure is one of two kinds (D-391):

| Kind | Statuses | What happens |
|---|---|---|
| Try later | no answer (`status` 0, P5's 30 s limit included), 401, 429, 502, 503 or 504, from any call of the try | the entry stays queued with its message and the round stops |
| Refused | every other failure that is not a case above (already saved, a conflict), a skipped write and a permission check that answers no included | kept and shown as not saved, with its reason (`writeErrorText`); no round sends it again; kept until the user edits, retries or discards it |

A refused entry holds back only its own record.
Any unsent entry can be discarded, after a confirmation.
Sign out never waits for the queue.
An entry with no owner is shown as the signed-in user's, never hidden.
Another user opening the app never deletes the queue.

- A refused entry holds back only the later entries of its own record, never another record's. Discarding an insert
  also discards the record's later entries; for an entry whose outcome is not known, the confirmation says the edit
  may already be saved (D-391). The queue survives sign-out (§3.7).
- A save that dropped fields (`notWritten`) is marked sent and names them (`notSavedText`, D-325).
- The layout shows the count of unsent edits, the refused ones named apart; an entry of another owner is never sent
  or shown (D-392).
- An entry made while the user was not known (`/v3/me` had not answered, or a source's queue moved over without an
  owner) has no owner: it is counted and shown as the signed-in user's own and takes their id before it is sent.
  While the user is not known, as on every offline reopening, the owner last recorded in this browser stands in for
  what is shown and counted, and nothing is sent: each round first asks `getMe()` again, since `useMe()` asks only
  once (D-392).
- Never queued: a bundle sent as an array, process-engine actions, uploads, report runs and workflow, script or
  prompt starts. The queue survives a sign-in expiry and is sent after the next sign-in.

## What an app never does

F44 point 6, P12: an app never registers, unregisters or messages a service worker, never uses the Cache API, never
lists IndexedDB databases (`indexedDB.databases()`), never opens or deletes a database not named by `appDbName`, and
never stores the token; no grace mode keeps the app working once the token is `undefined` (P5). The frame shares the
Portal's storage, Cache Storage included (§6.3).

`verify` fails each of these except a stored token, which it cannot detect (it fails only dev-token names and
JWT-shaped strings, P11). For a ported file only the database-name check can be waived, under `storage`, and only
for the one-time move in "Ported sources" below.

## Ported sources

F44 point 7, F43. Each offline feature found is one feature-choice block with this default:

| Found in the source | Default |
|---|---|
| its own app-shell cache | replaced (the Portal keeps the shell) |
| its own service worker or Cache API | removed, not a choice |
| a stored token | removed, not a choice; the port's first run deletes that stored copy, touching only that key |
| a data cache | kept as offline reading when it meets "Shared devices" and "Offline reading" above, else adapted to them |
| a write queue | kept as offline edits when it meets "Shared devices" and "Offline edits" above, else adapted |
| a database or key not named with the app's prefix | renamed, with a one-time move of the old data on the first run |

The move and the stored-token deletion are one new file, `src/port/migrate.js`, listed in `src/pivotly/ported.json`
with `storage` waived and a `why` naming F44 point 7 (the only waived file that is not kept word for word); it is
removed, with its entry, at the first amend after the old data is gone (D-98). It never removes a Portal key §3.7
names or another app's key (P12).

Unsent edits in the source's queue are a check-list row: sent before the switch, or carried over by the move.

## Testing

F44 point 8: offline rows (the Testing Strategy's "Offline", and a port's check list) run only on the deployed Portal,
after each page is opened online once on that browser with the Portal's worker active. The preview and the dev
server cannot run them (the worker runs only in production builds, §3.7, §6.3). A row is recorded only when observed
(F18).

| Row | What should happen |
|---|---|
| opening offline | the app opens; the Offline indicator shows (P5) |
| kept data | shown with "Saved <time>" |
| an edit queued | sent when back online |
| a conflict | the user settles it (keep mine, keep theirs, edit) |
| an edit the server refuses | shown with its reason, not sent again, while an edit of another record is sent (D-391) |
| another user | kept data deleted; the other's edits neither sent nor shown |
| sign-in expiry | "Not signed in", the queue kept |
| an older build served after 6 seconds | as `troubleshooting.md` says (§3.7) |
