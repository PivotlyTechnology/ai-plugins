# Storage location and folders

Read at Step 1 (storage location and base folder), at Step 8 (the `v<N>/` folder), and whenever the user moves
a file by hand (the Portal folder link). This file is the one place for the folder rules (D-32). Every files
call goes through `manage-files` (F2); each write is its own card with its own yes (F3).

## Choosing the storage location

For a new app only; always asked, never assumed (F5, D-02). A saved app (an amend, F19, F28) keeps the live
`runtime_package.file_storage_location_slug`: never asked again and never warned, since the app already opens
from it (D-92).

1. List the storage locations through `manage-files` as one complete listing: every location, not one page (a
   paged listing returns 25, `files.md` §5.1, D-02).
2. Offer only the enabled ones not marked deleted: the listing includes disabled ones unless
   `enabledOnly=true`, and deleted ones always (`files.md` §10.22).
3. **None left:** not a blocker at intake (D-136). Warn that a Pivotly administrator must enable one
   (`fsl-local` recommended), that the design and the preview go on, and that the app can't be uploaded until
   then; record the storage location and the base folder as "waiting for the administrator" in LLD-4 (in
   index.html mode, the intake record, F26) and choose both once the user says one is enabled. At Step 8, with
   none enabled yet, the upload stops: the administrator file and the completion checklist (with no folder yet,
   F39, F45, D-144, D-195) are made then, and the listing is read again once the user says it is done (none
   again: stop again) (F5, D-136).
4. **Recommend `fsl-local`** and require an explicit choice. When it is not offered, say so (an administrator
   can enable it). Any other location gets a warning (an external provider keeps the bytes, `files.md` §10.3,
   and the entry file's content must also open, §2.2, so the app will likely not open) and its own yes,
   recorded with the chosen slug in LLD-4 (in index.html mode, the intake record) (F5).
5. **A no** to the warning returns to the list. When every location offered has been declined, it is a
   blocker: a Pivotly administrator must enable `fsl-local`, and the listing is read again once the user says
   it is done (F5).

## Choosing the base folder

F5's picker (D-64): one level at a time, never the whole tree. List the current level, folders only and
filtered to the chosen storage location (unfiltered, the listing mixes every location's folders, and
`create_folder` does not check the parent's location, `files.md` §10.4, §10.7), one page of 200 per call,
folders by name. The listing has no total, so a full page says "200+ folders", and the next page is read only
when the user asks (F5).

**Widget or table.** Show the level in the host's interactive widget when it has one that can send the user's
choice back as a message, rendered as the Review card is (F3); when its render tool and its guide are listed
but not loaded, load both in one call first (F23, D-69). A listing too large to show inline (saved to a file)
still goes to the widget, with every folder of the page loaded. The Markdown table is used only when no such
widget is listed or its call fails (F5, F23).

**Either way** show: the breadcrumb (the storage location, then each folder down to this one; "Top level" at
the top), the count, one folder per tile or cell, a marker on each folder whose `hasSubFolders` is true, and a
badge naming the app on a folder whose `info.native_app` names another app (one naming this app, or an earlier
slug the intake record or LLD-4's "Folder tag" line names as this app's, is marked as this app's) (F5).

**The widget:** a filter box over the folders loaded (no call), the first 60 tiles with "Show all <n>" (no
call), a chevron on each folder with sub-folders, a tile click that selects a folder, and buttons that each
send exactly this message, with `<path>` the folder names from the top level joined with ` / ` and
`<location slug>` the storage location's slug, never its display name (D-64):

| Button | Message sent |
|---|---|
| Open | `Open the folder "<path>" in storage location <location slug>` |
| Use as base folder | `Use "<path>" in storage location <location slug> as the base folder` |
| Create | `Create a new folder inside "<path>" in storage location <location slug>` (top level: `Create a new folder at the top level of storage location <location slug>`) |
| Search (filter matches none loaded) | `Search the folder "<path>" in storage location <location slug> for "<text>"` |
| Search everywhere | `Find folders named "<text>" anywhere in storage location <location slug>` |
| Load more | `Load the next 200 folders in "<path>"` |
| Breadcrumb | `Go back to "<path>" in storage location <location slug>` (or `Go back to the top level of storage location <location slug>`) |

Under the widget its buttons are the reply, and only the **Then:** line below follows it (F37).

**The table:** up to 50 folders, numbered, in three columns (number and name, the marker, the badge), with
"Showing 50 of <n> loaded" when more are loaded. It ends with exactly this line, the table's F37 **Reply:**:

Reply with a number to open a folder, 'use' to choose this folder, 'find <name>' to search, 'more' for the next 200, or 'create <name>' for a new folder here.

then on its own line:

**Then:** I'll open, search, list or create as you ask; nothing is chosen until you reply 'use'.

At the top level, exactly:

Reply with a number to open a folder, 'find <name>' to search, 'more' for the next 200, or 'create <name>' for a new folder here.

**Then:** I'll open, search, list or create as you ask.

**Searches** (F5): in this folder, one listing call with `searchKeyword` (name contains); everywhere, one call
with `isGlobalSearch` and `foldersOnly`, filtered to the location, each result shown with its `folderPath`.
Each reads one page of 200.

**The three actions**, then wait: Select (this folder, a sub-folder chosen in the widget, or the folder just
created) · Open · Create a new folder here. At the top level (`root`, which is no folder and has no id,
`files.md` §1, §7.12) offer only Open and Create: the base is always a real folder, so its id can be
recorded and the `v<N>/` folders never sit at storage root (K-07). Never pre-pick, pre-create or skip levels;
selecting the folder the user just created is not a pre-pick, since it waits for the user's Use (F5).

The chosen folder's **id** is the base; the `v<N>/` folder is added at upload (F16). Both the storage location
and the base are confirmed before Step 4 (while none is enabled, before the upload, Step 8) (F5).

## `create_folder`

Used for a base folder here and for each `v<N>/` at Step 8 (F16).

1. Echo the name and the parent; create only on the yes of its own card, which shows the ownership tag
   `info: { "native_app": "<app_slug>" }` (`files.md` §10.7; F3, F16, D-08).
2. It returns no id (`files.md` §10.7): read the level once, filtered by the name (`searchKeyword`), and take
   the id from the row with its exact name; then list the level again and show the picker with the new folder
   selected. In the widget its tile is selected and the selection bar says "Created <name>." above Use as base
   folder. In the table, just above the reply line, exactly: Created <name>. Reply 'use' to choose it as the base folder.
   'use' then means the new folder. It is still chosen only by the user's Use (F5).
3. A duplicate name (the requested name trimmed, ignoring letter case, `files.md` §10.7) answers 500, not
   409, and is known only by one of its two exact messages:
   - `Failed to create folder - An item named "<name>" already exists in this folder.` (an item of any kind holds it);
   - on a location linked to a provider, the same message ending `already exists in this folder in the storage provider but hasn't synced to Pivotly yet.` (D-97).

   Say the name is taken (perhaps by an item the user cannot see, or one not yet synced) and ask
   for another (F5). A 500 `Failed to create folder - Create folder error:` (a race between two creates) is any
   other failure (F16).
4. Any other failure: show its text, never retry on your own, and ask the user (F5).
5. A create at the top level says on its card that, unless the user is a platform admin, a Pivotly
   administrator must then grant them at least `write` on the new folder before the skill can see or use it,
   and that a folder created inside one where they hold `write` needs no such grant (F5).

## Ownership

Every folder the skill creates (the base and each `v<N>/`) carries `info.native_app` from its `create_folder`
call; the tag is set only at creation (a rename keeps `info`, `files.md` §10.9), so an existing folder chosen
as the base stays untagged (F16, D-08).

| Found (in the picker, or in the base folder's complete listing at Step 8) | Then |
|---|---|
| tagged with another app's slug | warn, name that app and wait for an explicit yes or another base. At Step 8: back to the folder picker, the new base's id recorded in LLD-4 (in index.html mode, or for an app without a design set or source, the intake record, D-41), and N chosen from its listing (F16) |
| untagged, holding an `index.html` (the base itself, or a `v<N>/` in it) | say the owner is unknown and ask; for an app made outside the plugin, say why: the plugin never tagged its folders (D-92) |
| tagged with this app's slug, or an earlier slug the intake record (F26, D-43) or, in the build modes, LLD-4's "Folder tag" line names as this app's | no question |
| untagged, no `index.html` | no question (F16) |

In the build modes, an app slug replaced after the folder step (P16) is recorded on LLD-4's "Folder tag" line in
the amend that replaces it (F16, F19); in index.html mode, on the intake record's "Folder tag" line (F26, D-43).

## Permissions and a refused files call

The one place for these rules; `upload.md` points here (D-32). Every listing, read and conflict check is a read
with no card; only creates and uploads are writes (F16).

| Call | Needs |
|---|---|
| list storage locations | the claim `file_storage_location/list` (`files.md` §10.22) |
| list or create at the top level (`root`) | the claim `folder/list` to list, `folder/create` to create (`files.md` §3.6, §10.4, §10.7) |
| list or create inside a folder | a folder access grant on it or its nearest granted ancestor, whatever the claims: `read` to list, `write` to create a folder or upload (`write` covers `read`) (`files.md` §3.7, §10.3, §10.4) |
| conflict check, breadcrumb | the claim `folder/view` at any level (`files.md` §10.15, §10.16) |
| read a folder or file (`get_item`, `files.md` §10.2) | the claim `folder/view` and a `read` grant on the folder that holds it (a folder is checked on itself, `files.md` §3.7; a file at the top level the claim only) |

The 403 body (a bare `{"error": …}` that names no permission) tells which: `…perform this action.` is a missing
claim; `…perform action on this resource.` a missing or too-low folder grant (F5; `files.md` §3.6, §3.8).

**At Step 8** every call is inside the base and a `v<N>/` has no grant of its own (K-07, `files.md` §3.7), so a
403 names a folder grant (`read` or `write`, as in the table) on the base or its nearest granted ancestor,
except on the conflict check and the breadcrumb (`folder/view` only) and the `files.md` §10.2 reads (F16).

**The transfer's refusals** (D-75): `NO_WRITE_ACCESS` from `request_upload`, or a `PORTAL_REJECTED` 403 in a
finished upload's `result`, names the `write` grant. The `get_item` read of a folder and the read made by
`request_upload` or `request_download` (`files.md` §10.2) need the claim `folder/view`
(403 `…perform this action.`) and a `read` grant (403 `You do not have access to this folder`), told apart by the body (F16).

**The blocker** (F5, D-02): stop and tell the user which permission is missing and what it is needed for, and
that a Pivotly administrator must grant it or adjust their role. The message has no fixed wording beyond those
three things and ends with F37's **Next** block. Never guess a location or folder and never try another one.
Once the user says it is granted, repeat the refused call once (for an upload, a new `request_upload` with its
own card); refused again: stop again. A listing shows a sub-folder only to a user who holds `folder/list` and
`read` on it; the others are left out with no error (`files.md` §3.7, §10.4).

## A folder missing from a fresh listing

A new folder gets no grant of its own (`files.md` §3.7, §10.7): inside a folder the nearest one applies, so
after a create that succeeded only the claim `folder/list` can be missing; at the top level it has none until
an administrator gives one, so it stays hidden and unusable to anyone but a platform admin. A folder just
created that a fresh listing does not show is the blocker above, naming that cause (F5). Hence the heads-up on
a create at the top level (see "`create_folder`" above): an administrator must then grant `write` on it.

## The Portal folder link

It opens a folder in the Portal's Files screen (D-42), built from the Portal address, the storage location's
slug (chosen at Step 1, or the live `runtime_package.file_storage_location_slug`) and the folder's id, exactly:

`<Portal address>/files?storageLocation=<storage location slug>&folderId=<folder id>&viewMode=grid`

Give this folder link, never the app's link of `publish.md` (D-102), only where the user moves a file by hand:
the manual `index.html` upload, the kit's removal step and its manual upload (F16, D-75), and a download the
transfer cannot make: the kit at F19 step 0 (F19, D-44), the live `index.html` for F28 (F28).

### The Portal address

The Portal address is everything before `/files` in the address of the Portal's Files screen, scheme and any path included (for example `https://pivotly.example.com/vm/portal`); never reduce it to its host.

1. It is `pivotly_server_info`'s `portal_url` without a trailing `/` (F5, P1).
2. When it is absent, ask once per app in exactly this sentence: Open the Files screen in the Pivotly Portal and paste the address from your browser's address bar.
   Keep what comes before `/files`, without a trailing `/`; an address without `/files` is not the Files
   screen: ask again.
3. Record it with its source in LLD-4 (in index.html mode, or for an app without a design set or source, the
   intake record, D-41), as the API base is (P1, D-05).
4. At F19 step 0 no record is restored yet to read an address from: when `portal_url` is absent, ask then (F5,
   F19).
