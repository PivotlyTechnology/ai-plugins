# Pivotly client setup

@pivotly/plugin 0.1.11 · sha256:9873fc9c6f4f

Pinned to https://dev.mcp.pivotly.com/mcp — nothing to set.

Sign-in happens in your client: on the first connection it opens a browser window from
the server's sign-in challenge. There is no token to set. The server calls the Pivotly
API On-Behalf-Of you (`PIVOTLY_AUTH_MODE=obo` in its env).

## Install

**Claude Code plugin**

```bash
claude plugin marketplace add . && claude plugin install pivotly
```

Skills: build-native-app, hello-world, manage-app, manage-app-page, manage-connection, manage-data-access-control, manage-data-extension, manage-data-view, manage-domain, manage-event-rule, manage-files, manage-form, manage-picklist, manage-prompt, manage-report, manage-roles-permissions, manage-script, manage-system, manage-template, manage-workflow, transact-core-data, write-script
