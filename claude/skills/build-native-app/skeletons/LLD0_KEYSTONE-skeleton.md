# Skeleton — Native App LLD-0 Keystone (bound-contracts inventory)

Tailored from the Design Pipeline's LLD-0. The app's **single source of truth for the contracts it binds
to**. A native app authors **none** of these contracts — it *freezes* the published shapes it depends on so
every other document can cite them instead of re-deriving. The pipeline's enum slot maps to **picklists**;
the output-schema slot maps to **data_view column shapes**.

**How to use:** substitute `<App>`. This is the reference every other doc points at — write each contract
**once** here, with its exact slug/shape, and cite it from LLD-1/2/3/4 and the Scenario Walkthrough. If a fact
appears in two docs, it belongs here and is referenced from both. Consumed-by is tracked in the appendix.

**Counter-check:** every slug/value/column named here must exist in a **published** config item
(read through the `manage-*` skills); nothing downstream may use a value or slug not listed here.

---

# Pivotly <App> — LLD-0: Bound Contracts

## 0. How to use this document
State the rule: contracts are declared here once; other docs reference by contract id (C0, C4, …).

## 1. Component map
One row per page → the config items it binds (domains/views/picklists) and the claims it requires. This is
the index that ties the contracts below to where they're used.

| Page | Reads (domain/view) | Writes (domain) | Picklists | Required claims |
|------|--------------------|-----------------|-----------|-----------------|

## 2. Contract C0 — Picklists (the enum slot)
*(Shape only — the full source configuration/values live in LLD-1 §3.)*
Every choice set the app uses. Per picklist: `picklist:<slug>`, whether **static** (list the values) or
**dynamic** (name the source: `domain_query` / `data_view` + params), and the label/value shape the UI
binds. No page may present a choice not declared here.

## 3. Contract C4 — Data-view output shapes
*(Output column shape only — the full derivation/SQL lives in LLD-1 §4.)*
Every `data_view:<slug>` the app reads. Per view: the **column set** (name · type) the UI binds to, the
`p_`-parameters it accepts, and whether it returns **rows** (a list) or an **aggregation**. Column names
are a contract — the UI reads them by name.

## 4. Contract C1 — Primary inputs (domains)
*(Key attributes only — the full attribute table + flags live in LLD-1 §2.)*
The domains the app reads/writes and their key attributes (name · type · picklist binding). Full attribute
detail lives in LLD-1; here, only the shape other docs must agree on.

## 5. Contract C5 — Invocation & runtime envelope
The request/response envelope for the core-data calls and the auth bridge sequence. State the envelope
once; LLD-3 owns the per-endpoint detail and cites this.

## 6. Contract C7 — Identity & claims
The complete claim vocabulary: each `<page_slug>.view` and every action claim (`object.action`), plus the
rule that `app.security.claims` is their superset. LLD-4 and the security review cite this.

## 7. Contract C10 — Defaults & limits
Page sizes, cache freshness windows, search minimums/limits, retry policy — the numeric contract the
runtime honours (LLD-2 cites these).

## Appendix — Consumed-by matrix
Each contract (C0, C1, C4, C5, C7, C10) → the documents that consume it (LLD-1/2/3/4, Scenario Walkthrough,
manifests), so a reviewer can confirm every contract is used and every use traces back here.
