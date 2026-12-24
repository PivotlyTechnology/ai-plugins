---
name: report-issue
description: Walk the user through reporting a Pivotly plugin or Pivotly MCP server bug, or requesting a feature, by asking the issue form's questions in the chat and giving a link that opens the GitHub form already filled in. Use ONLY when the user asks to report a bug, open, file or create an issue, request a feature or skill, or asks where to report a Pivotly problem, e.g. report this bug, open an issue, I want to request a new skill, where do I report Pivotly problems. Never use it on your own because something failed.
category: core
---

# Report an issue

Pivotly issues are filed on GitHub at `github.com/PivotlyTechnology/ai-plugins`, which has one form
per kind of report. This skill asks that form's questions here in the chat, then gives a link that
opens the form already filled in. The user only checks it and presses **Submit**.

## When to use

- **Only when the user asks** to report a bug, open an issue, request a feature or skill, or asks
  where to report a problem.
- **Never on your own.** When a tool fails, help fix it; don't suggest a report.
- When the link is given, go back to what the user was doing.

## Instructions

1. **Pick the form** from what the user describes. Ask only if it's unclear.

   | Form | `template` | For |
   |---|---|---|
   | Plugin or skill problem | `1-plugin-or-skill.yml` | A skill did the wrong thing, got stuck, or was missing |
   | MCP tool error | `2-mcp-tool-error.yml` | A Pivotly tool call failed or changed the wrong thing |
   | Sign-in or connection problem | `3-sign-in-or-connection.yml` | Microsoft sign-in, MCP URL, tools not showing |
   | Feature or skill request | `4-feature-or-skill-request.yml` | Something new, or a change to how something works |

2. **Fill in what you already know** from the conversation: the skill or tool used, the exact error,
   a request ID, what the user asked. The plugin version is `0.1.110`. The client is the
   app you're running in.
3. **Ask for the rest**, a few questions at a time. Skip optional ones the user doesn't know. For
   choices, use your question tool if you have one, with exactly the options below.

   Every form except the feature request:
   - `version`: `0.1.110`, don't ask.
   - `client`: one of `Claude Code`, `Claude Desktop`, `Claude Cowork`, `Other`.

   Plugin or skill problem:
   - `skill` (required): the Pivotly skill's exact name, or `Not sure`.
   - `prompt` (required): what they asked. `actual` (required): what happened. `expected`: what they expected.
   - `chat`: a short excerpt of where it went wrong.

   MCP tool error:
   - `tool` (required): the exact tool name, or `Not sure`.
   - `action` (required): one of `List / search`, `Get / read`, `Create`, `Update`, `Delete`, `Validate`, `Run / execute`, `Not sure`.
   - `env` (required): one of `Production`, `Test / UAT`, `Dev`, `Not sure`.
   - `error` (required): the error exactly as shown. `reqid`: request ID. `when`: date, time and time zone.
   - `steps`: what they asked.

   Sign-in or connection problem:
   - `stage` (required): one of `Installing the plugin`, `Entering the MCP URL`, `Microsoft sign-in page`, `After sign-in, no Pivotly tools`, `Tools worked, then stopped`, `Plugin version warning`.
   - `host`: the MCP server's host name only. `code`: the error code, e.g. `AADSTS9010010`.
   - `ping`: one of `Yes`, `No`, `Didn't try`. `what` (required): what they see.

   Feature or skill request:
   - `area` (required): one of `New skill`, `Change an existing skill`, `New Pivotly tool / config item`, `Support another AI client`, `Docs or setup`, `Other`.
   - `related`: a skill's exact name, or `None / not sure`.
   - `problem` (required): what they're trying to do. `example`: what they'd say to you. `today`: how they do it now.

   Also write a short `title` starting with the form's prefix: `[Plugin] `, `[MCP] `, `[Sign-in] `
   or `[Request] `.

4. **Remove private data.** The repository is public. Replace with `[removed]`: tokens (`Bearer …`,
   anything starting `eyJ`), passwords, keys, secrets, connection strings, cookies, sign-in URLs
   with `code=` or `token=`, people's names and emails, tenant or customer IDs, and Pivotly record
   data.
5. **Show the answers** in a short list, and ask the user to confirm or correct them.
6. **Give the link.** Write `https://` followed by
   `github.com/PivotlyTechnology/ai-plugins/issues/new`, then `?template=` and the form's file name,
   then `&title=` and `&<field>=<value>` for each answer. Percent-encode every value (space
   `%20`, new line `%0A`, `&` `%26`, `#` `%23`, `+` `%2B`, `?` `%3F`, `/` `%2F`, `=` `%3D`). Keep the
   link under 6,000 characters by shortening `chat` or `error`. Then tell the user: open it while
   signed in to GitHub, check the form, tick the box confirming private data was removed, and press
   **Submit**. Without a GitHub account, they can send the confirmed answers to their Pivotly
   administrator instead.

## Pitfalls

- **Never submit the issue yourself**, even if a GitHub tool is available. The user checks and
  submits it.
- **Use choices exactly as listed.** GitHub leaves a field empty when the value isn't one of its
  options. Put extra detail in a text field.
- **One problem per report.** Two unrelated problems get two links.
