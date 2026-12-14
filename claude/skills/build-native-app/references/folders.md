# Storage location and folders

Read at Step 1 (storage location and base folder), at Step 8 (the `v<N>/` folder, with `upload.md`) and whenever
the user moves a file by hand (the Portal folder link). Every files call goes through `manage-files` (F3). The folder
rules live here only; other files point here (D-32).

## Choosing the storage location

For a new app only (F5, D-02):

1. List the storage locations through `manage-files` as one complete listing: every location, not one page (a paged
   listing returns 25, `files.md` §5.1).
2. Offer only the enabled locations not marked deleted: the listing includes disabled ones unless `enabledOnly=true`,
   and deleted ones always (`files.md` §10.22).
3. None left → not a blocker at intake (D-136): warn the user that a Pivotly administrator must enable one
   (`fsl-local` recommended), that the design and the preview go on, and that the app can't be uploaded until then.
   Record the storage location and the base folder as "waiting for the administrator" in LLD-4 (in index.html mode,
   the intake record), and choose both, as below, once the user says one is enabled. At Step 8, with none enabled
   yet, the upload stops: the administrator file and the completion checklist (with no folder yet, `checklist.md`,
   F45) are made then (F39, `publish.md`, D-144), and the listing is read again once the user says it is done (none again: stop again).
4. Recommend `fsl-local` and require an explicit choice; never assume, and defer only while no storage location is
   enabled (point 3). When `fsl-local` is not offered, say so (an administrator can enable it).
5. Any other location gets a warning and its own yes: an external provider keeps the bytes (`files.md` §10.3) and
   whether the entry page can read them depends on the storage (§2.2 step 8), so the app will likely not open. The
   yes is recorded with the chosen slug in LLD-4 (in index.html mode, the intake record, F26). When `fsl-local` is
   not offered, every location offered gets that warning and its own yes.
6. A no to the warning returns to the list. When every location offered has been declined, it is a blocker: a
   Pivotly administrator must enable `fsl-local`, and the listing is read again once the user says it is done.

A saved app (an amend, F19, F28, or a port of a saved app, F43) keeps the live `runtime_package.file_storage_location_slug`:
it is never asked again and never given the warning, since the app already opens from it (D-92).

## Choosing the base folder

The picker, as F5 gives it (D-64):

- **One level at a time**, never the whole tree. List the current level, folders only, filtered to the chosen storage
  location (unfiltered, the listing mixes every location's folders, and `create_folder` does not check the parent's
  location, `files.md` §10.4, §10.7).
- **One page of 200 per call**, folders by name. The listing has no total, so a full page says "200+ folders"; the
  next page is read only when the user asks for it.
- **Widget or table** (F23, D-69): use the host's interactive widget when it has one that can send the user's choice
  back as a message, rendered as the Review card is (F3); when its render tool and its guide are listed but not loaded,
  load both in one call first. A listing too large to show inline (saved to a file) still goes to the widget, with
  every folder of the page loaded, since the widget filters and shows "Show all <n>" itself. The Markdown table is
  used only when no such widget is listed or its call fails. The picker never goes through the constrained-choice
  control (F37).
- **Either way:** the breadcrumb (the storage location, then each folder down to this one; "Top level" at the top),
  the count, one folder per tile or cell, a marker on each folder whose `hasSubFolders` is true, and a badge naming
  the app on a folder whose `info.native_app` names another app. A folder whose tag names this app, or a slug the
  intake record or LLD-4's "Folder tag" line names as this app's, is marked as this app's (see "Ownership" below).

**The widget:** a filter box over the folders loaded (no call), the first 60 tiles with "Show all <n>" (no call), a
chevron on each folder with sub-folders, and a tile click that selects a folder. Each button sends exactly its
message, with `<path>` the folder's names from the top level joined with ` / ` and `<location slug>` the storage
location's slug, never its display name (a name such as "Local Storage" in a message a widget sends can read as
browser storage and draw a host's security caution, D-64):

| Button | Message sent |
|---|---|
| Open | `Open the folder "<path>" in storage location <location slug>` |
| Use as base folder | `Use "<path>" in storage location <location slug> as the base folder` |
| Create | `Create a new folder inside "<path>" in storage location <location slug>` |
| Create, at the top level | `Create a new folder at the top level of storage location <location slug>` |
| Search, when the filter matches none of the loaded folders | `Search the folder "<path>" in storage location <location slug> for "<text>"` |
| Search everywhere | `Find folders named "<text>" anywhere in storage location <location slug>` |
| Load more | `Load the next 200 folders in "<path>"` |
| Breadcrumb | `Go back to "<path>" in storage location <location slug>` |
| Breadcrumb, top level | `Go back to the top level of storage location <location slug>` |

Under the widget its buttons are the reply, and only the **Then:** line below follows it (F37).

**The table:** up to 50 folders, numbered, in three columns (number and name, the marker, the badge); "Showing 50 of
<n> loaded" when more are loaded. It ends with exactly this line:

Reply with a number to open a folder, 'use' to choose this folder, 'find <name>' to search, 'more' for the next 200, or 'create <name>' for a new folder here.

At the top level, exactly:

Reply with a number to open a folder, 'find <name>' to search, 'more' for the next 200, or 'create <name>' for a new folder here.

That line is the table's F37 **Reply:**, followed on its own line by exactly:

**Then:** I'll open, search, list or create as you ask; nothing is chosen until you reply 'use'.

At the top level, where nothing can be chosen, exactly:

**Then:** I'll open, search, list or create as you ask.

**Search:** in this folder, one listing call with `searchKeyword` (name contains); everywhere, one call with
`isGlobalSearch` and `foldersOnly`, filtered to the location, each result shown with its `folderPath`. Each reads one
page of 200 (F5, `files.md` §10.4).

**The three actions**, then wait: Select (this folder, a sub-folder chosen in the widget, or the folder just
created) · Open · Create a new folder here (echo the name and parent, create only on yes, with the app's ownership
tag; see "`create_folder`" below). At the top level (`root`, which is no folder and has no id, `files.md` §1, §7.12)
offer only Open and Create: the base is always a real folder, so its id can be recorded and the `v<N>/` folders never
sit at storage root (K-07).

Never pre-pick, pre-create or skip levels; selecting the folder the user just created is not a pre-pick, since it
waits for the user's Use (F5). The chosen folder's **id** is the base; the `v<N>/` folder is added at upload (F16).
The storage location and the base are both confirmed before Step 4 (while none is enabled, before the upload, Step
8, F5, D-136).

## `create_folder`

1. Each create is its own call on `manage-files`' Review card with its own yes (F3), carrying
   `info: { "native_app": "<app_slug>" }` (shown on the card; `files.md` §10.7, D-08). A create at the top level
   says on its card that, unless the user is a platform admin, a Pivotly administrator must then grant them at
   least `write` on the new folder before the skill can see or use it, and that a folder created inside one where
   they hold `write` needs no such grant (F5).
2. It returns no id (`files.md` §10.7): read it from one listing of the level filtered by the name
   (`searchKeyword`), taking the row with its exact name. A new folder that listing does not show is the blocker in
   "Permissions and a refused files call" below.
3. List the level again and show the picker with the new folder selected. In the widget its tile is selected and the
   selection bar says "Created <name>." above Use as base folder, which takes it. In the table, a line just above the
   reply line says exactly:

   Created <name>. Reply 'use' to choose it as the base folder.

   'use' then means the new folder. It is still chosen only by the user's Use.
4. A duplicate name (the requested name trimmed, ignoring letter case, `files.md` §10.7) answers 500, not 409, and
   only these two messages make it the duplicate:
   - `Failed to create folder - An item named "<name>" already exists in this folder.` (an item of any kind, file
     or folder, holds the name);
   - on a location linked to a provider, the same message ending
     `already exists in this folder in the storage provider but hasn't synced to Pivotly yet.` (D-97)

   Say the name is taken (perhaps by an item the user cannot see, or one not yet synced from the provider) and ask
   for another. A 500 `Failed to create folder - Create folder error:` (a race between two creates) is not the
   duplicate (F16).
5. Any other failure: show its text and ask the user; never retry on your own (F5).

## Ownership

The tag `info.native_app` is set only at creation (a rename keeps `info`, `files.md` §10.9), so an existing folder
chosen as the base stays untagged (F16, D-08).

| Folder found | What happens |
|---|---|
| Tagged with another app's slug | Warn, name that app and wait for an explicit yes or another base. In the picker it is selected only on that yes. At Step 8 another base means back to the folder picker, the new base's id recorded in LLD-4 (in index.html mode, or for an app without a design set or source, the intake record, D-41) and N chosen from its listing (F16). |
| Untagged, holding an `index.html` (the base itself, or a `v<N>/` in it, listed to check) | Say the owner is unknown and ask. For an app made outside the plugin, say why: the plugin never tagged its folders (D-92). |
| Tagged with this app's slug, or with an earlier slug the intake record (F26, D-43) or, in the build modes, LLD-4's "Folder tag" line names as this app's | No question. |
| Untagged, without an `index.html` | No question. |

In the build modes, an app slug replaced after the folder step (a slug refused at save, P16) leaves the base and its
`v<N>/` folders with the old slug's tag: the amend that replaces the slug records the old one on LLD-4's "Folder tag"
line, which then names it as this app's (F16, F19). In index.html mode the intake record's "Folder tag" line does
the same (F26).

## Permissions and a refused files call

This is the one place for them (`upload.md` points here, D-32). A 403 body tells the two causes apart (`files.md`
§3.6, §3.7, §3.8): `…perform this action.` is a missing claim; `…perform action on this resource.` a missing or
too-low folder grant. A folder grant on a folder or its nearest ancestor that has one decides inside a folder; a claim
neither helps nor is needed there. `write` also covers `read` (F5).

| Call | Needs | 403 body when missing |
|---|---|---|
| List the storage locations | claim `file_storage_location/list` (`files.md` §10.22) | `…perform this action.` |
| List the top level (`root`) | claim `folder/list` (`files.md` §10.4) | `…perform this action.` |
| Create a folder at the top level | claim `folder/create` (`files.md` §10.7) | `…perform this action.` |
| List inside a folder | `read` grant on it or its nearest granted ancestor, whatever the claims (`files.md` §10.4) | `…perform action on this resource.` |
| Create a folder, or upload, inside a folder | `write` grant, likewise (`files.md` §10.3, §10.7) | `…perform action on this resource.` |
| Conflict check; breadcrumb | claim `folder/view`, at any level (`files.md` §10.15, §10.16) | `…perform this action.` |
| Read a folder or file (`get_item`, `files.md` §10.2) | claim `folder/view` and a `read` grant on the folder that holds it (a folder is checked on itself, `files.md` §3.7; a file at the top level needs the claim only) | `…perform this action.` for the claim; `You do not have access to this folder` for the grant |

**At Step 8** every call is inside the base and a `v<N>/` has no grant of its own (K-07, `files.md` §3.7): a 403
there names a folder grant (`read` or `write`, as in the table) on the base or its nearest granted ancestor, except
on the conflict check and the breadcrumb (`folder/view` only) and the `files.md` §10.2 reads (`folder/view`, or a
`read` grant, told apart by the body).

**The transfer's refusals** (D-75):

- `NO_WRITE_ACCESS` from `request_upload`, or a `PORTAL_REJECTED` 403 in a finished upload's `result` → the `write`
  grant on the target folder.
- The `get_item` read of a folder, and `request_upload`'s or `request_download`'s read of it (`files.md` §10.2, often
  an `upstream_status: 403`) → the claim `folder/view` (403 `…perform this action.`) or a `read` grant (403
  `You do not have access to this folder`), told apart by the body. The download itself also needs the claim
  `folder/download` (F19).

**The blocker** (F5, D-02): a 403 body is bare (`{"error": …}`) and names no permission, so name it from the call,
as the table above does. Stop and tell the user which permission is missing, what it is needed for, and that a
Pivotly administrator must grant it or adjust their role. The message has no fixed wording beyond those three
things, and it ends with F37's **Next** block. Never guess a location or folder and never try another one. Continue
only after the user says it is granted, by repeating the refused call once (for an upload, a new `request_upload`
with its own card); refused again: stop again. That one repeat is not a retry.

**A folder that a listing does not show** (F5, `files.md` §3.7, §10.4, §10.7): a listing shows a sub-folder only to a
user who holds `folder/list` and `read` on it; the others are left out with no error. A new folder gets no grant of its
own: inside a folder the nearest one applies, so after a create that succeeded only the claim `folder/list` can be
missing; at the top level it has none until an administrator gives one, so it stays hidden and unusable to anyone
but a platform admin. A folder just created that a fresh listing does not show is the same blocker, naming that cause.
That is why a create at the top level carries the heads-up that an administrator must then grant `write` on it (see
"`create_folder`" above).

## The Portal folder link

It opens a folder in the Portal's Files screen, exactly (F5, D-42):

`<Portal address>/files?storageLocation=<storage location slug>&folderId=<folder id>&viewMode=grid`

built from the Portal address, the storage location's slug (chosen at Step 1, or the live
`runtime_package.file_storage_location_slug`) and the folder's id.

Give this folder link, never the app's link of `publish.md` (D-102), only where the user moves a file by hand (F16, F19, D-44, D-75): the manual `index.html` upload, the
kit's removal step and its manual upload, and a download the transfer cannot make (the kit at F19 step 0, the live
`index.html` for F28).

### The Portal address

The Portal address is everything before `/files` in the address of the Portal's Files screen, scheme and any path included (for example `https://pivotly.example.com/vm/portal`); never reduce it to its host.

1. It is `pivotly_server_info`'s `portal_url` (read with `api_base_url`, P1, or when a link is first needed) without
   a trailing `/`.
2. When `portal_url` is absent, ask once per app in exactly this sentence:

   Open the Files screen in the Pivotly Portal and paste the address from your browser's address bar.

   Keep what comes before `/files`, without a trailing `/`. An address without `/files` is not the Files screen: ask
   again.
3. Record it with its source in LLD-4 (in index.html mode, or for an app without a design set or source, the intake
   record), as the API base is recorded (P1, D-05).
4. At F19 step 0 no record is restored yet to read an address from: when `portal_url` is absent, ask then.
