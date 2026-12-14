# Functional Area

## What it is for, slug and code

A Functional Area groups config items in the Portal; an "Area" data-access grant on it is not usable yet, since the Portal saves area grants under the `fa-` slug, which never matches (`data-access-control.md` §6, D-85). One area per app (F42, D-84).

| | Form | Used where |
|---|---|---|
| Slug | `fa-<code>` | Identifies the area item in `manage-functional-area`. |
| Code | `crm` | The value other items carry in `area`: always the code, never the `fa-` slug (F42). |

Areas are read, created and published through `manage-functional-area` (F2).

## When it is skipped or asked

The sub-step runs in Step 3, right after the reuse choices are settled and before the design set; in index.html mode after the Step 3 checks and before the Phase-0 fixes (F26); in an amend, before the delta's design (F19, F42).

The app's area comes only from the app's own `area` (on an amend, read from the live app at F19 step 0) and this skill's record, LLD-4 §8 "Functional Area" (in index.html mode the intake record's "1. App"), which holds the code and its state: `set`, `skipped` or `waiting for the administrator`. Codes on other items never decide it: no tool shows who set a code on an item, and one domain may serve several apps (F42). In order:

1. The record says `set` and the live app holds that published code → skipped.
2. The record says `set` but the live app does not hold that code → asked again, the recorded code proposed.
3. The live app holds one published code the record does not name (set outside this skill) → one question: "This app is already in **<name>** (`<code>`), set outside this build. Keep it as the app's area?"; yes → recorded `set`; no → the question below.
4. The live app holds several codes → asked which one is the app's area; the others stay on the app.
5. The app's code is no longer published → asked again; a later save of any item still holding it drops it ("Tagging").
6. The record says `waiting for the administrator` → asked again.
7. The record says `skipped` → one question: "Assign a Functional Area now?"; no → stays `skipped`.
8. No area and no record (a first build) → asked.

## The question

1. One line, in exactly these words: A Functional Area groups this app's items in the Portal, so they're easy to find and manage together.
2. The areas, read through `manage-functional-area`: every published, active one, the unpublished ones marked "not published" and the disabled ones marked "disabled"; deleted ones never. Show them as a searchable list the user picks from, rendered as an interactive widget when the host offers one (loaded as F23 says; the widget sends the choice back as a message), otherwise as a numbered table (name, code, slug, state) answered with the row number, the slug or the code (F42).
3. A suggestion only when one fits: an area whose name, code or description matches the app's name or purpose, or the area most of the reused items carry. With no fit, no suggestion is mentioned.
4. The answers: an area from the list, a new area, or none (recorded `skipped`).
5. It ends with exactly this Next block (F37):

**Reply:** the area (row number, slug or code), 'new' for a new area, or 'none'. **Then:** I'll record it and go on to <the design set / the Phase-0 fixes / the change's design> (with 'new': first the new area's slug and code to confirm).

Its three endings: "the design set" in the build modes, "the Phase-0 fixes" in index.html mode, "the change's design" in an amend (F42).

## A new, unpublished or disabled area

| Case | What happens |
|---|---|
| New | Preselected: a code from the app's name (`^[a-z0-9][a-z0-9_-]{0,124}$`), the slug `fa-<code>`, a name and a one-line description, and no parent unless the user names one. The card says that a parent passes its grants down to its children. Then, each with its own yes: `manage-functional-area`'s confirmation of the permanent slug and code, the create card, the publish card (F3, F42). |
| Unpublished | Its publish card, after its parents are published (that skill's pre-publish check). |
| Disabled | First that skill's update card re-enabling it (its own yes), then its publish card, after its parents are published (F42). |

Every write goes through `manage-functional-area` with its own yes (F3).

## Permissions and a refusal

- **Per option:** each option says it may be refused when the hint below does not show its claim: `functional_area.create` for a create, `functional_area.edit` for a re-enable, `functional_area.publish` for a publish (F42).
- **The hint:** before offering a create or a publish, read the user's own claims through `admin-roles-permissions` (`list_my_claims`), as a hint only: it lists direct role assignments, not roles received through a user group (D-180), and a publish needs `functional_area.publish` held through a platform-scope role. Both options are always offered (F42).
- **The notice:** a refusal or a failure is told to the user first, in a message of its own, never only in a progress table or a record (F42, D-102). It gives the error the tool returned (its status, code and message, as F17 shows a rejected write) and what it means: for a 403, the claim it lacks (`functional_area.create`, `functional_area.edit` or `functional_area.publish`, a publish needing it through a platform-scope role). Then exactly:

  "The Functional Area **<name>** (`fa-<code>`) couldn't be <created / re-enabled / published>. I've noted it for your Pivotly administrator (it's in the closing summary), and I'll go on without it: this app's items are saved without an area, and a later change can tag them once the area is published."

  It is a notice, not a stop: the next step starts in the same turn, so it has no **Next** block (F37).
- **A refusal or a failure** is not retried: the area is recorded `waiting for the administrator` with the code chosen or proposed, and it becomes an administrator item of the closing summary (create, re-enable and/or publish `fa-<code>`, then the items are tagged by a later amend, F39). The build goes on with its items saved untagged (F42).

## Tagging

Once the area is published, every config item in the design set (new, extended and reused, the app included) carries its code through its owning skill, in every place that skill's tool takes an `area` of codes, checked on the live tool as F23 says (F42, D-84):

- **Where:** the item-level `area`, the `area` inside `cfg_data`, or both, kept equal (F42, D-102).
- **Which tools:** a tool with no `area` field, or whose `area` items carry a pattern requiring `fa-`, takes none; a description that says "slugs" with no such pattern takes codes (A-24). The platform checks every config item's `area` against Functional Area codes (Core 00235, `fnc_cfg_item_save`), so a `fa-` pattern is the tool's fault and never a reason to send a slug (F42).
- **Today (A-24, read 2026-12-12):**

  | The tool takes | Tools |
  |---|---|
  | Both places | domain, data view |
  | The item-level `area` only | action (since 2026-12-12, D-289), app, app page, data extension, event rule, form, functional area, picklist, process, prompt, rule set, script, system, template, workflow |
  | None | report, connection |

  When a live tool's description differs from this list, the live tool decides (F42, D-109).

- **A legacy `cfg_data.area` string** becomes a list holding it and the code (F42). The item-level `area` holds codes only, so a legacy `cfg_data.area` value that is not a published area code stays in `cfg_data.area` only. "Kept equal" covers the codes: Core refuses anything else in the item-level `area` with `FA_NOT_PUBLISHED` and writes nothing (F42, D-102).
- **Added, never replacing:** the code is added to the item's list. The one exception: a save of an item that still holds a code no longer published drops that code, shown on the card. An update or delete that does not send `area` re-checks the stored codes and fails whole (400, `FA_NOT_PUBLISHED`, nothing written) on one no longer published; sending `area` without that code gets past it (`app.md` §6.1).
- **Never repeated:** an item that already carries the code is not saved for it.
- **When:** a new or extended item gets it in its Phase-0 save; a reused item that needs nothing else gets one area-only update in Phase 0, on the plan like any other call (F14); the app gets it with its Step 9 save, in every place the app tool takes an `area` (today only its item-level `area`, F17), and each page with its own Step 9 save, in the item-level `area` the app-page tool takes (F17, D-109).
- **Republish:** a domain or data view whose area changed is published again right after, since its area grants are cached at publish (`data-access-control.md` §10.8, D-85). Before its area-only update, its saved draft is compared with its published version; when they differ, the item is skipped and listed for the user, since publishing would release someone else's changes (F42).
- **Waiting for its tool:** an item whose tool cannot carry the code is not tagged and is listed in LLD-4 §8 as waiting for its tool.
- **`FA_NOT_PUBLISHED`:** a save refused with it is not retried with the slug: stop and show it (F17).

## The records

LLD-4 §8 "Functional Area" (in index.html mode the intake record's "1. App", where a line is added when it changes and never one edited, F26) holds the area line (name, code, state) and the per-item list: to tag at its Phase-0 / Step 9 save, until that save succeeds; tagged, already tagged, waiting for its tool, skipped with a different draft, not tagged (area not set) (D-110, D-111). The app kit carries it (in index.html mode the record kit, which holds the intake record, F16), so a later session or amend reads it at F19 step 0. An amend tags its new items with the app's code and checks each reused one as "Tagging" says (F19, F42).
