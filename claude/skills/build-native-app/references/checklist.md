# The completion checklist

The Still-to-do list (F39) kept as one file beside the app in Pivotly, so any later session, on any computer, by
any of the app's maintainers, finds it, checks it against the Portal and finishes what the administrator's items
unblocked. Both modes (F45, D-138, D-139, D-140).

## The checklist file

`<app_slug>-checklist-r<R>.md`, written and read only by `checklist.py`, never edited by hand (F45 point 1). Its
header line: **App:** · **Revision:** `R` (1, 2, … going on across `v<N>/` folders) · **Folder:** the `v<N>/`
folder's id, or `none` · **Date:** · **Replaces:** the earlier revision's file name, or `none`. One table, one row
per item:

| Column | Holds |
|---|---|
| `ID` | `C-<n>`, fixed for the item's life, never reused |
| `Who` | `administrator` or `you` |
| `Item` | the Still-to-do message's plain words |
| `Check` | `<kind>:<target>` |
| `Waits on` | IDs, or `—`; a dropped row there no longer holds the row (D-243) |
| `Status` | `open`, `done <date>: <how it was checked>`, `dropped <date>: <why>`, or `reopened <date>: <why> (was <the done status>)`, which counts as open |

The kinds (F45 point 1):

| Kind | Checked through | What counts as done |
|---|---|---|
| `role-claim` | `admin-roles-permissions`: `list_role_claims` (a role's claims by the role's id, `roles-permissions.md` §10.26) and `list_my_claims` (`roles-permissions.md` §10.40) | the claim on the role. A role's id comes from `list_my_roles` when the checker holds the role, else from the `roleId` of a data group's `list_data_group_grants` rows (`admin-data-access-control`), else no tool finds it (D-239). A row for `event_rule.assign_run_as` names no person and is never read and never done on a word: `list_my_claims` lists direct role assignments only (`roles-permissions.md` §10.40), while the publish also counts a `platform` role assigned with no app and no tenant that is held through a user group, and never an `app` or `tenant` role (`roles-permissions.md` §6.6, D-211, D-230); only the publish that passes marks it done (D-198, D-221) |
| `role-assignment` | `admin-roles-permissions`: `list_my_roles` (the checker's own assignments, `roles-permissions.md` §10.19) | a live, unexpired assignment, the only kind `roles-permissions.md` §10.19 lists (D-244) |
| `service-account` | `admin-roles-permissions` | never on `roles-permissions.md` §10.1 alone, which also returns deleted users: a save that runs as the account passes (the "fix" of the `schedule` row waiting on it, else `RUN_AS_INVALID`, `script.md` §6.4; for a reaction's account, the publish of the `event-rule` row waiting on it, else `EVENT_RUN_AS_INVALID`, `event-rule.md` §9.1, D-166; for the Run As account of a report, script or workflow a page runs, the run that proves its `delegation` row, else `RUN_AS_INVALID`, §10.21, D-248); with nothing waiting on it, the user's word |
| `data-group` | `admin-data-access-control` | its effective access; a pass can take up to 15 minutes to be enforced, so say so; a fail stays open (`data-access-control.md`, "Cache and timing", D-154). A row rule the design needs is named on the row and is done only when the rule is there (D-374) |
| `folder-grant`, `storage-location` | `manage-files` | the grant there; the location enabled (F5) |
| `connection` | `manage-connection` | the connection ready |
| `area` | `manage-functional-area` | the Functional Area published (F42) |
| `variable`, `secret` | no tool reads them: the variables API has no tool, and `admin-variables-secrets` only drafts the Portal steps and builds the Variables screen link | the user's word, given that link (`<portal_url>/variables?tab=variables`, or `?tab=allowed_secrets` for a secret's grant) and what counts: an active variable (an inactive one is not read, `variables-secrets.md` §10.2); a grant whose `status` is `approved` (only an `approved` grant counts when a secret is released, `variables-secrets.md` §1.2; the secret variable's `is_active` is not consulted, `variables-secrets.md` §6.5) (D-155); never a secret's value (`variables-secrets.md` §10.1, §10.4, D-210) |
| `published` | the item's own skill; for a page or the app, the live items compared with the manifest files, as F18's "Your own access" first way says (D-159) | the item live as designed |
| `schedule`, `event-rule`, `check-run` | never read as done (D-237 for `check-run`, a script's test run) | their "fix" (see "fix" below) passing |
| `acceptance` | the acceptance check it names, run again as F18 says | the check passing |
| `confirm` | the user's word, for what no tool can read | the user says so |
| `delegation` | never read, never done on a word (D-142) | a save that runs as the account passes; for a report, script or workflow a page runs as the account (D-248, D-348), a run of it from the app that passes (the acceptance run, F18), for the tester's user group only |

A `delegation` row is a live delegation to a service account for whoever saves what runs as it, given directly or
through a user group (D-173); the row names no person (D-198). For a report, script or workflow a page runs as an
account, only the tester's user group (as F30 defines it) gets a row; the other user groups whose `app` role opens
the page (for a script or workflow, may use the action) get no row: their delegations are in the administrator
file and the Still-to-do list for the administrator to give and verify, and they don't block completion (F45,
D-248). A script or workflow a page starts as an account follows every rule here for such a report, with that item
in the report's place (D-348); the `service-account` and `delegation` rows are worded for a report, script or
workflow, never for a report only. The file names accounts, settings, secrets (never a value) and missing
permissions, and is kept in the `v<N>/` folder, which only the app's maintainers can open (F16). The administrator
file (F39) is made from its `administrator` rows, each with its `C-<n>` (D-136), and is itself never uploaded
(D-139).

## Writing it

At the first stop or end with an item (F39, D-136), F45 point 2:

1. `new` when this app has no checklist yet (none in the folder, none in the working folder), with `--folder-id`
   left out while there is no `v<N>/` folder yet (D-144); else `next` from the latest.
2. Each item added once with `add`, with its `Who`, its check and the rows it waits on. An open row with the same
   check is never added again: `add` gives its ID.
3. What a row waits on:

| Item | Waits on |
|---|---|
| automatic run (a schedule) | its service account, the account's role, its data group, each connection, setting and secret the item uses that isn't ready, and a `delegation` row for whoever saves it (D-142, D-198, D-378) |
| report, script or workflow a page runs as an account | that account, its role, its data group, the variable holding its id, and a `delegation` row for the tester's user group (as F30 defines it); the other user groups' delegations are the administrator's (D-248, D-348) |
| automatic reaction whose rule has a run-as user | that account, its role, its data group, each connection, setting and secret its script uses that isn't ready, and a `role-claim` row, `event_rule.assign_run_as`, for whoever publishes it; never a delegation (D-143, D-198, D-378) |

4. The account's id is asked of the user when needed (a UUID the administrator gives; no tool looks it up), and a
   schedule or rule is never saved without it: until then it is a row waiting on the account (F14, D-375).
5. An item this run fixed is marked done.
6. At the end of an amend, the rows still open are carried over, never added a second time (F19). An open row
   that gets a new prerequisite takes it through `waits`, so it and the rows waiting on it keep their IDs; a row
   the amend replaces with another check is dropped with `mark --drop "replaced by C-<n>"`, and `waits` adds that
   row to each open row that waited on the old one (D-243).
7. The tracker gets no `handover` items any more (D-139); `issues.py phase0`'s handover group stays for trackers
   made before.

## The commands

Run from the local working folder, the script called by its full path; every path it takes must be inside that
folder (F27). Every command exits 2 on a bad call: wrong arguments, a path outside the working folder, or a file
that is missing or can't be read.

1. `python3 <skill>/scripts/checklist.py new --slug <app_slug> [--folder-id <v<N>/ folder id>] [--rev <R>]` —
   writes `<app_slug>-checklist-r<R>.md` in the working folder, revision 1 unless `--rev` gives another, with no
   rows and **Replaces:** none; without `--folder-id` its folder is `none` until `next --folder-id` sets it (D-144,
   D-225). Prints the file name. Exit 1: the file exists.
2. `python3 <skill>/scripts/checklist.py add <file> --who <who> --item "<plain words>" --check <kind>:<target> [--waits-on C-1,C-2]`
   (`<who>` is `administrator` or `you`) — adds one open row and prints its ID, one above the highest ever used. A
   row already open with the same check (spaces folded) is not added again: its ID is printed. Exit 1: that open
   row has another `Who` or `Waits on` (drop it and add it again, or keep it; the same IDs in another order are the
   same, D-185), or `--waits-on` names an unknown ID. A kind outside the table above, or an empty item, is exit 2.
3. `python3 <skill>/scripts/checklist.py mark <file> <ID> --done "<how>"` or `--drop "<why>"` — marks an open row
   with today's date and prints the ID and its new status. Exit 1: an unknown ID, or a row that isn't open.
4. `python3 <skill>/scripts/checklist.py reopen <file> <ID> --why "<the refusal>"` — opens a done row again when a
   save refuses what it proved (D-142) and prints its new status. Exit 1: an unknown ID, or a row that isn't done.
5. `python3 <skill>/scripts/checklist.py waits <file> <ID> --add C-1,C-2` — adds rows to an open row's `Waits on`,
   keeping its ID (D-243); prints `<ID> waits on <IDs>`. Exit 1: an unknown ID, a row that isn't open, the row
   itself, or a row that already waits on it, directly or through others.
6. `python3 <skill>/scripts/checklist.py read <file> [--slug <app_slug>] [--folder-id <v<N>/ folder id>]` — prints
   the file as JSON: `slug`, `rev`, `folder_id`, `date`, `replaces`, `items`, `open` (the open rows). Exit 1: not a
   checklist this script wrote, or the header names another app or folder; a header folder of `none` is matched on
   the slug alone (D-194).
7. `python3 <skill>/scripts/checklist.py latest --slug <app_slug> <name> …` — from a folder listing's file names,
   prints this app's highest revision, or `none`; a `(1)` copy is not a revision. Exit 1: two names share that
   revision.
8. `python3 <skill>/scripts/checklist.py next <file> [--folder-id <v<N>/ folder id>] [--rev <R>]` — writes the
   file's revision + 1, or a higher `--rev` (one not above the file's revision is exit 2), keeping every row, with
   **Replaces:** `<file>`, today's date and the folder id given or the same one (D-222, D-225). Prints its name.
   Exit 1: the new file exists, or the name isn't `<app_slug>-checklist-r<R>.md` for the app and revision its
   header names.

## Uploading it

At the end of a build or amend the checklist goes under the upload plan's yes (`upload.md`, 'The upload plan'); every other upload of it is shown on `manage-files`' upload card, rendered as that skill renders it, the same way every time, never as a plain question or a card of this skill's own. (D-291, D-293)

Once per occasion, never per item (F45 point 3):

| Occasion | When |
|---|---|
| (a) | the end of a build or amend, right after F39's items are known, after the kit, which stays the last of the build's files (D-81) |
| (b) | a D-136 stop where the `v<N>/` folder exists: F18's refused save or publish, or F19's wait for the services role or for a run moved to a service account |
| (c) | "Wait and check" ends, if anything changed |
| (d) | a completion check ends, if anything changed |

- At Step 8 with no storage location enabled there is no folder yet: the checklist stays in the working folder
  until the upload, and the stop's message says a session on another computer won't find it until then (D-144);
  that first upload runs `next --folder-id <the v<N>/ folder id>` first (D-186).
- Into the live `runtime_package.path` folder (at a D-136 stop of a new app before its first save, the new
  `v<N>/`), the way the kit is uploaded (`upload.md`, "The app kit"): the transfer upload (D-75), at (a) under the
  upload plan's yes (F16), at (b) to (d) on `manage-files`' upload card, loaded from `manage-files` and rendered as
  its render procedure says, its Markdown fallback included (F3); the manual step when the transfer is refused;
  then the landing check: exactly one file of that name, its size equal to the local file's, no `(n)` copy.
- A name already taken (another maintainer uploaded that revision): list the folder again, download the file
  `latest` names, `read` it with `--slug` and `--folder-id` as "The completion check" says, `next` from it, add
  and mark again what this session added and marked, and upload that (D-152).
- An amend that moves the app to another folder (a new `v<N+1>/`, a repoint to an existing `v<N>/`, F16, or
  `update-without-source.md` path 1) keeps the checklist in the folder the completion check reads: for a published
  app the live one until its republish, for an app never published the saved one until its app save (D-171);
  after that, the next revision goes into the folder the app now points to, with `--folder-id` that folder (D-151, D-200).
  At a D-136 stop of such an amend (F18's refused save or publish), the checklist goes into both folders: the live
  one (the saved one for an app never published) and the other as its next revision (`next --folder-id` that
  folder), each upload on its own card, since the administrator's save and publish moves the app outside the
  session (D-199, D-223).
- With nothing left, a last revision with every row done or dropped is uploaded, and a later session asks nothing.
- When it can't be uploaded (no upload right on the folder, or the user says no), it is given to the user as a
  copy and kept in the working folder, and the message says a later session won't find it in Pivotly.

## The completion check

When (F45 point 4, D-140): in a session's first request about an app built before, saved or not (D-144), whatever
it asks (an amend, "what's still to do?", "the app says Access denied"), after the app is read and before anything
else; in an amend, from F19 step 0's listing. Not an amend: no design gate and no kit, unless the request itself
is a change.

**An amend left under way comes first (D-236).** With an open `amend` item of source `amend` in the working
folder's tracker (`issues.py list --status open --class amend`; a `port-log` one starts the next amend), ask before
the checklist question, through the host's choice control (F37), in exactly these words: "The amend of <date> (<its title>) isn't finished: it stopped <where>, and its fresh kit was never made. <who> Finish it first?" —
"Finish it" (recommended: it goes on from there, as `amend.md`, "Rejoining the pipeline" says, and the request
waits) or "Not now" (the request goes on; the next session asks again).

| Placeholder | Filled from |
|---|---|
| `<date>` | its LLD-4 "Change log" line |
| `<where>` | "before the end of its changes", "before the delta check" or "before the preview approval" for the first of `.batch-closed`, `.delta-checked` and `.preview-approved` missing or older than `.amend-start`; else "after the preview approval, before its acceptance run ended" |
| `<who>` | the newest `modifiedAt` of the app as read and, unless the line says "path stays", of the files in the `v<N>/` it names (one more listing, every page; `files.md` §6.1, §10.4; `app.md` §8.3): on or after `<date>`, "Last change in Pivotly since then: <its `modifiedByIdentity`>, <its date>."; else "None of it reached Pivotly, so Pivotly doesn't record who made it." |

**Find the checklist.**

1. List the app's folder (the published app's `runtime_package.path`, or the saved one's for an app never
   published, D-151) with `searchKeyword` `<app_slug>-checklist-r`, every page (`files.md` §10.4, D-153). For an
   app not saved, the working folder; else ask the user which `v<N>/` folder holds it and list only that one
   (D-144).
2. Run `latest` on the names; download that file through `manage-files`' `request_download` into a new, empty
   folder inside the working folder; then `checklist.py read <file> --slug <app_slug> --folder-id <the folder's id>`
   (the slug from the app's manifest, or from intake for an app not saved).
3. Exit 1 (another app or folder): that file isn't used. Say which app or folder it names and ask through the
   host's choice control (F37):
   - "Look for <App>'s checklist elsewhere": the user names the folder; it is listed and read the same way, and a
     match is current, its next revision going into the app's folder: `next <found file> --folder-id <the app's folder id> --rev <the higher revision + 1>`,
     the higher of the refused and the found file's, uploaded when the check ends even if nothing else changed
     (D-222).
   - "Start a new checklist" (recommended): `new --slug <app_slug> --folder-id <the folder's id> --rev <that file's revision + 1>`,
     with the items of "Apps built before the checklist" when it applies, then uploaded; the other file is left.
   - "Leave it for now": nothing is checked, the request goes on, the next session asks again; when this session
     has items to write, the question is asked again then, without this answer (D-224). (D-194, D-212)
4. This step holds for every checklist file taken from Pivotly before it is used, and for a copy in the working
   folder too (`--folder-id` left out while its header names no folder, D-201). A local copy with a higher
   revision is current and uploaded at the end; with the same revision the one in Pivotly is current, and a
   local copy that differs is shown to the user (D-150). Two files with the same revision: show both and ask which is current.
5. A listing or download refused (403): say which permission is missing (F5) and go on with the request.
6. No checklist, or no open row: say nothing, unless the request asks what is left: then "I found no completion checklist for <App> in Pivotly." or "Nothing is left on <App>'s completion checklist.", with the offer of
   "Apps built before the checklist" when it applies (D-157).

**Ask**, only with open rows, through the host's choice control (F37), with exactly: "Completion checks for <App> aren't finished: <n> items from <date> are still open (<k> for your administrator, <m> for you). Check them now?"
— "Check now" (recommended) or "Not now" (the request goes on, and the next session asks again); the user may also
reply 'drop C-<n>' for an item no longer needed (`mark --drop`).

**Check each open row by its kind** (see "The checklist file" above):

- A pass → `mark --done "<how it was checked>"`.
- A read refused for the checker's own access → asked: "I can't read <what> with your access: is it done?"; a
  yes → `--done "user, <date>"`. Not on a `published`, `schedule` or `event-rule` row: that row stays open and the
  message names the missing permission (F5, D-192).
- A target no tool can read or find (another person's role assignment, a role whose id the ways above don't give)
  → "I can't read <what> with the tools: is it done?"; a yes → `--done "user, <date>"`; never on a row only a save
  or publish closes (`published`, `schedule`, `event-rule`, `check-run`, `delegation`, a `role-claim` for
  `event_rule.assign_run_as`, a `service-account` with a row waiting on it: each keeps its own rule, D-142, D-192,
  D-221) (D-239).
- A `confirm` row → the user's word, once every row it waits on is done.
- A `schedule`, `event-rule`, `check-run` or `published` row is never done on a word: once every row it waits on
  is done, `service-account`, `delegation` and `event_rule.assign_run_as` rows apart (only the save or publish
  proves them, or, for the Run As of a report, script or workflow a page runs, the passing acceptance run; D-142,
  D-221, D-248), its "fix C-<n>" is offered (see "fix" below).
- A `data-group` pass may take up to 15 minutes to be enforced: say so (D-154).

Then name the rows still open, in plain words, with who acts; with `administrator` rows open, offer a new
administrator file: "Make a new PDF for your administrator?" (recommended: yes; F39, from those rows). Then, if
anything changed, `next` and the upload (D-149), and the request goes on.

## Apps built before the checklist

When the folder holds no checklist and the tracker (the local one, else the kit's, restored once in the session as
F19 step 0 restores the kit, D-156; with no local tracker and no kit that passes `kit.py verify` there is nothing to
read: no offer, and the check goes on, D-179) has `handover` items still to do, open (`[ ]`) or deferred (`[~]`):
the lines of `python3 <skill>/scripts/issues.py list --status open,deferred --class confirm` whose title starts
`handover · ` (`issues.py phase0` lists only the open ones, D-235). The completion check's message then says, word for word: "I found <n> open items from the last build. Make them a checklist and check them now?", `<n>` counting
both (F45 point 5). On a yes: `new`, then each item added, one row per kind it names (an item naming several is
split, each row's `Waits on` as "Writing it" sets it; an access grant on an item other than a functional area,
which no tool reads, a `confirm` row naming where the Portal sets it; a script's test run a `check-run` row,
D-237), each kind from what it names, else `confirm`; its tracker item, deferred ones too, closed with "moved to
the checklist (<date>)"; then the check.

## fix

"fix <n>" in the Still-to-do message, or "fix C-<n>" after a completion check, on an automatic run, an automatic
reaction, a script's check run or an item the skill can publish (F45 point 6, D-138). Each call with its own
approval (F3):

| Row | What "fix" does |
|---|---|
| automatic run | F14 step 4a's "set up schedule" step again: `manage-script` `create_schedule`, or `update_schedule` for one that exists, with the account its `service-account` row names as `run_as_id` (`script.md` §10.12) and the script and timing LLD-1 §5 gives (the kit restored first on a computer without the docset, as F19 step 0 does, D-145); then its next run time read. Never saved without the account's id (D-375) |
| automatic reaction | through `manage-event-rule`, the rule read first: one that exists is published (updated first when the design changed it or its `action.run_as_user_id` isn't the account's id, D-375), else created, then published (D-143) |
| a script, picklist, domain, data view, workflow, report, process or file set the app relies on | its publish through its own skill, after any item it depends on that is also waiting (F14's order), checked as Phase 0 does (D-238); a workflow's publish starts its schedule or webhook triggers, which its card says; one whose schedule trigger lacks its account's id is updated with it first (D-375) |
| check run | `manage-script` `test_run` of the script (its source from the working folder, under its slug, so its limits and Run As default apply, `script.md` §10.4), which really runs it, with the inputs LLD-1 gives: done when the run ends as LLD-1 expects, else open with the run's error said (D-237) |
| a page or the app | F18's save and publish again, once the user's own access allows them (D-159) |

**A pass** marks the row done with what was set up (and the next run time), and each `service-account` and
`delegation` row it waits on with `"save as <account> passed, <date>"`; for an automatic reaction, the publish that
runs as it, which also marks its `event_rule.assign_run_as` row done (D-166, D-198).

**A refusal** is said in plain words; the row stays and the row the refusal names is reopened (`checklist.py
reopen`, D-142); a row still open stays open, since `reopen` takes only a done row (D-170):

| Refusal | Reopens |
|---|---|
| `RUN_AS_INVALID` | the `service-account` row |
| `RUN_AS_NOT_AUTHORIZED` | the account's `role-claim` row (`script_job.create`) |
| `RUN_AS_NOT_DELEGATED` | the `delegation` row (D-137) |
| `EVENT_RUN_AS_NOT_AUTHORIZED` | the `event_rule.assign_run_as` row |
| `EVENT_RUN_AS_INVALID` | the run-as account's row, unless its message is `A tenant-scoped run_as principal may only be assigned to a rule in the same tenant.`: the account belongs to a tenant and the rule has none or another one; no row fixes that: set the rule's `tenant_slug` to the slug of the tenant whose id the answer gives as `principal_tenant_id`, then save and publish the rule again (`event-rule.md` §9.1, D-355) |
| `RUN_AS_TENANT_MISMATCH` (the account belongs to another tenant than the job), `RUN_AS_INITIATOR_INACTIVE` (the person saving isn't an active user) | no row: said in plain words (`script.md` §6.4, D-187) |

A delegation is checked for the person who saves (`No live direct or group delegation from the user to the service account`, `script.md` §6.4), `event_rule.assign_run_as` for the person who publishes (`event-rule.md` §9.1). Since
the rows name no person, a "fix" run by anyone adds no row: the first save or publish that passes marks them done,
whoever ran it, and a refusal leaves the row open or reopens it, naming who was refused in `--why` and in the
message (D-198).

An account that isn't there (the administrator gave it another name): ask for its name and its id, drop its row
("renamed to <name>") and add one with the new name, record it in LLD-1 §5 when it is there (in index.html mode,
the intake record), then repeat the save (D-145).

"Wait and check" and the completion check offer a "fix" by number once every row it waits on is done,
`service-account`, `delegation` and `event_rule.assign_run_as` rows apart: the save or publish itself is their
check, or, for the Run As of a report, script or workflow a page runs, the passing acceptance run (D-142, D-221,
D-248).

**A fix that needs the design** (a schedule's script and timing; an event rule that doesn't exist yet) when the
computer has no design set and the app's folder holds no kit, or its kit fails `kit.py verify`: only that fix
waits, the rest goes on. It asks F19 step 0's question, "What do you have for this app?", with the same choices and
restore steps, but not as an amend (no design gate, no republish, no fresh kit). A kit, or the design set and
source, restored → the fix goes on; "The source code only" or "None of these" → offer to start an amend
(recommended: those rebuild the design set) or to take the script and timing (for a rule, its trigger and action)
from the user for this fix alone, shown on its approval card and recorded in the done row (D-179).
