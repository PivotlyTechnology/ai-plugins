`PivotlyAPI` methods for IAM users, roles, claims and role membership (§6.10); read it when a script lists or changes who can do what. Every example assumes `api` was built as in `pivotly-api-auth.md`; "standard" errors are defined there.

# PivotlyAPI: IAM

⚠️ marks calls that write; list them for the confirmation (SKILL.md rule 1). Creating users and roles and assigning roles changes access to the platform: show the exact `data` in the confirmation.

## Lists

| Method | Request | Permission |
| --- | --- | --- |
| `iam_users_list(filters: dict \| None = None) -> dict` | `GET /api/v3/iam/users/` | `` `user` / `list` `` |
| `iam_roles_list(filters: dict \| None = None) -> dict` | `GET /api/v3/iam/roles/` | `` `role` / `list` `` |
| `iam_claims_list(filters: dict \| None = None) -> dict` | `GET /api/v3/iam/claims/` | authentication only |
| `iam_role_users(role_id: str) -> dict` | `GET /api/v3/iam/user-roles/role/{role_id}/users` | `` `user-role` / `list` `` |

`filters` takes the list parameters (`pivotly-api-auth.md`); `role_id` must be a uuid.

```python
import json
roles = api.iam_roles_list({"filterModel": json.dumps([{"field": "code", "operator": "equals", "value": "sync-ops"}])})["data"]
members = api.iam_role_users(roles[0]["id"])["data"]
```

## ⚠️ `iam_user_create`

`iam_user_create(data: dict) -> dict` → `POST /api/v3/iam/users/`, body `data` as is. Permission `` `user` / `create` ``. All keys optional:

| Key | Type | Notes |
| --- | --- | --- |
| `externalProvider`, `externalSubject`, `username`, `displayName` | str | |
| `email` | str (e-mail) | |
| `status` | str | `active`, `disabled`, `pending` or `locked`. |
| `isServiceAccount` | bool | Default `false`. |
| `createdBy` | str (uuid) | |

```python
api.iam_user_create({"email": "ana@example.com", "displayName": "Ana", "status": "active"})
```

## ⚠️ `iam_role_create`

`iam_role_create(data: dict) -> dict` → `POST /api/v3/iam/roles/`, body `data` as is. Permission `` `role` / `create` ``.

| Key | Required | Notes |
| --- | --- | --- |
| `code`, `name`, `description` | yes | str |
| `scope` | yes | `platform`, `app` or `tenant`. |
| `appSlug` | for `app` and `tenant` | Must be empty for `platform` (`App must be empty when Scope is "Platform"`). |
| `tenantId` | for `tenant` | uuid; must be empty for `platform` (400 `Tenant is required when Scope is "Tenant"` when missing). |
| `systemSlug`, `tenantSlug`, `tenantName`, `info` | no | |

```python
api.iam_role_create({"code": "sync-ops", "name": "Sync operators", "description": "Runs syncs", "scope": "platform"})
```

## ⚠️ `iam_user_roles_assign`

`iam_user_roles_assign(data: dict) -> dict` → `POST /api/v3/iam/user-roles/`, body `data` as is. Permission `` `user` / `create` `` or `` `user-role` / `create` `` (one is enough).

| Key | Required | Notes |
| --- | --- | --- |
| `userId`, `roleId` | yes | uuid |
| `appId`, `tenantId`, `createdBy` | no | uuid or `null` |
| `validFrom`, `validTo` | no | date text or `null`; normalized to UTC dates |
| `roleAppSlug` | no | str or `null` |
| `meta` | no | dict |

```python
api.iam_user_roles_assign({"userId": user_id, "roleId": role_id})
```

## Not working in a user script

| Method | Why | Use instead |
| --- | --- | --- |
| `iam_role_get(id)` | The backend has no `GET /api/v3/iam/roles/{id}` route: not found. | `iam_roles_list` with a `filterModel` on the role's fields. |
| `iam_user_roles_list(filters=None)` | The backend has no `GET /api/v3/iam/user-roles/` route. | `iam_role_users(role_id)` for one role's users. There is no SDK method for one user's roles. |
