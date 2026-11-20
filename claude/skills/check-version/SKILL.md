---
name: check-version
description: Check that this Pivotly plugin is a version the Pivotly MCP server allows, and offer the update when it is not. Use it once per session before the first Pivotly tool call, and whenever someone asks whether the Pivotly plugin is up to date or which plugin or server version is running, or a Pivotly tool fails with an unknown tool, operation or parameter, even without naming Pivotly, e.g. is my Pivotly plugin up to date, which version am I on, do I need to update Pivotly, unknown operation, Unrecognized key.
category: core
---

# Check version

This is **Pivotly plugin 0.1.62**. The build wrote that number here; it is the only
place an installed plugin can read its own version from.

The Pivotly MCP server lists the plugin versions it allows as `allowed_plugin_versions`. It never
learns which plugin is calling and never refuses one: this check is a warning, nothing more. A
plugin that is not listed still works, but its skills may describe tools, operations or parameters
the server does not have.

## When to use

- Once per session, before the first Pivotly tool call. Not again after that.
- Someone asks whether the Pivotly plugin is up to date, or which plugin or server version is
  running.
- A Pivotly tool fails with an unknown tool, operation, parameter or key: a plugin the server does
  not allow is the first thing to rule out.

## Instructions

1. **Skip it when it has already been done this session.** That includes a note from the plugin's
   own SessionStart check (in Claude Code and Cowork), which starts with
   `Pivotly version check`, `PIVOTLY PLUGIN NOT SUPPORTED` or `PIVOTLY SERVER OUTDATED`: follow
   that note instead. Asked directly about versions, check again anyway.
2. **Call `pivotly_server_info`** (no arguments). Read `allowed_plugin_versions` and the server's
   `server_version`. The server's `initialize` instructions may already have named the allowed
   versions; `pivotly_server_info` is the one to trust when they differ.
3. **Look for 0.1.62 in `allowed_plugin_versions`**, exactly as written.
   - No `allowed_plugin_versions` (the server lists none), or 0.1.62 is in it:
     **say nothing** and carry on with the request. Asked directly, report both versions in one
     line.
   - 0.1.62 is not in it: go to step 4.
4. **Tell the user once, then offer the fix.** One sentence: Pivotly plugin 0.1.62 is
   not a version this Pivotly server supports, naming the versions it allows. Then ask, with your
   question tool if you have one (question "Update the Pivotly plugin now?", options
   **Update now (Recommended)** and **Later**):
   - **Update now:**
     - Claude Code: run `claude plugin marketplace update pivotly`, then
       `claude plugin update pivotly@pivotly`, and tell them to start a new session.
     - Claude Desktop, Cowork or claude.ai: Settings → Customize → Plugins, remove the Pivotly
       plugin and add the latest one, then start a new chat. If the plugin came from their
       organization, their Claude admin updates it.
   - **Later:** carry on with the request. Pivotly tools keep working.
5. **If `pivotly_server_info` fails** (not signed in, not connected), do not block the request.
   Mention that the version could not be checked only if Pivotly tools then fail.

## Pitfalls

- **Never block or refuse anything over the version.** The server serves every plugin; this skill
  only warns, once.
- **A plugin newer than every listed version is still "not supported".** The server may not have
  been updated for it yet. Say so plainly rather than telling them to downgrade.
- **The server's version is not the plugin's.** They are released separately. A development
  server reports `dev` or a short commit id rather than `X.Y.Z`; never look for it in the list.
- **Once per session.** Checking before every tool call adds a call and a sentence to every
  answer.
