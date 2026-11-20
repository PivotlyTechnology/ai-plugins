# Link verifier

Read before every transfer link request. `request_upload`, `request_download`, `request_attachment_upload` and `request_attachment_download` each require `link_challenge`, and the link they return works only with the matching verifier: the link's one-time secret. The server never sends one, and it never enters the conversation. A missing or wrong verifier is refused with `VERIFIER_INVALID` (403), and the link is not used up.

## Rules (strict)

1. **One verifier per link.** Just before each link request, run the recipe below in the shell that will run the transfer command (in a sandbox client, the sandbox). It prints two lines: the challenge, then the folder. Send the challenge as `link_challenge`, and keep the folder for the command.
2. **Check what it printed:** exactly two lines, 64 lowercase hexadecimal characters, then a folder path. Anything else → delete the folder if one was made, request no link, say the transfer can't be prepared in this shell, and give the Portal route (P8).
3. **Never read or show the verifier.** It is only in the file `h` in that folder. Never print, `cat`, `type`, `Get-Content`, `head`, `less` or `grep` that file, never open it with a file-reading tool, never copy it, and never pass the verifier as a command argument. It never goes into a tool call, a card or the chat. If it was ever shown: delete the folder, don't run that link (it expires by itself), and start again with a new verifier and a new link.
4. **Use it only as `-H '@<folder>/h'`** (`-H '@<folder>\h'` in PowerShell) in the transfer command, where the skill's templates put it.
5. **Delete the folder** once the command has run, whatever its result, and as soon as the transfer stops before that (a no on the card, a failed link check, a command that couldn't reach the server).
6. **Expired before the command ran** (`expires_at` passed): run the recipe again for the same folder, which replaces the file with a new verifier, then request a new link with the new challenge. The folder, and so the command, stay the same apart from the link.
7. **`VERIFIER_INVALID` (403) from the command:** the file is missing or isn't this link's. Run nothing more for that link: delete the folder, then start again with a new verifier and a new link.

## POSIX shells: sandbox clients, Linux, macOS, Git Bash

A new folder, as one shell call:

```sh
d=$(mktemp -d "${TMPDIR:-/tmp}/pivotly-link.XXXXXX") && (
  umask 077
  v=$(od -An -tx1 -N32 /dev/urandom | tr -d ' \n')
  printf 'X-Link-Verifier: %s\n' "$v" > "$d/h"
  if command -v sha256sum >/dev/null; then printf %s "$v" | sha256sum; else printf %s "$v" | shasum -a 256; fi | cut -c1-64
) && (cd "$d" && { pwd -W 2>/dev/null || pwd; })
```

- **The same folder (rule 6):** the same call, with `d='<folder>'` in place of the `mktemp` part of the first line.
- **Delete:** `rm -rf -- '<folder>'`.

## PowerShell: Windows PowerShell 5.1, PowerShell 7

A new folder, as one call:

```powershell
$d = Join-Path ([IO.Path]::GetTempPath()) ('pivotly-link-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $d | Out-Null
icacls $d /inheritance:r /grant:r "$([Security.Principal.WindowsIdentity]::GetCurrent().Name):(OI)(CI)F" | Out-Null
$b = New-Object byte[] 32; $r = [Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); $r.Dispose()
$v = -join ($b | ForEach-Object { $_.ToString('x2') })
[IO.File]::WriteAllText((Join-Path $d 'h'), "X-Link-Verifier: $v`n", [Text.Encoding]::ASCII)
$s = [Security.Cryptography.SHA256]::Create()
-join ($s.ComputeHash([Text.Encoding]::ASCII.GetBytes($v)) | ForEach-Object { $_.ToString('x2') }); $s.Dispose()
Remove-Variable v, b; $d
```

- **The same folder (rule 6):** the same call, with `$d = '<folder>'` in place of its first three lines.
- **Delete:** `Remove-Item -LiteralPath '<folder>' -Recurse -Force`.
- **The transfer command** runs as `curl.exe`, never `curl` (in Windows PowerShell 5.1 that name is `Invoke-WebRequest`). A single quote in a path is written `''`.
- Never write the file with `Out-File`, `Set-Content` or `>`: they add a byte-order mark or UTF-16, and the header breaks.
