# Skeleton — Native App Functional Walkthrough (business twin)

An **optional snapshot** (D-229): written only when the user chose it (F10), after the design approval, into
`<docset>/snapshots/`, never part of the design set or the app kit. Its first line is "Snapshot of the design
approved on <YYYY-MM-DD>. Not part of the app kit and not updated when the app changes." (for one asked for
later: "Snapshot of the design as of <YYYY-MM-DD>. Not part of the app kit and not updated when the app
changes.").

The plain-language twin of the Scenario Walkthrough — the **same run, same records, same numbers**, told
for a non-technical reader. No databases, endpoints, JSON, or code. Derived from the Functional Design.

**How to use:** substitute `<App>`. Mirror the Scenario Walkthrough step-for-step but describe only what
the **user** does and sees. Use the business vocabulary from the Functional Design (records, choices,
lists, reports — not domains/picklists/data_views). Every number here must match the Scenario Walkthrough.

**Counter-check:** read side-by-side with the Scenario Walkthrough — same outcome, same counts. If they
disagree, one of them is wrong.

---

# Pivotly <App> — Functional Walkthrough

## About this document
One line: the plain-language companion to the Scenario Walkthrough; same story, no technical detail.

## The request
Who the user is (their role, in plain terms) and what they set out to accomplish today.

## Stage 1…n — each step
One short paragraph per user action, in the same order as the Scenario Walkthrough:
- what the user clicks/opens/enters, and
- what the app shows back (the list, the saved record, the report figure) — in business words.
No mention of calls, endpoints, or data shapes.

## When something doesn't go through
The graceful path a user would actually hit — a required field left blank, a search with no matches, an
action that isn't offered because the user lacks permission — told reassuringly.

## Synthesising the result
What the user ends up with and why it matters to them.

## The whole run at a glance
A short recap (a numbered list or a couple of sentences) mirroring the Scenario Walkthrough's ledger, but
in business terms — the same steps, same figures, so a stakeholder can confirm the two tell one story.
