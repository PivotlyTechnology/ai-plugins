Step-by-step fixes, in plain language, for the access and sign-in errors a workflow or the script it calls can hit: data access denied, 401 sign-in failures, secrets not found or not allowed, connections that can't be reached, and scripts that report success but save nothing; read it whenever a run fails with one of those messages, and use it to guide a user who is not technical.

# Fixing access and sign-in errors

## How to guide the user

- **Diagnose first, with reads.** Read the failing step's `result_meta_data.error_message` (`get_run`) and run the checks marked *Agent checks* below before asking the user to do anything. Never guess the cause from the error text alone.
- **One step at a time.** Give one Portal step, say what it changes in one plain sentence, wait for "done", verify it with a read, then give the next. Don't hand over a wall of steps.
- **Plain words.** Say "the account the workflow signs in as", not "identity" or "principal". Say "permission to read and write this data", not "DAC grant". Use the Portal's own button names in **bold**.
- **Say who can do it.** Portal admin steps (secrets, roles, data access) need an admin. If the user isn't one, give them the exact request to send to their admin.
- **Never ask for secret values.** To check a key, compare the first characters the Portal shows (the key's hint) or its client id, never the value itself.
- **After each fix,** offer to rerun only what failed, each run on its own card (P17); report what changed, and move to the next error if any.
- Portal labels below come from live use in October 2026 and may differ slightly between releases; if a label isn't there, ask the user what they see.

## Pick the playbook

| The error (start of `error_message`) | Playbook |
|---|---|
| `READ_ACCESS_DENIED`, `upsert requires insert and update access`, `… requires … access` on a `pivotly_*` step | A. Data access |
| `Failed to acquire token: 401 Client Error: Unauthorized for url:` followed by the Microsoft sign-in (token) address | B. Script sign-in (401) |
| `Secret … not found` / `Secret not found` | C. Secret missing |
| `Secret is not allowed to be used` | D. Secret not approved for this script |
| `Connection refused`, `connect ETIMEDOUT`, `Can't connect to … 'localhost…'`, `connected: false`, `gaierror` | E. Connection can't reach the system |
| `AADSTS50173`, `OAuth token refresh failed`, `hasn't been granted all required scopes`, `AADSTS7000119`, `5.7.139` | F. Microsoft 365 / OAuth account |
| A script step succeeds but the target has no new rows | G. Saved nothing |

B, C, D and G are for saved scripts (a Pivotly Script step). A Code Script step signs in to nothing, reads no secret by name and has no database client: a secret reaches it only as an input (`${secret:<slug>}`), and its errors are on its card (`connectors/code-script.md`).

## A. Data access ("access denied" on a Pivotly data step)

**What it means for the user:** "The account this workflow runs as isn't allowed to read or write this data for the system you picked."

**Key fact:** Pivotly data steps write as the **run's identity**, with rule sets applied: the workflow's Run As account, else whoever started the run. They don't write as the account in the step's connection. Access is checked for that identity **in the step's `system`**. Roles count only in the system they were created in.

*Agent checks:*
1. Read the step's `domain` and `system` from the run's `snapshot`, and which identity the run acted as (the workflow's Run As account, else whoever started it).
2. Check the domain is published (`config-item_domain` `list_published`) and the domain name is spelled right.
3. `system` is not `core` → confirm the system exists (`config-item_system` `get_by_slug`); the run's identity needs a role in that system.

*Offer the user these choices, in this order:*
1. **Use system `core`** if the data doesn't need its own source system. No admin change. Warn: on `core`, matching existing records by source reference doesn't work, so re-runs add copies.
2. **Do the writes in a script** that signs in as a dedicated service account, and run it from the workflow (`pivotly_script` `run`, preferably a script that takes no parameters: whether parameters reach a script from a workflow is unverified, and the platform's spec says they go in `param_inputs`). Then follow B–D for the script's account.
3. **Ask an admin to give the run's identity access in that system.** Warn plainly: the role gives that account this access wherever the account is used, not only in this workflow. Steps for the admin:
   1. **System → Admin → Data Groups → Add New Data Group**: a code and name, e.g. `myproject-orders`. **Save Data Group**.
   2. Open that data group → **Grants** → **New Grant**: **Target Level** *Data Set*, **Data Set** = the domain name exactly, **Operations** *Read*, *Insert*, *Update* **and *Direct Write*** (writes fail without Direct Write), **Attribute default access** *Include*. **Save**. The dialog can reopen with empty fields: check each one before saving.
   3. **System → Admin → Roles**: create a role whose **system is the step's system** (a role in `core` doesn't count for another system), scope *platform*.
   4. Open the role → **Data Groups** → **Assign Data Group** → pick the data group.
   5. Give the role to the account that needs it (here the run's identity: the workflow's Run As account, or the user who starts the run).
   6. **System → Maintenance Tools → Clear Data Access Cache → Clear Cache**, or wait up to 15 minutes.

*Verify:* `admin_data-access-control` `get_data_group_effective_access` with the data group id shows the domain with `read`, `insert`, `update` and `write` true. Then offer to rerun the step (its own card).

## B. Script sign-in fails (401 at the token URL)

**What it means:** "The script presents a key that doesn't belong to the account id written in the script."

*Agent checks:* read the script (`config-item_script` `get_by_slug`): note the `client_id` and the secret name in `get_privileged_secret("…")`. Confirm the run got past the secret (the error is the 401, not B/C).

*User steps:*
1. Portal **Users** → open the service account the script should run as → note its **Client ID**. Tell me the Client ID (it isn't secret).
2. If it differs from the script's `client_id`: that's the cause. The fix is in the script: manage-script and write-script change it.
3. If it matches: the key in the secret is wrong or expired. On that same account, **generate a new key** (client secret), copy it immediately (it's shown once), and paste it into the secret the script names (**Variables** → the secret → edit value).

*Verify:* test-run the script; the 401 is gone when the error moves on or the run succeeds.

## C. Secret not found

**What it means:** "The script asks for a secret by a name that doesn't exist."

*Agent checks:* the exact name in `get_privileged_secret("…")`.

*User steps:* Portal **Variables** → check a **secret** variable exists with exactly that name. If not, create it (value: the account's key from B), or tell me the existing name, and the script's owner (manage-script) changes it.

## D. Secret is not allowed to be used

**What it means:** "The secret exists, but it hasn't been approved for this script."

*User steps (admin):* Portal **Variables** → allowed secrets list → **New Allowed Secret**: **Consumer Type** *Script*, **Consumer Slug** = the script's slug, **Variable Slug** = the secret's name → **Save**, then make sure the entry's status is **approved** (use **Approve** if it shows pending). One entry per script: a secret allowed for one script isn't allowed for another.

*Verify:* test-run the script; the error should move past the secret.

## E. A connection can't reach its system

**What it means:** "Pivotly runs in the cloud and can't reach the address saved in the connection."

*Agent checks:* a `test_connection` step (databases) reports `${<id>.connected}` `false` without failing; adding one to the workflow is build-workflow's (its short change path).

*User steps:* the connection's host must be reachable from the internet (or the company network Pivotly is on), never `localhost`, `host.docker.internal` or a Docker container name. For a database on someone's own machine, a TCP tunnel's public host and port go in the connection, and a tunnel that restarts can get a new port, which then has to be updated in the connection. The Portal's own **test connection** button can time out even when workflows connect fine; trust the `test_connection` step.

## F. Microsoft 365 / OAuth account problems

| Message | Plain meaning | Who fixes it |
|---|---|---|
| `AADSTS50173`, `OAuth token refresh failed` | The account's sign-in was revoked (password change or reset) | The connection's owner **reconnects** it in the Portal |
| `hasn't been granted all required scopes` | The connection was created without a permission this action needs | Reconnect and accept the extra permission |
| `AADSTS7000119 … not allowed to be used by tenant` (on the sign-in page) | The company's Microsoft tenant blocks Pivotly's app | A Microsoft 365 admin allows the app |
| `5.7.139 … SmtpClientAuthentication is disabled` | The company's Microsoft 365 blocks SMTP sign-in | A Microsoft 365 admin enables SMTP AUTH for the mailbox, or send with the Outlook (Work) step instead |

## G. The script says it succeeded, but nothing was saved

**What it means:** "The script wrote the rows but never committed them, so the database undid them when the script finished."

*Agent checks:* count the target rows before and after (a `query` step). In the script, writes made with `db.query(...)` are rolled back unless followed by `db.commit()`; `db.execute(...)` commits by itself. Hand the fix to the write-script skill and test-run again.
