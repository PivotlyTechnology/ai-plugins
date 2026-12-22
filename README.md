# Pivotly

**Version** `0.1.108` · **Commit** `c3f47ab` · **Build** `022b26e18541`

Build and manage your Pivotly workspace by chatting with your AI assistant. Ask in plain
language and it creates domains, forms, apps, scripts and reports, and reads or writes
your data.

## Before you start

- A Pivotly account you can sign in to
- Claude Desktop or Claude Code

## Install in Claude Desktop

Pick one. The plugin gives Claude the Pivotly tools and the Pivotly skills that guide it;
the connector gives the tools only.

<details open>
<summary><b>Plugin (recommended)</b></summary>

1. Open **Settings** and choose **Plugins** under **Customize**.

   ![Settings, Customize, Plugins](assets/readme/desktop-open-plugins.png)

2. Click **+ Add**, then **Add marketplace**.

   ![Add menu with Add marketplace](assets/readme/desktop-add-marketplace-menu.png)

3. In **URL**, enter `PivotlyTechnology/ai-plugins` and click **Sync**.

   ![Add marketplace dialog](assets/readme/desktop-add-marketplace-dialog.png)

4. Find **pivotly** in your plugins list and click **Install**.

A plugin added in Claude Desktop also shows up in Claude chat, Cowork and Claude Code
on the same account. In Claude Desktop, chat and Cowork the plugin brings the Pivotly
skills; the tools come from your organization's Pivotly connector (see **Connector only**).

</details>

<details>
<summary><b>Plugin file (no marketplace)</b></summary>

1. Download [`pivotly.plugin`](https://github.com/PivotlyTechnology/ai-plugins/releases/download/plugin--v0.1.108/pivotly.plugin)
   from the plugin--v0.1.108 release.
   Use this file, not **Source code (zip)**: that one wraps the
   plugin in an extra folder and Claude cannot install it.
2. Open **Settings** and choose **Plugins** under **Customize**.
3. Click **+ Add**, then **Upload plugin**, and choose `pivotly.plugin`.

Updates do not arrive on their own this way: upload the `.plugin` file from the newest release
on the repository's **Releases** page again.

</details>

<details>
<summary><b>Connector only</b></summary>

**On a Pro or Max plan:**

1. Open **Settings** and choose **Connectors** under **Customize**.
2. Click **Add custom connector**.
3. Enter the name **Pivotly** and your company's Pivotly MCP server URL (your Pivotly
   administrator has it, e.g. `https://<company>.mcp.pivotly.com/mcp`), then click **Add**.
4. Click **Connect** and sign in with your Pivotly account.

**On a Team or Enterprise plan,** an owner adds the connector once for everyone:

1. Open **Organization settings → Connectors**, click **Add**, then **Custom → Web**.
2. Enter the name **Pivotly** and your company's Pivotly MCP server URL, e.g.
   `https://<company>.mcp.pivotly.com/mcp`.
3. For sign-in, choose **Sign in when needed** and leave **Request headers** empty, so
   each person signs in as themselves. Then click **Add**.

Each member then opens **Settings → Customize → Connectors**, finds **Pivotly** and
clicks **Connect**.

</details>

## Install in Claude Code

1. Open Claude Code in any folder.
2. Add the Pivotly marketplace:

   ```
   /plugin marketplace add PivotlyTechnology/ai-plugins
   ```

3. Install the plugin:

   ```
   /plugin install pivotly@pivotly
   ```

4. When Claude Code asks, enter your company's Pivotly MCP server URL (your Pivotly
   administrator has it, e.g. `https://<company>.mcp.pivotly.com/mcp`) and, optionally, an environment
   name such as `Acme - Production`. Change them later with
   `/plugin configure pivotly@pivotly`.
5. Restart Claude Code so the plugin loads.

Prefer the terminal? The same steps, with the URL given up front:

```bash
claude plugin marketplace add PivotlyTechnology/ai-plugins
claude plugin install pivotly@pivotly --config mcp_url=https://<company>.mcp.pivotly.com/mcp
```

Prefer clicking? In the Claude Code extension for VS Code, type `/plugins`, open the
**Marketplaces** tab, enter `PivotlyTechnology/ai-plugins` and click **Add**. Then install **pivotly**
from the **Plugins** tab.

![Manage Plugins, Marketplaces tab](assets/readme/code-add-marketplace.png)

## Sign in

You do this once.

1. Ask your assistant: "Is Pivotly connected?"
2. A browser window opens. Sign in with your Pivotly account.
3. Go back to your assistant. It confirms the connection and shows the plugin version.

There are no API keys or tokens to copy.

## Things to try

- **Model your data:** "Create a Customer domain with name, email and status"
- **Work with records:** "Show me active customers created this year"
- **Build apps:** "Build a native app that tracks orders"
- **Automate:** "Write a script that emails a daily sales summary and run it every weekday at 7"
- **Report:** "Create a sales report from the open orders data view and give me the PDF"

Your assistant shows what it is about to change and asks before saving anything to Pivotly.

## Update

In Claude Code, run this, then restart:

```
/plugin marketplace update pivotly
```

## Troubleshooting

- **Pivotly tools do not show up.** Restart your assistant. In Claude Code, run `/mcp` and
  check that **Pivotly** is listed as connected.
- **The sign-in window never opened.** In Claude Code, run `/mcp`, select **Pivotly** and
  choose **Authenticate**.
- **"Access denied" or a permission error.** Your Pivotly role does not allow that action.
  Ask your Pivotly admin.

## What's included

`admin-data-access-control` · `admin-roles-permissions` · `admin-user-groups` · `admin-variables-secrets` · `build-native-app` · `build-process-engine` · `build-workflow` · `check-environment` · `check-version` · `hello-world` · `manage-action` · `manage-app` · `manage-app-page` · `manage-connection` · `manage-data-extension` · `manage-data-model` · `manage-data-view` · `manage-domain` · `manage-event-rule` · `manage-files` · `manage-form` · `manage-functional-area` · `manage-picklist` · `manage-process` · `manage-prompt` · `manage-report` · `manage-rule-set` · `manage-script` · `manage-system` · `manage-template` · `manage-workflow` · `report-issue` · `transact-core-data` · `write-script`

---

@pivotly/plugin 0.1.108
