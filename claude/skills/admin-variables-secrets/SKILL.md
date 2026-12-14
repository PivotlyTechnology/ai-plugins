---
name: admin-variables-secrets
description: Explain Pivotly variables (env values and secrets, their scopes, system variables) and allowed secrets (grants that let a script, workflow, app or prompt receive a secret at run time), and draft step-by-step Pivotly Portal instructions to create or edit a variable or to add or change an allowed secret. It drafts only and changes nothing, never puts a secret's value in a draft, and can turn a draft into a fillable PDF request for someone with Portal access. Use it whenever someone talks about Pivotly variables, environment values, secrets or allowed secrets, even without naming Pivotly, e.g. add an env variable for the report batch size, store the CRM API key as a secret, let daily-sales-sync use the crm-api-key secret, change the value of a variable, why can't my script get the secret, revoke that script's access, the Portal says Request failed with status code 403, make this a PDF for my admin.
category: core
---

```skill
category: core
```

# Pivotly variables and allowed secrets

Explains **variables** (named environment values and secrets) and **allowed secrets** (grants), and drafts the
Pivotly Portal steps that create or change them. The user carries the steps out; this skill changes nothing.

Built from the Pivotly variables reference doc (`doc_revision` 2026-10-30). That doc is internal and not shipped
with this skill: `§` numbers below are citations only. Rules marked `P1`…`P9` are this skill's own decided
policies, not platform facts.

## Safety rules (hard rules)

1. **Drafts only.** No tool here reads or writes variables or allowed secrets. Never say a variable or grant was
   created, changed or checked: the user does it in the Portal. Never ask for approval to "run" a draft, because
   nothing runs.
2. **A secret's value never appears** in a draft, a PDF spec, the PDF or the Markdown handoff, even when the user
   pasted it into the conversation (P5, P6). Don't repeat it back. The draft's **Value** row for a secret always
   says the person types it themselves. The same goes for tokens, passwords and keys.
3. **No API routes in drafts.** Drafts, specs, PDFs and Markdown handoffs use Portal screens, buttons and menu
   paths only (P6). Explanations use plain words and `§` citations; name a route only if the user asks how the API
   itself does something, and never inside a draft.
4. **No invented hosts.** Screen links come only from `pivotly_server_info`'s `portal_url` (P6). No `portal_url` →
   give the menu path only. Never guess a host.
5. **Don't check permissions first.** Draft whatever the user asks for. The draft's permission line says what the
   person needs; the Portal itself shows every button to everyone (§1.4, P1).
6. **What the Portal can't do is never a step.** Deactivating a variable, revoking or rejecting an allowed secret,
   and approving a `pending` one are not Portal actions: they go under **Not in the Portal**, never as numbered
   steps (P6). Deleting a variable or removing an allowed secret is not available anywhere: say so, and never put
   it in **Not in the Portal** either (§1.4, P6).
7. **Every draft ends with the closing line** (P2), as written in "Draft format". Explanations and "not available"
   answers don't.

There is no write call, so there is no review card or approval step. The only things with an effect outside the
chat are the PDF or Markdown file the user asked for, and installing a package, which needs the user's yes first
(see "Share as PDF").

## Mental model

- **Variable** (§1.1): a platform-wide named value, identified by its `slug`, with a type:
  - `env`: a plain value, stored on the record and shown **in clear** in the Portal grid and to anyone allowed to
    list variables;
  - `secret`: the value goes to the platform's secret store (the vault) and is never stored on the record or shown
    anywhere. The record keeps only a reference (`vault_alias`, equal to the slug). Nobody can read a secret back
    in the Portal; the grid shows `******`.
- **Scope** (§1.1): `global`, `tenant`, `app`, `job` or `prompt`, plus a scope slug naming that tenant, app, job or
  prompt (none for `global`). The scope is stored and counts for uniqueness, but it does **not** pick which value a
  run gets: reads and secret release go by slug alone.
- **Active**: variables are active by default. There is no delete; a variable is retired by deactivating it, which
  the Portal can't do (§1.1, §1.4).
- **System variables** (§1.1, §6.3): a slug starting with `_`, origin `system`, or locked. Their slug, scope and
  scope slug can't change.
- **Allowed secret** (a grant, §1.2): names a consumer (`consumer_type` `script`, `workflow`, `app` or `prompt`, and
  a `consumer_slug`) and a secret (`variable_slug`), with a `status`: `pending`, `approved`, `rejected` or
  `revoked`. Only an `approved` grant releases the secret. A new grant is `approved`, unless the platform setting
  `require_secret_approval` is on: then it starts `pending` (§6.6).
- **At run time** (§1.3, §6.5):
  - a script reads an env value with `get_env_variable("<slug>")`: the active `env` variable with that slug, in any
    scope;
  - parameter expressions written `env:<slug>` resolve to one `env` variable with that slug (active flag and scope
    not checked);
  - a script asks for a secret with `get_secret` / `get_privileged_secret`; the platform releases it only to a
    consumer holding an `approved` grant for that secret's slug. A script or workflow run must still be in
    progress.
- **No stages.** There is no draft or publish: a Portal save takes effect at once (§8, §9).

## Prerequisites

- **Portal link.** Before the first draft with a screen link, call `pivotly_server_info` once per conversation (a
  read, no inputs, no approval) and take `portal_url`. Links are `<portal_url>/variables?tab=variables` and
  `<portal_url>/variables?tab=allowed_secrets` (§1.4). Tool unavailable, or no `portal_url` → menu path only.
- **Signed in to the Portal.** The Portal sends no tenant or app context, so only the user's platform-scope roles and
  permissions given to them (or their groups) directly count (§1.4, §3.3).
- **Permissions** (object type `variable`, §3.3):

  | Portal action | Needs |
  |---|---|
  | See the **Variables** or **Allowed Secrets** tab | `variable` / `list` |
  | Create or edit a variable (env or secret) | `variable` / `create` **or** `variable` / `change` (either covers both) |
  | Add or change an allowed secret | `variable` / `create` |

  A role with `*` as object type or action matches; the platform administrator (`*` / `*`) passes every check.

## The Portal screen (§1.4)

- One screen, `<portal_url>/variables`. Side navigation: **System → Admin → Variables** (opens the **Variables**
  tab). Another way: **System → Maintenance Tools**, then **Open General Settings** in the **General Settings**
  section.
- Tabs: **Variables** (`?tab=variables`), **Allowed Secrets** (`?tab=allowed_secrets`), **Allowed Packages** (a
  different feature, not covered here).
- **Variables** grid: **ID**, **Slug**, **Type**, **Value** (an env value, or `******`), **Scope**, **Created At**,
  **Modified At**. Empty: `No variables found`.
- **Allowed Secrets** grid: **ID**, **Consumer Type**, **Consumer Slug**, **Variable Slug**, **Status**,
  **Created At**, **Modified At**. Empty: `No settings found`.

### What the Portal can do

| Action | How | Success message |
|---|---|---|
| Create an env variable | **Add New Variable** → **Create New Variable**: Slug, **Type** = Env, Value, Scope, Scope Slug → **Save Variable** | `Created successfully!` |
| Create a secret | Same, with **Type** = Secret. The Value goes to the secret store | `Created successfully!` |
| Edit a variable | Row menu **⋮ → Edit** → **Edit Variable**, change fields → **Save Variable**. For a secret, **Slug** and **Type** are disabled and **Value** starts empty | `Saved successfully!` |
| Add an allowed secret | **Allowed Secrets** tab, **Add New Allowed Secret** → **Create Allowed Secret**: Consumer Type, Consumer Slug, Variable Slug → **Save** | `Allowed secret created successfully!` |
| Change an allowed secret | Row menu **⋮ → Edit** → **Edit Allowed Secret**, change the consumer or variable slug → **Save** | `Allowed secret saved successfully!` |

### What the Portal can't do

| Request | Answer |
|---|---|
| Deactivate a variable | Not available in the Portal. It is done through the Pivotly API by someone with `variable` / `create` or `variable` / `change` (§1.4). Goes under **Not in the Portal** |
| Revoke or reject an allowed secret | Not available in the Portal (**Approve**, **Reject** and **Revoke** are always disabled). It is done through the Pivotly API by someone with `variable` / `create` (§1.4). Goes under **Not in the Portal** |
| Approve a `pending` allowed secret | Not available in the Portal, and how a pending grant gets approved is not documented (§6.6). Goes under **Not in the Portal** |
| Delete a variable | Not available anywhere: there is no delete (§1.4). Never in **Not in the Portal** |
| Remove an allowed secret | Not available anywhere: there is no delete (§1.4). Never in **Not in the Portal** |

### Variable dialog fields (§1.4, §6.2)

| Field | Required | Portal messages | Notes for the draft |
|---|---|---|---|
| **Slug** (hint `Unique identifier for the variable (e.g., my-variable)`) | Yes | `Slug is required`, `Slug cannot contain underscores`, `Slug cannot contain spaces` | Use hyphens. For a secret it is also the secret-store name, and it is disabled on edit |
| **Type** (Env, Secret) | Yes | `Type is required` | Disabled on edit for a secret |
| **Value** | No | None | Env: the value (fill it in; an env create without one fails). Secret: never in the draft, the person types it |
| **Scope** (Global, Tenant, App, Job, Prompt) | Yes | `Scope is required` | |
| **Scope Slug** | Yes, unless Scope is Global | `Scope Slug is required` | For Global it is disabled and reads `Not applicable for global scope` |

### Allowed-secret dialog fields (§1.4, §6.4)

| Field | Required | Portal message | Notes for the draft |
|---|---|---|---|
| **Consumer Type** (Script, Workflow, App, Prompt) | Yes | `Consumer type is required` | |
| **Consumer Slug** | Yes | `Consumer slug is required` | Not checked against existing items: a typo saves fine and grants nothing |
| **Variable Slug** | Yes | `Variable slug is required` | The secret's slug. Not checked against existing variables |

## Rules worth knowing

| Rule | Source |
|---|---|
| A slug is unique per scope and scope slug (per scope for `global`). The same slug can exist in several scopes | §6.3 |
| Reading an env value by slug ignores the scope: with the same slug active in several scopes, which value a script gets is not defined. Keep env slugs unique across scopes | §10.2, §14.1 |
| Secret release reads the store by slug and ignores the variable record: deactivating a secret does not stop release. Only a `revoked` or `rejected` grant stops it | §6.5 |
| One grant per consumer type, consumer slug and variable slug | §6.4 |
| Grants only matter for secrets: env values need no grant | §1.3, §6.5 |
| Editing a secret: **Value** starts empty, and whatever it holds on save, an empty value included, is sent to the secret store as the new value. Every save of a secret needs the full value typed again. What the store does with an empty value is not documented | §1.4, §14.6 |
| Creating a secret: the store is written before the record is saved, and not undone if the save fails | §10.3 |
| Env values show in clear in the grid and to anyone with `variable` / `list`. Anything sensitive should be a Secret | §1.1, §10.1 |
| A system variable's slug, scope and scope slug can't change | §6.3 |
| The Portal doesn't record who saved a variable (Created By / Modified By stay empty), and records a random id, not the user, on allowed-secret saves | §1.4, §10.3 |
| Every save keeps the variable's previous version in platform history, which these screens don't show | §10.3 |

## Messages the user can meet

The Portal shows the first detail of a server refusal, else its message, else `Request failed with status code
<N>`. A failed variable save shows its message twice (§1.4).

| The Portal shows | It means | What to do |
|---|---|---|
| `Request failed with status code 403` | The server refused: the person lacks the permission for that action (see Prerequisites). Only platform-scope roles and direct permissions count here | Ask someone who has it, or ask for the permission. Offer the PDF once (P1) |
| `Please fix the form errors before submitting` | A Portal field check failed (messages under the fields) | Fix the fields shown in the dialog |
| `duplicate key value violates unique constraint "<internal name>"` | Variable: that slug already exists in that scope and scope slug. Allowed secret: that exact consumer and secret pair already has a grant | Edit the existing row instead, or use another slug or scope slug |
| `Failed to save secret to vault - Request failed with status code <N>` | Creating a secret: the secret store refused. The status is the store's, not about the person's permissions | Report it to the platform team; the record was not saved |
| `Failed to save secret to vault - Secret Vault API URL is not configured` | This environment has no secret store, so secrets can't be created | Report it to the platform team |
| `Failed to save secret to vault - <reason>` | Creating a secret: another store failure, network failures included | Try again later; if it repeats, report it |
| `Failed to save secret to vault` | Editing a secret: the store update failed | Try again later; if it repeats, report it |
| `Missing required field: value (for env variable insert)` | An env variable was created with no value | Fill in **Value** |
| `System variables cannot change slug` (or `scope`, `scope_slug`) | The variable is a system variable | Leave Slug, Scope and Scope Slug as they are |
| `new row for relation "<internal name>" violates check constraint "<internal name>"` | Scope and Scope Slug don't fit together, e.g. no Scope Slug for a scope other than Global | Set a Scope Slug for any scope but Global |
| `Failed to save variable. Please try again.` / `An error occurred while submitting the form.` / `Failed to save allowed secret. Please try again.` | The save failed with no message from the server | Try again; if it repeats, report it (P1: offer the PDF once) |
| `Error fetching variables` / `Error fetching allowed secrets` (or the server's message) | The grid could not load | Reload; missing `variable` / `list` is one cause |

Save-rule failures arrive as HTTP 500 with a fixed message; go by the message, not the status (§14.3).

## Draft format

A draft is one message, in this order. Bold Portal labels; slugs and messages in `code`.

1. **What it does**: one line, e.g. "Store the CRM API key for the sales-hub app and let daily-sales-sync use it".
2. **Open**: the link `<portal_url>/variables?tab=variables` (or `?tab=allowed_secrets`) and the menu path
   **System → Admin → Variables** (then the **Allowed Secrets** tab). No `portal_url` → menu path only.
3. **Steps**, numbered, one per dialog: what to press, a **Field | Enter | Note** table from the dialog tables
   above, and the success message to expect. A secret's Value row: "Not in this draft: type it yourself".
4. **Watch out**: only the lines that apply (secret store written first; full secret value on every edit; Approve,
   Reject and Revoke always disabled; check the new row's **Status**).
5. **You'll need**: the permission line, e.g. "`variable` / `create` or `variable` / `change`, from a platform-scope
   role or given to you directly. The Portal shows the buttons even without them."
6. **Not in the Portal**: only when the request touches an item of "What the Portal can't do" (not a delete).
7. **If it fails**: the two to four messages its steps can meet, from "Messages the user can meet".
8. The closing line, as written: "Can't make this change yourself? Ask me for a PDF to send to someone who can."

"Not available" answers (a delete, or a request with nothing the Portal can do) are not drafts: explain, with no
closing line.

**Example draft:**

> **Store the CRM API key for the sales-hub app and let daily-sales-sync use it**
>
> Open `<portal_url>/variables?tab=variables` (**System → Admin → Variables**).
>
> **1. Create the secret.** Press **Add New Variable**, fill in the form, then press **Save Variable**.
>
> | Field | Enter | Note |
> |---|---|---|
> | Slug | `crm-api-key` | Required. No underscores or spaces |
> | Type | **Secret** | |
> | Value | Not in this draft: type it yourself | Goes to the secret store; nobody can read it back |
> | Scope | **App** | |
> | Scope Slug | `sales-hub` | Required unless Scope is Global |
>
> Expect `Created successfully!`. The row's **Value** shows `******`.
>
> **2. Let the script use it.** Open the **Allowed Secrets** tab, press **Add New Allowed Secret**, fill in the
> form, then press **Save**.
>
> | Field | Enter | Note |
> |---|---|---|
> | Consumer Type | **Script** | |
> | Consumer Slug | `daily-sales-sync` | Not checked against existing items: check the spelling |
> | Variable Slug | `crm-api-key` | Not checked against existing variables |
>
> Expect `Allowed secret created successfully!`. Check the row's **Status**: `approved` means the script can get
> the secret; `pending` means approval is required, which the Portal can't give.
>
> **Watch out:** the secret store is written before the record is saved, so a failed save can leave the value in
> the store. **Approve**, **Reject** and **Revoke** are always disabled.
>
> **You'll need:** `variable` / `create`, from a platform-scope role or given to you directly (`variable` /
> `change` covers step 1 only). The Portal shows the buttons even without them.
>
> **If it fails:** `Request failed with status code 403` → a permission is missing.
> `duplicate key value violates unique constraint "<internal name>"` → that slug or grant already exists.
>
> Can't make this change yourself? Ask me for a PDF to send to someone who can.

## Workflows

**Explain** (variables, secrets, scopes, grants, run-time use, a message): answer from "Mental model", "Rules worth
knowing" and "Messages the user can meet", citing `§`. No closing line.

**Draft a new env variable or secret**
1. Gather: slug, type, value (env only), scope, scope slug (not for Global). Ask only for what is missing; never ask
   for a secret's value. Sensitive value proposed as env → suggest Secret.
2. Check the slug against the Portal rules (no `_`, no spaces) and suggest a hyphenated one.
3. Get `portal_url` (Prerequisites). Write the draft (Draft format). Secret: add the watch-out on the store.

**Draft an edit of a variable**
1. Ask which variable (slug, and scope / scope slug if the same slug exists in several) and what changes.
2. Steps: find the row, **⋮ → Edit**, the changed fields only, **Save Variable**, expect `Saved successfully!`.
3. Secret: Slug and Type can't change; the **Value** row says the full value must be typed again on every save,
   even when only the scope changes. System variable: Slug, Scope and Scope Slug can't change.
4. Renaming a secret: Slug is disabled, so draft a new secret plus a change of each grant's Variable Slug, and say
   the old secret stays (no delete; deactivating is not in the Portal).

**Draft an allowed secret (add or change)**
1. Gather: consumer type, consumer slug, the secret's slug. Say that neither slug is checked, so spelling matters.
2. Steps on the **Allowed Secrets** tab; for a change, **⋮ → Edit** on the row, change the consumer or variable
   slug, **Save**, expect `Allowed secret saved successfully!`.
3. Watch out: check **Status**; Approve, Reject and Revoke are always disabled.

**Request the Portal can't do** (deactivate, revoke, reject, approve, delete): answer from "What the Portal can't
do". Combined with Portal steps (e.g. "replace this script's grant with another script's"), draft the Portal steps
and list the rest under **Not in the Portal**.

**Share as PDF**: see the next section.

## Share as PDF

Read `references/share-as-pdf.md` before making a PDF or a Markdown handoff of a draft, and when the user says the Portal refused a step. It runs `scripts/handoff_pdf.py`.

When (P1): only when the user asks ("share", "PDF", "send this to my admin", "I can't do this myself"), or offer it
in one line, once, when the user reports the Portal refused a step. Never check permissions first. The spec uses
the draft's values unchanged; asked before there is a draft → send the draft and the PDF in the same reply (P3).
Requester: only what the user said about themselves, else an empty field; never ask just for the PDF (P4). Secret
values never go in the spec, the PDF or the Markdown (P5). The rules above still hold in the PDF (P6). File place
and name (P7), fallbacks to Markdown (P8) and the one shared procedure and script (P9) are in the reference file.

What fills the spec for this skill:

| Spec part | From |
|---|---|
| `area` | "Variables & secrets" |
| `ref` | The variable's slug; for a draft of allowed secrets only, the Variable Slug (§1.4) |
| `title`, `subtitle` | The change in a few words, e.g. "Store the CRM API key and let daily-sales-sync use it"; facts: the slug, the type, the scope and scope slug, the allowed secrets (§1.4, §7) |
| `who_can` | "Someone who can create variables in the Portal", or "edit variables" for an edit (§1.4) |
| `glance` | Intro: the draft's summary; for a secret, add that its value is in the secret store only and nobody can read it back in the Portal. Table **Record** · **Details**, one row per variable or allowed secret (§1.1, §1.2) |
| `needs` | The draft's permission line: `variable` / `create` or `variable` / `change` for a variable, `variable` / `create` for an allowed secret, from a platform-scope role or given directly; the Portal shows the buttons even without them (§1.4, §3.3) |
| `not_in_portal` | The rows of "What the Portal can't do" the request touches: deactivate a variable; reject or revoke an allowed secret; approve a `pending` allowed secret. A delete is not available anywhere: the draft says so, and it never goes here (§1.4, §6.6, P6) |
| `steps` | One per draft step, in order. `link` `/variables?tab=variables` or `/variables?tab=allowed_secrets`; `menu` "**System → Admin → Variables**", plus "then the **Allowed Secrets** tab" for allowed secrets. `fields` from the dialog tables: Slug, Scope Slug, Consumer Slug and Variable Slug `code`; Type, Scope and Consumer Type `choice`; an env **Value** as drafted; a secret's **Value** as `{"field": "Value", "enter_style": "secret"}`. Each field's Portal check message as its `note`, and "not checked against existing items" as a `warning` on Consumer Slug and Variable Slug. `expect` the success message. `watch_out`: for a secret, the store is written before the record is saved; for an edited secret, the full value is typed again on every save; **Approve**, **Reject** and **Revoke** are always disabled; check the new row's **Status** (§1.4, §6.4, §10.3) |
| `fails` | The rows of "Messages the user can meet" the draft's steps can meet: always `Request failed with status code 403` and the duplicate-key message; for a secret, the `Failed to save secret to vault…` rows; for an env variable, `Missing required field: value (for env variable insert)`; for a system variable, `System variables cannot change …`; and `Please fix the form errors before submitting` (§1.4, §6.3, §6.4, §10.3, §14.4) |
| `changes_example` | "a different scope slug" |

`portal_url` in the spec is the same `pivotly_server_info` value as the draft's links; none in the draft → leave it
out.

## User phrasing → response

| User says | Response |
|---|---|
| "what's the difference between an env variable and a secret?" | Explain (Mental model) |
| "add a variable for the report batch size", "set BATCH to 500" | Draft a new env variable (suggest a hyphenated slug) |
| "store the CRM API key", "save this password for the app" | Draft a new secret; the value stays out of the draft |
| "let daily-sales-sync use crm-api-key", "give the workflow access to the secret" | Draft an allowed secret |
| "change the value of crm-api-key", "rotate the key" | Draft an edit of the secret (full value typed by the person) |
| "move this variable to the app scope" | Draft an edit; for a secret, the value is typed again |
| "rename the secret" | Draft a new secret and grant changes (Workflows, edit step 4) |
| "turn off this variable", "deactivate it" | Not available in the Portal |
| "revoke that script's access", "reject the grant", "approve the pending secret" | Not available in the Portal |
| "delete the variable", "remove the allowed secret" | Not available anywhere |
| "why can't my script get the secret?" | Explain: an `approved` grant for that script and slug is needed, the run must be in progress, and `pending` can't be approved in the Portal |
| "which value does my script get?" | Explain: the active env variable with that slug, any scope (§10.2) |
| "what variables do we have?" | Point to the **Variables** tab with the link; this skill can't read them |
| "share this", "make it a PDF", "send this to my admin", "I can't create variables myself" | Share as PDF (the draft too, in the same reply, when there is none yet) |
| "the Portal says `Request failed with status code 403`" | Explain the message from "Messages the user can meet", plus one line offering the PDF, once |
| "Failed to save secret to vault - Request failed with status code 403" | Explain: the secret store refused, not the person's permissions |

## Pitfalls

- **Two different 403s.** `Request failed with status code 403` is the person's permission;
  `Failed to save secret to vault - Request failed with status code 403` is the secret store's own refusal (§14.4).
- **Same slug in several scopes.** Runs read by slug only, so the value a script gets is not defined (§14.1).
- **Deactivating a secret doesn't stop release.** Only the grant's status does, and that isn't in the Portal (§6.5).
- **Unchecked references.** A grant naming a misspelled script or secret saves fine and releases nothing (§14.10).
- **Editing a secret overwrites its value** with whatever **Value** holds, empty included (§1.4, §14.6).
- **`require_secret_approval` on** → every new grant is `pending`, and there is no documented way to approve it
  (§6.6, §14.9).
- **Env values are visible.** Anyone who can list variables sees them in clear (§10.1).
- **Allowed Packages** is the third tab of the same screen and a different feature: out of scope (§1.4).
