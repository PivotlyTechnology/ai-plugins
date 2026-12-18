# Offline (F44)

Read when offline comes up: the description asks for it (Steps 2–4), a port finds offline features (Step 1b,
F43), an amend adds offline, a user reports offline behaviour, or the live app has an `offline: true` the design
does not record (an amend's step 0, or the manifest at Step 9, D-95). It applies to every build mode that builds code; in index.html
mode the file is fixed, and a file that keeps data or edits offline is checked against "Shared devices",
"Offline reading", "Offline edits" and "What an app never does, and what `verify` fails" below at Step 3, like
any other call it makes (F26, F44).

## What the platform gives offline

F44 point 1, in full:

1. **The Portal's copies.** In a production Portal build, the Portal's service worker keeps, from visits made
   while it controlled the Portal page, the Portal's route, the app and page resolve answers and the app's entry
   file, and serves them when the network fails or takes over 6 seconds (§3.7). It matches the
   `/api/v3/native-apps/` segment anywhere in the request path, which the Portal always sends after its
   configured API URL, so these copies are kept on any deployment, and it matches page loads of the Portal's
   `/applications/{app_slug}…` route separately (§3.7).
2. **Reopening offline.** An app opened online so on a browser therefore reopens offline, with the claims and
   pages of that earlier visit, while the Portal still hands it a token. The bridge then reports `offline`, a
   snapshot taken at each reply (§3.6), and the layout shows the Offline indicator (P5); in
   `src/pivotly/bridge.js`, `status()` is `offline` only while a token is held.
3. **Nothing else is kept.** Every write, upload and action fails offline (the app sees a network error, not an
   HTTP status, §3.7). A read waits until the connection is back (the query library holds it, so its page keeps
   showing that it loads) or fails (D-367). Data a page loaded stays on screen only until a reload: the query
   cache is in memory (F44).
4. **The sign-in.** The token is the Portal's stored one while it has more than 60 s left, then `undefined`, and
   the app shows "Not signed in" (§3.6, §6.4, P5): offline use ends when the sign-in expires. The identity
   provider sets how long it lasts; the docs don't state it (§3.6). With no stored sign-in the Portal shows
   nothing offline (§3.6).
5. **Whose copies.** The copies belong to the browser profile, not the user. Sign-out, in any tab, deletes them
   and clears local and session storage, so an app's `appStorage` data goes too, while IndexedDB survives
   sign-out and worker updates. The worker deletes every other cache each time it updates, and it runs only in
   production builds, so offline cannot be tried in the preview or on a dev server (§3.7, §6.3).
6. **No identity.** The bridge carries no user identity (§3.6, §6.2).
7. **`offline: true`.** An app published with `offline: true` has its Portal pages saved for offline use when it
   is opened, and `offlinePageStatus()` (`src/pivotly/bridge.js`) reports that save: `off`, `saving`, `saved`,
   `failed` or `unavailable` (§6.2), `null` when nothing was reported. `offline` is a key of the app manifest (`app.md` §6.2, §9.1), set as
   "The app manifest's `offline`" below says (D-95).

## The three levels

| Level | What is built | What the user sees offline |
|---|---|---|
| Online-only (the default for every app) | nothing more | "What the platform gives offline" above |
| Offline reading | "Offline reading" below | kept data, with the time it was saved |
| Offline edits | "Offline edits" below, on top of offline reading | queued edits, sent when back online |

**When offline is raised (F44 point 2).** Only when the description or a change asks for it (field work, no
signal, offline use), a port finds offline features (F43), a user reports offline behaviour, or a live
`offline: true` is not in the design. It is never an intake field.
Offline reading is built when the user asks for it; offline edits only after their own block. The level chosen
is a `decision` recorded in LLD-2 (F44).

**The decision block (F37).** One block, each line on its own:

```
**<n>. Offline**
**Found:** what was asked, and where
**Default:** offline reading only
**Other option:** offline edits, with their limits: only inserts, and updates or deletes on domains with track_versions; a conflict is settled by the user; a bundle sent as an array, process-engine actions, uploads, report runs and workflow, script or prompt starts are never queued
```

Inside the design gate's summary it is one of the numbered decisions. Asked on its own, outside that summary,
it ends with F37's **Next** block, offline reading first as recommended:

**Next** — **Reply:** 'offline reading' (recommended), or 'offline edits'. **Then:** I'll ask
whether more than one person uses this app in the same browser, then record the level in LLD-2.

Through the host's constrained-choice control when it has one: 'Offline reading' (recommended) and 'Offline
edits', each with a one-line description, plus free text; the question ends with the **Then:** line, and the
block is shown in full first in a message the user sees, never only inside the control (F37).

**LLD-2's "Offline" section** names the level and says in plain words what the user sees offline ("What the
platform gives offline" above for online-only); for offline reading or edits it also records the answer to the
question in "Shared devices" below and its risk (F44).

## The app manifest's `offline`

F44 point 2 and D-95:

- The app manifest's `offline` follows the level and is always sent: `true` for offline reading or offline
  edits, `false` for online-only. In index.html mode it follows the "Offline level" line of the intake record's
  "1. App", set at the Step 3 checks or by the question about a live `offline: true`; online-only when it has
  none (F26, F44).
- Publish copies it and the Portal reads it from the published app (`app.md` §9.1; absent or `null` is published
  as `false`, `app.md` §6.2), so a change of `offline` alone is a manifests-only amend with a republish and no
  rebuild (F44).
- A live `offline: true` that the design does not record (set outside this skill) is shown with what it does
  ("What the platform gives offline" above, point 7) and asked about once before it is changed (D-95): at an
  amend's step 0, or when the manifest is composed at Step 9. The answer sets the level and the manifest together.

## Shared devices

Before offline reading or edits are built, ask once, in exactly these words: "Will more than one person use this app in the same browser?" (F44 point 3)

| Answer | Then |
|---|---|
| Yes | The app stays online-only; say why: the Portal's copies and this app's kept data belong to the browser, and an app opened offline cannot tell who is signed in (§3.6, §3.7). |
| No | The level is built; the answer and that risk are recorded in LLD-2. |

## Offline reading

F44 point 4 (D-86, D-94):

| Rule | Detail |
|---|---|
| Where | IndexedDB, in a database named with `appDbName(name)` from `src/pivotly/storage.js` (`pivotly.app.<app_slug>.<name>`); never `localStorage` for records, never the Cache API (P12). The scaffold ships `appDbName()` and no other offline helper: the rest is page code written to these rules. |
| What | only data a page already reads, through the same calls and access, within F20's bounded reads; rows of a domain in `multi_tenant_domains` keep their tenant |
| How it is read | with `{ networkMode: 'always' }` (the third argument of `useDomainList`), since offline the query library otherwise never calls the read function, and that function gives the kept copy when the call fails for lack of a connection (D-381) |
| When saved | each kept set records when it was saved, and a page showing kept data says "Saved <time>" |
| The owner | the user id from `/v3/me` (§10.19, `useMe()`), recorded while online (`/v3/me` is not kept offline, §3.7); opening the app online as another user deletes this app's kept data first, never the queue of "Offline edits" below (D-392) |
| Never | the token |

## Offline edits

F44 point 5, in full:

1. **The queue.** In an `appDbName` database; each entry holds its owner, its time, the call, and for an update or
   delete the record's `version_token` and `subversion` as the user saw them.
2. **What is queued.** Core Data has no idempotency key, and outside first-write-wins attributes a stale write
   overwrites without warning (`core-data.md` §3.5, and §10.1, "Runtime behaviour", its "Concurrency:
   first-write-wins" and "Idempotency" paragraphs), so only inserts, and updates or deletes on domains with `track_versions`.
3. **Inserts.** An insert carries a `core_record_id` the app made and is sent with `latency: synchronous` (only a
   synchronous write answers 409); a replay answered 409, or 400 `BUNDLE_FAILED` for an insert with child records
   (F20, D-318), reads that record and marks the entry sent when it is there (with `coreDataRead` by id, never
   `wasSaved`, which also answers false when its read fails, D-391).
4. **Updates and deletes.** Before one is sent, the record is read and its `version_token` and `subversion` compared
   (an update of an attribute that doesn't count for versioning changes only `subversion`, `core-data.md` §6.1); a
   different one is a conflict the user settles (keep mine, keep theirs, edit), never sent unasked. It is then sent
   with the token just read (F20, D-315).

   An update with child records (`_expands`) is queued only when each child's domain meets the same conditions.
   Its entry also keeps each existing child's `version_token` and `subversion`, compared and settled the same way
   and then sent with that child's own token just read, and a new child's own `core_record_id` (F20). Before any
   comparison its new children are read by that id: one that is there means the whole entry was saved, since it is
   saved whole or not at all, so the entry is marked sent (D-318, D-321).

   An earlier try may have been saved although its answer was lost, so after the record is read and before any
   comparison, an update whose values the record (and each child it names) already holds, and a delete whose
   record is gone, are marked sent; an update whose record is gone is refused (point 5), not sent, since the platform
   can store a change to a deleted record and answer success (`core-data.md` §10.1, "Soft-deleted records", D-391).
   Values are compared as stored: an empty text equals `null`, and dates and
   numbers are compared by value.

   Entries for one record are settled in order: while an earlier one is unsent, the later ones wait, and after it
   is sent the next one is compared with the versions the record has then. A record whose own insert is still
   queued is edited by changing that insert's values, also after a refusal; only when a try's outcome is not known
   (no answer, 500, 502, 503 or 504, D-391) is the insert sent again first, and the edit made once it is marked sent
   (D-339).
5. **Sending.** Entries are sent only online, with a fresh token (§6.4), after a live check of the permission
   (`checkMyPermission`, §10.20), one at a time in order, in a round. A round starts when the app opens, when the
   browser fires `online`, when the bridge has a token again (`onStatusChange`), when an entry is added and when the
   user asks for it; online here is `navigator.onLine`, not the bridge's `offline`, a snapshot (§3.6). One round runs
   at a time.

   An insert that failed in any way is first looked up by its id, as point 3 says, and marked sent when it is there.
   Any other failure is one of two kinds (D-391):

   | Kind | Failures | What happens |
   |---|---|---|
   | Try later | no answer (`status` 0, P5's 30 s limit included), 401, 429, 502, 503 or 504, from any call of the try | the entry stays queued with its message and the round stops |
   | Refused | every other failure that is not one of the cases above (already saved, a conflict), a skipped write and a permission check that answers no included | the entry is kept and shown as not saved, with its reason (`writeErrorText`), and no round sends it again, until the user edits it, retries it or discards it |

   - A refused entry holds back only its own record. The later entries of that record wait, never another record's.
   - Any unsent entry can be discarded, after a confirmation. With an insert, the record's later entries go too; for an entry whose outcome is not known, the confirmation says that the edit may already be saved.
   - Sign out never waits for the queue. The queue survives sign-out ("What the platform gives offline" above, D-391).
   - A save that dropped fields (`notWritten`) is marked sent and names them (`notSavedText`, D-325).
6. **What the user sees.** The layout shows the count of unsent edits, the refused ones named apart; an entry of
   another owner is never sent or shown.
   - An entry with no owner is shown as the signed-in user's, never hidden. It was made while the user was not known (`/v3/me` had not answered, or a source's queue moved over without an owner, "Ported sources" below); it is counted as theirs and takes their id before it is sent (D-392).
   - While the user is not known, as on every offline reopening, the owner last recorded in this browser ("Offline reading" above) stands in for what is shown and counted, and nothing is sent: each round first asks `getMe()` again, since `useMe()` asks only once (D-392).
   - Another user opening the app never deletes the queue. Only the kept data is deleted ("Offline reading" above, D-392).
7. **Never queued.** A bundle sent as an array, process-engine actions, uploads, report runs and workflow, script or prompt starts.
8. **Sign-in expiry.** The queue survives a sign-in expiry and is sent after the next sign-in.

## What an app never does, and what `verify` fails

F44 point 6 and P12. The frame shares the Portal's origin and storage: a worker registered from the app's frame
would replace the Portal's, and the Portal's worker deletes caches it does not know when it updates (§3.7, §6.3).

| An app never | `verify` |
|---|---|
| Registers, unregisters or messages a service worker (`navigator.serviceWorker`, `ServiceWorkerRegistration`) | fails |
| Uses the Cache API (`caches.open`, `delete`, `keys`, `match`, `matchAll`, `has`) | fails |
| Lists IndexedDB databases (`indexedDB.databases()`) | fails |
| Opens or deletes a database not named by `appDbName` (`indexedDB.open` / `deleteDatabase`, `openDB` / `deleteDB`, `new Dexie`) | fails |
| Calls `localStorage.clear()` / `sessionStorage.clear()` (P12) | fails |
| Stores the token | cannot detect it; fails only dev-token names and JWT-shaped strings (P11) |
| Keeps working in a grace mode once the token is `undefined` (P5) | not checked |

For a ported file only the database-name check can be waived, under `storage` in `src/pivotly/ported.json`, and
only for the one-time move in "Ported sources" below (F43, F44).

## Ported sources

F44 point 7 (F43): each offline feature found is one block (F37), with this default:

| Feature found | Default |
|---|---|
| Its own app-shell cache | replaced: the Portal keeps the shell |
| Its own service worker or Cache API | removed, not a choice |
| A stored token | removed, not a choice; the port's first run deletes that stored copy, touching only that key |
| A data cache | kept as offline reading when it meets "Shared devices" and "Offline reading" above, else adapted to them |
| A write queue | kept as offline edits when it meets "Shared devices" and "Offline edits" above, else adapted |
| A database or key not named with the app's prefix | renamed, with a one-time move of the old data on the first run |

The move and the stored-token deletion are one new file, `src/port/migrate.js`, listed in
`src/pivotly/ported.json` with `storage` waived and a `why` naming F44 point 7 (the only waived file that is not
kept word for word). It is removed, with its entry, at the first amend after the old data is gone (F44).

Unsent edits in the source's queue are a check-list row: sent before the switch, or carried over by the move
(F44).

## Testing

F44 point 8: offline rows (the Testing Strategy's "Offline", and a port's check list) run only on the deployed
Portal, after each page is opened online once on that browser with the Portal's worker active. The preview and
the dev server cannot run them: the Portal's worker runs only in production builds (§3.7, §6.3). A row is
recorded only when observed (F18).

| Row | Expected |
|---|---|
| Opening offline | the app opens; the Offline indicator shows (P5) |
| Kept data | shown with its time ("Saved <time>") |
| An edit | queued offline, then sent when back online |
| A conflict | the user settles it (keep mine, keep theirs, edit) |
| An edit the server refuses | shown with its reason, not sent again, while an edit of another record is sent (D-391) |
| Another user | kept data deleted; the other's edits neither sent nor shown |
| Sign-in expiry | "Not signed in"; the queue kept |
| An older build served after 6 seconds | the Portal's stored entry file, while the API is slow (§3.7; `troubleshooting.md`) |
