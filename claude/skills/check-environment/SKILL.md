---
name: check-environment
description: Keep the user aware of which Pivotly server and environment (DEV, TEST, PROD) they are working in - label every reply that uses a Pivotly tool, ask for the server URL when it is missing, warn when it is not a trusted Pivotly host, and ask before carrying on when the Pivotly server changes mid-session. Use it before the first Pivotly tool call in a session, on every reply that uses a Pivotly tool, when Pivotly tools from more than one server are available, when the plugin warns that the Pivotly server changed, and whenever someone asks which Pivotly server, company or environment they are on or wants to switch, even without naming Pivotly, e.g. which Pivotly am I connected to, am I on prod, switch to our test environment, change the Pivotly URL, Pivotly tools are missing, URL is unset or invalid, Pivotly server changed during this session.
category: core
---

# Check environment

Pivotly runs one MCP server per company and environment, and this plugin serves every company. So
the server it talks to is a URL each user supplies, not something built in. This skill keeps the
user aware, on every Pivotly reply, of which environment their work lands in, and only interrupts
them when something is actually wrong or has changed.

## Where the server URL comes from

| Client | Server URL | Plugin checks that run for you |
|---|---|---|
| Claude Code | the plugin's `mcp_url` setting, shown below | SessionStart check and mid-session guard |
| Cowork, Claude Desktop, claude.ai | the organization's Pivotly connector | Cowork: the same hooks; Desktop and claude.ai: none |
| Cursor, Windsurf | the user's `PIVOTLY_MCP_URL` environment variable | none: this skill does the checks |
| Codex | the `url` in `.codex/config.toml` | none: this skill does the checks |

**Claude plugin settings** (Claude Code fills these in; elsewhere they stay empty or still start
with a dollar sign and a brace, which means "not available here"):

- **Server URL:** `${user_config.mcp_url}`
- **Environment name:** `${user_config.environment_name}`

**Server URLs this build trusts, in every client:** `https://app-jfbrennan-dev-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-jfbrennan-sbx-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-jfbrennan-tst-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-jfbrennan-prd-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-firstcall-dev-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-ocp-dev-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-ocp-prd-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-lgl-dev-mcp-server-cus-001.azurewebsites.net/mcp`, `https://app-lgl-prd-mcp-server-cus-001.azurewebsites.net/mcp`, `https://dev.mcp.pivotly.com/mcp`. A URL is trusted only
when it is exactly one of these (the scheme and host in any case, a trailing `/` ignored). No
wildcards and no subdomains; a local server is trusted only when it is listed.

## The label

Every reply that uses a Pivotly tool starts with one line naming where the work went:

```
Pivotly: <label> (<host>)
```

- **label:** the environment name when there is one. Otherwise read it off the host: `localhost`
  or `127.0.0.1` is LOCAL; a host containing `dev` is DEV; `test`, `qa`, `uat`, `stag` or
  `sandbox` is TEST; `prod` is PROD. Otherwise use the host itself.
- **host:** the server URL's host, e.g. `Pivotly: DEV (dev.mcp.pivotly.com)`. When you cannot see
  the URL (an organization connector, or an environment variable you cannot read), call
  `pivotly_server_info` once and use the host of its `portal_url`, else of its `api_base_url`.
- In Claude Code the plugin's SessionStart note (`PIVOTLY ENVIRONMENT: ...`) gives the exact line to
  use; prefer it.

## When to ask, and when not to

| Situation | What to do |
|---|---|
| One Pivotly server, trusted URL | **Never ask or gate.** Label every Pivotly reply, DEV and PROD alike. |
| No URL set, or Pivotly tools missing | Ask for it before the first Pivotly call (step 2). |
| URL fails a check | Warn and ask once (step 3). |
| Tools from two or more Pivotly servers | Ask once which one to use (step 4). |
| The Pivotly server changed mid-session | Ask before carrying on (step 5). |

## Instructions

1. **Claude Code and Cowork: follow the plugin's SessionStart note first, when there is one.** It
   starts with `PIVOTLY ENVIRONMENT:`, `PIVOTLY ENVIRONMENT NOT SET` or
   `PIVOTLY ENVIRONMENT NOT TRUSTED`, and it has already checked the URL. `PIVOTLY ENVIRONMENT:`
   means all is well: label and carry on. In every other client, once per session before the first
   Pivotly call, find the URL (see the table above) and check it as in step 3 yourself: read
   `PIVOTLY_MCP_URL` or `.codex/config.toml` when your tools let you, else use
   `pivotly_server_info` for the label and skip the host check.

2. **No server URL, or no Pivotly tools.** Do not guess one and do not offer a URL from another
   company or an example. Ask the user for their company's Pivotly MCP server URL (their Pivotly
   administrator has it; it normally looks like `https://<company>.mcp.pivotly.com/mcp`). Then tell
   them how to set it in their client:
   - **Claude Code:** `/plugin configure pivotly@pivotly` in a session, or
     `claude plugin install pivotly@pivotly --config mcp_url=<their URL>` from a terminal.
   - **Cursor, Windsurf:** set the `PIVOTLY_MCP_URL` environment variable to the URL
     (`export PIVOTLY_MCP_URL="<their URL>"` on macOS or Linux, `setx PIVOTLY_MCP_URL "<their URL>"`
     on Windows), then fully restart the editor so it sees it.
   - **Codex:** replace `<your Pivotly MCP server URL>` in `.codex/config.toml` with the URL.
   - **Cowork, Claude Desktop, claude.ai:** the organization's Pivotly connector; their Claude admin
     adds it, then they click **Connect** under Settings, Connectors.
   Do not change their settings, environment or config files for them unless they ask you to.

3. **The URL fails a check.** Check it the way the SessionStart hook does:
   - it starts with `https://` (plain `http://` only for `localhost` or `127.0.0.1`);
   - it has a path, normally ending in `/mcp`;
   - it is exactly one of the trusted server URLs above (scheme and host in any case, a trailing `/`
     ignored). The same host with another path or port is not trusted.

   If any check fails, tell the user in one or two sentences which one and why it matters: a server
   that is not a Pivotly host can receive their sign-in and their data. Then ask, with your question
   tool if you have one (header **Pivotly**; question "Use this Pivotly server anyway?"; options
   **Stop and fix the URL (Recommended)** and **Use it for this session**):
   - **Stop and fix the URL:** give the steps from step 2 and make no Pivotly tool call.
   - **Use it for this session:** carry on, labelled, and do not ask again this session.

4. **More than one Pivotly server.** Pivotly tools can come from the plugin and from organization
   connectors at once (their tool names differ in the part between `mcp__` and the tool name, e.g.
   a DEV and a TEST connector). Before the first Pivotly call, ask once which environment to use,
   naming each server, and then use only that server's tools. Do not mix servers in one session
   unless the user asks to.

5. **The server changed mid-session.** When the plugin asks for permission with "Pivotly server
   changed during this session", or you notice the Pivotly tools you are using now belong to a
   different server than earlier (one went offline and another took over, or the URL was changed):
   stop before the next Pivotly call and tell the user which environment the work went to so far and
   which one it would go to now. Ask (question "Continue in <new environment>?"; options
   **Continue in <new>** and **Stop**). On **Continue**, label with the new environment from then on.
   On **Stop**, make no further Pivotly call until they fix the connection.

6. **Where no plugin hook runs** (Claude Desktop, claude.ai, Cursor, Windsurf, Codex), nothing
   asks for you when the server changes: watch for it yourself (step 5). In Cowork, Claude Desktop
   and claude.ai the tools come from the organization's connector, so do not ask for a URL there;
   label from `pivotly_server_info`.

7. **Switching environment on request.** When someone wants another company or environment, give
   the steps from step 2 for their client with the new URL (and, in Claude Code, environment name).
   Tools keep reaching the old server until the client reloads, so tell them to start a new session
   (or restart the editor) after.

## Pitfalls

- **Don't ask when nothing is wrong.** A single trusted server gets a label, not a question, even on
  production. The server's own confirmation for mutating calls still applies.
- **Never drop the label.** Every reply that used a Pivotly tool starts with it, including short
  ones and follow-ups.
- **Never invent, complete or "fix" a URL.** Not even an obvious typo: ask the user to confirm the
  exact URL, because the host decides whose data they reach.
- **Never put a token or password in the URL, the environment name or the environment variable.**
  Sign-in goes through the server, and those values are stored in plain text.
