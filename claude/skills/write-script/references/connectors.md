The connector classes a script can use for databases, mail, CRMs, drives, Teams, SSM tunnels and outbound HTTP, with their constructors, `from_connection` keys and methods (§8); read it whenever a script talks to a system outside the Portal.

# Connectors

## Rules for every connector

- **Import** with `from connectors import <Class>` or `from connector_helpers import <Class>`. Both are trusted by the gate. The drivers are imported inside the SDK, so never import `psycopg2`, `smtplib` and so on yourself.
- A class loads on first use; a missing driver fails only that connector, with `ModuleNotFoundError`.
- **Drivers installed in the Runner:** `postgres` (`psycopg2-binary`), `oracle` (`oracledb`), `sqlserver` (`pyodbc`, with Microsoft ODBC Driver 18 and unixODBC), `mysql` (`mysql-connector-python`). The others use `requests`, `PyJWT` or the standard library.
- **`X.from_connection(slug)`** calls `resolve_connection(slug)`, so it is a capability trigger: write it as a literal `X.from_connection(...)` call, at the top, within the token's 60 seconds. A missing required credential key raises `KeyError`.
- **Closing:** only `SSMTunnelConnector` is a context manager. Call `close()` in `finally` for the others (`HttpConnector` has no `close()`).
- **Credentials** passed to a constructor come from `get_privileged_secret(...).get_raw()` or `from_connection`, never from literals.
- ⚠️ Methods that write, send, move, share or delete are side effects (SKILL.md rule 1).

## SQL databases

Common methods of `PostgresConnector`, `MySQLConnector`, `SQLServerConnector`, `OracleConnector`, `SQLiteConnector`:

| Method | Returns | Notes |
| --- | --- | --- |
| `query(sql, params=None)` | list of dict | Read. |
| `query_one(sql, params=None)` | dict or `None` | Read. |
| ⚠️ `execute(sql, params=None)` | int (rows affected) | **Commits** after the statement. |
| ⚠️ `execute_many(sql, params_list)` | int | Commits once at the end. |
| `commit()`, `rollback()`, `close()` | `None` | |

`params` is passed to the driver, so use the driver's placeholders and always bind values instead of formatting them into SQL:

| Connector | `params` | Placeholder |
| --- | --- | --- |
| Postgres | list | `%s` |
| MySQL | tuple | `%s` |
| SQL Server | list | `?` |
| Oracle | list | `:1` or `:name` |
| SQLite | tuple | `?` |

| Class | Constructor (defaults) | `from_credentials(creds)` / `from_connection(slug)` keys |
| --- | --- | --- |
| `PostgresConnector` | `host`, `database`, `user`, `password`; `port=5432`, `sslmode="prefer"`, `connect_timeout=10` | `host`, `database`, `password` (required); `username` or `user`; `port` (`5432`); `ssl` truthy → `sslmode="require"` |
| `MySQLConnector` | `host`, `database`, `user`, `password`; `port=3306`, `ssl_disabled=False`, `connect_timeout=10` | `host`, `database`, `password` (required); `username` or `user`; `port` (`3306`); `ssl_disabled = not ssl` (`ssl` default `True`) |
| `SQLServerConnector` | `server`, `database`; `username=None`, `password=None`, `driver="{ODBC Driver 18 for SQL Server}"`, `port=1433`, `trusted_connection=False`, `encrypt=True`, `trust_server_certificate=False`, `connect_timeout=10` | `server` from `host` (or `server`); `database` (required); `username`, `password`; `port` (`1433`); `encrypt = bool(ssl)` (`ssl` default `True`) |
| `OracleConnector` | `host`, `user`, `password`; `service_name=None` or `sid=None` (one required: `ValueError("Either 'service_name' or 'sid' must be provided")`); `port=1521`, `connect_timeout=10` | `host`, `password` (required); `username` or `user`; `service_name` from `database` (or `service_name`); `port` (`1521`) |
| `SQLiteConnector` | `database=":memory:"`, `timeout=5.0` | `from_connection` only: `database` (default `":memory:"`) |

`SQLiteConnector` also has ⚠️ `execute_script(script) -> None` (several statements in one string). A file path is relative to the working directory. The script itself may import `mysql` or `pymysql` (allowed packages), but prefer the connector.

```python
from connectors import PostgresConnector

db = PostgresConnector.from_connection("warehouse-postgres")
try:
    rows = db.query("SELECT id, total FROM orders WHERE region = %s", ["emea"])
finally:
    db.close()
```

## Mail

### `EmailConnector`

Sends over SMTP **directly, without the notification gate** (`messaging.md`). Constructor: `host` (required), `port=587` (`465` → TLS from the start; otherwise STARTTLS when `use_tls`), `username=None`, `password=None` (login only when both set), `use_tls=True`, `sender` (default `username`), `timeout=30`. It connects immediately, TLS 1.2+ with certificate and host-name checks.

`from_connection(slug)` reads `host`, `port` (`587`), `username`, `password`, `ssl` (→ `use_tls`, default `True`), `sender` (default `username`).

| Method | Returns | Notes |
| --- | --- | --- |
| ⚠️ `send(to, subject, body, html=None, sender=None, cc=None, bcc=None, reply_to=None, attachments=None, headers=None, priority=None)` | `{"messageId", "accepted": [...], "rejected": [...]}` | `to`, `cc`, `bcc`: str or list. `attachments`: list of `{"filename", "content" (bytes or base64 text) or "content_base64", "content_type"}`. `priority`: `high`, `normal`, `low`. Raises `RuntimeError("Not connected to SMTP server")` after `close()`, `ValueError("No sender address specified")`. |
| `close()` | `None` | |

### `OutlookConnector`

Microsoft Graph mail and calendar for a mailbox `user` (id or address). Constructor: `client_id`, `client_secret`, `tenant_id`, `scope` (Graph default), `timeout=30`; a token is requested on first use and renewed 300 seconds before expiry. `from_connection(slug)` reads `client_id`, `client_secret`, `tenant_id`, and uses `access_token` (required) with `expires_in` (`3600`); when that token runs out it requests a new one with the client id and secret, so those must be in the credentials too.

Read: `list_messages(user, folder="inbox", top=25, select=None, filter_query=None)`, `get_message(user, message_id)`, `list_folders(user, top=None)`, `get_attachments(user, message_id)`, `list_events(user, top=25, select=None, filter_query=None)`.
⚠️ Write: `send_mail(user, to, subject, body, content_type="Text", cc=None, bcc=None, save_to_sent=True, attachments=None)`, `mark_read(user, message_id, is_read=True)`, `move_email(user, message_id, destination_folder_id)`, `delete_message(user, message_id)`, `create_event(user, event)`.
All return dict; `close()` returns `None`. HTTP errors raise `requests.exceptions.HTTPError`; 3 retries on 429 and 5xx.

## CRM

### `SalesforceConnector`

Constructor: `instance_url=None`, `access_token=None` (no login when given); otherwise logs in with `client_id`, `client_secret`, `username`, `password` and `security_token=""` (appended to the password); `login_url` (production login host), `timeout=30`. REST API `v60.0`. `from_connection(slug)` requires `instance_url` (else `RuntimeError("connection '<slug>' resolved without an instance_url — Salesforce is per-org and the host can only come from the credential; returned keys: [...]")`) and `access_token`.

| Kind | Methods |
| --- | --- |
| Read | `query(soql)` (list of dict, all pages), `get(sobject, record_id, fields=None)`, `describe(sobject)`, `search(sosl)`, `describe_global()`, `get_limits()`, `get_recently_viewed()`, `get_themes()`, `get_search_layouts(sobjects)`, `get_current_user()`, `get_record_by_external_id(sobject, external_id_field, external_id)`, `get_deleted_records(sobject, start, end)`, `get_updated_records(sobject, start, end)`, `get_job_info(job_id)`, `list_jobs(job_type=None)`, `get_job_results(job_id)` (CSV str) |
| ⚠️ Write | `create(sobject, data)` (dict), `update(sobject, record_id, data)` and `delete(sobject, record_id)` (`None`), `upsert_by_external_id(sobject, external_id_field, external_id, data)` (dict or `None`), `publish_platform_event(event_name, event_data)`, `composite_request(body)`, `create_job(job_info)`, `set_job_state(job_id, state)` (`state` only `UploadComplete` or `Aborted`), `upload_job_data(job_id, records=None, csv_data=None)` (one of the two), `delete_job(job_id)` |
| Either | `send_http_request(method, endpoint, params=None, body=None)`: `endpoint` must be a relative path starting with `/` (else `ValueError`) |

### `HubSpotConnector`

Constructor: `access_token`, `timeout=30`. `from_connection(slug)` uses `token`, else `access_token` (neither → `RuntimeError("connection '<slug>' resolved without a token or access_token; returned keys: [...]")`).

| Kind | Methods |
| --- | --- |
| Read | `list_objects(object_type, properties=None, limit=100, after=None)`, `get_object(object_type, object_id, properties=None)`, `search_objects(object_type, filters=None, sorts=None, properties=None, limit=100, after=0)`, `get_associations(object_type, object_id, to_object_type)`, `get_properties(object_type)`, `get_owners(email=None)`, `get_list(list_id)`, `list_contacts(properties=None, limit=100)`, `list_companies(...)`, `list_deals(...)` |
| ⚠️ Write | `create_object(object_type, properties)`, `update_object(object_type, object_id, properties)`, `delete_object(object_type, object_id)` (`None`), `batch_create_objects(object_type, records)`, `batch_update_objects(object_type, records)` (1 to 100 records, `MAX_BATCH_RECORDS`; every update record needs an `id`), `create_association(from_object_type, from_object_id, to_object_type, to_object_id, association_data=None)`, `create_list(list_data)` (needs a definition), `add_contacts_to_list(list_id, contact_ids=None, emails=None)` (one of the two) |

Bad arguments raise `ValueError`. `close()` returns `None`.

## Drives

### `GoogleDriveConnector`

Constructor: `access_token=None` or `service_account_info=None` (one required: `ValueError("GoogleDriveConnector requires either access_token or service_account_info")`), `subject=None` (user to impersonate), `scope` (full Drive scope), `expires_in=3600`, `timeout=30`, `connection_slug=None`. `from_connection(slug, force_refresh=False)` reads `access_token`, `service_account_info` (or `service_account_json`, parsed), `subject`, `scope`, `expires_in`. When Drive rejects the token it calls `resolve_connection(slug, True)` again, which fails after the 60-second window. Whether the Runner has the `cryptography` package needed to sign service-account tokens is not established.

| Kind | Methods |
| --- | --- |
| Read | `list_files(query=None, folder_id=None, page_size=100, page_token=None, fields=..., include_trashed=False)`, `get_file(file_id, fields=...)`, `download_file(file_id)` and `export_file(file_id, mime_type)` (bytes), `get_start_page_token(drive_id=None)` (str), `list_changes(page_token, page_size=500, drive_id=None, include_removed=True, fields=...)`, `list_permissions(file_id)` |
| ⚠️ Write | `upload_file(name, data, mime_type="application/octet-stream", parent_folder_id=None, description=None)`, `update_file_content(file_id, data, mime_type=None)`, `create_folder(name, parent_folder_id=None)`, `trash_file(file_id)`, `delete_file(file_id)` (`None`), `move_file(file_id, target_folder_id, source_folder_id=None)`, `copy_file(file_id, target_folder_id=None, name=None)`, `share_file(file_id, email=None, role="reader", permission_type="user", domain=None, send_notification=False)` |

### `OneDriveConnector`

Constructor: `access_token` (required: `ValueError("OneDriveConnector requires an access_token")`), `drive_path="/me/drive"` (e.g. `/drives/<drive id>`), `expires_in=3600`, `timeout=60`, `connection_slug=None`. `from_connection(slug, force_refresh=False)` reads `access_token` (else `RuntimeError("Connection '<slug>' did not return an access_token")`), `drive_path`, `expires_in`; re-resolves on a rejected token, as Google Drive.

| Kind | Methods |
| --- | --- |
| Read | `get_drive()`, `list_files(parent_id=None, parent_path=None, page_size=200, next_link=None)`, `get_file(item_id=None, path=None)` (one of the two, else `ValueError("Either item_id or path must be provided")`), `download_file(item_id=None, path=None)` (bytes), `get_delta(delta_link=None)` |
| ⚠️ Write | `upload_file(name, data, mime_type="application/octet-stream", parent_id=None, parent_path=None, conflict_behavior="replace")` (single request, up to 4 MiB), `upload_large_file(name, data, mime_type=..., parent_id=None, parent_path=None, conflict_behavior="replace", chunk_size=5 MiB)`, `create_folder(name, parent_id=None, parent_path=None, conflict_behavior="fail")`, `move_file(item_id=None, path=None, *, target_folder_id, name=None)`, `copy_file(...)`, `delete_file(item_id=None, path=None)` (`None`) |

Note `conflict_behavior="replace"` overwrites by default: mention it in the confirmation.

## `TeamsConnector`

Constructor: `access_token` (non-empty: `ValueError("TeamsConnector requires a non-empty access_token")`), `timeout=30`. `from_connection(slug, timeout=30)` reads `access_token` (else `RuntimeError("connection '<slug>' resolved without an access_token; returned keys: [...]")`) and `expires_at`; after `expires_at` it re-resolves, which needs a live token.

Read: `list_teams(select=None, top=None)`, `list_channels(team_id, filter_query=None, top=None)`, `list_channel_messages(team_id, channel_id, orderby=None, top=None)`, `get_chat_messages(chat_id, top=None)`.
⚠️ Write: `create_channel(team_id, display_name, description=None)`, `send_channel_message(team_id, channel_id, content, content_type="text")`, `get_or_create_chat(recipient)` (raises `RuntimeError` when Graph returns no chat id), `send_chat_message(chat_id, content, content_type="text")`.
All return dict; `close()` returns `None`.

## `SSMTunnelConnector`

An AWS Systems Manager port-forward to a private host, used as a **context manager**: entering starts `aws ssm start-session` and waits for the local port; leaving (or `close()`) stops it. The Runner image has the AWS CLI v2 and the Session Manager plugin. A literal `SSMTunnelConnector(...)` call raises the process limits to 4 GiB and 1024 processes. No `from_connection`.

Keyword-only constructor: `instance_id`, `remote_host`, `remote_port`, `region`, `aws_access_key_id`, `aws_secret_access_key` (from `get_privileged_secret`), `local_port=0` (`0` picks a free port, read it from `.local_port`), `timeout=30`.

Errors: `RuntimeError("SSM tunnel to <host>:<port> failed to open within <N>s (check AWS CLI v2 + session-manager-plugin, credentials, and StartSession permission on <instance>): ...")`, `RuntimeError("SSM tunnel to <host>:<port>: aws ssm start-session exited before the tunnel opened: ...")`.

```python
from connectors import SSMTunnelConnector, PostgresConnector
from pivotly import get_privileged_secret, get_env_variable

aws_secret = get_privileged_secret("aws-ssm-secret-key")
db_password = get_privileged_secret("sales-db-password")
bastion = get_env_variable("bastion-instance")
db_host = get_env_variable("db-host")
key_id = get_env_variable("aws-ssm-key-id")

with SSMTunnelConnector(instance_id=bastion, remote_host=db_host, remote_port=5432,
                        region="eu-west-1", aws_access_key_id=key_id,
                        aws_secret_access_key=aws_secret.get_raw()) as tunnel:
    db = PostgresConnector(host="127.0.0.1", port=tunnel.local_port, database="sales",
                           user="report", password=db_password.get_raw())
    try:
        print(db.query("SELECT count(*) AS n FROM orders"))
    finally:
        db.close()
```

## `HttpConnector`

The supported way to call an external HTTP API (`urllib`, `http` and `socket` are blocked). Keyword-only constructor: `timeout=None` (→ 30, clamped to at most 120), `default_headers={}` (merged under each call's headers). No `from_connection` and no `close()`: the script supplies its own authentication, with the token from `get_privileged_secret`.

`request(method, url, *, headers=None, params=None, body=None, data=None, timeout=None) -> HttpResponse`

| Arg | Notes |
| --- | --- |
| `method` | `GET`, `POST`, ... (⚠️ anything but `GET` may change the remote system). |
| `url` | Absolute `http` or `https` URL. |
| `headers`, `params` | dict; `params` is the query string. |
| `body` | A JSON value, sent as JSON. |
| `data` | dict, str or bytes: form or raw body. Use `body` **or** `data`. |
| `timeout` | Seconds, clamped as above. |

`HttpResponse`: `status_code` (int), `headers` (dict), `body` (decoded JSON, or text), `ok` (true for 2xx). A 4xx or 5xx is **returned, not raised**: check `ok`.

Every URL and every redirect hop (at most 5) is checked before connecting; non-public addresses are refused. Failures raise `ConnectorError` (catch it as `Exception`; `connector_lib` cannot be imported), with `code`, `message`, `retryable`, `detail`, and `str(e)` = `<code>: <message>`:

| `code` | Messages |
| --- | --- |
| `ssrf_blocked` | `malformed URL` · `unsupported URL scheme: '<s>'` · `URL has no host` · `blocked non-global address: <host>` · `DNS resolution failed for <host>` · `no addresses resolved for <host>` |
| `network_error` | `TLS failure (<type>)` · `request timed out (<type>)` · `connection failed (<type>)` · `request failed (<type>)` |
| `upstream_error` | `too many redirects (>5)` · `response exceeds <N> bytes` (100 MiB cap) |

Do not try to reach private or internal addresses; `ssrf_blocked` is a guard, not a bug to work around.

```python
from connectors import HttpConnector
from pivotly import get_privileged_secret

token = get_privileged_secret("weather-api-token")
http = HttpConnector(timeout=20)
resp = http.request("GET", "https://api.example.com/v1/forecast",
                    headers={"Authorization": "Bearer " + token.get_raw()}, params={"city": "Berlin"})
print(resp.status_code, resp.ok)
```
