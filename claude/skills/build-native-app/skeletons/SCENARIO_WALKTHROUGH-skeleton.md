# Skeleton — Native App Scenario Walkthrough (engineering)

Tailored from the Design Pipeline's Scenario Walkthrough for a **native app**. It traces **one concrete
run** through the app's real pages and records, replacing the pipeline's database write-ledger with an
**API-call ledger** (the runtime helper calls the app makes). This document is the **acceptance oracle**:
the Step-10 acceptance run reproduces exactly this scenario against the *published* app.

**How to use:** substitute `<App>`. Use the **same worked example** the Technical Design carries in its §8
and that the Functional Walkthrough re-tells in plain language when one is written (an optional snapshot, D-229) — same user, same records, same numbers.
State facts once and **reference** the owning doc (endpoint shapes → LLD-3; runtime behaviour → LLD-2;
slugs/claims → LLD-0), do not restate them. Every value is **real** (actual slugs, ids, field values),
not placeholder prose.

**Counter-check:** the Testing Strategy's acceptance run reproduces this ledger (a Functional Walkthrough
snapshot, when one is written, is made to agree with it); any divergence at Step-10 is a defect.

---

# Pivotly <App> — Scenario Walkthrough

## About this document
One paragraph: what run this traces, why it is the oracle, and the pointer to the Testing Strategy (which reproduces it). In a port (F43), the scenarios of
`00_SOURCE_ANALYSIS.md` §11 are walked here too, each step citing its check id (C<n>).

## 1. The setup — cast & inputs
- **User & claims:** the signed-in user and the resolved `security.claims` in effect (which pages/actions
  are therefore visible). Reference the claim list in LLD-0 rather than redefining it.
- **Starting data:** the records/fixtures already present (domain rows, their key attribute values),
  and any picklist option sets in play (by slug).
- **Environment:** the app slug, storage folder, and the API base in effect.

## 2. Entry — open the app
`resolveApp` → the claim-gated page set that renders → first page mount. Note which pages are hidden
because a claim is absent (proves the gate).

## 3…n. Step by step (one block per user action)
For **each** action, in order, a fixed structure:
- **Intent** — what the user is trying to do.
- **Call** — the runtime helper invoked: `coreDataRead` / `coreDataWrite` / `executeView` /
  `resolvePicklist` (reference LLD-2 for *why* it fires and LLD-3 for the endpoint).
- **Request** — the real params sent (filters, `core_record_id`, view slug + `p_`-params, page/limit).
- **Response** — the real enveloped shape returned (row count, key fields, or the written id).
- **Result** — the resulting UI state and data state.

Cover each of these the app has (one it lacks is named as not applicable, D-109): a **read/list** (paginated), a **create** and an **edit** (`coreDataWrite` targeting a
domain via `core_record_id`), a **choice field** resolving a picklist, and a **report/aggregation** via a
data_view read with `useView(slug, params, { aggregation: true })`. Include one **failure/edge** step (a validation reject or an empty result)
and show the graceful handling.
Cover **every detail page** (`show_in_menu: false`, the Technical Design's §4): open it the way the app opens
it (from its page's row click or action, with the params §4 records), show the record it displays, and for a
page used as a form, save once (F31).

## Final state
The end state of the affected records (id → changed fields) and the final screen the user sees.

## Appendix — API-call ledger
The complete ordered list of every call in the run: `# · helper · method endpoint · key params · effect`.
Domain writes name the `domain` + `core_record_id`; view reads name the `data_view` slug + params. **This
ledger is the expected behaviour the Step-10 acceptance run asserts against the live app.**
