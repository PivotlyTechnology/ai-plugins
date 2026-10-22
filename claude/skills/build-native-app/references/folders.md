# Storage location and folders

Read at Step 1 (the storage location and base folder), at Step 8 (the `v<N>/` folder) and whenever the user moves
a file by hand. Every files call goes through `manage-files` (D-08).

## Storage location choice

Always ask; never assume or defer (F5, D-02).

1. List the storage locations through `manage-files` as one complete listing: every location, not one page (a
   paged listing returns 25, `files.md` §5.1).
2. Offer only the enabled locations not marked deleted: the listing includes disabled ones unless
   `enabledOnly=true`, and deleted ones always (`files.md` §10.27).
3. Recommend `fsl-local` and require an explicit choice. When `fsl-local` is not offered, say so (an administrator
   can enable it).
4. Any other location gets a warning and its own yes: an external provider keeps the bytes (`files.md` §10.5) and
   the entry page reads only the platform's own storage, so the app will likely not open. Record the yes with the
   chosen slug in LLD-4 (in index.html mode, or for an app without a design set or source, the intake record,
   D-41).
5. A no returns to the list. None offered, or every location offered declined: a blocker; a Pivotly administrator
   must enable one (`fsl-local`); list again once the user says it is done (none again: stop again) (F5).

## Folder choice and how folders are presented

Show the current level only (F5):

- a breadcrumb line, then a numbered list of every folder at that level in the chosen storage location: list
  folders only, filtered to that location, reading every page (unfiltered, the listing mixes every location's
  folders, `files.md` §10.9); no cap;
- then the picker with exactly three actions, and wait:
  1. Select this folder
  2. Open a folder (by number)
  3. Create a new folder here (echo the name and parent; create only on yes)

  folders are never picker options: they are chosen by number through Open;
- at the top level (`root`, which is no folder and has no id, `files.md` §1, §7) only Open and Create: the base is
  always a real folder, so its id can be recorded and the `v<N>/` folders never sit at storage root (K-07).

Never pre-pick, pre-create or skip levels. The chosen folder's id is the base; both the location and the base are
confirmed before Step 4 (F5).

## `create_folder`

- Each create is its own card with its own yes, and carries the ownership tag
  `info: { "native_app": "<app_slug>" }` (`files.md` §10.12, F16).
- It returns no id: list the level again (complete, every page), take the new folder's id by its exact name, then
  show the picker again (`files.md` §10.12, F5).
- A duplicate name answers 500, not 409, and only with the message `Failed to create folder - Folder name already
  exists in storage location folder.`: say the name is taken (perhaps by a folder the user cannot see) and ask for
  another (F5).
- Any other failure: show its text, never retry on your own, and ask the user (F5).
- A create at the top level says on its card that, unless the user is a platform admin, a Pivotly administrator
  must then grant them at least `write` on the new folder before the skill can see or use it; a folder created
  inside one where they hold `write` needs no such grant (F5, `files.md` §3.4).

## Ownership

Every listing returns each item's `info`; the tag is set only at creation, and a rename keeps it (`files.md`
§10.14), so an existing folder chosen as the base stays untagged (F16, D-08).

| The folder | Do |
|---|---|
| tagged with another app's slug | warn, name that app, and wait for an explicit yes or another base. At Step 8: back to the folder picker, the new base's id recorded in LLD-4 (in index.html mode, or for an app without a design set or source, the intake record, D-41), and N chosen from its listing (F16) |
| untagged and holding an `index.html` (the base, or a `v<N>/` in it, listed to check) | say the owner is unknown and ask |
| tagged with this app's slug, or with an earlier slug the intake record (D-43) or, in the build modes, LLD-4's "Folder tag" line names as this app's | no question |
| untagged, without an `index.html` | no question |

In the build modes, an app slug replaced after the folder step (P16) leaves the folders with the old slug's tag:
the amend that replaces it records the old slug on LLD-4's "Folder tag" line (F16, F26).

## Permissions and a refused files call

A refused files call is a blocker (F5, D-02, D-32). On a 403 (a bare `{"error": …}` body that names no
permission), stop, name the missing permission and what it is needed for, and say that a Pivotly administrator
must grant it or adjust the role. Never guess a location or folder or try another one. Once the user says it is
granted, repeat the refused call once (refused again: stop again).

| Call | Needs |
|---|---|
| list the storage locations | the claim `file-storage-location/view` |
| list at the top level | the claim `folder/list` |
| create a folder at the top level | the claim `folder/create` |
| list inside a folder | a `read` grant on it or its nearest granted ancestor, whatever the claims |
| create a folder or upload inside a folder | a `write` grant there (`write` also covers `read`), whatever the claims |
| the conflict check and the breadcrumb | the claim `folder/view`, at any level |

(`files.md` §3.4, §10.5, §10.9, §10.12, §10.20, §10.21, §10.27.) The body tells which: `…perform this action.` is
a missing claim; `…perform action on this resource.` a missing or too-low folder grant.

At Step 8 every call is inside the base and a `v<N>/` has no grant of its own (K-07, `files.md` §3.4), so a 403
there names a folder grant (`read` or `write`) on the base or its nearest granted ancestor, except on the conflict
check and the breadcrumb (`folder/view`) (F16).

**A folder just created that a fresh listing does not show** is the same blocker. A new folder gets no grant of
its own: inside a folder the nearest one applies, so only the claim `folder/list` can be missing; at the top level
it has none until an administrator gives one, so it stays hidden and unusable to anyone but a platform admin. A
listing shows a sub-folder only to a user who holds `folder/list` and `read` on it (`files.md` §3.4, §3.5,
§10.12, F5).

## The Portal folder link

It opens a folder in the Portal's Files screen (D-42):

`https://<portal host>/files?storageLocation=<storage location slug>&folderId=<folder id>&viewMode=grid`

- **Portal host:** `pivotly_server_info`'s `portal_url` without a trailing `/`; when it is absent, ask once per app
  and record it with its source in LLD-4 (in index.html mode, or for an app without a design set or source, the
  intake record), as the API base is (P1, D-05). At an amend's step 0 no record is restored yet to read a host
  from: when `portal_url` is absent, ask then (F19).
- **Storage location slug:** the one chosen at Step 1, or the live `runtime_package.file_storage_location_slug`.
- **Given for:** the manual `index.html` upload, the app kit's upload, its replacement and its download (F16, F19,
  D-44), and the live `index.html`'s download (F28).
