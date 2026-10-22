# Capability selection, gap analysis and Phase 0 (Steps 2, 3 and 6)

## Capability selection

| The app needs | Use | Never |
|---|---|---|
| aggregations, groupings, counts, charts | a published data view (author one through `manage-data-view` if none fits) | computed in app code |
| a constrained choice (dropdown, status, category) | a picklist | a hardcoded list or `SELECT DISTINCT` |
| new entities or stored fields | a domain | app state |

(F9.) **The exceptions path:** a trivial exception is allowed only when written under TD § Exceptions, as a real
waiver, such as a subtotal over the lines one page already shows (F9). Filtering a small static set in the
browser needs none (F20). In index.html mode this step does not apply: the file is fixed, so F9 is neither applied
nor waived (F21).

## Reading published state

- For every domain, view, picklist and script the app uses, read the authored item and its published state
  through its `manage-*` skill, with complete, unpaginated lists (F2, F7, K-11).
- Workflows, prompts, processes and file sets (data sources and action targets no skill owns) cannot be read
  here: list each with the state it needs (a published workflow; an enabled prompt, which has no publication
  step; a published process on the record's domain that offers the action; an existing file set) and ask the user
  to confirm it. Confirmed → `[existing]`, recorded in LLD-1 §6 (in index.html mode, the intake record); until then
  `[to-confirm]`; a missing one is authored by the user outside this skill (F7, F8). Saving, publishing and
  resolving a page check none of them, so a wrong one fails only when the app calls it (F7).

## Classification and each item's Phase-0 action

| Class | Mark | Phase-0 action (F14) |
|---|---|---|
| published-usable, user-confirmed | `[existing]` | nothing: it only satisfies dependencies |
| missing | `[to-author]` | create, then publish |
| chosen to extend (F8) | `[to-author]` | update, then publish |
| exists-but-unpublished: unpublished counts as missing (F7) | `[to-author]` | publish only (an item otherwise usable) |
| a script that is disabled or blank, published or not | `[to-author]` | update (enable it, or give it its code), then publish |

**The script class:** a script is usable only when published, enabled and not blank. §10.9 runs only the
published script and answers 404 `Script not published not found` for a disabled or blank one, so an unpublished
script that is also disabled or blank belongs in this class, not in "publish only" (F7, F14). In index.html mode
it is offered as a fix like an unpublished item: enable it, or give it code the user supplies (never invented),
then publish (F26). In index.html mode "offer to publish it" is only for an unpublished item otherwise usable
(F26).

Nothing is created or published at Step 3 (F7).

## Reuse matching

A similar name or meaning makes a candidate, never a decision (F8). Per candidate: list, shortlist, check its
schema against what the app needs, then ask the user per item to confirm it is the same thing and to choose reuse,
extend or new; record the choice and reason in LLD-1. Extend → `[to-author]`, update then publish; new → missing
(F7, F8). An unresolved `[to-confirm]` blocks the design approval (in index.html mode, Step 9). Index.html mode
has no reuse choice: the file's slugs are fixed, so a similar item is reported, never swapped in (F8, F26).

## Index.html mode: remediation and mismatch checks

At Step 3, read the file's API calls where legible and reconcile them with what was declared; say when the check
is partial. Record every result in the intake record (F26).

| Check | Why | Action |
|---|---|---|
| a slug the file calls but the user did not declare, or declared but never called | the manifests follow the declared items | ask (F26) |
| a Core Data call to a multi-tenant domain without `tenant_id` | Core Data takes the tenant only from `parameters.tenant_id` (`core-data.md` §3.2); the call fails (`core-data.md` §10.1, §10.2) | flag it, then a corrected file or the user's acceptance (F7) |
| a header tenant the file sends | it changes which roles count | record it in the intake record as `baked-values.md` says (P3, D-32) |
| an earlier `</head>` text inside a comment, script or template in the head | the config is inserted at the first one and can break that script (§6.2) | flag it, with why (F26) |
| no lowercase `</head>` while the file reads the injected config | the global stays undefined, and an app slug taken from the injected `appSlug` is then not sent (§6.2) | flag it, with why (F26) |
| relative URLs or separate asset files | they do not load in the frame (§2.3, §6.5) | flag it, with why (F26) |
| API URLs built on the injected `apiBaseUrl` | it has no host (§2.2, §2.3) | flag it, with why (F26) |
| a missing static picklist whose values are visible | it can be created from them | offer to create and publish it, showing the full manifest (F26) |
| anything else missing | never invent a domain or view | flag it (F26) |

**The fixes** are shown as one plan (what will be published, what created, what the user must resolve), then run
each as its own call with its own yes: this is the mode's Step 6 (F3, F26).

**A declined fix** goes to the record's open items with what fails without it and the user's decision (F26,
D-31):

- the fix made after all;
- a corrected file, read again as `intake.md` says, then these checks rerun on it (F26); any other change before
  the app is saved is made as `intake.md` says too (D-40);
- accepting that it fails: allowed only for a call the file makes while running (an action, a chart, a lookup),
  never for a page's or the app's data source, since that page or the whole app would not open.

Each accepted failure, and each item to be authored elsewhere, is marked "Needs manual fix" in the open items,
with what fails until then and who must fix it; the user is told so then and reminded of each at the hand-over
(`publish.md`, F22, D-31).

**Step 9 waits,** since this mode has no build, on its `[to-confirm]` items, its checked Phase-0 plan, those
decisions, and every page's and the app's data source being published (by its fix or by the user who authors it)
or no longer needed by a corrected file (D-31).

## Phase-0 order and when Phase 0 is done

Phase 0 runs after the preview approval; in index.html mode, right after Step 3, with only the fixes the user
accepts (F14, D-13). Every item goes through its skill, one approval per call (F2, F3).

1. **Dependencies,** built from the items being changed: a domain depends on the picklists its attributes bind and
   the domains its relationships target; a data view on the domains and views it reads (builder sources, and
   `usdf.<name>` in `direct_sql`); a dynamic picklist on its source domain, view or script (a workflow source is
   user-confirmed, F7). A published, usable item satisfies a dependency and is not re-ordered (F14).
2. **Order:** take the items whose dependencies are all done; among several, scripts, then picklists, then
   domains, then data views, then by slug, so the same design always gives the same plan (F14).
3. **Cycles:** do first a picklist when the cycle has one (its publish never checks its source), else the item
   whose reference into the cycle can be left out; create and publish it without it, do its dependents, then
   update it to add the reference back and publish again. A live item is never published without a reference it
   has today; if none can go first, stop and ask (F14).
4. **Plan first:** show the plan (LLD-1 §1, or the intake record's Phase 0): position, type, slug, action and what
   it depends on; then run it step by step (F14).
5. **Resolve check:** resolve every dynamic picklist once after its source is published, through
   `manage-picklist`; an error or null values is a failure, except `deferred: true` for a workflow or script
   source (F14).
6. **Removals and renames:** a published item references only published items and fields: an addition's source
   goes first; for a removal or rename, its users are updated first (F14).

App pages, then the app, come after Phase 0 (F14). In the build modes, Phase 0 is done when every line of the Implementation Checklist's §5.2 holds; then the build may start (F14). In index.html mode, which has no build, Phase 0 is done when every line of the intake record's Phase-0 plan is checked; it gates Step 9 (F14, F26, D-25).

## A multi-tenant domain

A domain the app uses whose schema has `multi_tenant: true`, or whose FK targets one, cannot be read or written
without a tenant (`TENANT_REQUIRED`, `FK_TENANT_REQUIRED`, `core-data.md` §10.1, §10.2) (F7).

- **Build modes:** raise it with the user as a `decision` (D-24): the tenant and its scope, asked as
  `baked-values.md` says (read it then), or another domain. The domain is listed in `surface.json`
  `multi_tenant_domains` (F20, P3).
- **Index.html mode:** only a check on what the file sends, never a tenant to bake (see "Index.html mode: remediation and mismatch checks" above) (F21, F26).
