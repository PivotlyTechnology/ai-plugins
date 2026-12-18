---
name: hello-world
description: Confirm the Pivotly plugin is installed and report its status - plugin version, server version, skills and server connection. Use it whenever someone asks whether Pivotly is installed, working or connected, or which skills it has, or a Pivotly tool failed and it is not clear whether the plugin, the server or the sign-in is at fault, even without naming Pivotly, e.g. is Pivotly working, am I connected to Pivotly, what can the Pivotly plugin do, hello Pivotly.
category: core
---

# Hello World

First contact with the Pivotly plugin. Says hello, then reports what is actually running.

## When to use

- Someone asks whether the Pivotly plugin is installed, working or connected.
- Someone asks which skills it has or what it can do.
- A Pivotly tool call failed and it is not yet clear whether the plugin, the server or the
  sign-in is at fault.

For "is my plugin up to date" or an update, use the `check-version` skill instead.

## Instructions

1. Greet once, name the plugin, then report status. A bare "Hello!" answers nothing the person
   could not already see.
2. Read every field at the moment of the report. A version quoted from earlier in the
   conversation is a guess about the present.

   | Field | Where it comes from |
   | --- | --- |
   | Plugin version | 0.1.103, written here by the build |
   | Skills | the Pivotly skills available to you in this session, by name |
   | Connection | `pivotly_ping`: an answer means the server is reachable and you are signed in |
   | Server version, protocol | `pivotly_server_info`: `server_version`, `protocol_version` |
   | Allowed plugins | `pivotly_server_info`: `min_plugin_version` and `excluded_plugin_versions`, when the server sets them |

3. Separate what is installed from what is live. The plugin version and skills are true of an
   install that has never reached a server; the connection and server fields are claims about a
   running one.
4. Report a field as "unknown" when its source failed, and the connection as "not attempted"
   when you did not call the server. Never leave a row out.
5. When the plugin version is older than the server's `min_plugin_version` or is in its
   `excluded_plugin_versions`, say so on its own line and follow the `check-version` skill's
   update steps. It is a warning only: Pivotly tools keep working.
6. Keep it to one block. Status is read at a glance, and prose hides the one line that changed.

## Pitfalls

- **The plugin's version is not the server's.** They are released separately, so report both,
  and never present one as the other. A development server reports a short commit id instead
  of `X.Y.Z`.
- **Installed is not connected.** The skills being available proves the plugin is installed and
  nothing else. Only an answer from `pivotly_ping` proves the server answered and the sign-in
  worked.
- **A failed call is not "the server is down".** Not signed in, no access to the tenant and an
  unreachable server fail differently; quote the error rather than guessing.
