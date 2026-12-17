---
name: check-version
description: Check that this Pivotly plugin is a version the Pivotly MCP server allows, and offer the update when it is not. Use it once per session before the first Pivotly tool call, and whenever someone asks whether the Pivotly plugin is up to date or which plugin or server version is running, or a Pivotly tool fails with an unknown tool, operation or parameter, even without naming Pivotly, e.g. is my Pivotly plugin up to date, which version am I on, do I need to update Pivotly, unknown operation, Unrecognized key.
category: core
---

# Check version

This is **Pivotly plugin 0.1.102**. The build wrote that number here; it is the only
place an installed plugin can read its own version from.

The Pivotly MCP server states the plugin versions it allows as two fields: `min_plugin_version`,
the oldest version it allows (every newer one is allowed too), and `excluded_plugin_versions`,
versions it does not allow even so. It never learns which plugin is calling and never refuses one:
this check is a warning, nothing more. A plugin that is not allowed still works, but its skills may
describe tools, operations or parameters the server does not have.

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
2. **Call `pivotly_server_info`** (no arguments). Read `min_plugin_version`,
   `excluded_plugin_versions` and the server's `server_version`. The server's `initialize`
   instructions may already have stated the allowed versions; `pivotly_server_info` is the one to
   trust when they differ.
3. **Check 0.1.102 against them.** It is not allowed when either is true:
   - it is older than `min_plugin_version`. Compare `X.Y.Z` part by part as numbers, not as text:
     0.10.0 is newer than 0.9.0.
   - it is in `excluded_plugin_versions`, exactly as written.

   Neither field present (the server sets no rule), or 0.1.102 is allowed: **say
   nothing** and carry on with the request. Asked directly, report both versions in one line.
   Not allowed: go to step 4.
4. **Tell the user once, then offer the fix.** One sentence: Pivotly plugin 0.1.102 is
   not a version this Pivotly server supports, stating what it allows (for example "0.2.0 or
   newer, except 0.2.3"). Then ask, with your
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
- **A newer plugin is allowed.** Only a version below `min_plugin_version` or one listed in
  `excluded_plugin_versions` is "not supported"; never tell anyone to downgrade.
- **The server's version is not the plugin's.** They are released separately. A development
  server reports `dev` or a short commit id rather than `X.Y.Z`; never compare it with
  `min_plugin_version`.
- **Once per session.** Checking before every tool call adds a call and a sentence to every
  answer.
