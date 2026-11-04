# Storage location and folders

Read at Step 1 (the storage location and the base folder), at Step 8 (the `v<N>/` folder) and whenever the
user moves a file by hand (the Portal folder link). Every folder rule lives here, and other files point to
this one (D-32). Every files call goes through `manage-files`; listings are reads with no approval, a folder
create is a write with its own card (F16).

## Choosing the storage location

For a new app only: always asked, never assumed or deferred (F5). A saved app (an amend, F19, F28, or a port
of a saved app) keeps the live `runtime_package.file_storage_location_slug`: never asked again and never
given the warning below, since the app already opens from it (F5, D-92).

1. List the locations through `manage-files` as one complete listing: every location, not one page (a paged
   listing returns 25, `files.md` §5.1; D-02).
2. Offer only the enabled ones not marked deleted: the listing includes disabled ones unless `enabledOnly=true`,
   and deleted ones always (`files.md` §10.22, F5).
3. None left: a blocker. Tell the user that a Pivotly administrator must enable one (`fsl-local`
   recommended), and list again once they say it is done; none again: stop again (F5).
4. Recommend `fsl-local` and require an explicit choice. When `fsl-local` is not offered, say so (an
   administrator can enable it); every location offered then gets the warning below and its own yes (F5).
5. Any location other than `fsl-local` gets a warning and its own yes: an external provider keeps the bytes
   (`files.md` §10.3), and whether the entry page can read it depends on the storage (§2.2 check 7), so the
   app will likely not open. Record the yes with the chosen slug in LLD-4 (in index.html mode, or for an app
   without a design set or source, the intake record's "2. Storage and folders", F26, D-41).
6. A no to the warning returns to the list. When every location offered has been declined, it is the
   none-left blocker of item 3, with `fsl-local` as the location an administrator must enable (F5).

## Choosing the base folder

F5's picker, in full (D-64):

- One level at a time, never the whole tree. Never pre-pick, pre-create or skip a level.
- List the current level: folders only, filtered to the chosen storage location (unfiltered, the listing mixes
  every location's folders, and a folder create does not check the parent's location, `files.md` §10.4,
  §10.7). Folders come by name.
- One page of 200 per call. The listing has no total, so a full page says "200+ folders"; the next page is
  read only when the user asks for it (`files.md` §5.1, §10.4).
- A sub-folder is listed only to a user who holds `folder/list` and `read` on it; the others are left out
  with no error (`files.md` §3.7, §10.4).

**Widget or table.** Show the level with the host's interactive widget when it has one that can send the
user's choice back as a message, rendered as the Review card is (F3). When the widget's render tool and its
guide are listed but not loaded, load both in one call first (F23, D-69). A listing too large to show inline
(saved to a file) still goes to the widget, with every folder of the page loaded, since the widget filters and
shows "Show all <n>" itself. The Markdown table is used only when no such widget is listed or its call fails,
and the message then names the capability looked for and why the table is used (F23). The picker is never
asked through the choice control (F37).

**Both show:** the breadcrumb (the storage location, then each folder down to this one; "Top level" at the
top, `files.md` §10.16), the count, one folder per tile or cell, a marker on each folder whose
`hasSubFolders` is true, and a badge naming the app on a folder whose `info.native_app` names another app.
One naming this app, or a slug the intake record or LLD-4's "Folder tag" line names as this app's, is marked
as this app's (F5, D-43).

**The widget:** a filter box over the folders loaded (no call), the first 60 tiles with "Show all <n>" (no
call), a chevron on each folder with sub-folders, a tile click that selects a folder, and buttons that each
send exactly the message below. `<path>` is the folder's names from the top level joined with ` / `;
`<location slug>` is the storage location's slug, never its display name (a name such as "Local Storage" in a
message a widget sends can read as browser storage and draw a host's security caution, D-64).

| Button | Message sent |
|---|---|
| Open | `Open the folder "<path>" in storage location <location slug>` |
| Use as base folder | `Use "<path>" in storage location <location slug> as the base folder` |
| Create | `Create a new folder inside "<path>" in storage location <location slug>`; at the top level `Create a new folder at the top level of storage location <location slug>` |
| Search, when the filter matches none of the loaded folders | `Search the folder "<path>" in storage location <location slug> for "<text>"` |
| Search everywhere | `Find folders named "<text>" anywhere in storage location <location slug>` |
| Load more | `Load the next 200 folders in "<path>"` |
| The breadcrumb | `Go back to "<path>" in storage location <location slug>`, or `Go back to the top level of storage location <location slug>` |

Under the widget its buttons are the reply, and only the **Then:** line below follows it (F37).

**The table:** up to 50 folders, numbered, in three columns (number and name, the marker, the badge); it adds
"Showing 50 of <n> loaded" when more are loaded. It ends with exactly this line, the table's **Reply:** (F37):

Reply with a number to open a folder, 'use' to choose this folder, 'find <name>' to search, 'more' for the next 200, or 'create <name>' for a new folder here.

At the top level, exactly:

Reply with a number to open a folder, 'find <name>' to search, 'more' for the next 200, or 'create <name>' for a new folder here.

Then, on its own line, exactly:

**Then:** I'll open, search, list or create as you ask; nothing is chosen until you reply 'use'.

At the top level, where nothing can be chosen, exactly:

**Then:** I'll open, search, list or create as you ask.

**Searches** (`files.md` §10.4, F5): in this folder, one listing call with `searchKeyword` (name contains);
everywhere, one call with `isGlobalSearch` and `foldersOnly`, filtered to the location, each result shown
with its `folderPath`. Each reads one page of 200.

**The three actions**, then wait (F5):

| Action | What it does |
|---|---|
| Select | this folder, a sub-folder chosen in the widget, or the folder just created |
| Open | lists that folder's level |
| Create a new folder here | echo the name and the parent; create only on yes, as "`create_folder`" below says |

At the top level (`root`, which is no folder and has no id, `files.md` §1, §7.12) offer only Open and Create:
the base is always a real folder, so its id can be recorded and the `v<N>/` folders never sit at storage
root (K-07).

The chosen folder's **id** is the base; the `v<N>/` folder is added under it at Step 8 (F16). The location
and the base are both confirmed before Step 4 (F5).

## `create_folder`

1. Each create is its own card and yes, its call carrying `info: { "native_app": "<app_slug>" }`, shown on
   the card (F3, F16, D-08). A create at the top level says on its card that, unless the user is a platform
   admin, a Pivotly administrator must then grant them at least `write` on the new folder before the skill can
   see or use it, and that a folder created inside one where they hold `write` needs no such grant (F5).
2. No id comes back (`files.md` §10.7): find the folder with one listing of the level filtered by its name
   (`searchKeyword`), take its id from the row with its exact name, list the level again and show the picker
   with the new folder selected (F5). At Step 8 the `v<N>/` folder's id is read the same way, from a fresh
   complete listing of the base folder (F16).
3. In the widget its tile is selected and the selection bar says "Created <name>." above Use as base folder,
   which takes it. In the table a line just above the reply line says exactly:
   Created <name>. Reply 'use' to choose it as the base folder.
   'use' then means the new folder. It is still chosen only by the user's Use; selecting it is not a pre-pick
   (F5).
4. A duplicate name answers 500, not 409, and only a 500 with one of the two name-check messages is the
   duplicate: `Failed to create folder - An item named "<name>" already exists in this folder.` (an item of any
   kind, file or folder, holds the name, ignoring letter case, `files.md` §10.7), or, on a location linked to a
   provider, the same message ending `already exists in this folder in the storage provider but hasn't synced
   to Pivotly yet.` (D-97). Say the name is taken (perhaps by an item the user cannot see, or one not yet
   synced from the provider) and ask for another (F5). A race between two creates can also end in 500
   `Failed to create folder - Create folder error:` (`files.md` §10.7): that is any other failure (F16).
5. Any other failure: show its text and ask the user; never retry on your own (F5).
6. A new folder that a fresh listing does not show is the blocker in "Permissions and a refused files call"
   below (F5, F16).

## Ownership

Every folder the skill creates (the base, and each `v<N>/` at Step 8) gets the `info.native_app` tag (D-08),
and every listing returns each item's `info` (`files.md` §6.1). The tag is set only at creation (a rename
keeps `info`, `files.md` §10.9), so an existing folder chosen as the base stays untagged (F16).

| Found in the picker, or in the base folder's complete listing read before N is chosen at Step 8 | Then |
|---|---|
| a folder tagged with another app's slug | warn, name that app and wait for an explicit yes or another base (F5, D-08). At Step 8 another base means back to the folder picker, the new base's id recorded in LLD-4 (in index.html mode, or for an app without a design set or source, the intake record, D-41) and N chosen from its listing (F16) |
| an untagged folder holding an `index.html` (the base itself, or a `v<N>/` in it, listed to check) | say the owner is unknown and ask; for an app made outside the plugin, say why: the plugin never tagged its folders (D-92) |
| a folder tagged with this app's slug, or with an earlier slug the intake record (F26, D-43) or, in the build modes, LLD-4's "Folder tag" line names as this app's; an untagged folder without an `index.html` | no question (F16) |

An app slug replaced after the folder step (a slug refused at save, P16) leaves the base and its `v<N>/`
folders with the old slug's tag. In the build modes, the amend that replaces the slug (F19) records the old
one on LLD-4's "Folder tag" line, which then names it as this app's (F16); in index.html mode the intake
record's "2. Storage and folders" names it on its "Folder tag" line (F26, D-43).

## Permissions and a refused files call

This is the one place for them; `upload.md` points here (D-32). A 403 from a files call has a bare
`{"error": …}` body that names no permission; the body tells the cause: `…perform this action.` is a missing
claim, `…perform action on this resource.` a missing or too-low folder grant (F5, `files.md` §3.6, §3.7).

| Call | Needs |
|---|---|
| list the storage locations | the claim `file-storage-location/list` (`files.md` §3.8, §10.22) |
| list the top level (`root`) | the claim `folder/list` (`files.md` §10.4) |
| create a folder at the top level | the claim `folder/create` (`files.md` §10.7) |
| list inside a folder | a `read` grant on it or on its nearest ancestor that has one; a claim neither helps nor is needed (`files.md` §3.7, §10.4) |
| create a folder or upload inside a folder | a `write` grant, by the same rule; `write` also covers `read` (`files.md` §10.3, §10.7) |
| the conflict check, the breadcrumb | the claim `folder/view`, at any level (`files.md` §10.15, §10.16) |
| a folder or file read (`get_item`) | the claim `folder/view` and a `read` grant (`files.md` §10.2) |
| a download's fetch (`request_download`) | the claim `folder/download` and a `read` grant, after its read above (F19, `files.md` §10.1) |

**At Step 8** every call is inside the base and a `v<N>/` has no grant of its own (K-07, `files.md` §3.7),
so a 403 there names a folder grant (`read` or `write`, as in the table) on the base or its nearest granted
ancestor, except on the conflict check and the breadcrumb (`folder/view` only) and the `files.md` §10.2 reads
(`folder/view`, or a `read` grant, told apart by the body as below) (F16).

**The transfer's refusals** (D-75, F16):

| Refusal | Names |
|---|---|
| `NO_WRITE_ACCESS` from `request_upload`, or a `PORTAL_REJECTED` 403 in a finished upload's `result` | the `write` grant |
| 403 `…perform this action.` on the `get_item` read of a folder, or on `request_upload`'s or `request_download`'s read (`files.md` §10.2) | the claim `folder/view` |
| 403 `You do not have access to this folder` on those reads (`files.md` §3.7, §10.2) | the `read` grant |

**The blocker** (F5, D-02):

1. Stop. Tell the user which permission is missing, what it is needed for, and that a Pivotly administrator
   must grant it or adjust their role. The message has no fixed wording beyond those three things, and it
   ends with F37's **Next** block.
2. Never guess a location or folder, never try another one, and never switch to the manual upload over a 403
   (F16).
3. Continue only after the user says it is granted, by repeating the refused call once; refused again: stop
   again. For an upload, the repeat is a new `request_upload` with its own card (F16, D-02).

**A folder just created but missing from a fresh listing** is this blocker, naming the cause (F5): a new
folder gets no grant of its own (`files.md` §3.7, §10.7). Inside a folder the nearest one applies, so after a
create that succeeded only the claim `folder/list` can be missing; at the top level it has none until an
administrator gives one, so it stays hidden and unusable to anyone but a platform admin. Hence the heads-up
on a top-level create's card: an administrator must then grant `write` on it (see "`create_folder`" above).

## The Portal folder link

It opens a folder in the Portal's Files screen, exactly (F5, D-42):

`<Portal address>/files?storageLocation=<storage location slug>&folderId=<folder id>&viewMode=grid`

| Part | Source |
|---|---|
| Portal address | everything before `/files` in the address of the Portal's Files screen, scheme and any path included (for example `https://pivotly.example.com/vm/portal`); never reduce it to its host |
| storage location slug | the one chosen at Step 1, or the live `runtime_package.file_storage_location_slug` |
| folder id | the folder the file goes into or comes from |

**The Portal address** (P1, D-05):

1. It is `pivotly_server_info`'s `portal_url` (read with `api_base_url`, P1, or when a link is first
   needed), without a trailing `/`.
2. When it is absent, ask once per app in exactly this sentence: "Open the Files screen in the Pivotly Portal and paste the address from your browser's address bar."
   It is an open answer, never a choice (F37).
3. Keep what comes before `/files`, without a trailing `/`; an address without `/files` is not the Files
   screen: ask again.
4. Record it with its source in LLD-4 (in index.html mode, or for an app without a design set or source, the
   intake record), as the API base is recorded (P1, D-05).
5. At F19 step 0 no record is restored yet to read an address from: when `portal_url` is absent, ask then
   (F19).

**Given only where the user moves a file by hand** (D-42):

| Where | The folder linked |
|---|---|
| the manual `index.html` upload | the `v<N>/` folder, shown with its full breadcrumb from the location's top level (`files.md` §10.16, F16) |
| the kit's removal step and its manual upload | that `v<N>/` (F16, D-44) |
| a download the transfer cannot make: the kit at F19 step 0 | the live `runtime_package.path` folder (F19, D-75) |
| a download the transfer cannot make: the live `index.html` for F28 | the live `runtime_package.path` folder (F28, D-75) |

A 403 on a download is the blocker in "Permissions and a refused files call", never the Portal link (F19).
