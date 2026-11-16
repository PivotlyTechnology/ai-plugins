# Connectors

The 17 connector classes a script can use to reach databases and vendor APIs, how to build them from a Pivotly connection, and each class's methods and errors. Read it whenever a script talks to a database, Microsoft 365, Google Drive, Salesforce, HubSpot, Cosential, Procore, an AWS-tunnelled host or any outside HTTP API (§8).

Connector methods that create, update, delete, upload, share or send (for example `execute`, `create`, `upload_file`, `delete_file`, `send_mail`, `send_channel_message`, `request("POST", ...)`) are side effects: list them in the side-effect list before any save, `test_run` or `run`.

## Rules for every connector

```python
from connectors import PostgresConnector     # or: from connector_helpers import PostgresConnector

db = PostgresConnector.from_connection("con-orders-db")
try:
    rows = db.query("SELECT id, status FROM orders WHERE status = %s", ["open"])
finally:
    db.close()
```

- **Import** with `from connectors import <Class>` or `from connector_helpers import <Class>` (also `from connector_helpers.<module> import <Class>`). Import the connector, never its driver: the connector loads `psycopg2`, `sqlite3` and so on itself, while your own import of a driver is judged like any other import (`sqlite3` and `smtplib` are blocked). A missing driver breaks only its own class.
- **`<Class>.from_connection("<slug>")`** resolves the Pivotly connection and builds the connector from its credentials. Write it literally like that, at the top of the script: the token behind it lasts 60 s (see `secrets-variables-connections.md`). Each class lists the credential keys it reads; which keys a connection holds depends on its type.
- **Later refreshes.** `GoogleDriveConnector`, `OneDriveConnector`, `TeamsConnector`, `SharePointConnector` and `ProcoreConnector` may call `resolve_connection` again mid-run to renew a vendor token. That reuses the same 60 s token and fails once it has expired (open question). Keep runs that use them short, or expect a 401 late in a long run.
- **Close** every connector except `HttpConnector` with `close()` in `finally`. Use `SSMTunnelConnector` in a `with` block.
- **Credentials you pass yourself** come from `get_privileged_secret(...).get_raw()`, never from the source.
- **What the Runner installs:** all 17 classes with their driver extras (`postgres`, `mysql`, `sqlserver`, `oracle`), Microsoft ODBC Driver 18, and AWS CLI v2 with the session-manager-plugin.
- **The connector-lane packages** and the SDK's script-contract package are not for user scripts (see the end of this file).

**Errors.**

- Database drivers and SMTP raise their own exceptions, unchanged.
- The REST connectors (Outlook, Salesforce, HubSpot, Google Drive, OneDrive, Teams, SharePoint, Procore) raise `requests.exceptions.HTTPError: <status> Client Error: <reason> for url: <url>` (`Server Error` for 5xx).
- Their sessions retry 429, 500, 502, 503 and 504 up to 3 more times (GET, POST, PATCH, DELETE; also PUT for OneDrive and SharePoint; only GET and POST for Teams). When all fail: `requests.exceptions.RetryError` with `Max retries exceeded` and `too many <status> error responses`. **A retried POST can create a record twice.**
- `HttpConnector` and `CosentialConnector` raise `ConnectorError`: text `<code>: <message>`, attributes `code`, `message`, `retryable`, `detail`.
- Catch with `except Exception as err:` and use `getattr(err, "code", None)` to spot a `ConnectorError`.

| Class | Talks to | `from_connection` |
|---|---|---|
| `EmailConnector` | an SMTP server | yes |
| `OutlookConnector` | Microsoft Graph mail and calendar | yes |
| `PostgresConnector` | PostgreSQL | yes |
| `MySQLConnector` | MySQL | yes |
| `SQLServerConnector` | SQL Server | yes |
| `OracleConnector` | Oracle | yes |
| `SQLiteConnector` | a SQLite file or memory database | yes |
| `SalesforceConnector` | Salesforce REST and bulk jobs | yes |
| `HubSpotConnector` | HubSpot CRM | yes |
| `GoogleDriveConnector` | Google Drive | yes |
| `OneDriveConnector` | Microsoft Graph OneDrive | yes |
| `SSMTunnelConnector` | an AWS SSM port-forwarding session | no |
| `TeamsConnector` | Microsoft Graph Teams | yes |
| `HttpConnector` | any public HTTP or HTTPS URL | no |
| `SharePointConnector` | Microsoft Graph SharePoint | yes |
| `CosentialConnector` | Cosential (Compass) | yes |
| `ProcoreConnector` | Procore | yes |

## SQL databases

### `PostgresConnector`

```python
from connectors import PostgresConnector

db = PostgresConnector.from_connection("con-orders-db")
try:
    open_orders = db.query("SELECT id, total FROM orders WHERE status = %s", ["open"])
    changed = db.execute("UPDATE orders SET exported = true WHERE status = %s", ["open"])
    print(len(open_orders), changed)
finally:
    db.close()
```

- **Constructor:** `PostgresConnector(host: str, database: str, user: str, password: str, port: int = 5432, sslmode: str = "prefer", connect_timeout: int = 10)`. Connects at once, autocommit off.
- **`from_connection(slug)`** reads `host`, `database`, `password` (required; `KeyError` when absent), `username` or `user`, `port` (5432), `ssl` (true → `sslmode=require`, else `prefer`). `from_credentials(creds)` takes the same keys with no REST call and no token.

| Method | Returns | Notes |
|---|---|---|
| `query(sql, params=None)` | `list[dict]` | Does not commit. |
| `query_one(sql, params=None)` | `dict` or `None` | First row. |
| `execute(sql, params=None)` | `int` | Commits at once; row count. |
| `execute_many(sql, params_list)` | `int` | Once per item, then commits. |
| `commit()`, `rollback()`, `close()` | `None` | |

`params` go to the driver unchanged: placeholders `%s`, never string formatting. After a failed statement call `rollback()` before the next one. Raises `psycopg2` errors.

### `MySQLConnector`, `SQLServerConnector`, `OracleConnector`

Same methods as `PostgresConnector`; rows are dicts; `execute` and `execute_many` commit at once. Each also has `from_credentials(creds)`.

| Class | Constructor | `from_connection` reads | Params |
|---|---|---|---|
| `MySQLConnector` | `MySQLConnector(host: str, database: str, user: str, password: str, port: int = 3306, ssl_disabled: bool = False, connect_timeout: int = 10)` | `host`, `database`, `password` (required), `username` or `user`, `port` (3306), `ssl` (`ssl_disabled` = not `ssl`, default `ssl` true) | tuple / list of tuples, `%s` |
| `SQLServerConnector` | `SQLServerConnector(server: str, database: str, username: Optional[str] = None, password: Optional[str] = None, driver: str = '{ODBC Driver 18 for SQL Server}', port: int = 1433, trusted_connection: bool = False, encrypt: bool = True, trust_server_certificate: bool = False, connect_timeout: int = 10)` | `host` or `server`, `database` (required), `username`, `password`, `port` (1433), `ssl` (→ `encrypt`, default true) | list, `?`. `trusted_connection=True` uses Windows authentication. `execute_many` returns the driver's count or the number of parameter sets. |
| `OracleConnector` | `OracleConnector(host: str, user: str, password: str, service_name: Optional[str] = None, sid: Optional[str] = None, port: int = 1521, connect_timeout: int = 10)` | `host`, `password` (required), `username` or `user`, `database` or `service_name` (→ `service_name`), `port` (1521) | list. Needs `service_name` or `sid`, else `ValueError: Either 'service_name' or 'sid' must be provided`. |

Errors come from `mysql.connector`, `pyodbc` and `oracledb`, unchanged.

### `SQLiteConnector`

```python
from connectors import SQLiteConnector

db = SQLiteConnector()          # an in-memory database
try:
    db.execute_script("CREATE TABLE t (id INTEGER, name TEXT);")
    db.execute_many("INSERT INTO t VALUES (?, ?)", [(1, "a"), (2, "b")])
    print(db.query("SELECT * FROM t"))
finally:
    db.close()
```

`SQLiteConnector(database: str = ':memory:', timeout: float = 5.0)`; `from_connection(slug)` reads `database` (default `:memory:`). Methods as Postgres (tuple `params`, `?`), plus `execute_script(script)`. `import sqlite3` is blocked but this class works. A file database lives in the working directory only for the run; it does not reach Pivotly. Raises `sqlite3` errors.

## E-mail and Microsoft 365

For e-mail, use `send_email` (see `messaging.md`). For messages sent through `OutlookConnector` or `TeamsConnector`, call `apply_gate` first and send with the values it returns.

### `EmailConnector`

`EmailConnector(host: str, port: int = 587, username: Optional[str] = None, password: Optional[str] = None, use_tls: bool = True, sender: Optional[str] = None, timeout: int = 30)`. Connects and logs in at once (port 465: TLS from the start; other ports: STARTTLS when `use_tls`). Logs in only when `username` and `password` are both set.

- `from_connection(slug)` reads `host` (else `KeyError: 'host'`), `port` (587), `username`, `password`, `ssl` (→ `use_tls`, default true), `sender` (default `username`).
- `send(to, subject, body, html=None, sender=None, cc=None, bcc=None, reply_to=None, attachments=None, headers=None, priority=None)` returns `{"messageId", "accepted", "rejected"}`. `to` as a string is one address (not split on commas). `attachments`: dicts with `filename`, `content` (bytes or base64 string) or `content_base64`, `content_type`. `priority`: `high`, `normal`, `low`.
- `close()`.
- Raises `RuntimeError: Not connected to SMTP server` after `close()`; `ValueError: No sender address specified`; SMTP and `OSError` errors.

### `OutlookConnector`

```python
from connectors import OutlookConnector

outlook = OutlookConnector.from_connection("con-outlook-mail")
try:
    inbox = outlook.list_messages("reports@example.com", top=10,
                                  select=["subject", "from", "receivedDateTime"])
    for message in inbox.get("value", []):
        print(message["subject"])
finally:
    outlook.close()
```

- Constructor: `OutlookConnector(client_id: str, client_secret: str, tenant_id: str, scope: str = <Graph default scope>, timeout: int = 30)`; client-credentials token, renewed 300 s before expiry.
- `from_connection(slug)` uses `access_token` (required) and `expires_in` (3600); it also reads `client_id`, `client_secret`, `tenant_id` (defaults `''`, `''`, `resolved`) to renew the token later, which fails unless the connection returned real values for all three.
- Methods (Graph JSON unless noted): `send_mail(user, to, subject, body, content_type='Text', cc=None, bcc=None, save_to_sent=True, attachments=None)` → `{}` (lists for `to`/`cc`/`bcc`; `content_type` `Text` or `HTML`; attachments need `name` and `content_bytes`); `list_messages(user, folder='inbox', top=25, select=None, filter_query=None)` (messages in `value`); `get_message(user, message_id)`; `list_folders(user, top=None)`; `get_attachments(user, message_id)`; `mark_read(user, message_id, is_read=True)`; `move_email(user, message_id, destination_folder_id)`; `delete_message(user, message_id)` → `{}`; `list_events(user, top=25, select=None, filter_query=None)`; `create_event(user, event)`; `close()`.

### `TeamsConnector`

```python
from connectors import TeamsConnector

teams = TeamsConnector.from_connection("con-teams")
try:
    teams.send_channel_message("<team_id>", "<channel_id>", "Daily sync finished: 120 orders.")
finally:
    teams.close()
```

- `TeamsConnector(access_token: str, timeout: int = 30)`; empty token: `ValueError: TeamsConnector requires a non-empty access_token`.
- `from_connection(slug, timeout=30)` reads `access_token` (else `RuntimeError: connection '<slug>' resolved without an access_token; returned keys: [<keys>]`) and `expires_at`. Past `expires_at`, or on a 401, it calls `resolve_connection` again (see the refresh note above).
- Methods: `list_teams(select=None, top=None)`, `list_channels(team_id, filter_query=None, top=None)`, `list_channel_messages(team_id, channel_id, orderby=None, top=None)`, `create_channel(team_id, display_name, description=None)`, `send_channel_message(team_id, channel_id, content, content_type='text')` (`text` or `html`), `get_or_create_chat(recipient)`, `get_chat_messages(chat_id, top=None)`, `send_chat_message(chat_id, content, content_type='text')`, `close()`.
- Also raises `RuntimeError: Graph created or matched a chat but returned no chat id; response keys: [<keys>]`.

### `OneDriveConnector`

```python
from connectors import OneDriveConnector

onedrive = OneDriveConnector.from_connection("con-onedrive")
try:
    data = onedrive.download_file(path="/Reports/summary.csv")
    onedrive.upload_file("summary-copy.csv", data, parent_path="/Archive")
finally:
    onedrive.close()
```

- `OneDriveConnector(access_token: str, drive_path: str = '/me/drive', expires_in: int = 3600, timeout: int = 60, connection_slug: Optional[str] = None)`; empty token: `ValueError: OneDriveConnector requires an access_token`.
- `from_connection(slug, force_refresh=False)` reads `access_token` (else `RuntimeError: Connection '<slug>' did not return an access_token`), `drive_path`, `expires_in`. A 401 re-resolves once; built without a slug: `RuntimeError: Cannot refresh OneDrive access token: ...`.
- Most methods take `item_id` or `path` (else `ValueError: Either item_id or path must be provided`): `get_drive()`, `list_files(parent_id=None, parent_path=None, page_size=200, next_link=None)`, `get_file(...)`, `download_file(...)` → `bytes`, `upload_file(name, data, mime_type='application/octet-stream', parent_id=None, parent_path=None, conflict_behavior='replace')` (over 4 MiB switches to `upload_large_file`), `upload_large_file(...)`, `create_folder(name, parent_id=None, parent_path=None, conflict_behavior='fail')`, `move_file(item_id=None, path=None, *, target_folder_id, name=None)`, `copy_file(...)`, `delete_file(...)`, `get_delta(delta_link=None)`, `close()`.

### `SharePointConnector`

```python
from connectors import SharePointConnector

sp = SharePointConnector.from_connection("con-sharepoint")
try:
    site = sp.get_site(hostname="<tenant>.sharepoint.com", site_path="/sites/Finance")
    libraries = sp.list_libraries(site["id"])
    print([lib["name"] for lib in libraries.get("value", [])])
finally:
    sp.close()
```

- `SharePointConnector(access_token: Optional[str] = None, tenant_id: Optional[str] = None, client_id: Optional[str] = None, client_secret: Optional[str] = None, expires_in: int = 3600, timeout: int = 60)`: either `access_token`, or all three app-only values (both or neither complete raise `ValueError`).
- `from_connection(slug, timeout=60)` reads `access_token` and `expires_in`; a 401 re-resolves. A client with a plain `access_token` raises `RuntimeError: Graph rejected the supplied access_token (HTTP 401); ...` on a 401.
- Methods: `search_sites(query, next_link=None)`, `get_site(site_id=None, hostname=None, site_path=None)`, `list_libraries(site_id, next_link=None)`, `list_items(drive_id, folder_id=None, folder_path=None, page_size=200, next_link=None)`, `get_item(drive_id, item_id=None, path=None)`, `download_file(drive_id, item_id=None, path=None)` → `bytes`, `upload_file(drive_id, name, data, mime_type='application/octet-stream', parent_id=None, parent_path=None, conflict_behavior='fail')` (**`data` must be a base64 string**), `create_folder(drive_id, name, parent_id=None, parent_path=None, conflict_behavior='fail')`, `move_item(drive_id, item_id=None, path=None, *, target_folder_id, new_name=None)`, `delete_item(drive_id, item_id=None, path=None)`, `list_list_items(site_id, list_id, expand_fields=True, filter=None, page_size=200, next_link=None)`, `create_list_item(site_id, list_id, fields)`, `update_list_item(site_id, list_id, item_id, fields)`, `delete_list_item(site_id, list_id, item_id)`, `close()`. `conflict_behavior`: `fail`, `replace`, `rename`.
- `ValueError`s include `search_sites requires a non-empty query`, `get_site requires either site_id, or both hostname and site_path`, `site_path must be a server-relative path such as /sites/Finance`, `upload_file takes the file's content as a base64-encoded string, not <type>`, `name must be a single folder name: '<name>'`, `move_item requires a target_folder_id`.

## Other vendor APIs

### `GoogleDriveConnector`

```python
from connectors import GoogleDriveConnector

drive = GoogleDriveConnector.from_connection("con-google-drive")
try:
    listing = drive.list_files(folder_id="<folder_id>", page_size=50)
    for item in listing.get("files", []):
        print(item["name"], item["mimeType"])
finally:
    drive.close()
```

- `GoogleDriveConnector(access_token: Optional[str] = None, service_account_info: Optional[Dict[str, Any]] = None, subject: Optional[str] = None, scope: str = <Google Drive full scope>, expires_in: int = 3600, timeout: int = 30, connection_slug: Optional[str] = None)`: give `access_token` or `service_account_info` (else `ValueError: GoogleDriveConnector requires either access_token or service_account_info`). With a service account the client renews its own token; `subject` is the user to act as.
- `from_connection(slug, force_refresh=False)` reads `service_account_info` or `service_account_json`, `access_token`, `subject`, `scope`, `expires_in`. With an OAuth token a 401 re-resolves once.
- Methods: `list_files(query=None, folder_id=None, page_size=100, page_token=None, fields=..., include_trashed=False)` (files in `files`, next page in `nextPageToken`), `get_file(file_id, fields=...)`, `download_file(file_id)` → `bytes`, `export_file(file_id, mime_type)` → `bytes`, `upload_file(name, data, mime_type='application/octet-stream', parent_folder_id=None, description=None)`, `update_file_content(file_id, data, mime_type=None)`, `create_folder(name, parent_folder_id=None)`, `delete_file(file_id)` (**permanent**), `trash_file(file_id)`, `move_file(file_id, target_folder_id, source_folder_id=None)`, `copy_file(file_id, target_folder_id=None, name=None)`, `get_start_page_token(drive_id=None)` → `str`, `list_changes(page_token, page_size=500, drive_id=None, include_removed=True, fields=...)`, `share_file(file_id, email=None, role='reader', permission_type='user', domain=None, send_notification=False)`, `list_permissions(file_id)`, `close()`.

### `SalesforceConnector`

```python
from connectors import SalesforceConnector

sf = SalesforceConnector.from_connection("con-salesforce")
try:
    accounts = sf.query("SELECT Id, Name FROM Account WHERE Industry = 'Energy'")
    new_id = sf.create("Contact", {"LastName": "Diaz", "AccountId": accounts[0]["Id"]})["id"]
finally:
    sf.close()
```

- Constructor: `SalesforceConnector(instance_url: Optional[str] = None, access_token: Optional[str] = None, client_id: Optional[str] = None, client_secret: Optional[str] = None, username: Optional[str] = None, password: Optional[str] = None, security_token: str = '', login_url: str = <Salesforce login URL>, timeout: int = 30)`. With `access_token` it is used as is, never renewed; otherwise it logs in at once with the password flow. API version `v60.0`.
- `from_connection(slug)` reads `instance_url` (else `RuntimeError: connection '<slug>' resolved without an instance_url — ...`) and `access_token` (else `KeyError`).
- Methods: `query(soql)` (follows every page), `get(sobject, record_id, fields=None)`, `create(sobject, data)` (with `id`), `update(sobject, record_id, data)`, `delete(sobject, record_id)`, `get_record_by_external_id(sobject, external_id_field, external_id)`, `upsert_by_external_id(sobject, external_id_field, external_id, data)`, `describe(sobject)`, `describe_global()`, `search(sosl)`, `get_limits()`, `get_recently_viewed()`, `get_themes()`, `get_search_layouts(sobjects)`, `get_current_user()`, `get_deleted_records(sobject, start, end)`, `get_updated_records(sobject, start, end)`, `publish_platform_event(event_name, event_data)`, `composite_request(body)`, `send_http_request(method, endpoint, params=None, body=None)` (`endpoint` must be a relative path starting with `/`), bulk jobs `create_job(job_info)`, `upload_job_data(job_id, records=None, csv_data=None)`, `set_job_state(job_id, state)` (`UploadComplete` or `Aborted`), `get_job_info(job_id)`, `list_jobs(job_type=None)`, `get_job_results(job_id)` → CSV `str`, `delete_job(job_id)`, `close()`.
- Prefer `upsert_by_external_id` over `create` where a retry could duplicate.

### `HubSpotConnector`

```python
from connectors import HubSpotConnector

hubspot = HubSpotConnector.from_connection("con-hubspot")
try:
    page = hubspot.list_objects("contacts", properties=["email", "firstname"], limit=50)
    for contact in page.get("results", []):
        print(contact["id"])
finally:
    hubspot.close()
```

- `HubSpotConnector(access_token: str, timeout: int = 30)`. `from_connection(slug)` reads `token`, else `access_token` (else `RuntimeError: connection '<slug>' resolved without a token or access_token; ...`). Not renewed during the run.
- Methods: `list_objects(object_type, properties=None, limit=100, after=None)`, `get_object(object_type, object_id, properties=None)`, `create_object(object_type, properties)`, `update_object(object_type, object_id, properties)`, `delete_object(object_type, object_id)`, `search_objects(object_type, filters=None, sorts=None, properties=None, limit=100, after=0)`, `batch_create_objects(object_type, records)` and `batch_update_objects(object_type, records)` (1 to 100 records; updates are `{"id", "properties"}`), `create_association(from_object_type, from_object_id, to_object_type, to_object_id, association_data=None)`, `get_associations(object_type, object_id, to_object_type)`, `get_properties(object_type)`, `get_owners(email=None)`, `create_list(list_data)`, `get_list(list_id)`, `add_contacts_to_list(list_id, contact_ids=None, emails=None)`, `list_contacts(properties=None, limit=100)`, `list_companies(...)`, `list_deals(...)` (first page only), `close()`.
- `ValueError`s: `batch_create_objects requires at least one record`, `a HubSpot batch accepts at most 100 records; got <n>`, `batch update record <position> carries no id; ...`, `create_list requires a list definition`, `add_contacts_to_list requires contact_ids or emails`.

### `CosentialConnector`

```python
from connectors import CosentialConnector

cosential = CosentialConnector.from_connection("con-cosential")
try:
    found = cosential.search_contacts("Diaz", size=20)
    print(found)
finally:
    cosential.close()
```

- `CosentialConnector(firm_id, username: str, password: str, api_key: str, base_url: str = <Cosential default URL>, client=None)`. `firm_id` is an integer (or a string of one); `base_url` must be an https URL on Cosential's own domain; leave `client` out.
- `from_connection(slug)` reads `firmId`/`firm_id`, `username`, `password`, `apiKey`/`api_key`, `baseUrl`/`base_url`; a missing one of the first four raises `RuntimeError: connection '<slug>' did not resolve to a usable Cosential credential (...)`.
- Methods return Cosential's JSON; paging is `size` and `from_`; `**paging` accepts only `size`, `from_`, `include_deleted` (else `TypeError: unexpected keyword argument(s): [<names>]`). Areas: companies (`list_companies`, `get_company_schema`, `list_company_contacts`, `search_companies`), contact search (`search_contacts`, `search_contacts_exact_match`, `search_contacts_by_company_name`, `search_contacts_wildcard`, `search_contacts_fuzzy`, `search_contacts_proximity`, `search_contacts_range`, `search_contacts_with_operators`, `search_contacts_advanced`), contacts (`create_contacts`, `get_contact`, `list_contacts`, `update_contact`, `delete_contact`), contact addresses (`create_contact_addresses`, `update_contact_address`, `delete_contact_address`, `delete_all_contact_addresses`), projects (`find_projects_by_name`, `find_projects_by_number`), personnel (`list_personnel`, `get_personnel_changes`), emails (`list_emails`, `create_email_attachments`, `upload_email_attachment_from_url`, `upload_email_attachment_base64`, `upload_email_attachment_file`, `delete_email_attachment`), opportunities (`list_opportunities`, `get_opportunity_revenue`, `list_opportunity_revenue`, `get_revenue_changes`), other (`list_call_logs`, `list_currencies`, `list_leads`, `list_firm_orgs`, `close`).
- Raises `ConnectorError`, for example `config_error: cosential firmId must be an integer`, `upstream_error: cosential token request returned HTTP <status>`, `upstream_error: cosential <operation> returned HTTP <status>`, and the `network_error` / `ssrf_blocked` errors of `HttpConnector`.

### `ProcoreConnector`

```python
from connectors import ProcoreConnector

procore = ProcoreConnector.from_connection("con-procore", company_id=12345)
try:
    projects = procore.list_projects(filters={"status": "Active"}, per_page=50)
    rfis = procore.list_rfis(projects[0]["id"])
finally:
    procore.close()
```

- `ProcoreConnector(access_token, company_id=None, api_url=<Procore API default>, timeout=30)`; without a token: `ValueError: ProcoreConnector needs an access_token; ...`.
- `from_connection(slug, company_id=None, api_url=<Procore API default>, timeout=30)` reads `token` or `access_token`, and `instance_url` (replaces `api_url`). A 401 re-resolves once.
- `set_company(company_id)` sets the `Procore-Company-Id` header; company-level calls without one raise `ValueError: This Procore operation needs a company: call set_company(company_id) first`.
- About 70 `list_*`, `get_*`, `create_*`, `update_*` methods returning Procore's JSON, in these areas: company and user, projects, vendors, setup (cost codes, trades, locations), RFIs and submittals, documents and drawings, meetings and tasks, daily logs, quality and safety (observations, punch items, inspections, incidents), photos, bidding. Lists: `list_x(project_id, filters=None, page=1, per_page=100, params=None)` (company-level lists have no `project_id`); **only one page comes back**, ask for the next with `page`. Creates and updates take the record dict (`create_rfi(project_id, data)` sends `{"rfi": data}`). `upload_file(project_id, name, data, mime_type='application/octet-stream')` returns the upload's `uuid`.

## `HttpConnector` (any outside HTTP API)

```python
from connectors import HttpConnector
from pivotly import get_privileged_secret

api_key = get_privileged_secret("weather-api-key")
http = HttpConnector(timeout=20, default_headers={"Accept": "application/json"})

response = http.request("GET", "https://api.example.com/v1/forecast",
                        headers={"X-Api-Key": api_key.get_raw()},
                        params={"city": "Lisbon"})
if not response.ok:
    raise SystemExit(f"Weather API answered {response.status_code}")
print(response.body["temperature"])
```

- **Constructor:** `HttpConnector(*, timeout: Optional[int] = None, default_headers: Optional[Mapping[str, str]] = None)`. `timeout`: 30 when `None`, 0 or invalid; capped at 120.
- **`request(method: str, url: str, *, headers=None, params=None, body=None, data=None, timeout=None) -> HttpResponse`.** `body` is sent as JSON; `data` as a raw or form body; per-call `headers` win over `default_headers`.
- **`HttpResponse`:** `status_code`, `headers`, `body` (parsed JSON, else text), `ok` (200 to 299).
- A 4xx or 5xx does **not** raise: check `response.ok`. No retries.
- Only public hosts: private, loopback and other non-public addresses are refused. Up to 5 redirects; a redirect to another host or from https to http keeps only harmless headers (so an `Authorization` or API-key header is not sent on). Responses over 100 MiB are refused.
- No `from_connection`, no `close()`. Take the API key from `get_privileged_secret`, or call `resolve_connection` for a connection's token.
- Keep the outside API's base URL in an `env` variable rather than in the source.

| `ConnectorError` text | Cause |
|---|---|
| `ssrf_blocked: unsupported URL scheme: '<scheme>'`, `ssrf_blocked: URL has no host`, `ssrf_blocked: malformed URL` | Bad URL |
| `ssrf_blocked: blocked non-global address: <host>` | Host is not public |
| `ssrf_blocked: DNS resolution failed for <host>`, `ssrf_blocked: no addresses resolved for <host>` | Name does not resolve |
| `network_error: request timed out (<ExceptionName>)`, `network_error: connection failed (<ExceptionName>)` | `retryable` is `True` |
| `network_error: TLS failure (<ExceptionName>)`, `network_error: request failed (<ExceptionName>)` | Other transport errors |
| `upstream_error: too many redirects (>5)` | |
| `upstream_error: response exceeds 104857600 bytes` (or `... (declared)`) | Too large |

## `SSMTunnelConnector` (a host reached through AWS SSM)

```python
from connectors import PostgresConnector, SSMTunnelConnector
from pivotly import get_privileged_secret

key_id = get_privileged_secret("aws-access-key-id")
key_secret = get_privileged_secret("aws-secret-access-key")
db_password = get_privileged_secret("orders-db-password")

with SSMTunnelConnector(instance_id="i-0123456789abcdef0",
                        remote_host="orders-db.internal.example.com", remote_port=5432,
                        region="eu-west-1",
                        aws_access_key_id=key_id.get_raw(),
                        aws_secret_access_key=key_secret.get_raw()) as tunnel:
    db = PostgresConnector(host="127.0.0.1", port=tunnel.local_port, database="orders",
                           user="reporter", password=db_password.get_raw())
    try:
        print(db.query("SELECT count(*) AS n FROM orders"))
    finally:
        db.close()
```

- `SSMTunnelConnector(*, instance_id: str, remote_host: str, remote_port: int, region: str, aws_access_key_id: str, aws_secret_access_key: str, local_port: int = 0, timeout: int = 30)`, keyword-only. `local_port=0` picks a free port, read from `tunnel.local_port`. `timeout` is how long to wait for the tunnel.
- Use it in `with`; leaving the block (or `close()`) stops the session. No `from_connection`: AWS keys come from secrets.
- A script that uses it runs with higher process limits (see `runtime-and-sandbox.md`).
- Raises `RuntimeError: SSM tunnel to <host>:<port>: aws ssm start-session exited before the tunnel opened: ...`, `RuntimeError: SSM tunnel to <host>:<port> failed to open within <timeout>s (check AWS CLI v2 + session-manager-plugin, credentials, and StartSession permission on <instance_id>): ...`, or `FileNotFoundError: [Errno 2] No such file or directory: 'aws'` when the AWS CLI is missing.

## Not for user scripts

- **The connector-lane packages** are rejected by the import gate, and a job's package list cannot re-admit them: `connector_lib`, the SDK's connector-modules package and its connector-context module. An `Import not allowed: <name>` naming one of them means the script imported a connector-lane package; import the classes from `connectors` (or `connector_helpers`) instead.
- **The SDK's script-contract package** (`IdentityContext`, `ScriptResult`, `ScriptContext`, `capability_triggers`, `env_contract`) may be imported, but the Runner runs a user script top to bottom and never calls a `run(ctx)` function or passes these objects. They describe the connector lane. Don't build a user script around them.
