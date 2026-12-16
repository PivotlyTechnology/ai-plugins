# Pivotly API: users, roles and claims (doc §6.8)

Read this when someone asks a script to list or create users or roles, list claims, or assign roles, or when a run fails with `API error (401): Missing bearer token`. In short: none of this works in a script.

## Not available in a run

The backend refuses the run identity on `/api/v3/iam` and everything under it. Every IAM method fails in a script with:

```text
requests.exceptions.HTTPError: Failed to make API request: API error (401): Missing bearer token
```

| Method | Would do | Notes |
|---|---|---|
| `iam_users_list(filters=None)` | list users | 401 in a run |
| `iam_user_create(data)` | create a user (writes) | 401 in a run |
| `iam_roles_list(filters=None)` | list roles | 401 in a run |
| `iam_role_get(id)` | read a role | no such route: 401 in a run, 404 elsewhere |
| `iam_role_create(data)` | create a role (writes) | 401 in a run |
| `iam_claims_list(filters=None)` | list claims | 401 in a run |
| `iam_role_users(role_id)` | list a role's users | 401 in a run |
| `iam_user_roles_list(filters=None)` | list user-role links | no such route: 401 in a run, 404 elsewhere |
| `iam_user_roles_assign(data)` (writes) | assign roles | 401 in a run |

`call('/api/v3/iam/...')` fails the same way. The AI-assist routes refuse the run identity with the same 401.

## What to do instead

- Don't write IAM calls into a script. If the user asks for one, say that IAM isn't available to scripts, and offer the Portal or the `admin-roles-permissions` skill for users, roles and claims.
- When a script needs a permission it lacks (a 403 `You do not have the <type>.<verb> permission.`), the fix is to grant that permission to the script's Run As account, or to whoever starts the run. That is done in the Portal, not in the script.
- If one of these methods appears in an existing script, remove it and explain why; list the removal in the summary of changes.
