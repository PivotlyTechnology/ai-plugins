# Step 4: the design set and its gate

## The 14 documents and their skeletons

Before any code (no scaffold copy, no install, no build), the full design set is written and approved (F10, K-01). Steps 1–3, including the storage location and folder, are done before the gate starts. Index.html mode skips the documents, not the wiring: it keeps the intake record instead (F10, F21, F26).

The documents are written in this order, each from its skeleton in `skeletons/`, as files `01_<…>`–`14_<…>` in `<docset>`, plus the tracker `pivotly-open-issues.md`, created first (see "Close-out passes and the tracker" below) (F10). Every document is Markdown except the decks 03 and 06 (see "Decks" below, F12).

| # | Document | Skeleton | What this step fills |
|---|---|---|---|
| 00 | Source Analysis (a port only: written at Step 1b, first in the set, as `00_SOURCE_ANALYSIS.md`) | `SOURCE_ANALYSIS-skeleton.md` | the study of the source; §8 "Feature choices" and §9 "What the user told us" hold no placeholder, and §11 "Check list" feeds the Testing Strategy's §8 (F43) |
| 01 | Technical Design | `TECHNICAL_DESIGN-skeleton.md` | §4 "Pages" (with §4.1 "Handoff files" and §4.2 "Design fidelity map"), §5 "§ Data & capability mapping", §6 "Runtime contract & configuration", §7 "Security & claims model", §10 "§ Exceptions (auditable)", §11 "Open questions to close the design" |
| 02 | Scenario Walkthrough | `SCENARIO_WALKTHROUGH-skeleton.md` | the step-by-step run, its "Final state" and "Appendix — API-call ledger"; the acceptance run replays it (F18) |
| 03 | Technical Design deck | `presentation-skeletons.md`, "A. Technical Design deck — audience: technical leads — MEDIUM (~12–18 slides)" | the outline for technical leads (F12) |
| 04 | Functional Design | `FUNCTIONAL_DESIGN-skeleton.md` | §8 "Trust, safety & governance", with "Who uses the app" (F40) |
| 05 | Functional Walkthrough | `FUNCTIONAL_WALKTHROUGH-skeleton.md` | the business twin of 02 |
| 06 | Functional Design deck | `presentation-skeletons.md`, "B. Functional Design deck — audience: end users and executives — SHORT (~6–10 slides)" | the outline for end users and executives (F12) |
| 07 | LLD-0 Keystone | `LLD0_KEYSTONE-skeleton.md` | the bound contracts: C0, C4, C1, C5, C7, C10, and the "Appendix — Consumed-by matrix" |
| 08 | LLD-1 Data Layer | `LLD1_DATA_LAYER-skeleton.md` | §1 "Scope & dependencies" (the Phase-0 plan), §2 "Domains", §3 "Picklists", §4 "Data views", §5 "Scripts", §6 "Workflows, prompts and user-confirmed items" (§6.1 "Workflows", §6.2 "Prompts", §6.3 "Processes and file sets (user-confirmed, no owning skill)"), §9 "Data access per role", §10 "Automatic reactions (event rules)" |
| 09 | LLD-2 Client Runtime | `LLD2_CLIENT_RUNTIME-skeleton.md` | the runtime rules, §6a "Baked values", §9 "Offline" |
| 10 | LLD-3 API Consumption | `LLD3_API_CONSUMPTION-skeleton.md` | §2 "Endpoint contract", §3 "Request/response shapes", §4 "Auth & base", §5 "Error & status handling" |
| 11 | LLD-4 Manifests | `LLD4_MANIFESTS-skeleton.md` | §1 "App manifest (`app` cfg_data)", §2 "Per app_page (`app_page` cfg_data)", §6 "Change log", §7 "Roles (who uses the app)", §8 "Functional Area" |
| 12 | Implementation Checklist | `IMPLEMENTATION_CHECKLIST-skeleton.md` | §3 (the Phase-0 items, in LLD-1's order), §5 "Gates": §5.1 "Before the design approval", §5.2 "Before the build (after Phase 0 has authored and published the §3 items)" (F11, F14) |
| 13 | App Maintainer Guide | `APP_MAINTAINER_GUIDE-skeleton.md` | §2 "Project layout", §3 "Adding or modifying a page" (the four-in-sync rule), §6 "Build & ship workflow" |
| 14 | Testing Strategy | `TESTING_STRATEGY-skeleton.md` | the build gate, the trace-back gate, the acceptance run, §8 "Port parity" in a port, §9 "Offline (F44)" |

In a port (F43), `00_SOURCE_ANALYSIS.md` comes first and the set is delivered with `python3 <skill>/scripts/check_docset.py <docset> --port`, which then requires it and lists it first (F11, F43).

**What the Technical Design's §4 records**, besides one row per page:

- **Layout (F29, D-53, D-55).** In generate mode, the `src/pivotly/shell.json` settings: `layout` (`header`: a top bar with the app name and the menu on the left; `sidebar`: a full-height menu with the logo and app name at its top), `logo` (`null`, or the user's logo embedded as a `data:image/…` URI, never a link), `icons` (`page_slug` → a name `src/pivotly/icons.jsx` offers) and `user` (the signed-in user's name at the foot of the menu, or `false` to hide it). Any other layout wish is recorded as a gap in the open items, and handoff mode is offered, in exactly this sentence: Describe mode builds the standard layout: a top bar or a full-height side menu, your logo, an icon beside each page, and your name in the menu; anything else in the layout needs a design, a Claude Design handoff or a source with its own layout. In the other build modes: each element of the design's layout (menu, branding, top bar or none, user block, data in the menu, the phone layout) and where it is built under `src/shell/`, and every shell read with its source, what the layout shows from it and its claim (a view read always declares one, `<app_slug>.<name>`, listed in the app's `security.claims`). A layout element not built is explained by its own reason, never by the platform or the Portal's frame (F29).
- **Reports (F30, D-56).** Each pair of published `html` reports from one template (output `html` for the preview, `pdf` for the download), its parameters and where each value comes from (never a `{{userId}}`, `{{tenantId}}` or `{{now}}` default, §10.17), its sources and the grants it needs: `report.run`, `data_view.run` for a `data-view` source, and for the PDF `folder.download` and a `read` grant on "Report Outputs". The "Report Outputs" grant and the run-by-id exposure are raised as one `decision` per report, naming both risks: a `read` grant on that folder lets a user download any report file in it whose id they hold (§10.6), and any holder of `report.run` can read any run of the report by id (§10.18). The grants are an administrator's (F2, F18).
- **Detail pages (F31, D-58).** Each page with `show_in_menu: false`: what opens it (the page, and the row click or action) and its params (`id`, `mode`), the same as in `surface.json` and `preview.js`.
- **The look, in handoff mode (F35, D-62).** The font and its source (`@fontsource/<font>` with the subsets and weights used, the handoff's font files under `src/styles/fonts/`, the user's upload, or the named stand-in when declined); the colour scheme (`light`, `dark` or `auto`); what goes in `src/styles/app.css` and in each CSS module; and `src/pivotly/design.json` (`colorScheme`, `width`, `expect`), which `verify` compares with the rendered app. An icon replaced or left out is named here (F35).
- **The "Handoff files" table, in handoff mode (the Technical Design's §4.1, F32, D-59).** One row per file of the handoff, every file read in full first (a large file in chunks, every screenshot viewed): the file (its path inside the handoff), its kind (`design source`, `static html`, `screenshot`, `screenshot (rendered)`, `readme`, `asset` or `other`), how it was read (`yes — <how>`), what was taken from it, and for a screenshot the page or pages it shows. The README's screens table is a summary, never the page list; files that disagree are open items with the design source's version as the default; a screen with no screenshot gets one rendered from the static HTML at the design's width (F32).
- **The design fidelity map, in handoff mode (the Technical Design's §4.2, F33, D-60).** One subsection per page, detail pages included, headed by its `page_slug` in backticks; one row per element of the screen, with the columns Element, In the design, Built with (in F35's order), Status (`exact`, `same look, other means`, `substitute`, `not built`), Reason and Accepted. Only a forced change is a substitute or not built; a scaffold limit that forces one is raised as a `decision`. Each substitute and element not built is written with Accepted `pending` and delivered so; it is settled with the design decisions after receipt, never asked about before the documents are delivered; Accepted reads `yes` only on the user's answer; a refused one is built as designed or logged as a `decision` (F33).
- **Dynamic picklists (F36, D-63).** Each one a page uses, with its source type: a `data_view` one's saved value outside the loaded pages is shown as stored; a `domain_query` one's label is read from its domain, and that read grant is raised as a `decision`.

**The handoff check.** In handoff mode, `python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder> --pending` passes before the documents are first delivered, and the same command without `--pending` passes at the review before approval, a line of the Implementation Checklist's §5.1 (F11, F33).

**The manifest check before LLD-4 is presented.** Run the check in `publish.md`, "Check before every card", on LLD-4's manifests; it is not restated here (F17). `runtime_package.path` is as F6 says: LLD-4 records the base folder's id at design time and the `v<N>/` folder's id after each landing check that passes, on a first upload and on each amend's upload; never a folder path (F6, D-04).

## Missing workflows and prompts, and lazy-select labels

- **A workflow or prompt the app needs that is missing** is designed in LLD-1 §6 as F7 says (D-77): a workflow's steps (each one connector operation, with the connection it uses), its triggers and what the app sends and reads; a prompt's template, variables, output contract and model; built as `manage-workflow` / `manage-prompt` define them, never restated. It is settled here and created in Phase 0 (F14).
- **The label attribute of each `domain_query` picklist a lazy select browses** is `nullable: false`, or raised as F7's `decision` with its three answers: make it `nullable: false` (a domain update in Phase 0; records already null stay out of the dropdown until their label is filled), name a `description_attribute` that is always filled, or accept that such records cannot be picked from the dropdown (A-19, D-79).

## Who uses the app: roles and data access

In the build modes the design records who uses the app, and the gate settles it with the user as one `decision` item (F40, D-71). Index.html mode has no design set: F18 asks who must open the app before the acceptance run (F40).

**Where it is written.**

| Document | What it holds |
|---|---|
| Functional Design §8, under "Who uses the app" | each group of people in plain words, the pages and actions it uses (a detail page beside the page that opens it: "Orders, and from it Order detail"), and the role that gives them |
| LLD-4 §7, "Roles (who uses the app)" | each role: its scope, app or tenant, data group and assignment; its claims in four groups; its folder grants; a detail page in the Pages row as `<detail_slug>.view` (opened from <page>) |
| LLD-1 §9, "Data access per role" | each role's data access, derived from its pages |

**Each role (F40).**
- A group's role is a new role or an existing one the user names; an existing one's claims are read through `manage-roles-permissions`, and only its own claims count: what it shows through included roles is displayed, never relied on (D-85).
- Each group gets an `app` role (scope `app`, this app): it opens the app, since opening counts no `tenant` role (P3, `app.md` §10.1).
- An app that uses a multi-tenant domain also gives each group a `tenant` role, shown side by side with its `app` role: scope `tenant`, bound to the tenant LLD-2 records, shown with the name the user gave "as you gave it: not checked by the skill". It holds the data access for the multi-tenant domains (never on the `app` role, where it would apply to every tenant; resolve shows none of it, so pages read those domains without gating on it, F20) and a copy of the permissions of the calls that carry the tenant (`report.run`, `folder.download` and, for a report with a `data-view` source, `data_view.run`, A-30; `simulator.resolve` and a multi-tenant process-engine action's `action.run` or `simulator.run` and its own permissions; which calls and why: `baked-values.md`, "The tenant", P3). The `app` role keeps every claim, since a plain permission check carries no tenant. Each person in the group gets both, and the app manifest carries `multi_tenant: true` so the Portal's role screens offer tenant roles for the app (F17, `app.md` §6.5.2, D-85, D-96).
- The `app` role's claims, each `allow`, in four groups: opening the app (`app.resolve`, `app.access`, `app.view`); pages (each `<page_slug>.view`); actions (each action's claim); platform services (`picklist.resolve`, `data_view.run`, `report.run`, `folder.download`, as its pages need them, F18, F30). Never `*.*` or another wildcard claim, which makes its holders platform administrators (`roles-permissions.md` §3.3); a `deny` only where the design names one.
- Its folder grants, for example `read` on "Report Outputs" (F30).
- A role that gets a page also gets every detail page that page opens: its `<page_slug>.view` and the data access it needs, unless the design says otherwise, which is raised as a `decision` (F31, F40).
- Assignment: an `app` role to a group; a `tenant` role to each person directly, each a member of that tenant, since a group's `tenant` roles never count for permission checks and a group's `app` roles do not count when a tenant is sent (`roles-permissions.md` §3.3). When the record names only a team: "each person in <team>".

The gate says, in exactly these words: A role's scope, app and tenant can't be changed after it is created, so they are settled now. (F40, D-71)

**Data access per role (LLD-1 §9).** A data set is a published domain or data view (`data-access-control.md` §1). Derived from the pages each role uses (F40):

| What the role's pages do | Its data access |
|---|---|
| Read a domain | Read on it |
| Run a data view (the app's helper, §10.21, or a report's data-view source) | no grant: only the claim `data_view.run`, since that run checks no data access (D-80) |
| A data view feeds a form, a `data_view` picklist or a process-engine source | Read on the view (that read checks it; column grants narrow what it returns) |
| A view's source domains | nothing for the view's sake (A-20, D-80) |
| Add records | Insert and Direct Write |
| Edit records | Update and Direct Write |
| Delete records | Delete |
| A `domain_query` picklist's label lookup (F36) | Read on its domain |
| A report's record source; a process-engine action's write | the reference does not say which app-scope data access they use (§10.17, §10.20): each raised as a `decision` (platform-scope data access; the source's mapping sets `app_slug`; a data-view source instead) (D-85, D-94) |
| Purge, Override, Suppress Events | never, unless the design names them; then a `decision` that names them as elevated rights (`data-access-control.md` §1.2) and recommends granting them on as few data sets and roles as possible |

- Grants are at Data Set level only, never Global; no Area grant on the app's Functional Area code is offered while the Portal saves area grants under the `fa-` slug, which never matches (D-85).
- An attribute a role must not see gets an attribute exception that takes its read right away (on an `include` grant, the exception's Read ticked, since a ticked flag flips the grant's default, `data-access-control.md` §1.2, §6.2); a masked attribute stays masked unless the design says otherwise.
- Roles whose grants and exceptions are identical share one data group; otherwise each role has its own.

**Each data view the app runs** is raised as its own `decision`, in exactly these words: Anyone with `data_view.run` gets every row this view returns, across all tenants, ignoring data access and row rules; masking is the only protection. Its answers: keep it, narrow it with a parameter (which narrows the rows but is not access control, F20), or read the domain directly so data access applies (§10.21, D-80).

This skill creates no role, claim, data group or grant (`manage-roles-permissions` and `manage-data-access-control` read only and draft Portal instructions): an administrator makes them, and the closing summary lists them (F39, F40).

## Typed attributes in LLD-1 §2

LLD-1 §2 records each attribute's input and format in its "input / format" column: from its data type, and the currency, percentage and decimals the design shows; the field specs carry them (F41, D-74). A `text` attribute whose label, placeholder or sample values say it holds a date, a time, a date-time, a number, an amount or a percentage is raised as a `decision`: change the attribute's type (in a new domain's design; for an existing one an update in Phase 0, warning that the values already stored must convert), or keep it as text with its `input` set (F41).

## LLD-2's baked values

LLD-2's baked values (its §6a) are read or asked at this step and recorded there with their sources, as `baked-values.md` says: read it then, "The values and their sources" and "How LLD-2 records them" (P1–P3, D-32). They are the API base (P1), the app slug (P2) and, when the app uses a multi-tenant domain, the tenant given at Step 3: `baked-values.md`, "The tenant" (P3).

## This step's stops

Besides the gate's own stops (see "The delivery gate" below), Step 4 stops only for the API base when it must be asked: `pivotly_server_info` gives no `api_base_url`. It is asked and checked as `baked-values.md`, "The values and their sources", says (P1).

## Single-owner facts

Every fact has one owning document and is cited elsewhere, never restated differently (F10):

| Fact | Owner |
|---|---|
| Slugs and values | LLD-0 |
| Endpoints | LLD-3 |
| Runtime | LLD-2 (the baked values and their sources in its §6a, as `baked-values.md` says, D-32) |
| Manifests | LLD-4 |
| What backs each screen and field | TD §5 "§ Data & capability mapping", the traceability spine |
| A waiver | TD § Exceptions, the only waiver path |

## Close-out passes and the tracker

**The tracker** is created first: `python3 <skill>/scripts/issues.py init --feature <app_slug>` (with `--file <docset>/pivotly-open-issues.md` when `<docset>` is not the working folder, F27).

**After the LLDs**, run the close-out passes (guide compliance, security review, reconcile) and log each finding with `python3 <skill>/scripts/issues.py add --class <class> --source <where found> --title "…"`; `--source` names where it was found (a document), never `<src>`, which names the app source (F10, F27). Findings fall in the three tiers of `skeletons/issue-taxonomy.md` (F10):

| Tier | Which finding | What happens |
|---|---|---|
| Mechanical | exactly one correct fix | fixed, and its item closed |
| Recommendation | a consistency, propagation or alignment fix with a likely-correct answer, confidence above 90 % | applied, logged as `recommendation` with the confidence and reason, and closed: `issues.py close <id> --resolution "auto-applied recommendation (confidence NN%): <what>"`, so the user can review or override it |
| Decision | any other judgment finding, and every design decision or security risk acceptance whatever the confidence | logged as `decision` and escalated with a recommended default, never applied |

Fixes land keystone-first: LLD-0, then every document that cites it, and the passes run again until nothing mechanical and no high-confidence recommendation remains (F10; `skeletons/issue-taxonomy.md`, "The iteration rule"). Dropping or substituting an approved config item is always a decision for the user (F10).

## The consistency check

Then the consistency check (F10): every mapped data source, picklist, claim and action is a checklist item and resolves to a published or `[to-author]` item, and `issues.py phase0` shows nothing open except the `decision` items that phase 3 of the delivery gate settles; it shows nothing open before the approval (F10, F11).

## Decks

Decks 03 and 06 are required (F12, D-09):

1. **.pptx first**, built with the host's pptx capability. A .pptx counts as built only when that capability's own validation passes it: `check_docset.py` checks only the zip signature, and the optional `scripts/office/validate.py` it calls is not shipped.
2. **The Markdown fallback** (`03_<…>.md` / `06_<…>.md`, one slide per section, separated by `---`) only after trying a .pptx build on this host and showing that it fails; never assumed from the host's name.
3. **Its `confirm` item.** Whenever a Markdown deck is used, log one `confirm` item per Markdown deck in the gate's presentation turn, after the consistency check (an open `confirm` makes `phase0` non-empty, so logging it earlier fails the check): `python3 <skill>/scripts/issues.py add --class confirm --source deck --title "Deck 03 is Markdown: <why .pptx failed>"`. In that turn, say which format was used, what was tried for .pptx and why it failed, and ask whether the Markdown deck is accepted through F37's deck variant of the receipt question (see "The delivery gate" below), so the item is settled in that turn: it is not counted in <n> and not gone through again in phase 3 (F11, F12). On a yes, close it (`issues.py close <id> --resolution "user accepted the Markdown deck"`) before asking for approval; an open item blocks the approval. If not accepted, it stays open and the gate cannot pass: offer to retry the .pptx, for example on a host with a presentation capability. If no file can be written at all, stop and say so: the gate cannot pass.
4. `check_docset.py` accepts either form, exactly one per deck.
5. **On amends** a deck keeps its format and is never switched silently: on a host that can build a .pptx, offer to upgrade a Markdown deck and replace it only on a yes. When an amend changes a .pptx deck and this host cannot build one (shown as above), say so and ask: replace it with a Markdown deck (its `confirm` item and acceptance, as for a new build), or keep the .pptx unchanged and out of date as a deferred item: `issues.py add --class confirm --source deck --title "Deck 03 .pptx is out of date: <why it was not rebuilt>"`, then `issues.py defer <id> --note "rebuild on a host that builds .pptx"` (a deferred item does not block the gate). On a later amend on a host that can build a .pptx, offer to rebuild it, and close the item on a yes (D-09).

Outlines: `skeletons/presentation-skeletons.md` (F12).

## The delivery gate

**Not approvable** while a mapping row is unmapped, `issues.py phase0` lists an open `decision` or `confirm` item, a line of the Implementation Checklist's §5.1 is unchecked, or the tracker has an open mechanical issue (`issues.py gate` exits 1). The checklist's §5.2 lines (every reference published) are not part of the approval: they are checked before the build (F11, F14). A successful delivery call is not receipt; if delivery fails, retry, then fall back (an index file, or the paths); never continue on undelivered documents (F11, K-02).

F11's five phases, in full (D-65):

1. **Present.** Run `python3 <skill>/scripts/check_docset.py <docset>` (with `--port` in a port) and deliver exactly the files it lists, in their own turn, asking only whether they all opened (and, when a Markdown deck is used, whether that format is acceptable, F12). In handoff mode `check_handoff.py` has passed with `--pending` first: the fidelity map's substitutes and elements not built are delivered with Accepted reading `pending`, and none is asked about before this turn (F33). The turn ends, in exactly these words, with the counts filled in:

   **Next** — **Reply:** 'opened', or name any file that didn't open. **Then:** I'll go through the <n> open design decisions and the <m> places where the build differs from the design with you, update the documents with your answers, review them again and present the updated set for your approval.

   <m> counts the fidelity map's `pending` rows; when <m> is 0, or outside handoff mode, the words "and the <m> places where the build differs from the design" are left out; when <n> is 0 and <m> is not, the words "<n> open design decisions and the" are left out; with no open item, its **Then:** line is exactly "**Then:** I'll ask you to approve the design." When a Markdown deck is used, the **Reply:** part is instead exactly "**Reply:** 'opened, and the Markdown deck is fine', or name any file that didn't open, or say 'I want a .pptx'." (through the choice control: 'Opened, and the deck is fine', 'Something didn't open', 'I want a .pptx'); that answer settles each Markdown deck's `confirm` item, which is not counted in <n> (F37, D-98).
2. **Receipt.** The user confirms; a file that did not open is delivered again (F11).
3. **The design decisions.** The open `decision` and `confirm` items, and in handoff mode the fidelity map's `pending` rows (F33), are gone through with the user. One message summarises them, one block per item as F37 lays it out, never one line or one paragraph per item, and never an item's id, decision and answer on one line:
   - the bold numbered title "<n>. OI-<k> · <short title>";
   - **Found:** what must be decided, and the document and section that raised it (for a `confirm`, the fact to check and how it was found);
   - **Default:** the suggested answer, and what it changes where;
   - **Other option:** (or **Other options:**) only when there is a real alternative;

   each on its own line. In handoff mode the message has two groups, each under its own bold heading, "Design decisions" (the OI items) and "Where the build differs from the design" (each `pending` row, titled "<n>. <page>: <element>", then **Found:** what the design shows and where, **Default:** substitute or not built, with what is built instead and why, and **Other option:** only when the element can be built as designed at a cost the user may choose), numbered on across both groups (F11, F33). It ends with one **Next** block for both groups, in exactly these words:

   **Reply:** 'one at a time' to go through them one by one, 'apply all' to accept every suggested answer, or change some first, for example 'OI-3: B, then apply all'. **Then:** I'll update the documents with your answers, review them again and present the updated set for your approval.

   One at a time: each item in its own turn, with why it matters and its options, the suggested one first, **Reply:** 'accept', another option or the user's own answer, **Then:** the next item (k of n). A suggested answer is never applied without the user's reply (F10).
4. **Review.** Each answer is applied: the documents it changes updated keystone-first, the item closed with `issues.py close <id> --resolution "<the answer>"`, a deferred one with its note as the Implementation Checklist's §5.1 allows. Then the documents are reviewed again: the close-out passes and the consistency check until `issues.py phase0` shows nothing open (a new decision they raise goes back to phase 3), and `check_docset.py` passes; in handoff mode each fidelity-map answer is written in its row (`yes`, or the row rebuilt as designed, or logged as a `decision`) and `check_handoff.py` passes without `--pending` (F33).
5. **Present again, for approval.** The whole set `check_docset.py` lists, delivered again with one line per document saying what changed (or "unchanged"); this time the turn asks for approval and waits for 'approve' or changes, ending with exactly this **Next** block:

   **Reply:** 'approve', or tell me what to change. **Then:** after 'approve', the frontend and the preview on sample data; after a change, I update the documents, review them and present the set again.

   A change the user asks for goes through phases 4 and 5 again (through phase 3 when it raises a decision).

With no open item (no open `decision` or `confirm` item and no `pending` fidelity-map row), phases 3 to 5 are skipped and the approval is asked right after receipt, with the same **Next** block (F11).

**Through the choice control.** The delivery, design-decision and approval stops are asked through the host's constrained-choice control when it has one, as F37 says (D-67): everything the choice depends on (the files delivered, the item blocks, what changed) is shown in full first, in a message the user sees (on a host that shows only a summary of the text written between tool calls, through its message-to-user capability), never only inside the control; then one question whose options are the **Reply:** line's fixed answers in its order and words, the recommended option first and marked as recommended, each with a one-line description of what it does; a single fixed answer gets its other case as a second option ('Opened' and 'Something didn't open'; 'Approve' and 'Change something'); the host's free-text answer takes anything else (a file that did not open, 'OI-3: B'). The question ends with the **Then:** line, and the **Reply:** line is left out. Without such a control the **Next** block is written in text, as dictated (F37).

## What approval unlocks

The approval, first or after a change, unlocks only the preview (F11). The preview approval (5a) and a completed Phase 0 (the Implementation Checklist's §5.2) come before the build; each Phase 0 save and publish, and every later write, has its own approval, unless the user confirms a "Save and publish all" run of the plan (F11, F13, F14, F38). The build has no approval of its own. A "Save and publish all" run is F38's, confirmed in its own turn (D-68).

## Where the scripts run from

Every script is called with `python3`, the interpreter its first line names (F27). `check_docset.py`, `issues.py`, `check_delta.py`, `kit.py` and `check_handoff.py` run from the local working directory (F24) that holds the docset and the app source, each called by its full path (`python3 <skill>/scripts/check_docset.py <docset>`); every path they take (`<docset>`, `--src`, `--file`, a kit file, `--into`) must be inside that folder. Here `<skill>` is this skill's folder (the one holding `SKILL.md`), `<docset>` the folder holding the design set and `pivotly-open-issues.md`, `<app folder>` the scaffold copy and `<src>` is `<app folder>/src`; `kit.py`'s `--src` is `<app folder>` itself, never `<src>`. `issues.py` reads `./pivotly-open-issues.md` unless given `--file`: when `<docset>` is not the working directory itself, pass `--file <docset>/pivotly-open-issues.md`, the tracker `check_delta.py` reads. `check_surface.py` runs from the app folder (`python3 scripts/check_surface.py …`), every argument an existing `.json` file inside it. Each script stops with exit 2 on a bad call: missing or wrong arguments, a path outside the folder it runs from, and for `check_docset.py`, `check_handoff.py`, `check_surface.py` and `kit.py` also an input file or folder that is missing or cannot be read (a kit that is not a readable zip is exit 1: the kit itself is wrong). A path outside that folder stops the script with exit 2: say so and move the file or change folder; never work around the check (F27).

## Offline in LLD-2

LLD-2's "Offline" section (its §9) records the level (online-only, the default; offline reading; offline edits) with the `decision` that chose it, what the user sees offline in plain words, and, for offline reading or edits, the answer to the shared-device question and the risk it leaves, all taken from `offline.md`: "Levels" and "Shared devices" (F44). The app manifest's `offline` in LLD-4 follows the level (`offline.md`, "The app manifest's `offline`", D-95). Read `offline.md` when offline comes up; online-only is written even when offline was never raised (F44).
