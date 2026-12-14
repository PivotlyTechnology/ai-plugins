# Skeleton — Source Analysis (porting a source that isn't scaffold-shaped, F43)

Written at Step 1b, before any question and before any change, from the whole source (dependencies' code
excepted) and, for an app already saved, its live app and page manifests and the items they name. It is
`00_SOURCE_ANALYSIS.md`, delivered and approved with the design set (`check_docset.py --port`) and kept in the
app kit. Mark every finding **read from the code**, **seen in the running app** or **not determined**; nothing
undetermined is assumed, and one that matters is a `decision` in the tracker.

**How to use:** fill §1–§8 and a first §10 (the port plan) from the source and the live app first; show the user
the list in §9 (what they can prepare) once; ask only what the code can't answer and record each answer in §9;
then revise §10 with the answers and write §11 (the check list, from the baseline). §7, §8 and §10 drive
`src/pivotly/ported.json`. Secret files (`.env*`, `.npmrc`, keys) are named here but never read, quoted or copied;
`node_modules`, `.git` and `dist` are skipped.

---

# Pivotly <App> — Source Analysis

**App:** <App> (`<app-slug>`) · **new app / app already saved** · **Source:** <how it arrived: .zip name, size,
date> · **Analysed:** <YYYY-MM-DD>

## 1. The source and its stack
| Library | Source version | Scaffold version | Same major? |
|---|---|---|---|
| react | <x> | <y> | yes / no |

**Library versions** (a different major version is its own stop; the skill waits for the user): <none differ> /
<the decision: adapt the source to the scaffold's versions, or move to the source's, with what each meant>.

## 2. Start-up and the Portal connection
How the app starts, connects to the Portal (handshake, sender check), holds the sign-in token, finds the API
address and sets its headers. Each against P1–P5: **replace** (the scaffold's bridge and config) or **feature
choice** (§8).

## 3. Platform calls
| # | Where (file · function) | Method · endpoint | Parameters | Item (type · slug) | Live state | Scaffold helper |
|---|---|---|---|---|---|---|
| 1 | <src/data/index.js · fetchDomainRecords> | POST /v3/core-data-read | <domain, limit …> | domain · `<slug>` | published / missing / disabled | `coreDataRead` |

Calls outside the runtime surface are rows too (a route `endpoints.md` lists under "Must not call", another host):
their helper is "none" and §7 gives the port default of `port.md`, "A source call outside the runtime surface".
A Portal storage key the source writes is a §4 row ("dropped", P12) and a §7 row with that port default; a
write of `logout-trigger` is replaced by `signOutOfPortal()` only when the design gate records a Sign out control.

## 4. Browser storage
| Key, database or store | Written by | Read by | What it holds | After the port |
|---|---|---|---|---|
| <name> | <file> | <file> | <purpose> | kept (same name) / renamed, old data still read / dropped (why) |

Offline features are listed here too (a service worker, the Cache API, an app-shell cache, a data cache, a write
queue, a stored token), each with F44's default in "After the port": a service worker, the Cache API and a
stored token are always dropped (a stored token deleted on the first run); an IndexedDB database not named with
`appDbName` is renamed, its old data moved once.

## 5. Screens and navigation
| Screen | Reached from | Page (live `page_slug`) | Layout and look |
|---|---|---|---|
| <name> | <start / screen> | `<apg-…>` or part of one | <notes> |

## 6. Logic inventory
| # | File · function | What it does | Inputs | Expected result | Check (§11) |
|---|---|---|---|---|---|
| L1 | <file · fn> | <validation / calculation / default / format / time zone / sorting / empty or error state / retry / idempotency> | <…> | <…> | C<n> |

## 7. Rule deviations
| # | File | Rule (P-id or `verify` rule) | Class | Decision |
|---|---|---|---|---|
| D1 | <file> | <rule> | replace / keep word for word / feature choice | <how it is handled> |

## 8. Feature choices
One block per behaviour that departs from the scaffold's rules on purpose (for example a cache of records for
offline reading, or a queue of writes). An offline feature's **Default:** is F44's, not "keep it"; a stored
token, a service worker or the Cache API is never a choice:

**<n>. <behaviour>**
**Found:** <what the code does and where>
**Default:** keep it (word for word, listed in §10's `ported.json` rows)
**Other option:** align with the scaffold (<what changes for the user>)
**Answer:** <the user's choice, date>

## 9. What the user told us
**What they can prepare** (shown once, all optional): what the app is for and who uses it; the README,
developer notes and git history; known quirks and what must not change; test accounts or roles and sample
records; screenshots or a recording of the main flows; requirement or design documents; the environment it runs
against and whether it is in use.

**Received:** <each item, with what it settled>

| Question | Answer | Effect | Date |
|---|---|---|---|
| Is <behaviour> intended? | <…> | <kept / fixed / a decision> | <YYYY-MM-DD> |
| Which behaviours do users rely on most? | <…> | <checks marked must-pass> | <YYYY-MM-DD> |
| Known bugs: keep or fix? | <…> | <…> | <YYYY-MM-DD> |
| Browser data that must survive the switch | <…> | <§4 row> | <YYYY-MM-DD> |
| Who uses the app, with which roles | <…> | <F40> | <YYYY-MM-DD> |
| Is this source what's live now? (an app already saved) | <what's live / it includes changes / not sure> | <pure parity / listed changes / decisions> | <YYYY-MM-DD> |

**Listed changes** (in the source, or added to this release during the run, F43 points 4 and 10):

| Change | From | Check (§11) |
|---|---|---|
| <the change, as the user described it> | <the source / asked during the run, date> | C<n> |

**Logged for after the port:** <each change logged with `--source port-log`, with its OI id> (F43 point 10, D-90)

One row per question asked. Before the design set is delivered, every `<…>` in §8 and §9 is replaced by the
answer, or by "none" when there is nothing to record; angle brackets an answer quotes go in a code span.
`check_docset.py --port` and `kit.py pack` fail while one is left (F43, D-88).

## 10. Port plan
| File | Class | Action | Order |
|---|---|---|---|
| <file> | plumbing / edge / pure | replaced by <scaffold file> / rewritten onto <helper>, same exports / kept word for word | <n> |

**`src/pivotly/ported.json`:** one row per file kept word for word that breaks a `verify` rule:

| path | sha256 | waive (`data-layer`, `ui`, `storage`, `fetch`, `request-path`) | why |
|---|---|---|---|
| `<src/…>` | <the kept file's SHA-256> | <ids> | <the §7 row it answers> |

## 11. Check list
**Baseline:** <the live app on <date> (screenshots, calls and results, by the user or a signed-in browser
tool) / the source as it runs (the user's build, screenshots or recording, a local run on sample data)>

| ID | Area | Steps | Expected (from the baseline) | Before the port | After the port | Status |
|---|---|---|---|---|---|---|
| C1 | scenario / logic / call parity / storage parity / visual / feature choice / expected to differ | <…> | <…> | <observed> | <observed> | pass / fail / not run |

An "expected to differ" row is a listed change (§9): its expected result is the user's description, not the
baseline, and it passes when the change behaves as described.

The scenarios here also go into the Scenario Walkthrough. A row that did not run is "not run", never a pass; a
failing row is a defect fixed before the upload, or kept by the user's decision.

## 12. Change log
<YYYY-MM-DD> · <what changed in this analysis, and why>
