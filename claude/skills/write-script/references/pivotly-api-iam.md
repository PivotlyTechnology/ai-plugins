# PivotlyAPI: IAM

`PivotlyAPI` methods for IAM users, roles, claims and role assignments (§6.10); read it when a script lists or creates users or roles, or assigns a role. Build `api` as in `pivotly-api-auth.md`; "standard" errors, the envelope and the list query keys are described there.

**WRITES** marks a method to list in the confirmation (SKILL.md Rule 3). Creating users and granting roles changes who can do what on the platform: say so in plain words in the confirmation.

## Lists — read

| Method | REST | Permission |
| --- | --- | --- |
| `iam_users_list(filters: dict \| None = None)` | `GET /api/v3/iam/users/` | `user` / `list` |
| `iam_roles_list(filters: dict \| None = None)` | `GET /api/v3/iam/roles/` | `role` / `list` |
| `iam_claims_list(filters: dict \| None = None)` | `GET /api/v3/iam/claims/` | authentication only |
| `iam_role_users(role_id: str)` | `GET /api/v3/iam/user-roles/role/{role_id}/users` | `user-role` / `list` |

`role_id` must be a uuid. `filters` uses the list query keys (`page`, `pageSize`, `sortModel`, `filterModel`).

```python
import json

roles = api.iam_roles_list({"filterModel": json.dumps([{"field": "code", "operator": "equals", "value": "sync-ops"}])})["data"]
members = api.iam_role_users(role_id)["data"]
```

The fields of each list item are not documented; read them from a `test_run` before taking a key such as an id from them.

## `iam_user_create` — WRITES

```text
iam_user_create(data: dict) -> dict
```

`POST /api/v3/iam/users/`, body `data` as is. Permission `user` / `create`. All keys optional:

| Key | Type | Notes |
| --- | --- | --- |
| `externalProvider`, `externalSubject`, `username`, `displayName` | str | |
| `email` | str (e-mail) | |
| `status` | str | `active`, `disabled`, `pending` or `locked` |
| `isServiceAccount` | bool | default `false` |
| `createdBy` | str (uuid) | |

```python
api.iam_user_create({"email": "ana@example.com", "displayName": "Ana", "status": "active"})
```

## `iam_role_create` — WRITES

```text
iam_role_create(data: dict) -> dict
```

`POST /api/v3/iam/roles/`, body `data` as is. Permission `role` / `create`.

| Key | Type | Req. | Notes |
| --- | --- | --- | --- |
| `code`, `name`, `description` | str | yes | |
| `scope` | str | yes | `platform`, `app` or `tenant` |
| `appSlug` | str | for `app` and `tenant` | must be empty for `platform` (`App must be empty when Scope is "Platform"`) |
| `tenantId` | str (uuid) | for `tenant` | must be empty for `platform` |
| `systemSlug`, `tenantSlug`, `tenantName`, `info` | various | no | |

400 messages name the rule broken, e.g. `Tenant is required when Scope is "Tenant"`.

```python
api.iam_role_create({"code": "sync-ops", "name": "Sync operators", "description": "Runs syncs", "scope": "platform"})
```

## `iam_user_roles_assign` — WRITES

```text
iam_user_roles_assign(data: dict) -> dict
```

`POST /api/v3/iam/user-roles/`, body `data` as is. Permission `user` / `create` **or** `user-role` / `create` (either is enough).

| Key | Type | Req. | Notes |
| --- | --- | --- | --- |
| `userId`, `roleId` | str (uuid) | yes | |
| `appId`, `tenantId`, `createdBy` | str (uuid) or `null` | no | |
| `validFrom`, `validTo` | date text or `null` | no | normalized to UTC dates |
| `roleAppSlug` | str or `null` | no | |
| `meta` | dict | no | |

```python
api.iam_user_roles_assign({"userId": user_id, "roleId": role_id})
```

## Not working in a user script

| Method | Why | Use instead |
| --- | --- | --- |
| `iam_role_get(id)` | the backend has no `GET /api/v3/iam/roles/{id}` route; not-found error | `iam_roles_list` with a `filterModel` on the role's fields |
| `iam_user_roles_list(filters)` | the backend has no `GET /api/v3/iam/user-roles/` route | `iam_role_users(role_id)` for one role's users. There is no SDK method for one user's roles. |
