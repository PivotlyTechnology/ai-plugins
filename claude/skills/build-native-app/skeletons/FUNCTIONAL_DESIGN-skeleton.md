# Skeleton — Native App Functional Design (doubles as the user guide)

Tailored from the Design Pipeline's Functional Design. The business-facing specification of **what the app
does** and **how a user uses it** — plain language, no schema or code. Derived from the Technical Design;
a Functional Walkthrough, when one is written (an optional snapshot, D-229), is derived from it.

**How to use:** substitute `<App>`. Write for an end user / stakeholder. Translate the platform vocabulary
once, here, and use the plain terms throughout: **records = domains · the dropdown choices = picklists ·
the lists & reports = data_views**. Carry the **same worked example** the Scenario Walkthrough uses.

**Counter-check (gates approval alongside the TD):** the capability list in §5 **must equal** the TD's
pages/actions — this equality is the FD↔TD check. If the FD claims a capability the TD has no page/action
for (or vice-versa), one is wrong.

---

# Pivotly <App> — Functional Design

## 1. Purpose & audience
What the app is for, the problem it removes, and exactly who uses it (roles in plain terms).

## 2. Overview
The app in a short paragraph and the concrete value it delivers (time saved, error avoided, visibility
gained).

## 3. A worked example (used throughout)
Introduce the one running example the Scenario Walkthrough uses, so every later section can refer back to it.

## 4. Concepts & vocabulary
Define the handful of terms a user needs — and map each to its platform notion **once**: a *record* is a
stored item (a domain row); the *choices* in a dropdown come from a shared list (a picklist); a *list* or
*report* is a prepared view of data (a data_view). Note that a report/list is read-only — edits are made
on the record itself.

## 5. What it does — capabilities  *(must equal the TD's pages/actions)*
One line per capability, grouped by page. Each maps to a page + action in the TD. This is the FD↔TD
equality check — keep it exact.

## 6. The lifecycle of a task
Walk a typical request from start to finish at the user's altitude: open → find → act → confirm → done.

## 7. How to use it — the user guide
Per page: how to reach it, what you see (which records/lists), the choices available, and how to
create / edit / delete / search / filter. This is the guide half — concrete enough that a new user could
follow it.

## 8. Trust, safety & governance
Who can see and do what, in plain terms, tied to the claim model (a user sees a page only with its
permission; an action or form they may not use stays on screen, disabled). Reference the claim vocabulary in the TD / LLD-0, don't restate it.
A button, form or field the user may not use stays on screen, disabled, with "You don't have permission to perform
this action." Opening a form and saving it are separate rights: someone may open a form and find Save disabled
(D-100).

### Who uses the app
One row per group of people, in plain words; the role, its claims and its data access are in LLD-4 §7 and
LLD-1 §9 (F40). Settled with the user at the design gate.

| Group of people | What they do in the app | Role that gives it |
|---|---|---|
| <for example "Delivery team"> | <the pages they open, each detail page beside the page that opens it ("Orders, and from it Order detail"), the forms they open (new, edit or both) and the actions they use, in plain words> | <role name> |

<only when the app's pages start runs or use a process:> *The app roles also hold access grants on the app's scripts,
workflows, prompts and reports, the script sources of its reports (an item that runs as a service account, and such a report's source scripts, apart), and the processes its pages show or act on, so the
people in them can start those runs and actions: a run is checked again when it is queued, where a grant counts from any of their
roles (F40).*

## 9. Boundaries & assumptions
What the app deliberately does not do, and what it assumes is already in place.

## 10. Glossary
Plain-language definitions of every app-specific term.
