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
The mechanical build check: single self-contained `index.html`, lowercase `</head>`, no external refs, the
upload size (a warning above 5,242,880 bytes: manual upload; a failure above 52,428,800 bytes), and the
**headless render smoke** (the app mounts without runtime error). Runs pre-upload; a failure blocks.

## 3. Trace-back gate — `check_surface.py` (Step 7)
Diffs the declared `surface.json` against the manifests: page set matches three ways, each page self-gates,
every read/write domain/view is wired. Non-zero exit blocks upload. Prints the confirm-published slug list.
State that this is **structural** coverage (pre-publish, sample data).

## 4. Acceptance run (the oracle) — Step 10, post-publish
Reproduce the **Scenario Walkthrough** against the **published** app, asserting its API-call ledger:
- a CRUD round-trip (create → read → edit → delete),
- server-side search on a dynamic picklist / list,
- a data_view report/aggregation renders,
- a persistent dialog keeps an in-progress edit,
- on-demand loading (a page/options load only when opened).
Post-publish only (a preview shows sample data). A divergence from the documented run is a defect.

## 5. Coverage matrix
Table: **page → documented (Maintainer Guide) · in manifest (LLD-4) · acceptance step (here)** — every page
present in all three. This is the documented↔tested counter-check.

## 6. Non-functional checks
Loading/empty/error states, pagination, search debounce/min-chars, dialog persistence, 401-refresh-once.

## 7. Test data & environment
The fixtures the acceptance run needs (which records/picklist values), the app slug/folder, and how to
reset between runs.
