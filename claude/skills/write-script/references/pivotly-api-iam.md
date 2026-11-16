# PivotlyAPI: users, roles and claims

The `PivotlyAPI` methods that list and create IAM users and roles, list role claims, and assign roles to users. Read it when a script looks up who has a role or creates users, roles or assignments. Every method needs a client built as in `pivotly-api-auth.md`, and its errors follow the conventions there (§6.6).

[writes] marks a method that writes; list it in the side-effect list before any save, `test_run` or `run`. Creating users or roles and assigning roles changes who can do what on the platform: say so plainly in the confirmation.

## Summary

| Method | Works | Route | Permission |
|---|---|---|---|
| `iam_users_list(filters)` | yes | `GET /api/v3/iam/users/` | `user:list` |
| [writes] `iam_user_create(data)` | yes | `POST /api/v3/iam/users/` | `user:create` |
| `iam_roles_list(filters)` | yes | `GET /api/v3/iam/roles/` | `role:list` |
| `iam_role_get(id)` | **no** (404) | no such route | |
| [writes] `iam_role_create(data)` | yes | `POST /api/v3/iam/roles/` | `role:create` |
| `iam_claims_list(filters)` | yes | `GET /api/v3/iam/claims/` | authentication only |
| `iam_role_users(role_id)` | yes, first 25 only | `GET /api/v3/iam/user-roles/role/{role_id}/users` | `user_role:list` |
| `iam_user_roles_list(filters)` | **no** (404) | no such route | |
| [writes] `iam_user_roles_assign(data)` | yes | `POST /api/v3/iam/user-roles/` | `user:create` or `user_role:create` |

Body keys for the create and assign methods are camelCase.

## `iam_users_list`

```python
import json

result = api.iam_users_list(filters={
    "filterModel": json.dumps([
        {"field": "email", "operator": "equals", "value": "ana.lopez@example.com"},
    ]),
})
user = (result.get("data") or [None])[0]
```

Standard `filters`; a filter `value` cannot be a list. Newest first. Rows: `id`, `username`, `displayName`, `email`, `identityLabel`, `status`, `isServiceAccount`, `externalProvider`, `externalSubject`, `lastLoginAt`, `createdAt`, `modifiedAt`, `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity`, `info`. Errors: 400 bad `page` / `pageSize`; 403 `Unknown error`; 500 `Failed to fetch users`.

## [writes] `iam_user_create`

```python
created = api.iam_user_create({
    "username": "ana.lopez",
    "email": "ana.lopez@example.com",
    "displayName": "Ana Lopez",
    "status": "active",
})["data"]
```

**Signature:** `iam_user_create(data: Dict) -> Dict`. Status 201.

| Key | Notes |
|---|---|
| `externalProvider`, `externalSubject` | Together, the user's identity-provider key. |
| `username`, `displayName` | |
| `email` | Must be an e-mail address. |
| `status` | `active`, `disabled`, `pending` or `locked`. |
| `isServiceAccount` | Default `False`. With `True` and an identity provider configured, the backend first creates an app registration there (and tries to remove it if the save then fails). |
| `createdBy` | Accepted, not used. |

Other keys are dropped. The backend looks for an existing user by `externalProvider` + `externalSubject` (when both are given), else by `email`; whether a match is updated is decided by the database (open question). Errors: 400 bad `email` or `status`; 403 `Unknown error`; database errors.

## `iam_roles_list`

```python
import json

result = api.iam_roles_list(filters={
    "scope": "app",
    "appSlug": "order-desk",
    "filterModel": json.dumps([{"field": "code", "operator": "equals", "value": "order-clerk"}]),
})
```

Standard `filters` plus `scope` (`platform`, `app`, `tenant`), `appSlug`, `tenantId` (UUID). A filter `value` cannot be a list. Rows: `id`, `tenantId`, `isDeleted`, `deletedAt`, `version`, `code`, `name`, `description`, `scope`, `appSlug`, `systemSlug`, `info`, `tenantSlug`, `tenantName`, `createdBy`, `createdByUser`, `createdAt`, `modifiedBy`, `modifiedByUser`, `modifiedAt`, `disabled`. Errors: 400 bad `page`, `pageSize`, `scope` or `tenantId`; 403 `Unknown error`; 500 `Failed to fetch roles`.

## `iam_role_get` — never works

There is no such route: `Failed to make API request: API error (404): Route GET:/api/v3/iam/roles/<id> not found`. Use the list with an `id` filter:

```python
import json

rows = api.iam_roles_list(filters={
    "filterModel": json.dumps([
        {"field": "id", "operator": "equals", "value": "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b"},
    ]),
}).get("data") or []
role = rows[0] if rows else None
```

## [writes] `iam_role_create`

```python
role = api.iam_role_create({
    "code": "order-clerk",
    "name": "Order clerk",
    "description": "Creates and edits orders",
    "scope": "app",
    "appSlug": "order-desk",
})["data"]
```

**Signature:** `iam_role_create(data: Dict) -> Dict`. Status 200.

| Key | Req. | Notes |
|---|---|---|
| `code`, `name` | yes | |
| `description` | yes | Required, even if empty. |
| `scope` | yes | `platform`, `app` or `tenant`. |
| `appSlug` | by scope | Required for `app` and `tenant`; empty for `platform`. |
| `tenantId` | by scope | UUID. Required for `tenant`; empty for `platform`. |
| `systemSlug` | no | |

The schema also accepts `info`, `tenantSlug`, `tenantName` and the audit keys, but they are not saved. Errors: 403 `Unknown error`; 400 for a missing key or a scope message: `Tenant is required when Scope is "Tenant"`, `App is required when Scope is "Tenant"`, `App is required when Scope is "App"`, `Tenant must be empty when Scope is "Platform"`, `App must be empty when Scope is "Platform"`. A database validation error is 400; any other database error is 500 `Failed to create role`, which the SDK **retries**, so check with `iam_roles_list` by `code` before creating again.

## `iam_claims_list`

```python
import json

result = api.iam_claims_list(filters={
    "filterModel": json.dumps([{"field": "roleCode", "operator": "equals", "value": "order-clerk"}]),
})
for row in result.get("data") or []:
    print(row["claimCode"], row["claimEffect"])
```

One row per claim of one role. Operators: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty` only; a filter `value` cannot be a list. Rows: `id`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleAppSlug`, `roleSystemSlug`, `roleTenantId`, `roleDescription`, `roleInfo`, `claimId`, `claimCode`, `claimScope`, `claimType`, `claimEffect`, `claimDescription`, `claimObjectType`, `claimObject`, `claimCodeCompat`, `roleClaimVersion`, `roleClaimIsDeleted`, `roleClaimDeletedAt`, `roleClaimCreatedAt`, `roleClaimCreatedBy`, `roleClaimModifiedAt`, `roleClaimModifiedBy`, `createdByIdentity`, `modifiedByIdentity`. Errors: 400 bad `page` / `pageSize`; 500 `Failed to fetch claims`.

## `iam_role_users`

```python
members = api.iam_role_users("5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b")["data"]
emails = [m["email"] for m in members]
```

**Signature:** `iam_role_users(role_id: str) -> Dict`. The SDK sends no paging, so **only the first 25 assignments** (newest first) come back; say so when a role may have more. Rows: `id`, `userId`, `username`, `displayName`, `email`, `identityLabel`, `roleId`, `roleCode`, `roleName`, `roleScope`, `roleSystemSlug`, `roleAppSlug`, `roleTenantId`, `assignmentAppSlug`, `assignmentTenantId`, `validFrom`, `validTo`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `assignmentInfo`. Errors: 400 non-UUID; 403 `Unknown error`; 500 `Failed to fetch users by role`.

## `iam_user_roles_list` — never works

There is no such route: `Failed to make API request: API error (404): Route GET:/api/v3/iam/user-roles/ not found`. For the users of one role use `iam_role_users`. The SDK 1.0.14 has no method for the roles of one user.

## [writes] `iam_user_roles_assign`

```python
api.iam_user_roles_assign({
    "userId": "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d",
    "roleId": "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b",
    "validFrom": "2026-11-12",
    "validTo": "2027-11-12",
})
```

**Signature:** `iam_user_roles_assign(data: Dict) -> Dict`. Status 200.

| Key | Req. | Notes |
|---|---|---|
| `userId`, `roleId` | yes | UUIDs. |
| `tenantId` | no | UUID; default the role's tenant. |
| `roleAppSlug` | no | Saved as the assignment's app. |
| `validFrom`, `validTo` | no | `YYYY-MM-DD` (midnight UTC) or ISO 8601 date-time. **A value that is not a date is dropped without an error**, so check your format. |
| `appId`, `createdBy`, `meta` | no | Accepted, not used. |

Errors: 400 non-UUID `userId` / `roleId`; 400 `Role not found`; 409 `Role '<code>' is disabled and cannot be assigned`; 403 `Unknown error`; database errors.
