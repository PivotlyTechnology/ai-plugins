---
name: admin-variables-secrets
description: Explain Pivotly variables (env values and secrets, their scopes, system variables) and allowed secrets (grants that say which script, workflow, app or prompt may receive a secret), and draft step-by-step Pivotly Portal instructions to create or edit a variable or an allowed secret, which can also become a fillable PDF request for someone with Portal access. It never changes anything itself and never handles a secret's value. Use it whenever someone asks where to keep an API key, password or setting that scripts and workflows read, or why a run can't read one, even without naming Pivotly, e.g. store our CRM API key, let my script use that secret, add an environment variable, change the scope of a variable, Secret is not allowed to be used, why is my grant pending, I can't create variables myself so make it a PDF for my admin.
category: core
---

```skill
category: core
```

# Pivotly variables and allowed secrets

This skill does three things:

1. **Explains** variables, secrets, scopes, system variables and allowed secrets.
2. **Drafts Portal instructions** to create or edit a variable, and to add or edit an allowed secret. The user, or someone they send the draft to, does the steps in the Portal.
3. **Explains the messages** people meet in the Portal and in script and workflow runs.

No Pivotly tool reads or changes variables or allowed secrets. Claude can't list them, look up a value, or save anything.

`§` numbers cite an internal reference that isn't shipped with this skill: don't point the user to it. `P` numbers are this skill's own rules.

## Rules

- **Never claim a change was made.** Say "here are the steps", never "I created it". The same goes for checks: Claude can't see whether a variable, a grant or a permission exists.
- **Confirm before the user saves.** Every draft asks the user to check the drafted values before pressing **Save Variable** or **Save**. There is no delete, so a wrong record stays.
- **Secret values (P5).** Never ask for a secret's value, repeat it or store it: not in the chat, a file, the PDF, its spec or the Markdown. If the user pastes one, leave it out, say so, and go on. The user types it in the Portal.
- **Type a secret's value again, always (P10).** Every draft that creates or edits a secret says to type its full value in **Value** before **Save Variable**, even when only the scope changes. Say what is at stake: without the full value the save can fail, or replace the working secret, and nobody can read the old value back to check.
- **No API routes and no invented host (P6).** Answers hold Portal screens and menu paths only. A screen link starts with the `portal_url` that `pivotly_server_info` reports. No `portal_url`, or no such tool in this client: give the menu path alone.
- **Don't check permissions first (P1).** Draft, and name the permission in the draft. Don't ask whether the user has it.
- **What the Portal can't do is never a step (P6).** See "What the Portal can't do".
- **Say what isn't known.** See "Not documented". Don't fill a gap with a guess.

## Mental model

**A variable** is a named value kept by the platform (§1.1). Its name is its **slug**.

| Type | What is stored | Who can read the value |
|---|---|---|
| `env` (Portal: **Env**) | The value itself, as text | Anyone allowed to list or read variables, in clear |
| `secret` (Portal: **Secret**) | Only the name. The value goes to the platform's secret store | Nobody can read it back. The platform releases it to a running script or workflow that is allowed to use it |

So an API key, a password or a token is a **Secret**, never an **Env**. If the user asks to keep one as Env, say why not and draft a Secret.

**Scope** is `global`, `tenant`, `app`, `job` or `prompt`. Every scope but `global` also has a **scope slug**: which tenant, app, job or prompt it is for.

- **Scope is mostly a label, not a lock.** Anyone allowed to list variables sees them all. A script reads an env value of any scope. A secret's scope plays no part in its release.
- **One real effect:** a workflow's `${env:<name>}` finds only a variable whose scope is `global`.
- The scope slug isn't checked against existing tenants, apps, jobs or prompts.
- There is one variable per combination of slug, scope and scope slug (§6.1). The same slug can exist in several scopes, but advise against it. A script that reads the slug gets one of them, and which one isn't documented. For secrets it is worse: the secret store names an entry by the slug alone (§6.2).

**A system variable** has the origin `system`, or is locked, or has a slug that starts with `_` (§6.3). Its slug, scope and scope slug can't change. Its value can.

**An allowed secret** is a grant: this consumer may receive this secret (§1.2). The consumer is a script, workflow, app or prompt, named by its type and slug. Only a grant with the status `approved` counts (§6.4).

| Status | How a grant gets it |
|---|---|
| `approved` | A new grant, when the platform setting `require_secret_approval` is off or not set |
| `pending` | A new grant, when `require_secret_approval` is on. It doesn't release the secret yet |
| `rejected`, `revoked` | Set later, outside the Portal |

### What a run needs (§1.3, §6.5)

**The identity a run acts as** is its Run As service account when it has one, otherwise the person or account that started it.

| To read | All of these must be true |
|---|---|
| An env value, in a script | The variable is active. The run's identity holds `variable.view` |
| An env value, in a workflow (`${env:<name>}`) | The variable is active and its scope is `global`. The run's identity holds `variable.view` |
| A secret, in a script or a workflow (`${secret:<name>}`) | There is an `approved` grant for exactly that consumer type, consumer slug and secret slug. The run's identity holds `secret.view` |
| A secret, in a workflow's webhook, RabbitMQ or Redis trigger | Only the `approved` grant for the workflow. No run exists yet |
| An env value, in a process expression or a data view definition | Nothing is refused. Scope and active state don't matter. An unknown name gives null in an expression and an empty text in a data view's SQL. That SQL reads the value when the view is published, so a changed value needs a new publish |

- `secret.view` and `variable.view` are different permissions. The grant alone isn't enough, and it doesn't give `secret.view`.
- A script job needs a `script` grant, and a workflow run needs a `workflow` grant. A grant for an `app` or a `prompt` can be saved, but whether one is ever given a secret through it isn't documented. Say so when drafting one.
- A changed grant applies the next time a run asks, also in runs already started. A value a run already received isn't taken back.

## Permissions (§3.3)

| To do in the Portal | Permission |
|---|---|
| See the **Variables** or **Allowed Secrets** list | `variable.list` |
| Create or edit a variable | `variable.create` or `variable.edit`. Either one is enough, for both |
| Add or edit an allowed secret | `variable.create`, for both. `variable.edit` isn't enough |

- **They come from platform roles only**: a role assigned to the user, a role assigned to a group the user belongs to, or a role included in one of those. App roles, tenant roles and permission rules attached directly to a user or a group don't count. Assignments, memberships and inclusions count only inside their validity dates.
- **When rules conflict**, the most specific wins (`variable.view`, then `variable.*`, then `*.view`, then `*.*`). At the same rank, Deny wins. Allow on `variable.edit` also allows `variable.view`, and Deny on `variable.view` also blocks `variable.edit`. No other verb implies `variable.list`.
- The screen opens for any signed-in user, so an open screen proves nothing. A missing permission shows as a message when the list loads or on save.

## The Portal screen (§1.4)

Menu: **Platform → Settings → Variables**. Second way in: **Platform → Settings → Maintenance tools**, section **General Settings**, button **Open General Settings**.

| Tab | Screen path | Actions | Columns |
|---|---|---|---|
| **Variables** (opens first) | `/variables?tab=variables` | **Add New Variable**; **Edit** in a row's menu | ID, Slug, Type, Value, Scope, Created At, Modified At |
| **Allowed Secrets** | `/variables?tab=allowed_secrets` | **Add New Allowed Secret**; **Edit** in a row's menu | ID, Consumer Type, Consumer Slug, Variable Slug, Status, Created At, Modified At |

The third tab, **Allowed Packages**, isn't covered here. **Value** shows `******` for a secret and for an empty env value. The Variables list doesn't show the scope slug, the description, or whether a variable is active, locked or a system one.

### Variable dialog: **Create New Variable** / **Edit Variable**

| Field | Enter | Check in the dialog | Notes |
|---|---|---|---|
| **Slug** | The name scripts and workflows use | `Slug is required`, `Slug cannot contain underscores`, `Slug cannot contain spaces` | Use hyphens. Over 100 characters, it can be saved but not read. Read-only when editing a secret |
| **Type** | **Env** or **Secret** | `Type is required` | Read-only when editing a secret |
| **Value** | Env: the value. Secret: its full value, typed by the user | None. An empty value is accepted | A plain text field, for secrets too: what is typed is visible. Starts empty for a secret |
| **Scope** | **Global**, **Tenant**, **App**, **Job** or **Prompt** | `Scope is required` | **Global** clears Scope Slug |
| **Scope Slug** | The slug of that tenant, app, job or prompt | `Scope Slug is required`, unless Global | Read-only when Global. Not checked against existing items |

Buttons: **Cancel**, **Save Variable**. Success: `Created successfully!` or `Saved successfully!`. On a failure the dialog stays open.

### Allowed secret dialog: **Create Allowed Secret** / **Edit Allowed Secret**

| Field | Enter | Check in the dialog | Notes |
|---|---|---|---|
| **Consumer Type** | **Script**, **Workflow**, **App** or **Prompt** | `Consumer type is required` | Must be what actually runs |
| **Consumer Slug** | The consumer's exact slug | `Consumer slug is required` | Free text, not checked against existing items |
| **Variable Slug** | The secret's exact slug | `Variable slug is required` | Free text, not checked against existing items |

Buttons: **Approve**, **Reject** and **Revoke** (always disabled), **Cancel**, **Save**. Success: `Allowed secret created successfully!` or `Allowed secret saved successfully!`. A typo shows up only when a run asks for the secret.

## Drafting a change

1. **Work out the change.** Which records: a variable, an allowed secret, or both. A secret for a script or workflow usually needs both, the variable first.
2. **Fill the gaps.** Ask in one message, only for what the user hasn't said and you can't derive: the slug, Env or Secret, the scope and scope slug, an env value, the consumer's type and slug. Suggest a value where one is obvious (a hyphenated slug, **Global**). Never ask for a secret's value.
3. **Check it against "What the Portal can't do".** Nothing left to do in the Portal: answer from that section, without a draft. Some of it left: draft the rest, and list what can't be done under **Not in the Portal**.
4. **Get the link.** Call `pivotly_server_info` once and take `portal_url`.
5. **Write the draft** in the format below.

### Per change

| Change | What the draft must say |
|---|---|
| Create an env variable | Anyone allowed to list or read variables can read its value. For a workflow's `${env:<name>}`, the scope must be **Global** |
| Create a secret | Type the full value in **Value** (P10). The store is written before the record is saved, so after a failed save the store may already hold the new value |
| Edit an env variable | Find the row by its slug, open its menu, press **Edit**. Give only the fields that change, and say to leave the rest. A new slug isn't carried over to scripts, workflows or anything else that uses the old one |
| Edit a secret (new value or new scope) | **Slug** and **Type** are read-only. Type the full value again, even for a scope change (P10) |
| Turn an env variable into a secret | Choose **Secret**, then type the full value (P10). Choosing it makes **Slug** and **Type** read-only: **Cancel** is the way back. Whether the store accepts this isn't documented, so the save can fail. If it does, create a new secret with a new slug. A saved secret can't be turned back into an Env in the Portal |
| Edit a system variable | Only the value. A slug that contains an underscore can't be saved from the dialog at all |
| Add an allowed secret | The secret's slug must match exactly. Check the new row's **Status**: `pending` doesn't release the secret yet. The run's identity also needs `secret.view` |
| Edit an allowed secret | It moves the grant: the old consumer, or the old secret, is no longer covered. The status stays as it was |

### Draft format

Send the draft in the chat, in this order:

1. **One sentence**: what the change does.
2. **You'll need**: the permission, where it comes from (a platform role), and `variable.list` to see the list.
3. **Numbered steps**, one per record. Each has the screen link and the menu path, the button to press, a **Field | Enter | Note** table, the button that saves, and the success message to expect. Bold Portal labels. Put slugs in code.
4. **Watch out**: the points from "Per change" that apply.
5. **Not in the Portal**: only when part of the request can't be done there.
6. **Check before you save**: ask the user to confirm the drafted values, naming the ones you assumed.
7. **The closing line**, exactly as written (P2):

Can't make this change yourself? Ask me for a PDF to send to someone who can.

Every draft ends with that line. Explanations, message answers and "not available" answers are not drafts and don't get it.

### Example draft

For "store our CRM API key so the daily-sales-sync script can use it":

> This stores the CRM API key as a secret and lets the script `daily-sales-sync` receive it.
>
> **You'll need** `variable.create`, from a platform role, and `variable.list` to see the lists. The screen opens even without them.
>
> **1. Create the secret**
> Open `<portal_url>/variables?tab=variables` (menu: **Platform → Settings → Variables**). Press **Add New Variable** and fill in:
>
> | Field | Enter | Note |
> |---|---|---|
> | **Slug** | `crm-api-key` | No underscores or spaces |
> | **Type** | **Secret** | |
> | **Value** | Type the full key yourself | Don't send it to me. It is visible while you type |
> | **Scope** | **Global** | Scope Slug stays empty |
>
> Press **Save Variable**. Expect "Created successfully!".
>
> **2. Allow the script to use it**
> Open `<portal_url>/variables?tab=allowed_secrets` (menu: **Platform → Settings → Variables**, then the **Allowed Secrets** tab). Press **Add New Allowed Secret** and fill in:
>
> | Field | Enter | Note |
> |---|---|---|
> | **Consumer Type** | **Script** | |
> | **Consumer Slug** | `daily-sales-sync` | Not checked against existing items: copy it exactly |
> | **Variable Slug** | `crm-api-key` | Must match step 1 exactly |
>
> Press **Save**. Expect "Allowed secret created successfully!".
>
> **Watch out**
> - Type the full key in **Value** before saving, now and on every later edit. Without it the save can fail, or replace the working secret, and nobody can read the old value back to check.
> - The secret store is written before the variable is saved. If step 1 fails, the store may already hold the key.
> - Look at the new row's **Status** in step 2. `approved` is ready. `pending` still needs approval, which the Portal can't give: **Approve**, **Reject** and **Revoke** are always disabled.
> - When the script runs, its Run As service account, or whoever starts it, also needs `secret.view`.
>
> **Check before you save:** is `crm-api-key` the name you want, and is `daily-sales-sync` the script's exact slug? I assumed the scope **Global**.
>
> Can't make this change yourself? Ask me for a PDF to send to someone who can.

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

That file is the whole procedure: when to make the PDF, where it goes, its name, and the Markdown fallback (P1, P7, P8, P9). Every value comes from the draft in the conversation, unchanged. No draft yet: send the draft and the PDF in the same reply (P3). Never ask for the requester's name just for the PDF (P4). This table says what fills each part for this skill:

| Spec part | From |
|---|---|
| `area` | "Variables & secrets" |
| `ref` | The variable's slug. For a draft of allowed secrets only, the Variable Slug |
| `title`, `subtitle` | The change in a few words, e.g. "Store the CRM API key and let daily-sales-sync use it". Facts: the slug, the type, the scope and scope slug, the allowed secrets |
| `who_can` | "Someone who can create variables in the Portal", or "Someone who can edit variables in the Portal" for an edit of a variable |
| `glance` | Intro: the draft's summary. For a secret, add that its value is in the secret store only and nobody can read it back in the Portal. Table **Record** · **Details**, one row per variable or allowed secret |
| `needs` | The draft's permission line: `variable.create` or `variable.edit` for a variable, `variable.create` for an allowed secret, and `variable.list` to see the lists, from a platform role (assigned to the user or to a group the user belongs to, or included in such a role). The Portal opens the screen even without them |
| `not_in_portal` | The rows of "What the Portal can't do" that the request touches, except a delete. A delete isn't available anywhere: the draft says so, and it never goes here (P6) |
| `steps` | One per draft step, in order. See below |
| `fails` | The messages the draft's steps can meet. See below |
| `changes_example` | "a different scope slug" |

**Each step**

- `link`: `/variables?tab=variables` or `/variables?tab=allowed_secrets`. `menu`: "**Platform → Settings → Variables**", plus "then the **Allowed Secrets** tab" for an allowed secret.
- `fields`, from the dialog table:
  - Slug, Scope Slug, Consumer Slug and Variable Slug: `code`. Type, Scope and Consumer Type: `choice`.
  - An env **Value**: as drafted. A secret's **Value**: `{"field": "Value", "enter_style": "secret"}`, with no `enter` (P5). Its `note` says to type the full value (P10).
  - `note`: the field's check message in the Portal. `warning` on Consumer Slug and Variable Slug: "Not checked against existing items".
- `expect`: the success message.
- `watch_out`, for a secret: the store is written before the record is saved, and the full value is typed again on every save. For an allowed secret: **Approve**, **Reject** and **Revoke** are always disabled, and the new row's **Status** has to be checked.
- `small_print`, for an allowed secret: the draft's line about `secret.view`.

**`fails`**, from "Messages the user can meet"

- Always: the missing-permission message (`You do not have the variable.create, variable.edit permissions.` for a variable, `You do not have the variable.create permission.` for an allowed secret), the duplicate-key message, and `Please fix the form errors before submitting`.
- For a secret: the `Failed to save secret to vault` rows.
- For an env variable: `Missing required field: value (for env variable insert)`.
- For a system variable: `Slug cannot contain underscores` when its slug contains one, otherwise the `System variables cannot change …` message that fits.

## What the Portal can't do

Say plainly that the Portal can't do it, then what is possible. "Outside the Portal" means through the Pivotly API: name a platform administrator as the person to ask, and don't write the route.

| Asked for | Answer |
|---|---|
| Delete a variable or an allowed secret | Not available anywhere, in the Portal or the API. An env variable can be deactivated, and a grant can be revoked, both outside the Portal |
| Deactivate a variable, or turn it back on | Outside the Portal. Scripts and workflows can't read an inactive env variable, but process expressions and data views still do. Deactivating a secret doesn't stop its release: revoke the grant instead |
| Set a variable's description or lock | Outside the Portal. Only a variable whose origin is `system` and whose slug starts with `_` can be locked |
| Create or edit a variable whose slug contains an underscore | Outside the Portal. That includes every system variable whose slug starts with `_` |
| Change a secret's slug or type | Outside the Portal. In the Portal, the way round is a new secret with the new slug and its full value, plus a new allowed secret for each consumer. The old ones stay |
| Reject or revoke an allowed secret | Outside the Portal. It applies the next time a run asks. A value already received isn't taken back |
| Approve a `pending` allowed secret | Neither the Portal nor the API does it while `require_secret_approval` is on. How an organization approves one isn't documented: ask a platform administrator |
| See a secret's value | Not possible. Get it from where it was issued, or save a new one |
| See who created or changed a record | The Portal doesn't show it, and records saved in the Portal don't name the user |

## Messages the user can meet

Explain the message, then say what to do. When the Portal refused a step, add one line offering the PDF, once per conversation (P1).

### In the Portal

| The Portal shows | It means | Do |
|---|---|---|
| `Please fix the form errors before submitting` | A field failed its check. Nothing was sent | Fix the field that shows a message, e.g. `Slug cannot contain underscores` |
| `You do not have the variable.list permission.` | The list can't be shown | Ask for `variable.list` in a platform role |
| `You do not have the variable.create, variable.edit permissions.` | The user can't save variables. The message names both, but either one is enough | Ask for one of them in a platform role, or have someone else do it |
| `You do not have the variable.create permission.` | The user can't save allowed secrets. `variable.edit` isn't enough here | Ask for `variable.create` in a platform role, or have someone else do it |
| Starts with `duplicate key value violates unique constraint` | That slug, scope and scope slug are taken, or a grant for that consumer and secret exists already | Edit the existing row instead, or choose another slug. For a secret, the store may already hold the typed value: save the right value on the existing row |
| `Failed to save secret to vault` | The secret store refused a change to a secret, or couldn't be reached | First ask whether the full value was typed in **Value** before saving (P10). If not, edit again and type it. If it was, ask a platform administrator |
| `Failed to save secret to vault - <reason>` | The store refused a new secret, or couldn't be reached. A 401 or 403 in the reason is the store's, not about the user's sign-in or permissions | Give the reason to a platform administrator |
| `Failed to save secret to vault - Secret Vault API URL is not configured` | This platform has no secret store set up | Ask a platform administrator |
| `Missing required field: value (for env variable insert)` | A new env variable was sent without a value | Type a value in **Value** and save again |
| `Invalid env variable state: value required and vault_alias must be null` | The edit would leave an env variable without a value | Type a value in **Value** and save again |
| `System variables cannot change slug`, `System variables cannot change scope`, `System variables cannot change scope_slug` | It is a system variable, and that field is fixed | Put the old value of that field back. Change only the value |
| Starts with `new row for relation` and says `violates check constraint` | Usually the scope and the scope slug don't fit each other | **Global** has no scope slug. Every other scope needs one |
| `invalid input syntax for type boolean: "<value>"`, on a new allowed secret | The platform setting `require_secret_approval` isn't true or false | Ask a platform administrator to fix the setting |
| `Failed to save variable. Please try again.`, `Failed to save allowed secret. Please try again.` | The save failed and no message came back | Check the list for the record first, then try again |
| `Error fetching variables`, `Error fetching allowed secrets`, `Failed to fetch allowed secrets`, `Internal server error` | The list couldn't be read | Reload. If it stays, ask a platform administrator |
| `No variables found`, `No settings found` | The list is empty | Nothing is wrong |
| `Token validation failed`, `Missing bearer token` | The sign-in has expired or wasn't sent | Sign in to the Portal again |
| `Authenticated user was not found in IAM` | The sign-in is valid, but the platform has no such user | Ask a platform administrator to add the user |
| Starts with `Failed to check authorization via` or `Failed to fetch user by` | The platform couldn't check the user, during an outage for example. It isn't a missing permission | Try again later |

After any failed save of a **secret**, the store may already hold the new value. Save the right value again.

### In a script or workflow run

How a run reports a refusal isn't documented, so the text can be wrapped in another message.

| The message | It means | Do |
|---|---|---|
| `Secret is not allowed to be used` | No `approved` grant for exactly that consumer type, consumer slug and secret slug | Look in **Allowed Secrets** for the row and its **Status**. No row: draft one. `pending`: it needs approval. A typo: draft an edit |
| `The run's identity does not have secret:view` | The grant is fine. The run's identity lacks `secret.view` | Give `secret.view` to the Run As service account, or to whoever starts the run |
| `Secret not found` | The grant is fine, but the store holds nothing under that name | Check that the secret exists with exactly that slug. If it was renamed outside the Portal, its value may still be under the old name |
| `The run's identity does not have variable:view` | The run's identity lacks `variable.view` | Give it `variable.view`, in a platform role |
| `Variable with slug '<slug>' not found` | A script asked for a slug that no active env variable has. A secret's slug gives the same message | Check the spelling, the type and whether it is active |
| `Variable "<slug>" not found` | A workflow's `${env:<name>}` found no active variable with the scope `global` | Check the spelling, and that the scope is **Global** |
| `Variable "<slug>" is a secret; use ${secret:<slug>}` | The workflow asked for a secret as an env value | Use `${secret:<slug>}`, and add an allowed secret for the workflow |
| `The run has no acting identity` | The run has no identity to check | Set a Run As service account, or have a known user start it |
| `Variable access is only permitted for active jobs`, `Variable access is only permitted for running workflow runs` | The value was asked for when the run wasn't running | Run it again |

The colon form (`secret:view`, `variable:view`) is the same permission as `secret.view` and `variable.view`.

## Questions about the API

The API lists and saves the same records. Explain how it behaves in words. Don't write a route, a request or a host, and don't offer to call it. For the exact calls, send the user to whoever runs their Pivotly integrations.

- **More than the Portal:** it can deactivate a variable, set its description or lock, rename a secret, and set a grant to `rejected` or `revoked`. It has no delete, returns no secret's value, and can't approve a grant while `require_secret_approval` is on.
- **Create or update:** a save that names an existing record is an update, otherwise it creates. An empty or unknown lookup key fails, it doesn't create. An update changes only the fields sent, and the last save wins.
- **Secrets:** to change a value, name the record by its `id` and send the full value. To change anything else but the slug, leave out both `variable_type` and `value`: the store isn't touched then. A rename needs the type and the full value too, and leaves the old entry and the grants on the old slug as they were.
- **Names:** saves use snake_case (`variable_type`), lists use camelCase (`variableType`).
- **Lists:** the first page is `0`, with 25 rows by default and 100 at most. A sort or filter that can't be read is ignored, so all rows come back with no error.
- **"Created by"** is the `user_id` sent with the save, not the signed-in user. A grant can't be saved without one.

| The caller gets | It means |
|---|---|
| `500` with `Missing required field: …`, `No existing cfg_variable found for supplied lookup keys`, `No existing cfg_allowed_secret found for supplied lookup keys` or `Invalid secret variable state: …` | The request has to be fixed. It isn't an outage, so don't retry it unchanged |
| `500` that starts with `Status cannot be changed to approved` | `require_secret_approval` is on |
| `400` with an `error_code` that starts with `22` | A value of the wrong type, such as an unknown scope or an id that isn't a UUID |
| `409` with the `error_code` `23505`, `23514` or `23502` | `23505`: a duplicate. `23514`: a scope and scope slug, or a lock, that don't fit. `23502`: a null where none is allowed |
| `400` with `Schema validation error` | Several problems at once, listed in `details` |
| `500` that starts with `Failed to check authorization via` | An `x-tenant-id` that isn't a UUID, or an outage. Leave that header out |
| `429` with `{"error":"Too Many Requests"}` | Too many refused run tokens from one address. It clears by itself, after a minute by default |

For support, the `traceId` in the response's `meta` identifies the request.

## User phrasing → response

| The user says | Do |
|---|---|
| "store our API key", "where do I put this password" | Draft: create a **Secret**. Ask what will use it, and add the allowed secret |
| "add an environment variable", "set the mail region to eu-west-1" | Draft: create an **Env** variable, or edit it when it exists |
| "let my script use crm-api-key", "give the workflow access to the secret" | Draft: add an allowed secret, and mention `secret.view` |
| "rotate the key", "change the password we stored" | Draft: edit the secret and type the full new value (P10) |
| "move this secret to the sales app" | Draft: edit **Scope** and **Scope Slug**, with the full value typed again (P10). Say that the scope doesn't limit who receives it |
| "rename the variable" | Env: draft an edit, and say to update what still uses the old slug. Secret: "What the Portal can't do" |
| "what variables do we have", "what's the value of mail-region" | Claude can't read them. Point to the **Variables** tab |
| "what is the value of crm-api-key" (a secret) | Nobody can read it back. The list shows `******` |
| "can everyone see this", "does the app scope protect it" | Explain the two types, and that scope isn't a lock |
| "why can't my script read it" | "In a script or workflow run": the message first, then the conditions in "What a run needs" |
| "why is my grant pending", "approve it", "revoke it", "delete it", "turn it off" | "What the Portal can't do" |
| "share this", "make it a PDF", "send this to my admin", "I can't create variables myself" | Share as PDF. No draft yet: the draft too, in the same reply |
| "the Portal says `You do not have the variable.create, variable.edit permissions.`" or "`You do not have the variable.create permission.`" | Explain it from "Messages the user can meet", plus one line offering the PDF, once |
| "just create it for me" | Say that no tool can, then draft |

## Not documented

Say "that isn't documented" instead of guessing:

- what the secret store does with an empty or missing secret value, which is why a draft always asks for the full one (P10);
- whether the store accepts an env variable turned into a secret;
- which value a script gets when several active env variables share a slug;
- how an organization approves a `pending` grant;
- whether an app or a prompt is ever given a secret through a grant;
- how a script's code asks for a value, and how a script or a workflow step reports a refusal.
