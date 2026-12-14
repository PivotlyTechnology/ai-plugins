# Skeletons — native-app presentation slide outlines

Mirrored from the Pivotly Design Pipeline's presentation skeletons and **tailored to a native app**.
Two decks. Substitute `<App>`. Keep **one worked example** (the tailored Scenario Walkthrough
run) running through the deck, put **speaker notes on every slide**, and give **every slide a
visual element**.

**Both decks are optional snapshots (D-229)**, never part of the design set or the app kit: the user chooses
them at the start of Step 4 (F10), and each chosen one is written after the design approval, from the
approved set, into `<docset>/snapshots/`. The title slide carries the snapshot line: "Snapshot of the design
approved on <YYYY-MM-DD>. Not part of the app kit and not updated when the app changes." (for one asked for
later: "Snapshot of the design as of <YYYY-MM-DD>. Not part of the app kit and not updated when the app
changes.").

## Format and build (F12, D-09)

1. **.pptx first:** build `03_….pptx` / `06_….pptx` with the host's presentation capability (for example a
   pptx skill or a slides tool): one visual and speaker notes per slide. When that capability offers a
   validator, run it and fix any fault in the generator. When the host can also render the deck, check the
   slides for overflow and overlap; when it can't, say so — that check never blocks the deck.
2. **Markdown deck only after .pptx fails here:** try the .pptx build on this host first and show that it
   fails; never assume it from the host's name. Then write `03_….md` / `06_….md`: one slide per section,
   separated by `---`, each with its visual (a diagram or table) and its speaker notes.
3. **Say it in the delivery message:** for a Markdown deck, say what was tried for .pptx and why it
   failed (F12, `references/design-gate.md`); it gates nothing. If no file can be written at all, say so and go on.

---

## A. Technical Design deck — audience: technical leads — MEDIUM (~12–18 slides)

Source: the app **Technical Design** (and its Scenario Walkthrough for the worked example).
Tailored from the pipeline's outline A — the async/integration slides are **dropped** (a native app has
no execution model, DB↔app boundary, or action substrate).

1. Title — `<App>` + "Technical Design overview for technical leads".
2. Why — the problem and the goal, in a few lines.
3. Architecture at a glance — the one governing rule (a manifest + built bundle over published config items) + a system-context diagram (app ↔ core-data endpoints ↔ config items).
4. How it maps onto the platform — reuse vs `[to-author]` (the config-item reuse table: domains / data_views / picklists).
5. The data layer — the **domains, picklists, and data_views** the app reads/writes, at a glance (read source vs write target; view-backed lists are read-only, edits target the domain).
6. Pages — the page set: route, data sources, actions, required claims.
7. Runtime contract — blob-iframe, the absolute API base baked at build, the auth bridge + 401-once.
8. Identity & security — the claim model (page-view + action claims; app claims as a superset).
9. Reliability & runtime behaviour — on-demand loading, caching, pagination, dynamic picklist lazy search, persistent dialogs.
10. Key design decisions & trade-offs — the choices a tech lead should know (incl. any documented Exceptions).
11. Open questions / decisions needed before build.
12. Delivery approach — scaffold → verify → upload → save → publish (the checklist at a glance).
13. Closing / discussion.

Depth: technical, but slide-level — diagrams and decisions, not full manifests or code.

---

## B. Functional Design deck — audience: end users and executives — SHORT (~6–10 slides)

Source: the app **Functional Design** (business-facing). Plain language only — no schema, code, or
jargon. Needs almost no tailoring from the pipeline's outline B.

1. Title — `<App>` + "What it does and why it matters".
2. What it is — one line + the value it delivers.
3. A day in the life — the worked example, told simply.
4. What it does — the capability set (the pages/actions), in plain language.
5. How you use it — getting started, the main steps (the user-guide view): the records you see (domains), the dropdown choices (picklists), the reports/summaries (data_views).
6. Trust, safety & governance — who can see/do what, in claim terms, briefly.
7. What's in and out of scope.
8. Closing / questions.

Keep it visual and jargon-free; an executive or an end user should follow every slide.
