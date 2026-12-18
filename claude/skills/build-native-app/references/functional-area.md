# Functional Area

Read at Step 3 right after the reuse choices; in an amend's area check (F19); in index.html mode before the
Phase-0 fixes (F26).

## What it is for; slug and code

A Functional Area groups this app's items in the Portal, so they're easy to find and manage together (F42,
D-84). An "Area" data-access grant on it is not usable yet: the Portal saves area grants under the `fa-` slug,
which never matches (`data-access-control.md` §6, D-85).

An area's slug is `fa-<code>`; the value other items carry in `area` is always the code (`crm`), never the
`fa-` slug. One area per app. Areas are read, created and published through `manage-functional-area` (F2,
F42).

## When it is skipped or asked

**When** (F42 point 1): a sub-step of Step 3, right after the reuse choices are settled and before the design
set; in index.html mode after the Step 3 checks and before the Phase-0 fixes (F26); in an amend, before the
delta's design (F19 step 4).

The app's area comes only from the app's own `area` (on an amend, read from the live app at F19 step 0) and
this skill's record: LLD-4 §8 "Functional Area" (in index.html mode the intake record's "1. App"), holding the
code and its state, `set`, `skipped` or `waiting for the administrator`. Codes on other items never decide it:
no tool shows who set a code on an item, and one domain may serve several apps (F42 point 2). In order:

1. Record `set` and the live app holds that published code → skipped.
2. Record `set` but the live app does not hold that code → asked again, the recorded code proposed.
3. The live app holds one published code the record does not name (set outside this skill) → one question:
   "This app is already in **<name>** (`<code>`), set outside this build. Keep it as the app's area?"; yes →
   recorded `set`; no → "The question" below.
4. The live app holds several codes → asked which one is the app's area; the others stay on the app.
5. The app's code is no longer published → asked again; a later save of any item still holding it drops it
   (see "Tagging" below).
6. Record `waiting for the administrator` → asked again.
7. Record `skipped` → one question: "Assign a Functional Area now?"; no → stays `skipped`.
8. No area and no record (a first build) → asked.

## The question

Open with one line on what it is for, in exactly these words: A Functional Area groups this app's items in the Portal, so they're easy to find and manage together.
Then the areas, read through
`manage-functional-area`: every published, active one, the unpublished ones marked "not published", the
disabled ones marked "disabled", deleted ones never (F42 point 3).

- **Searchable list** in an interactive widget when the host offers one, loaded as F23 says; the widget sends
  the choice back as a message. Otherwise a **numbered table** (name, code, slug, state) answered with the row
  number, the slug or the code (F23, F42).
- **A suggestion** only when one fits: an area whose name, code or description matches the app's name or
  purpose, or the area most of the reused items carry. With no fit, no suggestion is mentioned.
- **The answers:** an area from the list, a new area, or none (recorded `skipped`).

It ends with exactly this Next block (F37, F42):

**Reply:** the area (row number, slug or code), 'new' for a new area, or 'none'. **Then:** I'll record it and go on to <the design set / the Phase-0 fixes / the change's design> (with 'new': first the new area's slug and code to confirm).

The ending is the design set in the build modes, the Phase-0 fixes in index.html mode, the change's design in
an amend.

## A new, unpublished or disabled area

Each write goes through `manage-functional-area` with its own yes (F3, F42 points 4–5):

| Case | Steps |
|---|---|
| new | preselected: a code from the app's name (`^[a-z0-9][a-z0-9_-]{0,124}$`), the slug `fa-<code>`, a name and a one-line description, no parent unless the user names one; the card says that a parent passes its grants down to its children. Then that skill's confirmation of the permanent slug and code, the create card, the publish card |
| unpublished, from the list | its publish card, after its parents are published (that skill's pre-publish check) |
| disabled, from the list | first that skill's update card re-enabling it, then its publish card as above |

## Permissions and a refusal

**The hint.** Before offering a create or a publish, read the user's own claims through
`admin-roles-permissions` (`list_my_claims`) as a hint only: it lists direct role assignments, not roles
received through a user group (D-180), and a publish needs `functional_area.publish` held through a
platform-scope role (F42 point 6).

**Per option.** Both options are always offered; each says it may be refused when the hint does not show its
claim: `functional_area.create` for a create, `functional_area.edit` for a re-enable,
`functional_area.publish` for a publish (F42).

**A refusal or a failure** is not retried. First tell the user, in a message of its own, never only in a
progress table or a record (D-102): the error the tool returned (its status, code and message, as F17 shows a
rejected write) and what it means (for a 403, the claim it lacks, a publish needing it through a
platform-scope role), then exactly:

The Functional Area **<name>** (`fa-<code>`) couldn't be <created / re-enabled / published>. I've noted it for your Pivotly administrator (it's in the closing summary), and I'll go on without it: this app's items are saved without an area, and a later change can tag them once the area is published.

It is a notice, not a stop: the next step starts in the same turn, so it has no Next block (F37, D-102). Then
the area is recorded `waiting for the administrator` with the code chosen or proposed; it becomes an
administrator item of the closing summary (F39), in exactly these words: create, re-enable and/or publish `fa-<code>`;
the items are tagged by a later amend, and the build goes on with its items saved untagged (F42 point 6).

## Tagging

Once the area is published, every config item in the design set (new, extended and reused, the app included)
carries its code, through its owning skill, in every place that skill's tool takes an `area` of codes, checked
on the live tool as F23 says: the item-level `area`, the `area` inside `cfg_data`, or both, kept equal (D-102).

1. **Which tools.** A tool with no `area` field, or whose `area` items carry a pattern requiring `fa-`, takes
   none (a description that says "slugs" with no such pattern takes codes, A-24). The platform checks every
   config item's `area` against Functional Area codes (Core 00235), so a `fa-` pattern is the tool's fault,
   never a reason to send a slug (F42 point 7).
2. **Today** (A-24, read 2026-12-12): the domain and data-view tools take both; the action (since 2026-12-12,
   D-289), app, app-page, data-extension, event-rule, form, functional-area, picklist, process, prompt,
   rule-set, script, system, template and workflow tools the item-level `area` only; the report and connection
   tools none. When a live tool's description differs, the live tool decides (D-109).
3. **Legacy value.** A legacy `cfg_data.area` string becomes a list holding it and the code. The item-level `area` holds codes only, so a legacy `cfg_data.area` value that is not a published area code stays in `cfg_data.area` only.
   Core refuses anything else in the item-level `area` with `FA_NOT_PUBLISHED` and writes nothing (D-102).
4. **Added, never replacing.** The code joins the item's list, with one exception: a save of an item still
   holding a code no longer published drops that code, shown on the card. An update that does not send `area`
   re-checks the stored codes and fails whole (400) on one no longer published, and an app's delete does not
   check them (`app.md` §6.1, §8.6).
5. **Never repeated.** An item that already carries the code is not saved for it, which keeps amends from
   repeating it (F42).
6. **When.** A new or extended item gets it in its Phase-0 save (F14); a reused item that needs nothing else
   gets one area-only update in Phase 0, on the plan like any other call; the app and its pages get it with
   their Step 9 saves (F17).
7. **Republish.** A domain or data view whose area changed is published again right after, since its area
   grants are cached at publish (`data-access-control.md` §10.8, D-85). Before its area-only update, its saved
   draft is compared with its published version; when they differ, the item is skipped and listed for the
   user, since publishing would release someone else's changes.
8. **Waiting for its tool.** An item whose tool cannot carry the code is not tagged and is listed in LLD-4 §8
   as waiting for its tool.
9. **`FA_NOT_PUBLISHED`** on a save is never retried with the slug: stop and show it (F17).

## Records

LLD-4 §8 (in index.html mode the intake record's "1. App", F26) holds the area line (name, code, state) and the
per-item list: to tag at its Phase-0 / Step 9 save (until that save succeeds), tagged, already tagged, waiting
for its tool, skipped with a different draft, not tagged (area not set) (D-110, D-111). A line is added when it
changes. The app kit carries it, so a later session or amend reads it at F19 step 0; an amend tags its new
items with the app's code and checks each reused one as "Tagging" says (F42 point 8).
