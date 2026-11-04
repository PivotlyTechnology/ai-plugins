# Offline (F44)

Read this when offline comes up: the description asks for it (Steps 2–4), a port finds offline features (Step 1b), an amend adds offline, a user reports offline behaviour, or the live app has an `offline: true` the design does not record (an amend's step 0, or the manifest at Step 9, D-95). It holds what the platform gives offline and the rules for anything more (F44, D-86, D-94). They apply to every build mode that builds code. In index.html mode the file is fixed: a file that keeps data or edits offline is checked against "Shared devices", "Offline reading", "Offline edits" and "What an app never does" at Step 3, like any other call it makes (F26, F44). Each section gives one numbered point of F44.

## What the platform gives offline

F44 point 1, in full:

**What the platform gives (§3.5–§3.7, §6.2, §6.3).** In a production Portal build, the Portal's service worker keeps, from visits made while it controlled the Portal page, the Portal's route, the app and page resolve answers and the app's entry file, and serves them when the network fails or takes over 6 seconds (§3.7); it matches `/api/v3/` literally, so a deployment whose API base path is not `/api` gets no offline copies. An app opened online so on a browser therefore reopens offline, with the claims and pages of that earlier visit, while the Portal still hands it a token; the bridge then reports `offline`, a snapshot taken at each reply (§3.5), and the layout shows the Offline indicator (P5). Nothing else is kept: every data read, write, upload and action fails offline, and data a page loaded stays on screen only until a reload (the query cache is in memory). The token is the Portal's stored one while it has more than 60 s left, then `undefined`, and the app shows "Not signed in" (P5): offline use ends when the sign-in expires (the identity provider sets how long it lasts; the reference does not state it, §3.6); with no stored sign-in the Portal shows nothing offline (§3.6). The copies belong to the browser profile, not the user. Sign-out, in any tab, deletes them and clears local and session storage, so an app's `appStorage` data goes too, while IndexedDB survives sign-out and worker updates; the worker deletes every other cache each time it updates, and it runs only in production builds, so offline cannot be tried in the preview or on a dev server (§3.7, §6.3). The bridge carries no user identity (§3.6, §6.2). An app published with `offline: true` has its Portal pages saved for offline use when it is opened, and `offlinePageStatus()` reports that save (`off`, `saving`, `saved`, `failed`, `unavailable`, §6.2); `offline` is a key of the app manifest (`app.md` §6.2, §6.8), set as point 2 says (D-95).

## Levels

Point 2 (F44):

| Level | What is built |
|---|---|
| Online-only | nothing more; the default for every app |
| Offline reading | kept data, as "Offline reading" below says; built when the user asks for it |
| Offline edits | a queue of edits, as "Offline edits" below says; only after its own block |

**When offline is raised.** Only when the description or a change asks for it (field work, no signal, offline use), a port finds offline features (F43), a user reports offline behaviour, or a live `offline: true` is not in the design (see "The app manifest's `offline`" below); it is never an intake field (F44).

**The levels' decision block.** Offline edits are offered only through their own block, laid out as F37 says (F44):

```
**<n>. Offline**
**Found:** <what was asked>
**Default:** offline reading only.
**Other option:** offline edits, with their limits: only inserts, and updates or deletes on domains with `track_versions`; conflicts settled by the user; never queued: process-engine actions, uploads, report runs, workflow, script or prompt starts.
```

Asked on its own, it ends with F37's **Next** block, the recommended answer (offline reading) first (F37). The level chosen is a `decision` recorded in LLD-2 (F44).

**LLD-2's "Offline" section** (LLD-2 §9) names the level with the `decision` that chose it and says in plain words what the user sees offline (for online-only, what "What the platform gives offline" above says); for offline reading or edits it also records the shared-device answer and its risk, each `appDbName` database and what it keeps, and for edits the domains queued and the checks (F44).

## The app manifest's `offline`

Point 2 (F44, D-95):
- **Set from the level, always sent:** `true` for offline reading or offline edits, `false` for online-only. In index.html mode it is the "Offline level" line of the intake record's "1. App", set at the Step 3 checks or by the question on a live `offline: true` below; online-only when it has none.
- **A change of it alone** is a manifests-only amend with a republish and no rebuild: publish copies `offline`, and the Portal reads it from the published app (`app.md` §6.8). Absent or `null`, publish stores `false` (`app.md` §6.2).
- **A live `offline: true` the design does not record** (set outside this skill) is shown with what it does and asked about once before it is changed (D-95); the answer sets the level and the manifest together.
- An app built for offline reading or edits whose `offlinePageStatus()` reports `off` was not published with `offline: true` (§6.2): set it as above (D-95).

## Shared devices

Point 3. Before offline reading or edits are built, ask once, in exactly these words: Will more than one person use this app in the same browser? (F44)

| Answer | What happens |
|---|---|
| Yes | The app stays online-only, and say why: the Portal's copies and this app's kept data belong to the browser, and an app opened offline cannot tell who is signed in (§3.6, §3.7). |
| No | The level is built; the answer and that risk are recorded in LLD-2. |

## Offline reading

Point 4 (F44, P12):

| Rule | What it says |
|---|---|
| Where | IndexedDB, in a database named with `appDbName(name)` from `src/pivotly/storage.js` (`pivotly.app.<app_slug>.<name>`); never `localStorage` for records, never the Cache API |
| What | only data a page already reads, through the same calls and access, within F20's bounded reads; rows of a domain in `multi_tenant_domains` keep their tenant |
| Its time | each kept set records when it was saved, and a page showing kept data says "Saved <time>" |
| The owner | the user id from `/v3/me` (§10.15, `useMe()`), recorded while online; opening the app online as another user deletes this app's kept data first |
| Never | the token |

## Offline edits

F44 point 5, in full:

**Offline edits.** A queue in an `appDbName` database, each entry holding its owner, its time, the call, and for an update or delete the record's `version_token` as the user saw it. Core Data has no idempotency key, and outside first-write-wins attributes a stale write overwrites without warning (`core-data.md` §10.1, "Runtime behaviour", its "Concurrency and idempotency" paragraph), so: only inserts, and updates or deletes on domains with `track_versions`; an insert carries a `core_record_id` the app made and is sent with `latency: synchronous` (only a synchronous write answers 409), and a replay answered 409 reads that record and marks the entry sent when it is there; before an update or delete is sent, the record is read and its `version_token` compared, and a different one is a conflict the user settles (keep mine, keep theirs, edit), never sent unasked. Entries are sent only online, with a fresh token, after a live check of the permission (`checkMyPermission`, §10.16), one at a time in order; a failure stays queued with its message; the layout shows the count of unsent edits; an entry of another owner is never sent or shown. Process-engine actions, uploads, report runs and workflow, script or prompt starts are never queued. The queue survives a sign-in expiry and is sent after the next sign-in.

## What an app never does

Point 6 (F44, P12):
- registers, unregisters or messages a service worker (one registered from the frame would belong to the Portal's origin and could replace the Portal's own, §6.3);
- uses the Cache API;
- lists IndexedDB databases (`indexedDB.databases()`);
- opens or deletes a database not named by `appDbName`;
- stores the token (P12);
- keeps working once the token is `undefined`: there is no grace mode (P5).

`verify` fails each of these except a stored token, which it cannot detect: it fails only dev-token names and JWT-shaped strings (P11). For a ported file only the database-name check can be waived, under `storage`, and only for the one-time move in "Ported sources" below (F44).

## Ported sources

Point 7 (F43, F44). Each offline feature a port finds is one block, with this default:

| Feature found | Default |
|---|---|
| Its own app-shell cache | replaced: the Portal keeps the shell |
| Its own service worker or Cache API | removed, not a choice |
| A stored token | removed, not a choice; the port's first run deletes that stored copy, touching only that key |
| A data cache | kept as offline reading when it meets "Shared devices" and "Offline reading", else adapted to them |
| A write queue | kept as offline edits when it meets "Shared devices" and "Offline edits", else adapted |
| A database or key not named with the app's prefix | renamed, with a one-time move of the old data on the first run |

The move and the stored-token deletion are one new file, `src/port/migrate.js`, listed in `src/pivotly/ported.json` with `storage` waived and a `why` naming F44 point 7 (the only waived file not kept word for word); it is removed, with its entry, at the first amend after the old data is gone (D-98). Unsent edits in the source's queue are a check-list row: sent before the switch, or carried over by the move (F44).

## Testing

Point 8 (F18, F44). Offline rows (the Testing Strategy's §9 "Offline (F44)", and a port's check list) run only on the deployed Portal, after each page is opened online once on that browser with the Portal's worker active; the preview and the dev server cannot run them, since the Portal's worker runs only in production builds (§3.7, §6.3). Rows:

1. Opening offline, and the Offline indicator.
2. Kept data, with its time.
3. An edit queued, then sent when back online.
4. A conflict.
5. Another user: kept data deleted; the other's edits neither sent nor shown.
6. Sign-in expiry: "Not signed in", the queue kept.
7. An older build served after 6 seconds: the worker's copy when the network takes over 6 seconds (§3.7); see `troubleshooting.md`, "Old version shows up".

A row is recorded only when observed; a row not run is "not run", never a pass (F18).
