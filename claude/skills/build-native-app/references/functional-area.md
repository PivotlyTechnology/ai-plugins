# The app's Functional Area

## What a Functional Area is for

A Functional Area groups config items in the Portal (F42). An "Area" data-access grant on it is not usable
yet: the Portal saves area grants under the `fa-` slug, which never matches (`data-access-control.md` §6,
D-85). Areas are read, created and published through `manage-functional-area`, like every config-item write
through its own skill (F2). One area per app (F42, D-84).

| Term | What it is (F42) |
|---|---|
| slug | `fa-<code>`: identifies the area item |
| code | `crm`: the value other items carry in `area`, always the code, never the `fa-` slug |

An app's `area` takes only codes of published, active areas, character for character; any other answers 400
`FA_NOT_PUBLISHED`, and every update or delete that does not send `area` re-checks the stored codes and fails
whole on one no longer published (`app.md` §6.1).

## When the sub-step is skipped or asked

The sub-step runs in Step 3, right after the reuse choices are settled and before the design set; in
index.html mode after the Step 3 checks and before the Phase-0 fixes (F26); in an amend, before the delta's
design (F19, F42 point 1).

The app's area comes only from the app's own `area` (on an amend, read from the live app at F19 step 0) and
this skill's record: LLD-4 §8 "Functional Area" (in index.html mode the intake record's "1. App"), which holds
the code and its state, `set`, `skipped` or `waiting for the administrator`. Codes on other items never
decide it: no tool shows who set a code on an item, and one domain may serve several apps (F42 point 2). In
order:

1. The record says `set` and the live app holds that published code → skipped.
2. The record says `set` but the live app does not hold that code → asked again, the recorded code proposed.
3. The live app holds one published code the record does not name (set outside this skill) → one question:
   "This app is already in **<name>** (`<code>`), set outside this build. Keep it as the app's area?"; yes →
   recorded `set`; no → see "The question" below.
4. The live app holds several codes → asked which one is the app's area; the others stay on the app.
5. The app's code is no longer published → asked again; a later save of any item still holding it drops it
   (see "Tagging" below).
6. The record says `waiting for the administrator` → asked again.
7. The record says `skipped` → one question: "Assign a Functional Area now?"; no → stays `skipped`.
8. No area and no record (a first build) → asked.

## The question

1. One line on what it is for, in exactly these words: "A Functional Area groups this app's items in the Portal, so they're easy to find and manage together."
2. The areas, read through `manage-functional-area`: every published, active one, the unpublished ones marked
   "not published" and the disabled ones marked "disabled"; deleted ones never. A searchable list the user
   picks from, rendered as an interactive widget when the host offers one (loaded as F23 says; the widget
   sends the choice back as a message), otherwise a numbered table (name, code, slug, state) answered with
   the row number, the slug or the code (F42 point 3).
3. A suggestion only when one fits: an area whose name, code or description matches the app's name or
   purpose, or the area most of the reused items carry. With no fit, no suggestion is mentioned (F42).
4. The answers: an area from the list, a new area, or none (recorded `skipped`).
5. It ends with exactly this Next block (F37, F42):

**Reply:** the area (row number, slug or code), 'new' for a new area, or 'none'. **Then:** I'll record it and go on to <the design set / the Phase-0 fixes / the change's design> (with 'new': first the new area's slug and code to confirm).

The ending is "the design set" in the build modes, "the Phase-0 fixes" in index.html mode and "the change's
design" in an amend (F42 point 3).

## A new, unpublished or disabled area

Each write goes through `manage-functional-area`, each with its own yes on that skill's card (F3, F42 points
4 and 5):

| Area | The calls |
|---|---|
| new | preselected: a code from the app's name (`^[a-z0-9][a-z0-9_-]{0,124}$`), the slug `fa-<code>`, a name and a one-line description, and no parent unless the user names one; the card says that a parent passes its grants down to its children. Then that skill's confirmation of the permanent slug and code, the create card, the publish card |
| unpublished, from the list | its publish card, after its parents are published (that skill's pre-publish check) |
| disabled, from the list | first that skill's update card re-enabling it, then its publish card, after its parents are published |

## Permissions

**The per-option note.** Each write option says it may be refused when the `list_my_claims` hint does not
show its claim: `functional_area.create` for a create,
`functional_area.change` for a re-enable, `functional_area.publish` for a publish (F42 point 6).

**The hint.** Before offering a create or a publish, read the user's own claims through
`manage-roles-permissions` (`list_my_claims`) as a hint only: it lists direct role assignments, not group
roles, and a publish needs `functional_area.publish` held through a platform-scope role. Both options are
always offered, whatever the hint shows (F42 point 6).

**A refusal or a failure** is not retried: the area is recorded `waiting for the administrator`, with the
code chosen or proposed. It becomes an administrator item of the closing summary (create and/or publish
`fa-<code>`, then the items are tagged by a later amend), and the build goes on with its items saved untagged
(F39, F42 point 6).

## Tagging

Once the area is published, every config item in the design set (new, extended and reused, the app
included) carries its code in the item-level `area`, the config item's own field, through its owning skill
(F42 point 7, D-84):

| Rule | What it says |
|---|---|
| Which items | those whose owning tool accepts an item-level `area` of codes, checked on the live tool as F23 says: a tool with no `area` field, or whose `area` items carry a pattern requiring `fa-`, does not (a description that says "slugs" with no such pattern takes codes, A-24). Today that leaves out the pages (F17) and most other types (F42) |
| Domains and data views | once the domain tool takes an item-level `area`, a domain also gets the code in its `cfg_data.area`, kept equal to its item-level `area` (the Data Modeling catalog still reads it; a legacy string becomes a list holding it and the code); a data view's `cfg_data.area` is left as it is (F42) |
| Added, never replacing | except that a save of an item still holding a code no longer published drops that code, shown on the card, since every save re-checks the stored `area` (`FA_NOT_PUBLISHED`, `app.md` §6.1) |
| Never repeated | an item that already carries the code is not saved for it, which keeps amends from repeating it (F14, F42) |
| When | a new or extended item in its Phase-0 save; a reused item that needs nothing else, one area-only update in Phase 0, on the plan like any other call (F14); the app with its Step 9 save, in its item-level `area`, never in `cfg_data` (F17) |
| Republish | a domain or data view whose area changed is published again right after, since its area grants are cached at publish (a data set's areas are those on its published definition, `data-access-control.md` §1.2, D-85). Before its area-only update, its saved draft is compared with its published version; when they differ the item is skipped and listed for the user, since publishing would release someone else's changes (F42) |
| The items waiting for their tool | an item whose tool cannot carry the code is not tagged and is listed in LLD-4 §8 as waiting for its tool (F42 point 7) |
| `FA_NOT_PUBLISHED` | a save refused with it is not retried with the slug: stop and show it (F17, F42) |

## The records

LLD-4 §8 (in index.html mode the intake record's "1. App", F26) holds the area line and the per-item list:
tagged, already tagged, waiting for its tool, skipped with a different draft. The app kit carries it (F16),
so a later session or amend reads it at F19 step 0. An amend tags its new items with the app's code and checks
each reused one as "Tagging" says (F19, F42 point 8).
