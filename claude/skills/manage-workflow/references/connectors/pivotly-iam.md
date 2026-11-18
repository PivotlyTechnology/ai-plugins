# Pivotly IAM (`pivotly_iam`)

Lists Pivotly users, roles, claims and a role's users, and creates or updates roles and assigns them to users. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection |
| Live status | `list_iam_roles`, `list_iam_claims` and `list_iam_users` verified on dev 2026-10-26/28 (the first 25 rows only); `list_users_by_role` and the writes catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`list_iam_roles` / `list_iam_claims` / `list_iam_users`:** connection only. Output: a list, the first 25 rows.
- **`list_users_by_role`:** `roleId`.
- **`assign_user_role`:** `userId`, `roleId`.
- **`create_iam_role`:** `code`, the role's name (stored at `body`), `description`, `scope` (`platform`, `tenant` or `app`; default `tenant`); optional `tenantId`, `appSlug` and `claims`.
- **`update_iam_role`:** the role's id in `path.iam_role_id_path`, and the same fields without `code`.

## Traps

- ⚠️ Paging is ignored: `query.iam_page` / `query.iam_page_size`, `page` / `pageSize` (0- or 1-based) and `query.page` all return the same first 25 rows, so nothing past row 25 is reachable (2026-10-26/28).
- ⚠️ `list_iam_users` rows carry app secret metadata (key ids, hints): never echo them.
- The catalog gives two locations for the role's name (`body` / `name`), `update_iam_role`'s role id (`path` / `id`) and paging (`query.iam_page` / `page`, and the same for the page size). Only the list operations ran.
- Role writes change who may do what: plan them only when the user asks, and say which role and which users change.

## Errors

- None known.
