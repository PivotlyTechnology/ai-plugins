# Skeleton — Native App Testing Strategy

Tailored from the Design Pipeline's Testing Strategy. Scoped to what a native app can actually test: there
are **no in-database tests and no `fnc_*` units** (the app authors neither). The plan rests on three legs —
the **build/verify harness**, the **surface trace-back gate**, and the **acceptance run** whose oracle is
the Scenario Walkthrough.

**How to use:** substitute `<App>`. Reference the Scenario Walkthrough (the oracle) and the Maintainer
Guide (for the page list) rather than restating them.

**Counter-check:** **documented pages ↔ tested pages** with the Maintainer Guide — every page has an
acceptance path, and no test names a page that isn't documented/manifested.

---

# Pivotly <App> — Testing Strategy

## 1. Scope
What is tested (build integrity, structural trace-back, behavioural acceptance, non-functional runtime) and
what is explicitly out (server-side units, in-database tests — none exist for an app).

## 2. Build gate — `npm run verify`
The mechanical build check, on every environment's build (D-114): one self-contained file each, lowercase `</head>`, no external refs, the
upload size (a failure above 52,428,800 bytes, which the skill does not upload), and the
**headless render smoke** (the app mounts without runtime error). Runs pre-upload; a failure blocks.

## 3. Trace-back gate — `check_surface.py` (Step 7)
Diffs the declared `surface.json` against the manifests: page set matches three ways, each page self-gates,
every read/write domain/view is wired. Non-zero exit blocks upload. Prints the confirm-published slug list.
State that this is **structural** coverage (pre-publish, sample data).

## 4. Acceptance run (the oracle) — Step 10, post-publish
Reproduce the **Scenario Walkthrough** against the **published** app, asserting its API-call ledger:
- a CRUD round-trip (create → read → edit, and delete when the app has one),
- server-side search on a dynamic picklist / list,
- a data_view report or aggregation renders, when the app has one (one it lacks is named as not applicable, D-109),
- a persistent dialog keeps an in-progress edit,
- on-demand loading (a page/options load only when opened),
- each automatic reaction fired once and its result read (a script's in its job; a direct write's in the record),
- each script or workflow a page starts as a service account, run once by <the person who checks it>, who is in a user group whose `app` role may use the action (F30, F45).
Post-publish only (a preview shows sample data). A divergence from the documented run is a defect.

## 5. Coverage matrix
Table: **page → documented (Maintainer Guide) · in manifest (LLD-4) · acceptance step (here)** — every page
present in all three. This is the documented↔tested counter-check.

## 6. Non-functional checks
Loading/empty/error states, pagination, search debounce/min-chars, dialog persistence, 401-refresh-once.

## 7. Test data & environment
The fixtures the acceptance run needs (which records/picklist values), the app slug/folder, and how to
reset between runs.

## 8. Port parity (only for a ported source, F43)
The check list of `00_SOURCE_ANALYSIS.md` §11, run after the port against its baseline: the scenarios, one check
per logic item, call parity (same endpoints, parameters and payloads), storage parity (same keys, old data still
read), visual parity and each feature choice. Each row records what was observed before and after; a row that did
not run is "not run", never a pass. The app is repointed (or first saved) only when every row passes or a
failure is kept by the user's decision.

## 9. Offline (F44)
Run on the deployed Portal only, after each page is opened online once on that browser; the preview and the dev
server cannot run these. Online-only: one row, opened offline, the Offline indicator shows, a save fails at once with its message, and a read keeps
loading until the connection is back, or fails with its message. Offline reading or edits, as LLD-2 §9 names: opening offline and the Offline indicator; kept data
with its "Saved <time>"; an edit queued, then sent when back online; a conflict (the record changed elsewhere);
an edit the server refuses (shown with its reason and not sent again, while an edit of another record is sent);
another user opening the app online (kept data deleted, the first user's edits neither sent nor shown); sign-in
expiry ("Not signed in", the queue kept and sent after signing in again); an older build served when the network
takes over 6 seconds (the Portal's kept copy, troubleshooting row 6; a reload once the network answers in time
shows the current build). Each row records what was observed; a
row not run is "not run", never a pass.
