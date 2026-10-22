# Upload (Step 8, and restoring the app kit)

## The limits

Measure the file in bytes: `dist/index.html`, or in index.html mode the user's file as measured when it was
supplied (Step 1, a corrected file, or a replacement file under `update-without-source.md` path 1) (F16, F26, F28).

| Size | Path |
|---|---|
| at most 5,242,880 bytes | inline upload through `manage-files` |
| up to 52,428,800 bytes | the manual step ("Action required") |
| above 52,428,800 bytes | stop before any files call: the build must shrink, or in index.html mode the user must supply a smaller file |

The platform refuses a file above 52,428,800 bytes and the Portal's upload has the same limit (`files.md` §4.8,
§10.5, D-01, K-12).

## Reads and writes

Listings and conflict checks are reads and need no approval; creating the `v<N>/` folder and the upload are
writes, each with its own card and yes (F3, F16).

## Choosing the next `v<N>/`

Always a new `v<N>/` under the app's base folder, never at storage root (K-07). Read the base folder's complete
listing: every page, until one comes back with fewer items than the page size (`files.md` §10.9). N is one more
than the highest `v<N>` name among all its items (1 when there is none); the conflict check sees files only, never
folders (`files.md` §10.20). Run the ownership check on that same listing, as `folders.md`, "Ownership" says (F16,
D-08).

## Creating `v<N>/`

Create it by the rules in `folders.md`, "`create_folder`" (read it at this step): its own card, the
`info.native_app` tag, its id read back from a fresh complete listing (F5, F16). A duplicate for a `v<N>` the
listing did not show means a folder the user cannot list holds that name: say so and offer the next N on a fresh
card (F16). Never send `conflict_action`, even when `manage-files` suggests `keep_both` after a 409: it saves
`index (1).html`, which is never served; never overwrite (C-11, §6.5).

## The upload preview

At most 5,242,880 bytes: upload through `manage-files` into `v<N>/`, named exactly `index.html` whatever the local
file is called (D-01). The card shows every argument in full, except `content_base64`, shown as its decoded byte
count and the local file's SHA-256 (D-07, F16).

## Action required

Larger: a bold **Action required** with numbered steps, then wait (F16, D-01, K-12):

1. Where the file is: `dist/index.html` or the user's file, by its local path when the user's computer holds the
   working folder; otherwise delivered as a download.
2. The Portal folder link to `v<N>/`, built as `folders.md`, "The Portal folder link" says (D-42); it opens the
   folder in the Portal's Files screen. Name the storage location and the folder as its full breadcrumb from the
   location's top level down to `v<N>/` (`files.md` §10.21).
3. Upload it there, named exactly `index.html`.
4. Say when it is done.

## The landing check

Either way, list `v<N>/`: exactly one `index.html`, its size equal to the file measured, no `index (1).html`, the
right folder (F16). On a pass, and only then:

- record the `v<N>/` folder's id and the file's size in LLD-4's "Uploaded files" line (in index.html mode, or for
  an app without a design set or source, the intake record's "Version folder" line, D-41);
- set that id as `runtime_package.path` in `manifests/app.json` once that file exists, on a first upload and on
  every amend's upload (F6, F17, D-04).

The app kit and the user's copies wait for this (F16, F22).

**A repoint with no upload of its own** (D-23) runs the same check on the existing folder, its file compared with
the size recorded for that folder: equal → it passes; a differing size, or none recorded → no repoint: the file
goes into a new `v<N>/` with its own upload and landing check (D-52). The only repoint target is the folder of
LLD-4's latest "Uploaded files" line (or the kit's folder chosen at an amend's step 0, D-50), or the intake
record's last "Version folder" line; never an older `v<N>/`, even with a matching size, and never a folder whose
content cannot be read or whose entry file is missing (§3.7): the file then goes into a new `v<N>/` (F16, D-52).

## When the landing check fails

When it fails, say what is wrong.

- **Nothing landed** (an upload that failed other than with a 403, or the user has not uploaded yet) → the manual
  step into the same `v<N>/` (F16).
- **A wrong file landed** (a wrong, partial or renamed file; an upload answered 409) → leave that folder as it is
  and use a new `v<N+1>/`, on its own card, with the manual step (F16).
- **A 403** on creating `v<N>/` or on the upload is never "nothing landed" and never a reason to switch paths: it
  is the blocker of `folders.md`, "Permissions and a refused files call", which names the permission (D-32).
  Repeating the refused call once, after the user says the grant is in place, is that rule, not a retry (F5, F16).

Apart from that one repeat, never repeat an upload unchanged; never go on to the manifests before a landing check
passes; never report an upload that did not happen (K-12).

## The app kit

Build modes only; none in index.html mode or for an app without a design set or source (F16, F28).

- **Pack.** Once the landing check has passed and LLD-4 holds the `v<N>/` folder's id, before the manifests are
  saved, run from the working folder (F27): `python3 <skill>/scripts/kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>`.
  The kit holds the design set with the tracker, the source with its `manifests/` (never `node_modules/`, `dist/`,
  `.git/` or a possible secret, D-43) and `kit-manifest.json`; `pack` prints its size and SHA-256 (F16, D-42).
- **`pack` never overwrites:** it refuses (exit 1) when `<app_slug>-kit.zip` already exists in the working folder
  (an earlier kit, or the one downloaded at an amend's step 0): first rename that one locally (for example
  `<app_slug>-kit.v<N>.zip` after the folder it was packed for, with the date added when that name is taken), never
  delete it, then pack again. Exit 1 is also an incomplete design set (complete it, F11); exit 2 is a bad call
  (F27).
- **Too large to store:** above 52,428,800 bytes the Portal's upload refuses the kit (`files.md` §4.8, §10.5,
  D-01): skip the Action required, say why, record "not stored" as that kit's LLD-4 line, and stress that the
  user's copy (F22) is then the only one.
- **Otherwise always the manual step.** First read the folder's listing (it decides step 3 and, on a replacement,
  gives the old kit's `id`). Then a bold **Action required** with exactly these steps (renumbered when step 3 is
  left out), and wait:
  1. The file: its local path and size in bytes, or the download delivered with the message.
  2. Open the folder with this link: the Portal folder link to that `v<N>/` (`folders.md`, "The Portal folder link").
  3. Only for a kit packed again whose listing shows an old kit: In the Files screen, remove the old `<app_slug>-kit.zip` (only that file).
  4. Upload the file there, named exactly `<app_slug>-kit.zip`.
  5. Tell me when it is done.
- **The kit's landing check:** list the folder: exactly one `<app_slug>-kit.zip`, its size equal to the local
  file's (an upload's listing has no checksum, `files.md` §6.1), no `(n)` copy; on a replacement, an `id`
  different from the old kit's, the same `id` being the wrong-file case (F16). On a pass, add a kit line to LLD-4:
  the date, that `v<N>/`, the kit's name, size, SHA-256 and file `id`; the latest line is the current kit (D-42).
- **When the kit's check fails.** When it fails, say what is wrong. Then:
  - nothing landed → the same steps again into the same `v<N>/` (a 403 is the F5 blocker, as in
    "When the landing check fails" above);
  - a wrong file, a size that differs or a `(n)` copy → the user removes every wrong `<app_slug>-kit` file and
    every `(n)` copy (on a replacement, the old kit too), so the folder holds no kit, then uploads it again;
  - the user does not store it → record "not stored" as that kit's LLD-4 line, say a later change then needs their
    copies, and go on (F16). For a kit packed again and not stored, the older kit left in the folder is now out of
    date: say so (F16, D-44).
- **Never served:** only the exact `entry_file` is (§6.5). `v<N>/` now holds the source and design documents, so
  access to it stays with the app's maintainers. The kit is also given to the user (F22).
- **A kit packed again** (D-44): in the build modes, every amend that uploads no new `v<N>/` (manifests only, a
  repoint, an `entry_file` or `runtime_services.data` fix) and a manifest corrected after the kit was packed (a
  rejected Step 9 save) end, after their last save and before the user's copies, with a fresh `pack` whose
  `--folder-id` is the live `runtime_package.path` (the one just saved), the earlier local kit renamed first. The
  user replaces the kit in that folder through the Portal folder link (this section's manual step, with its
  removal step); then the kit's landing check and a new LLD-4 kit line. The new kit is the copy handed over (F22).
  A publish-only fix packs nothing (D-28).
- **Restoring it at an amend's step 0** (first in the restore order, F19, D-06): the user downloads the kit through
  the Portal folder link to the live `runtime_package.path` folder and hands it over; then run
  `python3 <skill>/scripts/kit.py verify <kit.zip> --folder-id <live runtime_package.path>`.
  - Only on exit 0: show the kit's build date (`built_at`, which verify prints) and ask whether the user has later
    copies of the design set and source (then those are used instead, D-43); otherwise run
    `python3 <skill>/scripts/kit.py unpack <kit.zip> --into <dir>` (an empty or new folder inside the working
    folder, F27).
  - A kit whose verify fails is never unpacked: say what failed. When the only problem it lists is exactly
    `folder_id mismatch: the kit was packed for <id>, the live runtime_package.path is <id>`, the kit is not wrong
    by itself: step 0 shows both ids, asks which is right, then verifies again with the kit's folder id when that
    is the right one (`amend.md`, "Restoring the design set and source", which holds the steps).
  - The close of a stale `amend` item and the comparison with the live manifests then follow step 0 in `amend.md`
    (F19).

## An amend's upload

Always a new `v<N>/`, with a new kit there (D-42); the rest of the sequence is in `amend.md` (F19).
