# Design gate (Step 4)

No code before the design is approved: no scaffold copy, no install, no build (F10, K-01). Steps 1–3, the storage
location and folder included, are done before the gate starts (F10). Index.html mode skips the documents, not the
wiring: it keeps the intake record instead (F21, F26).

## The 14 documents

Create the tracker first, before any document: `python3 <skill>/scripts/issues.py init --feature <app_slug>` (F10,
F27). Then write the documents in this order, each from its skeleton in `skeletons/`, as files `01_…` to `14_…`
in `<docset>`, beside `pivotly-open-issues.md` (F10):

| # | Document | Skeleton |
|---|---|---|
| 01 | Technical Design | `TECHNICAL_DESIGN-skeleton.md` |
| 02 | Scenario Walkthrough | `SCENARIO_WALKTHROUGH-skeleton.md` |
| 03 | Technical Design deck | `presentation-skeletons.md` |
| 04 | Functional Design | `FUNCTIONAL_DESIGN-skeleton.md` |
| 05 | Functional Walkthrough | `FUNCTIONAL_WALKTHROUGH-skeleton.md` |
| 06 | Functional Design deck | `presentation-skeletons.md` |
| 07 | LLD-0 Keystone | `LLD0_KEYSTONE-skeleton.md` |
| 08 | LLD-1 Data Layer | `LLD1_DATA_LAYER-skeleton.md` |
| 09 | LLD-2 Client Runtime | `LLD2_CLIENT_RUNTIME-skeleton.md`, with `runtime-contract.md` |
| 10 | LLD-3 API Consumption | `LLD3_API_CONSUMPTION-skeleton.md`, with `endpoints.md` |
| 11 | LLD-4 Manifests | `LLD4_MANIFESTS-skeleton.md` |
| 12 | Implementation Checklist | `IMPLEMENTATION_CHECKLIST-skeleton.md` |
| 13 | App Maintainer Guide | `APP_MAINTAINER_GUIDE-skeleton.md` |
| 14 | Testing Strategy | `TESTING_STRATEGY-skeleton.md` |

LLD-4 holds the `app` and `app_page` manifests. Before LLD-4 is presented, check each one as `publish.md`, "Check before every card" says (F17); there, F6's `runtime_package.path` rule wins over `manage-app`'s example (D-04).

## LLD-2's baked values

LLD-2 records the values baked at build, each with its source. They are read or asked at this step, while LLD-2 is
written, and each is checked before it is recorded. Read `baked-values.md` now: it holds each value's source and
check, the tenant scopes and how LLD-2 records them (P1, P2, P3, D-32). Steps 5 and 7 bake the recorded values; a
recorded value the build refuses is corrected in LLD-2 through an amend first, never only in the build (P1, P3,
F19).

## This step's stops besides the gate

Each is asked as `baked-values.md` says:

- the API base, only when `pivotly_server_info` returns no `api_base_url`: asked once per app (P1);
- the per-tenant-roles question, asked once while LLD-2's baked values are written, unless a multi-tenant domain
  already chose every call at Step 3: that choice is the answer (P3).

## Single-owner facts

Every fact has one owning document and is cited elsewhere, never restated: slugs and values → LLD-0; endpoints →
LLD-3; runtime → LLD-2; manifests → LLD-4 (F10). The TD data and capability mapping is the traceability spine, and
TD § Exceptions is the only waiver path (F10).

## Close-out passes and the tracker

After the LLDs, run the close-out passes: guide compliance, security review, reconcile (F10). Log each finding with
`python3 <skill>/scripts/issues.py add --class <class> --source <where found> --title "…"`: `--source` names where
it was found (a document or a pass), never `<src>`, which names the app source (F27). Sort findings by the three
tiers of `skeletons/issue-taxonomy.md` (F10):

| Tier | Finding | Action |
|---|---|---|
| `mechanical` | exactly one correct fix | fix it and close its item |
| `recommendation` | a consistency, propagation or alignment fix with a likely-correct answer, confidence above 90 % | apply it, log it with the confidence and reason, and close it: `issues.py close <id> --resolution "auto-applied recommendation (confidence NN%): <what>"`, so the user can review or override it |
| `decision` | any other judgment finding, and every design decision or security risk acceptance whatever the confidence | log it with a recommended default and escalate; never apply it |

Dropping or substituting an approved config item is always a decision for the user (F10).

## The consistency check

Every mapped data source, picklist, claim and action is an Implementation Checklist item and resolves to a
published or `[to-author]` item, and `issues.py phase0` shows nothing open (F10).

## Decks

Decks 03 and 06 are required (F12, D-09).

- **.pptx first.** Build each with the host's pptx capability when it has one. A .pptx counts as built only when
  that capability's own validation passes it: `check_docset.py` checks only the zip signature, since the optional
  `scripts/office/validate.py` it calls is not shipped (F12).
- **Markdown fallback.** Only after trying a .pptx build on this host and showing that it fails; never assumed from
  the host's name. Write `03_….md` / `06_….md`, one slide per section, separated by `---`. `check_docset.py`
  accepts either form, exactly one per deck. Outlines are in `skeletons/presentation-skeletons.md` (F12).
- **Its `confirm` item.** In the gate's presentation turn, after the consistency check (an open `confirm` makes
  `phase0` non-empty, so logging it earlier fails the check), log one per Markdown deck:
  `python3 <skill>/scripts/issues.py add --class confirm --source deck --title "Deck 03 is Markdown: <why .pptx failed>"`.
  In that turn, say which format was used, what was tried for .pptx and why it failed, and ask, with the receipt
  question, whether the user accepts the Markdown deck. On a yes, run
  `issues.py close <id> --resolution "user accepted the Markdown deck"` before asking for approval. Otherwise it
  stays open and the gate cannot pass: offer to retry the .pptx, for example on a host with a presentation
  capability. If no file can be written at all, stop and say so: the gate cannot pass (F11, F12).
- **On amends.** A deck keeps its format and is never switched silently. On a host that can build a .pptx, offer to
  upgrade a Markdown deck; only on a yes replace the Markdown file with the .pptx (D-09). When an amend changes a
  .pptx deck and this host cannot build one (shown by a failed build, as for a new deck), say so and ask which the
  user wants:
  - replace it with a Markdown deck, with the `confirm` item and its acceptance as for a new build; or
  - keep the .pptx unchanged and out of date:
    `issues.py add --class confirm --source deck --title "Deck 03 .pptx is out of date: <why it was not rebuilt>"`,
    then `issues.py defer <id> --note "rebuild on a host that builds .pptx"` (a deferred item does not block the
    gate).

  On a later amend on a host that can build a .pptx, offer to rebuild it, and close the item on a yes (F12).

## The three-phase delivery gate

1. **Present.** Run `python3 <skill>/scripts/check_docset.py <docset>` and deliver exactly the files it lists, in
   their own turn, asking only whether they opened (and, with a Markdown deck, whether that format is acceptable).
   Exit 1 names each missing, empty or invalid file: fix it; never present a partial set (F11).
2. **Confirm receipt.** A successful delivery call is not receipt. If delivery fails, retry, then fall back (an
   index file, or the paths); never continue on undelivered documents (F11, K-02).
3. **Approve.** Ask for approval in a later turn, after the user confirms receipt (F11, K-02).

Not approvable while a mapping row is unmapped, `issues.py phase0` lists an open `decision` or `confirm` item, a
line of the Implementation Checklist's §5.1 (before the design approval) is unchecked, or the tracker has an open
mechanical issue. The checklist's §5.2 lines (every reference published) are not part of the approval; they are
checked before the build (F11, F14).

## What approval unlocks

The approval, the first one or one after a change, unlocks only the preview (Step 5, `frontend.md`) (F11, K-02). The preview approval (5a) and a completed Phase 0 (the Implementation Checklist's §5.2) come before the build; each Phase 0 save and publish, and every later write, has its own approval (F11, F13, F14).

## Where the scripts run from

Call each script with `python3`, by its full path, from the local working directory that holds `<docset>` and the
app source (F24, F27). `<skill>` is this skill's folder (the one holding `SKILL.md`); `<docset>` is the folder
holding the design set and `pivotly-open-issues.md`. `issues.py` reads `./pivotly-open-issues.md` unless given
`--file`: when `<docset>` is not the working directory itself, pass `--file <docset>/pivotly-open-issues.md`, the
tracker `check_delta.py` reads (F27). Every path a script takes must be inside the folder it runs from. A path outside that folder stops the script with exit 2: say so and move the file or change folder; never work around the check (F27).
