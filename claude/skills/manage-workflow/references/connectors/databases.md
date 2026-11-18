# Databases (`postgres`, `mysql`, `sqlserver`, `oracle`)

Runs SQL against a PostgreSQL, MySQL, SQL Server or Oracle database through a connection, lists its tables, or tests the connection. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under the connector's own name (`postgres`, `mysql`, `sqlserver`, `oracle`) |
| Auth | database user and password held by the connection, with host, port and database (plus `ssl` for postgres and mysql, `encrypt` for sqlserver) |
| Live status | postgres verified on dev 2026-10-26/28 (`test_connection`, `list_tables`, `query` with parameters); mysql, sqlserver and oracle: `test_connection` ran but answered `connected: false`, the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`test_connection`:** connection only. Output: `{ connected }` (`true` / `false`).
- **`list_tables`:** optional `schema`. Output: `{ tables: [...] }`.
- **`query`:** the SQL text, optional `parameters`. Output: a list of row objects, so `${<id>[0].<column>}`.
- **postgres `parameters`:** an object with `%(name)s` placeholders (`"select %(n)s::int + 1"` with `{ "n": "41" }`) or a list with `%s` (`["41"]`). The catalog's `[{ name, value }]` rows, `:name` and `$1` all fail (2026-10-26/28).
- **mysql, sqlserver, oracle `parameters`:** never run on dev.

## Traps

- The SQL goes as text in `config.query` (`"query": "select 1"`, verified on dev 2026-10-26/28). The storage rule alone gives `query.<prefix>_query` (`query.pg_query`, `my_query`, `mssql_query`, `ora_query`): don't use it. mysql, sqlserver and oracle share the field shape and weren't run.
- ⚠️ `test_connection` succeeds as a step even when it can't connect: read `${<id>.connected}`.
- The database must be reachable from the cloud engine, never `localhost` or a Docker-internal name. A database on a developer machine needs a public TCP tunnel (verified with Postgres 16, 2026-10-26/28).
- The Portal's own connection test may time out (`connect ETIMEDOUT`) when the engine connects fine: confirm with a `test_connection` step.
- `${…}` inside the SQL is pasted into the text as is. Pass any value from data or users through `parameters` (postgres), never `${…}`.
- `query` runs whatever the connection's user may run, writes included: plan writes only when the user asks.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `InsufficientPrivilege: permission denied for table …` | The connection's database user lacks the grant | Use a connection whose user has it; don't widen grants for a test |
