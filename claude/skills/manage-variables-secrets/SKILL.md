---
name: manage-variables-secrets
description: Explain Pivotly variables (env values and secrets) and allowed secrets, and draft step-by-step Pivotly Portal instructions, with a direct link to the Variables screen, to create or edit a variable and to add or change an allowed secret that lets a script, workflow, app or prompt use a secret, and turn a draft into a fillable PDF request for someone with Portal access. Use it whenever someone works with Pivotly environment variables, secrets, API keys or secret access, even without naming Pivotly, e.g. add an environment variable, store an API key as a secret, let a script use a secret, allow workflow X to use secret Y, revoke a secret's access, deactivate a variable, where do I set variables in the Portal, what's the difference between env and secret, why can't my script read the secret, send this to my admin as a PDF.
category: core
---

```skill
category: core
```

# Pivotly variables & secrets: explain them, draft the Portal steps

This skill does two things. It **explains** what variables and allowed secrets are and how running scripts, workflows, apps and prompts use them. It **drafts Portal instructions** the user follows themselves: one complete message with a direct link to the screen, the exact fields to fill and the messages to expect.

It changes nothing. There is no MCP tool for variables or allowed secrets. The only tool it calls is `pivotly_server_info`, once, to build the screen link.

`§` numbers cite the internal variables & secrets API reference (revision 2026-10-30). That document is **not shipped** with this plugin; everything needed is in this file.

## Rules

- **Draft and explain only.** Never say you created, changed, approved, revoked or removed anything. Write "Here's what to enter", never "I've created the secret".
- **The Portal is the only route.** Never offer API calls, curl, endpoints, request bodies or scripts to make a change, even when the Portal can't do what the user wants. Say plainly that the Portal doesn't offer it.
- **Never handle a secret's value.** Never ask for it, repeat it, store it or put it in a draft. In a draft's **Value** row for a secret write: "Type the secret yourself in the Portal." If the user pastes a secret value: don't echo it, don't quote it, tell them to enter it only in the Portal's **Value** field, and to rotate it (issue a new one at its source) if it was shared somewhere it shouldn't be, this chat included. The same goes for a PDF or Markdown handoff and its spec (P5): there the secret's **Value** row reads "Not in this document. Get it through your team's usual channel for secrets and type it yourself."
- **Nothing invented.** No Portal address, field, button, option or message that this file doesn't give. Where this file says "not documented", say so to the user instead of guessing.
- **No checkbox lists** (`- [ ]`). They can't be ticked in chat and print as raw text in tables. Use numbered steps.
- **Writes take effect on save.** There is no draft or publish stage for variables or allowed secrets (§8, §9). Don't promise a review step.

## What they are (for explaining)

**Variable** (§1.1): a platform-wide named value, identified by its **slug**. Two types (§7):

| Type | Portal label | What is stored | Who can see the value |
| --- | --- | --- | --- |
| `env` | Env | A plain environment value, on the variable record | Shown in clear in the Variables grid's **Value** column and returned by the variable list to anyone allowed to list variables (§1.1, §10.1). Don't put anything sensitive in an env variable. |
| `secret` | Secret | The value goes to the platform's secret store (the vault). The record keeps no value, only a reference equal to the slug. | Nobody, through the Portal or these endpoints: the grid shows `******` (§1.4). A secret is only released to a running consumer holding an approved allowed secret (§6.5). |

- **Scope** (§1.1, §7): `global`, `tenant`, `app`, `job` or `prompt` (Portal: Global, Tenant, App, Job, Prompt). Every scope except Global also needs a **Scope Slug** naming the tenant, app, job or prompt it belongs to. Scope is stored and shown, and it counts for uniqueness: the same slug can exist once per scope and scope slug (§6.3). It does **not** decide which value a script reads, or whether a secret is released (§1.1, §6.5).
- **Active**: a variable is active by default. There is no delete; a variable is retired by deactivating it (§1.1).
- **System variables** (§1.1, §6.3): a slug starting with `_`, origin `system`, or locked. Their slug, scope and scope slug can't change. Portal users can't create one: the Portal refuses underscores in a slug.

**Allowed secret** (a *grant*, §1.2): one consumer plus one secret. The consumer is a **Consumer Type** (`script`, `workflow`, `app` or `prompt`) and a **Consumer Slug**; the secret is named by **Variable Slug**. Each grant has a status (§7): `pending`, `approved`, `rejected` or `revoked`. Only `approved` releases the secret. A new grant is `approved` unless the platform setting `require_secret_approval` is on; then it starts `pending` (§1.2, §6.6). There is no delete.

**How they're used at run time** (§1.3, §6.5):

| Situation | What happens |
| --- | --- |
| A running script reads an env value | The script calls `get_env_variable("<slug>")`. It gets the value of an **active** `env` variable with that slug, from any scope. No allowed secret is needed. A secret's slug, an inactive variable or an unknown slug all come back as not found (§10.2). If several active env variables share the slug in different scopes, which one is returned is not defined (§14.1), so keep env slugs unique. A slug longer than 100 characters can't be read this way (§14.8). |
| A platform expression `env:<slug>` | Resolves to the value of one `env` variable with that slug. It checks neither the active flag nor the scope; if several exist, which one is used is not defined (§1.3). |
| A running script asks for a secret | The script calls `get_secret` / `get_privileged_secret`. The value is released only if an allowed secret exists with the run's consumer type and consumer slug, a Variable Slug equal to the secret's slug, and status `approved`. Otherwise the run is refused (§6.5). |
| Who the consumer is | Script run: the running script (`script`, its slug), and the run must still be in progress. Workflow run: the workflow (`workflow`, its slug), run still in progress. Apps, prompts, and workflows run outside the workflow engine: a platform service requests the secret on their behalf, naming the consumer; the same approved-grant rule applies (§6.5). |
| The secret's variable is deactivated or gone | Release doesn't change. The value is read from the secret store by slug; the variable record's active flag, its scope and even whether it still exists don't matter (§6.5). |
| Stop a consumer receiving a secret | Its allowed secret must be `revoked` or `rejected` (§6.5). The Portal can't do this (see "What the Portal can't do"). Deactivating the secret's variable does **not** stop release. |

Writing the Python that reads variables or secrets belongs to the **write-script** skill; saving and running scripts belongs to the **manage-script** skill. Say so in one line and stop there.

## The screen link

Every draft opens with a direct link to the screen.

1. Once per conversation, when the first draft is needed, call `pivotly_server_info` (no inputs). Read `portal_url` from its result: the Portal web app's address, with no trailing slash, absent when the server doesn't have one set (tools.json).
2. Build the link: `<portal_url>/variables?tab=variables` for variables, `<portal_url>/variables?tab=allowed_secrets` for allowed secrets (§1.4).
3. If `portal_url` is absent, or the tool isn't available, ask the user once for their Portal address. If they don't know it, give the navigation path and say to append `/variables?tab=variables` (or `?tab=allowed_secrets`) to the Portal address. Never make up a host.
4. Always add the navigation path as a fallback (§1.4): side navigation **System → Admin → Variables** (opens the **Variables** tab). Another way: **System → Maintenance Tools**, then **Open General Settings** in the **General Settings** section. The Portal may sit under a base path (§1.4).

`pivotly_server_info` only reports server facts; it is a read and needs no confirmation. The listing has no annotations or output schema: `portal_url` is the one field this skill uses, and the rest of the result's shape is not documented here.

## The Variables screen (§1.4)

One screen, three tabs: **Variables**, **Allowed Secrets**, **Allowed Packages**. Allowed Packages is a different feature that this skill doesn't cover.

| Action | Where | Permission the server checks |
| --- | --- | --- |
| See variables | **Variables** tab. Columns **ID**, **Slug**, **Type**, **Value** (env value, or `******`), **Scope**, **Created At**, **Modified At**. Empty: `No variables found` | `variable` / `list` |
| Create a variable (env or secret) | **Add New Variable** → dialog **Create New Variable** → **Save Variable** | `variable` / `create` or `variable` / `change` |
| Edit a variable | Row menu **⋮ → Edit** → dialog **Edit Variable** → **Save Variable** | `variable` / `create` or `variable` / `change` |
| See allowed secrets | **Allowed Secrets** tab. Columns **ID**, **Consumer Type**, **Consumer Slug**, **Variable Slug**, **Status**, **Created At**, **Modified At**. Empty: `No settings found` | `variable` / `list` |
| Add an allowed secret | **Add New Allowed Secret** → dialog **Create Allowed Secret** → **Save** | `variable` / `create` |
| Change an allowed secret | Row menu **⋮ → Edit** → dialog **Edit Allowed Secret** → **Save** | `variable` / `create` |

**Permissions** (§1.4, §3.3): the user must be signed in. The Portal does **not** check permissions before showing the screen or its buttons; a refused action shows as `Request failed with status code 403`. Holding either `variable` / `create` or `variable` / `change` allows both creating and editing a variable; allowed secrets need `variable` / `create`. The Portal sends no tenant or app context, so only the user's platform-scope roles and grants made directly to them or their groups count (§3.3). A claim of `*` matches any object type or action. Getting a missing permission granted is done through roles (the **manage-roles-permissions** skill).

### What the Portal can't do

Say this plainly. Where the change exists but the Portal doesn't offer it, add one sentence: a Pivotly platform administrator has to make that change, and this skill can't. Offer no other route (no API call, endpoint, request body or script).

| Wanted | Answer |
| --- | --- |
| Deactivate a variable | Not available in the Portal (§1.4). The Edit dialog has no active setting. A Pivotly platform administrator has to make this change; this skill can't. |
| Delete a variable | Not available anywhere: there is no delete (§1.4). The closest is deactivating it, which a Pivotly platform administrator has to do; this skill can't. |
| Approve, reject or revoke an allowed secret | Not available in the Portal. The **Approve**, **Reject** and **Revoke** buttons are always disabled, in both the create and edit dialogs (§1.4). A Pivotly platform administrator has to make this change; this skill can't. For reject or revoke: if the secret may have leaked, also rotate it at its source, then put the new value in through **Edit Variable** (the Portal can do that part; see "Edit a variable"). |
| Remove an allowed secret | Not available anywhere: there is no delete (§1.4). The closest is revoking it, which a Pivotly platform administrator has to do; this skill can't. |
| Approve a `pending` allowed secret | No documented way. With `require_secret_approval` on, a new grant stays `pending` until approved by other means, which are not documented (§6.6, §14.9). A Pivotly platform administrator has to make this change; this skill can't. |
| See a secret's value | Never. The grid shows `******` (§1.1). |

When the user wants to stop a consumer from receiving a secret, also explain what does **not** work: deactivating or editing the variable doesn't stop release (§6.5).

## Helping pick values

**Slug** (§1.4, §6.2, §6.3)
- Required. The Portal refuses underscores (`Slug cannot contain underscores`) and spaces (`Slug cannot contain spaces`). Its hint: `Unique identifier for the variable (e.g., my-variable)`.
- Authoring convention of this skill (not a platform rule): lowercase words joined by hyphens, like the doc's `report-batch-size` and `crm-api-key`.
- Keep it at most 100 characters, or `get_env_variable` can't read it (§14.8).
- Slugs are compared exactly, case included (§10.2). A script, an `env:<slug>` expression and an allowed secret's **Variable Slug** must use the same spelling.
- Unique per scope and scope slug; an existing combination fails with a duplicate-key message (§6.3). Even so, keep a slug unique across all scopes: env reads ignore scope (§14.1), and a secret's value is stored and released by slug alone (§6.2, §6.5).
- A slug starting with `_` would be a system variable (§1.1). Warn when a user's existing slug starts with `_`, or when they ask to change one: system variables can't change slug, scope or scope slug.
- For a secret the slug can't be changed later: **Slug** is disabled when editing a secret (§1.4).

**Type** (§1.1): pick **Secret** for anything sensitive (API keys, passwords, tokens), since env values are shown in clear in the grid. Pick **Env** for plain settings (a batch size, a region). A secret is read with `get_secret` / `get_privileged_secret` and needs an approved allowed secret; an env value is read with `get_env_variable` and needs none. Type can't be changed when editing a secret (§1.4).

**Scope and Scope Slug** (§1.1, §1.4): choose the scope that describes who the variable belongs to. **Global** needs no Scope Slug (the field is disabled and reads `Not applicable for global scope`). Every other scope requires a Scope Slug (`Scope Slug is required`) naming the tenant, app, job or prompt. What exactly to enter for a tenant or a job (a slug, name or id) is not documented: ask the user. Tell the user that scope doesn't change which value a script reads.

**Value** (§1.4, §6.2): not required by the Portal form. For an env variable the server requires a value on create (an empty text is accepted by the server; what the Portal sends for an empty field is not documented). For a secret, the user types it themselves.

**Allowed secret** (§1.4, §6.4, §6.5)
- **Consumer Type**: Script, Workflow, App or Prompt: who will run and need the secret.
- **Consumer Slug**: the slug of that script, workflow, app or prompt, exactly.
- **Variable Slug**: the secret's slug, exactly.
- Neither slug is checked against existing items: a typo saves fine and simply never releases anything (§6.4, §14.10). Ask the user to copy both slugs from where they're defined.
- A grant only matters for a `secret` variable. An env variable needs no grant.
- One grant per Consumer Type + Consumer Slug + Variable Slug; a second one fails with a duplicate-key message (§6.4).

## Drafts

Each draft follows "Draft format" below. Use the dialog fields here, in this order.

### Create an environment variable / Create a secret

Link: `<portal_url>/variables?tab=variables`. Steps: press **Add New Variable**; fill in **Create New Variable**; press **Save Variable** (it shows `Saving...`). Success: `Created successfully!` Permission: `variable` / `create` or `variable` / `change`.

| Field | Enter | Note (Portal check) |
| --- | --- | --- |
| **Slug** | drafted slug | `Slug is required`, `Slug cannot contain underscores`, `Slug cannot contain spaces` |
| **Type** | **Env** or **Secret** | `Type is required` |
| **Value** | env: the drafted value. Secret: "Type the secret yourself in the Portal." | Not required by the form |
| **Scope** | **Global**, **Tenant**, **App**, **Job** or **Prompt** | `Scope is required` |
| **Scope Slug** | drafted, or nothing for Global | `Scope Slug is required` unless Global; for Global the field is disabled and reads `Not applicable for global scope` |

For a secret, add: the value goes to the secret store and the record keeps none; the grid will show `******`. The store is written **before** the record is saved and isn't undone if the save then fails, so a failed save can still leave the new value in the store (§10.3). If the secret is for a script, workflow, app or prompt, offer the next draft: "Add an allowed secret".

### Edit a variable

Link: `<portal_url>/variables?tab=variables`. Steps: find the row, open **⋮ → Edit**, change the fields in **Edit Variable**, press **Save Variable**. Success: `Saved successfully!` Permission: as for create.

- Same fields and checks as create.
- **Secret warning (put it on the Value row):** for a secret, **Slug** and **Type** are disabled and **Value** starts empty. Whatever **Value** holds on save, empty included, is sent to the secret store as the new secret value (§1.4). So every save of a secret's Edit dialog, even one that only changes **Scope**, needs the user to type the full secret again. What the store does with an empty value is not documented (§14.6).
- System variables (slug starting with `_`): changing **Scope** or **Scope Slug** fails with `System variables cannot change scope` / `System variables cannot change scope_slug`.
- The Edit dialog has no active setting and no description field (§1.4).

### Deactivate a variable

Not available in the Portal (§1.4). Say so, and that a Pivotly platform administrator has to make this change and this skill can't. Then explain only what the user asked about: once inactive, `get_env_variable` treats an env variable as not found (§10.2), but `env:<slug>` expressions don't check the active flag (§1.3), and deactivating a secret doesn't stop its release (§6.5). Offer no other route.

### Add an allowed secret

Link: `<portal_url>/variables?tab=allowed_secrets`. Steps: press **Add New Allowed Secret**, fill in **Create Allowed Secret**, press **Save**. Success: `Allowed secret created successfully!` Permission: `variable` / `create`.

| Field | Enter | Note (Portal check) |
| --- | --- | --- |
| **Consumer Type** | **Script**, **Workflow**, **App** or **Prompt** | `Consumer type is required` |
| **Consumer Slug** | the consumer's slug, exactly | `Consumer slug is required`. Not checked against existing items |
| **Variable Slug** | the secret's slug, exactly | `Variable slug is required`. Not checked against existing variables |

Leave **Approve**, **Reject** and **Revoke** alone: they are always disabled. After saving, check the new row's **Status** (the grid's exact wording for each status is not documented): approved means the consumer can receive the secret on its next run; pending means approval is required on this platform and there is no documented way to approve it from the Portal (§6.6).

### Change an allowed secret

Link: `<portal_url>/variables?tab=allowed_secrets`. Steps: find the row, open **⋮ → Edit**, change **Consumer Type**, **Consumer Slug** or **Variable Slug** in **Edit Allowed Secret**, press **Save**. Success: `Allowed secret saved successfully!` Permission: `variable` / `create`. Same field checks as add. The status can't be changed here (§1.4).

### Revoke, reject or remove an allowed secret

Not available in the Portal; there is no delete (§1.4). Say so, and that a Pivotly platform administrator has to revoke or reject it and this skill can't. Add that deactivating the secret's variable doesn't stop release (§6.5). If the secret may have leaked, tell the user to also rotate it at its source, then put the new value in through **Edit Variable** (the Portal can do that part; draft it as "Edit a variable", with the secret warning). Offer no other route.

## Messages the user can meet (§1.4, §10.3, §10.5)

**How the Portal shows a refused save:** the server's detail or message; without one, `Request failed with status code <N>`. A failed variable save shows its message twice (dialog and form). A form check failure shows `Please fix the form errors before submitting`.

| Message | Meaning | What to tell the user |
| --- | --- | --- |
| `Request failed with status code 403` | Missing permission (§3.3, §4.3) | They need the permission listed for that action, from a platform-scope role |
| `duplicate key value violates unique constraint "…"` | Variables: same slug, scope and scope slug already exist. Allowed secrets: the same consumer type, consumer slug and variable slug already exist (§6.3, §6.4) | Edit the existing one instead, or pick another slug |
| `Failed to save secret to vault - Request failed with status code <N>` | The secret store refused a new secret; the status is the store's, not the user's permission (§14.4) | Report it to the platform's administrators; not a Portal input problem |
| `Failed to save secret to vault - Secret Vault API URL is not configured` | This deployment has no secret store (§10.3) | Secrets can't be created on this deployment until it is configured |
| `Failed to save secret to vault` or `Failed to save secret to vault - <reason>` | The secret store write failed (§10.3) | Try again later; report it if it persists |
| `Missing required field: value (for env variable insert)` | An env variable was saved without a value (§6.3) | Enter a value |
| `System variables cannot change slug` / `scope` / `scope_slug` | System variable (§6.3) | Keep those fields as they were |
| `Invalid env variable state: value required and vault_alias must be null` / `Invalid secret variable state: vault_alias required and value must be null` | The edit would break the type's rule (§6.3) | Not documented how a Portal edit reaches this; report the message as shown |
| `Internal server error` | The save couldn't be carried out (§11) | Try again later |
| `Failed to save variable. Please try again.` / `An error occurred while submitting the form.` / `Failed to save allowed secret. Please try again.` | The Portal's fallbacks when the server gave no message | Try again; report it if it persists |
| `Error fetching variables` / `Error fetching allowed secrets` | The tab couldn't load (§1.4) | Check sign-in and the `variable` / `list` permission |

## Draft format

Send everything in **one complete message**, in this order:

1. **Summary**: one or two plain sentences on what will be created or changed.
2. **Link line**: `Open: <portal_url>/variables?tab=…` with the real address, then "or **System → Admin → Variables**" (and **Allowed Secrets** tab when needed).
3. **One table per dialog**: `Field | Enter | Note`, exact field labels in bold, the drafted values, and the Portal's own check message or warning on the row it applies to.
4. **Numbered steps** for the clicks, buttons named exactly and in bold.
5. **Expect**: the success message, the failure messages that matter for this draft (duplicate, secret store, 403).
6. **Permission needed** for each action.
7. **Closing line**, as written (P2): "Can't make this change yourself? Ask me for a PDF to send to someone who can." "Not available" answers are not drafts and get no closing line.

Formatting rules for the draft:
- Backticks only for literal values the user types or sees verbatim (a slug, a scope slug, a message). Inline code renders red in some clients, so never use it for emphasis or labels; field labels and buttons are **bold**.
- No `- [ ]` checklists.
- The secret's **Value** row says "Type the secret yourself in the Portal." Never a placeholder that looks like a value.
- Several actions (a secret and its allowed secret) go in one message, as separate parts in the order they must be done.

Example (secret for a script, plus its allowed secret; values are illustrative):

> **Summary:** a secret `crm-api-key` for the sales-hub app, and an allowed secret so the script `daily-sales-sync` can read it.
>
> **Open:** `<portal_url>/variables?tab=variables` (or **System → Admin → Variables**)
>
> **Part 1: the secret.** Press **Add New Variable**.
>
> | Field | Enter | Note |
> | --- | --- | --- |
> | **Slug** | `crm-api-key` | No underscores or spaces |
> | **Type** | **Secret** | |
> | **Value** | Type the secret yourself in the Portal. | It goes to the secret store; the grid shows `******` |
> | **Scope** | **App** | |
> | **Scope Slug** | `sales-hub` | `Scope Slug is required` unless Global |
>
> Press **Save Variable**. Expect `Created successfully!`
>
> **Part 2: the allowed secret.** Open the **Allowed Secrets** tab, press **Add New Allowed Secret**, fill in **Consumer Type** **Script**, **Consumer Slug** `daily-sales-sync`, **Variable Slug** `crm-api-key`, press **Save**. Expect `Allowed secret created successfully!`, then check the new row's **Status** is approved.
>
> **If it fails:** `Request failed with status code 403` means a missing permission (`variable` / `create`); a duplicate-key message means it already exists.
>
> Can't make this change yourself? Ask me for a PDF to send to someone who can.

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

- **When** (P1): only when the user asks ("share this", "make it a PDF", "send this to my admin"). When the user reports the Portal refused a step, answer it, then offer the PDF in one line, once. Never check the user's permissions first.
- **Same values** (P3): the spec is built from the draft in the conversation. Asked before there is a draft → the draft and the PDF in one reply.
- **Requester** (P4): what the user said; otherwise the PDF keeps an empty **Requested by** field. Never ask just for the PDF.
- **The skill's rules still apply** (P6): every item of "What the Portal can't do" goes in **Not in the Portal**, never as a step; no secret value (P5); no API routes; no invented host.
- **Where, fallbacks, one script** (P7–P9): in `references/share-as-pdf.md`. The script and that file are the same in `manage-roles-permissions` and `manage-data-access-control`.

What fills the spec here:

| Spec part | From this skill |
| --- | --- |
| `area` | "Variables & secrets" |
| `ref` | The variable's slug; for a draft of allowed secrets only, the Variable Slug |
| `title`, `subtitle` | The change in a few words, e.g. "Store the CRM API key and let daily-sales-sync use it"; facts: the slug, the type, the scope and scope slug, the allowed secrets |
| `who_can` | "Someone who can create variables in the Portal", or "edit variables" for an edit |
| At a glance | Intro: the draft's summary; for a secret, add that its value is in the secret store only and nobody can read it back in the Portal (§1.1). Table **Record** · **Details**, one row per variable or allowed secret |
| You'll need | The draft's permission line: `variable` / `create` or `variable` / `change` for a variable, `variable` / `create` for an allowed secret, from a platform-scope role or given directly; the Portal shows the buttons even without them (§1.4, §3.3) |
| Not in the Portal | The rows of "What the Portal can't do" the request touches: deactivate or delete a variable; approve, reject, revoke or remove an allowed secret; approve a `pending` allowed secret (§1.4, §6.6) |
| Steps | One per draft part, in order. `link` `/variables?tab=variables` or `/variables?tab=allowed_secrets`; `menu` "**System → Admin → Variables**", plus "then the **Allowed Secrets** tab" for allowed secrets.<br>`fields` from the dialog table: Slug, Scope Slug, Consumer Slug and Variable Slug `code`; Type, Scope and Consumer Type `choice`; an env **Value** as drafted; a secret's **Value** as `{"field": "Value", "enter_style": "secret"}`. Each field's Portal check message as its `note`; "not checked against existing items" as a `warning` on Consumer Slug and Variable Slug (§6.4).<br>`expect` the success message. `watch_out`: the store is written before the record is saved (§10.3); for an edited secret, the full value is typed again on every save (§1.4); **Approve**, **Reject** and **Revoke** are always disabled; check the new row's **Status** |
| If something fails | The rows of "Messages the user can meet" the draft's actions can meet: always `Request failed with status code 403` and the duplicate-key message; for a secret, the `Failed to save secret to vault…` rows; for an env variable, `Missing required field: value (for env variable insert)`; for a system variable, `System variables cannot change …`; and `Please fix the form errors before submitting` |
| `changes_example` | "a different scope slug" |

## Troubleshooting: "my script can't read it"

Walk through these in order, as numbered questions:

1. Is it a secret or an env value? Secrets are read with `get_secret` / `get_privileged_secret`; env values with `get_env_variable`. `get_env_variable` never returns a secret (§10.2).
2. Env value: is the variable `env`, active, and spelled exactly as the script spells it? Is the slug at most 100 characters? Is the same slug used in another scope (the value read is then not defined)?
3. Secret: is there an allowed secret whose **Consumer Type** matches (a script run is `script`), whose **Consumer Slug** is exactly the running item's slug, and whose **Variable Slug** is exactly the secret's slug (§6.5)? Typos are not caught on save.
4. Is its **Status** `approved`? `pending` means approval is required on this platform (§6.6); `rejected` or `revoked` releases nothing.
5. Was the run still in progress when it asked (§6.5)?
6. Was the secret recently edited in the Portal without retyping its value? Each save of the Edit dialog sends **Value** to the secret store, empty included (§1.4).

Fixing the script's code belongs to the **write-script** skill.

## User phrasing → response

| User says | Do |
| --- | --- |
| add an environment variable / set a config value | Help pick slug and scope → draft "Create an environment variable" |
| store an API key / password as a secret | Draft "Create a secret"; Value row: user types it |
| let script X use secret Y / allow workflow X to use secret Y | Draft "Add an allowed secret" (offer "Create a secret" first if it doesn't exist) |
| change a secret's value / rotate the key | Draft "Edit a variable" with the secret warning |
| revoke a secret's access / remove access | Explain: not available in the Portal; a Pivotly platform administrator has to do it, this skill can't; deactivation doesn't stop release; if it may have leaked, rotate it and draft "Edit a variable" for the new value |
| deactivate / delete a variable | Explain: not available in the Portal (no delete exists); a Pivotly platform administrator has to deactivate it, this skill can't |
| where do I set variables in the Portal | Link + navigation path |
| share this / make it a PDF / send this to my admin / I can't create variables myself | "Share as PDF"; with no draft yet, the draft and the PDF in one reply (P1, P3) |
| the Portal says `Request failed with status code 403` | Explain it from "Messages the user can meet", then one line offering the PDF, once (P1) |
| what's the difference between env and secret | Explain from "What they are" |
| why can't my script read the secret | "Troubleshooting" |
| approve a pending secret | Explain: no documented way; the Portal's buttons are disabled; a Pivotly platform administrator has to do it, this skill can't |
| allowed packages | One line: a different feature this skill doesn't cover |
| write the Python to read it | One line: the write-script skill |

## Not documented (say so; never guess)

- What the secret store does with an empty or omitted secret value (§14.6).
- How a `pending` allowed secret gets approved (§6.6).
- What to enter as **Scope Slug** for the tenant and job scopes (slug, name or id).
- What the Portal sends when an env variable's **Value** is left empty.
- How the Allowed Secrets grid words each status.
- The full shape of `pivotly_server_info`'s result beyond `portal_url`.
