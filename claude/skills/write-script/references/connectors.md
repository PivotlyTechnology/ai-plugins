# Connectors: talking to outside systems (doc §8)

Read this when a script must reach a database, a SaaS API, an e-mail or chat service, an AI model, cloud storage or any other outside system. This file has the rules. For the arguments of a method, and for how to build a class, search the catalog, `references/connectors-catalog.md`, for the heading of the class (`` #### `SlackConnector` ``) and read that entry only. The catalog has all 89 classes of SDK 1.0.133. Errors are in `references/errors.md`.

Connector methods that create, update, delete, upload, share, send or run something are **side effects**, and so is every statement that changes a database. List them before any save, `test_run` or `run`.

## Import

- `from connectors import PostgresConnector` and `from connector_helpers import PostgresConnector` give the same class. Both modules pass the Runner's gate.
- **Import the connector, never its driver** (`psycopg2`, `pymysql`, `sqlite3`, `smtplib`, `paramiko` and so on), even where the gate would let the driver through. The connector loads it. The Runner installs every driver extra, so nothing needs installing.
- Use the exact class name from the catalog (`references/connectors-catalog.md`). Any other name fails with `ImportError`, including classes that exist only in later SDK versions: `PostHogConnector` (first in 1.0.136) and `CircleCIConnector` (in no tagged release yet). Don't offer them.
- `ElasticsearchConnector` isn't importable in 1.0.133. `HttpResponse` isn't exported either; you only get it back from `HttpConnector.request`.
- The connector-lane packages (`connector_lib`, and the two whose names are `pivotly` followed by `_connectors` and by `_ctx`) and `connector_runtime` are refused by the gate. So is anything you would import from them, such as `ConnectorError` or a `Settings` object. An `Import not allowed: <name>` that names one of them means: import the class from `connectors` instead.

## Credentials: two ways to build a connector

1. **From a Pivotly connection (preferred):** `X.from_connection('<connection-slug>')`.
   - Write the call literally (`PostgresConnector.from_connection('warehouse-pg')`), never through a variable, alias or `getattr`. The Runner mints the connection token only when it finds a call named `from_connection` or `resolve_connection` in the source.
   - Call it at the top of the script. The connection token lives 60 seconds from just before the process starts.
   - The connection must be of the kind the class expects. The catalog (`references/connectors-catalog.md`) lists the keys that 19 classes read; for the others the keys aren't documented (gap). When a key is missing, the class raises its own error, usually `RuntimeError` or `ConnectorError` `config_error`, and often lists the keys that came back. Seven classes raise a bare `KeyError: '<key>'` instead: `PostgresConnector`, `MySQLConnector`, `SQLServerConnector`, `OracleConnector`, `EmailConnector`, `OutlookConnector` and `SalesforceConnector`. Tell the user that the connection doesn't fit the class.
   - The connection itself is set up by an admin, never by the script.
2. **With the constructor:** pass secret values as plain strings from `get_privileged_secret('<key>').get_raw()`. Never hardcode a token, key or password. Keep hosts and user names in `env` variables.
   - Some constructors take a settings or auth object from a connector-lane package, or always raise. The catalog says so; use `from_connection` for them.

## Classes that resolve their connection again

The 24 classes marked "Resolves its connection again" in the catalog call `resolve_connection` when the vendor rejects the access token during a later method call, and retry. All but `ClickUpConnector` pass `force_refresh=True`.

- That call needs the connection token, which expires 60 seconds after the run starts. After that, the refresh fails and the method raises. Keep such work short, or expect the error and run the script again.
- A class that you built with a plain `access_token`, without `from_connection`, has no connection to ask. On a 401, `BusinessCentralConnector`, `ExcelConnector`, `GmailConnector`, `GoogleDriveConnector`, `GoogleSheetsConnector`, `OneDriveConnector` and `SharePointConnector` then raise a `RuntimeError` that tells you so. `TeamsConnector` and `ProcoreConnector` raise `HTTPError`.

## When a class connects, and how to close it

- It connects in its constructor, so a wrong host or password fails there: `PostgresConnector`, `MySQLConnector`, `SQLServerConnector`, `OracleConnector`, `SQLiteConnector` and `EmailConnector`. `SalesforceConnector` logs in there too when you give it no `access_token`.
- It connects when its `with` block starts: `SSMTunnelConnector`.
- It connects on the first call: all others. `MongoDBConnector` already builds its client in the constructor, so a `mongodb+srv` address can fail there.

**Close it in a `finally` block,** so that it also happens after an error. Every class has `close()`, except `HttpConnector`, which has nothing to close. Only `AirtableConnector`, `AnthropicConnector`, `GoogleGeminiConnector`, `MetabaseConnector`, `SnowflakeConnector` and `SSMTunnelConnector` work in a `with` block. Any other class raises `TypeError` there.

```python
from connectors import PostgresConnector

db = PostgresConnector.from_connection('orders-db')
try:
    rows = db.query('SELECT id, name FROM customers WHERE region = %s', ['emea'])
finally:
    db.close()
```

## Outgoing HTTP: `SafeHttpClient`

59 classes send HTTP through the SDK's `SafeHttpClient` (the catalog says which). It:

- accepts only `http` and `https`, and refuses a host that is or resolves to a private, loopback, link-local, multicast or reserved address (`ssrf_blocked`). It checks every redirect hop too;
- follows at most 5 redirects. On a redirect to another host, or from `https` to `http`, it keeps only `accept`, `accept-charset`, `accept-encoding`, `accept-language`, `content-type`, `user-agent` and `traceparent`. A 303, or a 301/302 after a POST, becomes a GET without a body;
- refuses a response over 100 MiB (or a lower cap an operation sets);
- caps every timeout at 120 seconds; a timeout that isn't a positive finite number falls back to the client's default (30 seconds unless the class sets another).

So these classes can't reach internal hosts or an SSM tunnel's local port. 15 classes use `requests` directly, and the rest use a driver or vendor library; the checks above don't apply to them.

**Pass a timeout below the run's own limit.** That limit is 30 seconds by default, the same as the default timeout of most classes. Use 20 or less, or the Runner can stop the script before you see the error, and its output is lost.

## Write switches

- Some classes refuse writes unless allowed. With the constructor, pass the switch (usually `allow_writes=True`). With `from_connection`, the connection's own setting decides, and the script can't override it.
- A refused write raises before any call: `ConnectorError` `config_error` with `detail={'reason': 'writes_disabled'}`, or `PermissionError: writes are refused: this connection does not allow writes` for `MongoDBConnector` and `RabbitMQConnector`.
- Turning on a write switch is a side effect to flag (SKILL.md, rule 1).

## A POST can be sent twice

These 15 classes send a failed request again by themselves, a POST too:

- up to three more times, after a 429, 500, 502, 503 or 504 and after a lost answer: `ExcelConnector`, `GoogleDriveConnector`, `HubSpotConnector`, `OneDriveConnector`, `OutlookConnector`, `ProcoreConnector`, `SalesforceConnector`, `ServiceNowConnector`, `SharePointConnector`, `TeamsConnector` and `ZohoCrmConnector`. After the last try they raise `requests.exceptions.RetryError` (a status) or `requests.exceptions.ConnectionError` (no answer), without the vendor's reason;
- up to two more times, after throttling, a server error or a lost answer: `AwsBedrockConnector`, `AwsLambdaConnector`, `AwsS3Connector` and `AwsSnsConnector`.

So one call can create the same record, send the same message or run the same function twice. Prefer a call that is safe to repeat, such as Salesforce `upsert_by_external_id`. The other classes don't repeat a POST that changes something after a server error or a lost answer. If your script repeats one itself, first check whether it already worked.

## Lists: one page or all

**A list often returns one page only, without a warning.** How you get the next page differs by class, and sometimes by method. The argument must be in the method's signature in `references/connectors-catalog.md` (for a dict, only its name is there), so check it there first. A class named alone stands for all its `list_...` and `search...` methods. A list without a row in the two tables, and not named below them, has no argument for the next page: you get one answer, even when the vendor holds more.

To read on, pass the value from the last answer back, until that value is missing or empty:

| Class and methods | Pass | Value from the last answer |
|---|---|---|
| `GoogleDriveConnector` `list_files`, `list_changes`; `GmailConnector` `search_messages`; `GoogleGeminiConnector` | `page_token=` | `nextPageToken` |
| `DatabricksConnector` (not `list_warehouses`); `GCSConnector` | `page_token=` | `next_page_token` |
| `ZohoCrmConnector` `list_records`, `list_related_records` | `page_token=` | `info.next_page_token` |
| `ZohoCrmConnector` `list_record_emails` | `index=` | `info.next_index` |
| `JiraConnector` `search_issues` | `next_page_token=` | `nextPageToken` |
| `OneDriveConnector` `list_files`; `SharePointConnector`; `ExcelConnector` `search_workbooks` | `next_link=` | `@odata.nextLink` |
| `OneDriveConnector` `get_delta` | `delta_link=` | `@odata.nextLink`. The last page has `@odata.deltaLink` instead: keep it for your next run |
| `AwsSnsConnector` (not `list_topic_tags`) | `next_token=` | `next_token` |
| `AzureBlobStorageConnector` | `marker=` | `next_marker` |
| `OtterConnector` `list_conversations`; `SentryConnector` (not `list_tags`); `RedisConnector` `scan_keys`; `GitHubConnector` `list_webhook_deliveries` | `cursor=` | `next_cursor` |
| `ChartmogulConnector` | `cursor=`, one of the names that `**paging` takes | `next_cursor` |
| `SlackConnector` `list_conversations`, `list_users`, `get_conversation_history`, `get_thread_replies` | `cursor=` | `response_metadata.next_cursor` |
| `VercelConnector` (not `list_environment_variables`) | `cursor=` | `pagination.next` |
| `McpClientConnector` | `cursor=` | the server's `nextCursor` |
| `LinearConnector` | `cursor=` | `end_cursor`, while `has_next_page` is true |
| `ShopifyConnector` (not `list_fulfillment_orders`) and its `get_metafields` | `after=` | `end_cursor`, while `has_next_page` is true |
| `OpenAIConnector` `list_files`, `list_batches` | `after=` | `next_cursor` |
| `HubSpotConnector` `list_objects`, `search_objects`; `BambooHRConnector` `list_employees` | `after=` | the vendor's cursor, in the vendor's own answer |
| `AnthropicConnector` `list_models` | `after_id=` | the vendor's cursor, in the vendor's own answer |
| `AnthropicConnector` `list_files` | `page=` | the vendor's cursor, in the vendor's own answer |
| `DocuSignConnector` `list_agreements` | `ctoken=` | the vendor's token, in the vendor's own answer |
| `RedisConnector` `stream_read` | `after_id=`, not together with `reverse=True` | `last_id` |
| `KeycloakConnector` (not `list_realms`, `list_user_sessions`, `list_user_roles`) | `first=` | `next_first` |
| `AirtableConnector` `list_bases`, `list_records` | `offset=` | `offset` |
| `PrometheusConnector` `list_rules` | `group_next_token=` | `next_token` |
| `CloudflareConnector` `list_accounts`, `list_zones`, `list_dns_records`, `list_kv_namespaces`; `GitHubConnector` (not `list_webhook_deliveries`, `list_directory`) and its `get_commit`, `compare_commits`; `SupabaseConnector` `list_users` | `page=` | `next_page` |
| `AwsBedrockConnector` `list_inference_profiles`, `retrieve`; `AwsLambdaConnector` (not `list_tags`); `AwsS3Connector`; `ConfluenceConnector` | `page={'cursor': ...}` | `next_cursor` |
| `GoogleAnalyticsConnector`; `GoogleCalendarConnector` | `page={'page_token': ...}` | `nextPageToken` |
| `SendGridConnector` `list_contacts`, `list_contact_lists`, `list_templates` | `page={'page_token': ...}` | the vendor's token, in the vendor's own answer |
| `GoogleBigQueryConnector` and its `get_query_results` | `page={'pageToken': ...}` | `next_page_token` |
| `XConnector` `search_users`, `list_followers`, `list_following`, `list_bookmarks`, `get_list_posts`, `list_dm_events`, `list_activity_subscriptions` | `page={'next_token': ...}` | `meta.next_token` |
| `XConnector` `search_recent_posts`, `search_all_posts`, `get_user_mentions` | `search={'next_token': ...}` | `meta.next_token` |
| `SupabaseConnector` `select_rows`, `list_files` | `options={'offset': ...}` | `next_offset` |
| `IntercomConnector` `list_contacts`, `list_conversations` | `params={'starting_after': ...}` | `pages.next.starting_after` |
| `IntercomConnector` `search_contacts`, `search_conversations`, `search_tickets` | `params={'query': ..., 'pagination': {'starting_after': ...}}` | `pages.next.starting_after` |
| `NotionConnector` `search`, `query_data_source` | `options={'start_cursor': ...}` | `next_cursor` |
| `NotionConnector` `list_users`, `list_comments`, `get_page_property`, `get_block_children` | `paging={'start_cursor': ...}` | `next_cursor` |
| `ZoomConnector` and its `get_meeting_recordings` | `values={'next_page_token': ...}` | `next_page_token`, when Zoom sends one |
| `WhatsAppBusinessConnector` | `values={'after': ...}` | `paging.cursors.after`, while `paging.next` is there |
| `DiscordConnector` `list_messages` | `values={'before': ...}`; a call takes only one of `before`, `after` and `around` | the id of the oldest message on the page (with `after`: of the newest) |
| `DiscordConnector` `list_guilds`, `list_guild_members`, `list_reaction_users` | `values={'after': ...}` | the highest server id or user id on the page |
| `DiscordConnector` `list_public_archived_threads`, `list_private_archived_threads` | `values={'before': ...}` | Discord expects a time here: when the last thread on the page was archived, not its id |
| `ClickUpConnector` `list_task_comments` | `start=` and `start_id=`, always both | the date and the id of the oldest comment on the page |
| `TelegramConnector` `get_updates` | `params={'offset': ...}` | the last `update_id` plus 1 |

**Here you count up yourself**, until a page comes back empty or the answer says that it was the last one. A page with fewer items than you asked for isn't always the last:

| Class and methods | Pass |
|---|---|
| `ClickUpConnector` `list_tasks`, `search_tasks`, `list_task_templates`; `TrelloConnector` `list_card_actions` | `page=`, from 0 |
| `BambooHRConnector` `list_dataset_fields`; `ProcoreConnector` (not `list_specification_sections`, `list_bid_package_documents`) and its `get_folder`; `SlackConnector` `search_messages`; `ZendeskConnector` (not `list_ticket_fields`); `ZohoCrmConnector` `search_records`, `list_users` | `page=`, from 1 |
| `RabbitMQConnector` `list_exchanges`, `list_queues`, `list_connections`, `list_channels` | `page=`, from 1 to the `page_count` in RabbitMQ's answer. RabbitMQ refuses a later page |
| `WorkdayConnector`: every method with a `page` argument | `page=`, from 1 to the `Total_Pages` in Workday's XML answer |
| `RedisConnector` `search`; `ServiceNowConnector` and its `query_records`; `GoogleAnalyticsConnector` `query_audience_export` | `offset=` |
| `JiraConnector` `list_assignable_users`, `list_projects`, `list_comments` | `start_at=` |
| `MongoDBConnector` `find`; `ExcelConnector` `list_tables`, `list_table_rows` | `skip=` |
| `DocuSignConnector`: every method with a `start_position` argument | `start_position=` |
| `CosentialConnector`: every method with a `from_` or `**paging` argument | `from_=` |
| `BusinessCentralConnector` | `pagination={'top': ..., 'skip': ...}` |
| `MailchimpConnector` (not `search_contacts`, `list_webhooks`) | `page={'count': ..., 'offset': ...}` |
| `MauticConnector` (not `list_contact_activity`, `list_webhook_triggers`) | `page={'start': ..., 'limit': ...}` |
| `MauticConnector` `list_contact_activity` | `page={'page': ..., 'limit': ...}` |
| `BaserowConnector` `list_rows` | `page={'page': ..., 'size': ...}`, while `next` in the answer is set |
| `SendGridConnector` `list_blocks` | `page={'limit': ..., 'offset': ...}` |
| `SendGridConnector` `list_global_unsubscribes`, `list_spam_reports` | `window={'limit': ..., 'offset': ...}` |
| `MailjetConnector` and its `get_email_statistics` | `values={'limit': ..., 'offset': ...}` |
| `MetabaseConnector` `list_dashboards`, `list_collection_items`, `list_users`, `search_items`, `list_task_runs` | `filters={'limit': ..., 'offset': ...}` |
| `TrelloConnector` `list_board_actions` | `paging={'limit': ..., 'page': ...}`, from 0 |
| `IntercomConnector` `list_companies`, `list_contact_notes` | `params={'page': ..., 'per_page': ...}` |
| `EasyparserConnector` `search`, `get_offers`, `get_seller_products` | `pages={'min_page': ..., 'max_page': ...}`, at most 5 pages in a call |

- **These read every page for you:**
  - `AirtableConnector` `list_all_records`, `BaserowConnector` `iter_rows`, `GoogleCalendarConnector` `sync_events`, `OtterConnector` `iter_conversations`, `QuickBooksOnlineConnector` `iter_query` and `SalesforceConnector` `query`;
  - `iter_pages` of `DatabricksConnector`, `GCSConnector`, `ShopifyConnector` and `GoogleBigQueryConnector`. In BigQuery it raises `ConnectorError` while the query job still runs (check `get_job_status`, then try again), and after 10,000 pages;
  - `iter_items` of `CloudflareConnector`, `KeycloakConnector` and `SentryConnector`. It stops after 1,000 pages without an error;
  - `TodoistConnector` and its `filter_tasks`, and `RetellAiConnector` (not `list_knowledge_bases`). They raise `ConnectorError` after 100 pages.
- **These stop after `max_pages`, without an error:** the methods of `NotionConnector` and `ChartmogulConnector` in the first table (1 page by default, at most 50), and `GraphQLConnector` `run_paged_query` (`options={'max_pages': ...}`, 10 by default, at most 100; `complete` is `False` when more are left).
- **You write the paging into the request yourself** in `QuickBooksOnlineConnector` `query` (`STARTPOSITION` and `MAXRESULTS`), `ZohoCrmConnector` `query_records` (in the query text) and `GoogleAnalyticsConnector` `run_report` (Google's `limit` and `offset`, in `report`). `BambooHRConnector` `query_dataset` sends `values` to BambooHR unchanged, so only a key that BambooHR knows can page it.
- **These have no way to the next page:**
  - ask for more at once with `top=` in `OutlookConnector` `list_messages`, `list_events`, `list_folders` and `TeamsConnector` `list_teams`, `list_channels`, `list_channel_messages`, `get_chat_messages`; with `limit=` in `TrelloConnector` `list_board_labels`; with `page_size=` in `TwilioConnector` `list_accounts`, `list_call_recordings`, `list_messaging_services`. In Twilio's `list_messages`, `list_calls` and `search_phone_numbers` it is `filters={'page_size': ...}`;
  - `HubSpotConnector` `list_contacts`, `list_companies` and `list_deals` take only `limit=`. Use `list_objects`, which has `after=`;
  - there is nothing to ask with in `HubSpotConnector` `get_owners`, `get_associations`, `GoogleDriveConnector` `list_permissions`, `SalesforceConnector` `search`, `list_jobs`, the lists and searches of `GrafanaConnector`, and `ShopifyConnector` `list_fulfillment_orders` (the first 50; `has_next_page` says whether there are more).
- **A query or a read can return only a part too:**
  - `MongoDBConnector` `find`, `SupabaseConnector` `select_rows` and `DatabricksConnector` `read_rows` return 100 rows unless you pass a `limit` (in Supabase a key of `options`; at most 1,000, or 10,000 in Databricks);
  - `DatabricksConnector` `execute_sql` and `read_rows` return the first chunk. While `next_chunk_index` isn't `None`, read on with `get_statement_result(statement_id, chunk_index=...)`. When `state` isn't `SUCCEEDED`, `execute_sql` returns no `rows` at all, and `read_rows` raises `ConnectorError`. A failed statement raises in both;
  - `GoogleBigQueryConnector` `run_query` returns the first page, and no rows while `job_complete` is `False`. `iter_pages('get_query_results', job=result['job'])` reads them all;
  - `RedisConnector` `search` and `vector_search` return 10 matches, and `scan_keys`, `stream_read`, `stream_group_read` and `subscribe` about 100 entries, unless you ask for more (at most 1,000). `hash_get` without `fields`, `list_range`, `set_members` and `sorted_set_range` don't cut: above 1,000 items they raise `ConnectorError`;
  - `RabbitMQConnector` `consume_messages` and `get_messages_http` return 10 messages unless you pass `max_messages` (at most 500). So does `receive` on the object from `open_consumer`, but to get more than 10 at once, also pass `prefetch=` to `open_consumer`;
  - `MetabaseConnector` `run_query` and `run_native_query` return at most 2,000 rows. The export methods set no such limit;
  - `PrometheusConnector` `instant_query` and `range_query` return at most 1,000 series unless you pass `max_series` (at most 10,000). An answer with series also has `truncated`, which says whether some are missing;
  - `OpenAIConnector` `get_batch_results` puts only the first 100 results in `results`. `truncated` says whether there are more, and the saved Pivotly file (`file`) has them all;
  - `VercelConnector` `get_deployment_events` returns 100 events unless you pass `limit` (at most 1,000), and `MicrosoftEntraConnector` `find_user` at most 10 users.
- **A list inside one record can be cut too, without a warning:**
  - `ShopifyConnector`: `get_order` gives the first 100 line items and 20 fulfillments, `get_draft_order` 100 line items, `get_product` 100 variants, `get_collection` 50 products, `get_inventory_item` 50 inventory levels, `get_customer` the 10 newest orders, each order of `list_fulfillment_orders` 100 line items, and a discount 5 codes. Read more with `graphql(...)`, or variants with `list_product_variants`;
  - `LinearConnector`: `get_issue`, `get_team`, `get_project`, `get_current_user` and each project of `list_projects` give the first 50 of every nested list, such as comments or members. `list_comments`, `list_cycles`, `list_labels` and `list_workflow_states` read theirs page by page.

## Headers on calls with no readable URL

`GraphQLConnector(endpoint, headers=...)`, `EmailConnector.send(..., headers=...)` and `RabbitMQConnector.publish_message(..., headers=...)` have a target the gate can't read. Their `headers` must be a literal dict without `Authorization`. For `HttpConnector.request`, write the URL as a literal or a module constant and the headers as a literal dict (see `references/runtime-and-sandbox.md`, identity rules).

## Messages to people

Only `send_email` asks the notification gate. **Run `apply_gate` before sending through Outlook, Teams or another channel,** and send the values it returns (`references/messaging.md`).

## Errors

Most classes raise `ConnectorError`, which a script can't import. Catch `Exception` and read `getattr(e, 'code', None)`; re-raise when there is no code. Codes and messages: `references/errors.md`. The catalog names what each class can raise: `requests.exceptions.HTTPError` has `e.response` set, and driver exceptions pass through unchanged.

A vendor's answer isn't described here. Print it once in a test run before you read keys from it ("Never guess a key" in `references/pivotly-api-auth.md`).

## SQL connectors

### Placeholders

Never put a value into the SQL text yourself. Each class has its own placeholder:

| Class | Placeholder | Pass the values as |
|---|---|---|
| `PostgresConnector` | `%s` | a list |
| `MySQLConnector` | `%s` | a tuple |
| `SQLServerConnector` | `?` | a list |
| `OracleConnector` | `:1`, `:2`, or `:name` | a list, or a dict for names. The rows have their column names in lower case. |
| `SQLiteConnector` | `?` | a tuple |
| `SnowflakeConnector` `execute_sql` | `?` | a list |
| `DatabricksConnector` `execute_sql` | `:name` | a dict |
| `GoogleBigQueryConnector` `run_query` | `@name` or `?` | `query_config={'queryParameters': [...], 'parameterMode': 'NAMED'}` (or `'POSITIONAL'`), in BigQuery's own format |

### Dates and decimals

Rows from PostgreSQL, MySQL, SQL Server, Oracle and Snowflake can hold real `datetime`, `date` and `Decimal` values, as the database driver returns them. Print them with `json.dumps(rows, default=str)`, and convert them before they go into `data` for a Pivotly call (`references/pivotly-api-auth.md`).

### When a change is saved

The same rules hold for `PostgresConnector`, `MySQLConnector`, `SQLServerConnector`, `OracleConnector` and `SQLiteConnector`. Autocommit is off.

- **`execute` and `execute_many` commit right after their statement.** The commit saves everything that is still open on the connection. So two `execute` calls can't be undone together.
- **`query` and `query_one` never commit.** A change sent through them, such as `INSERT ... RETURNING id`, is lost unless you call `commit()`. `close()` doesn't save it, and neither does the end of the script.
- **To save several changes together,** run them on a cursor of `db.conn`, and call `commit()` once (second sample).
- **After a failed statement, call `rollback()`.** PostgreSQL refuses every later statement until you do: `current transaction is aborted, commands ignored until end of transaction block`. In the other four, what worked before the failure stays open, for example the first rows of an `execute_many`. The next `execute` would then save it.

Both samples use `PostgresConnector`. For another class, change the placeholders. `RETURNING` doesn't exist in every database either.

A change through `query_one`:

```python
row = db.query_one('INSERT INTO orders (customer, amount) VALUES (%s, %s) RETURNING id',
                   ['Acme', 25])
db.commit()
```

Two changes, saved together or not at all:

```python
cur = db.conn.cursor()
try:
    cur.execute('UPDATE accounts SET balance = balance - %s WHERE id = %s', [25, 1])
    cur.execute('UPDATE accounts SET balance = balance + %s WHERE id = %s', [25, 2])
    db.commit()
except Exception:
    db.rollback()
    raise
```

## The SSM tunnel

A database on a private network, reached through an EC2 instance. The rules are in the entry of `SSMTunnelConnector` in `references/connectors-catalog.md`.

```python
from pivotly import get_privileged_secret
from connectors import SSMTunnelConnector, PostgresConnector

key_id = get_privileged_secret('aws-key-id')
key_secret = get_privileged_secret('aws-key-secret')
db_password = get_privileged_secret('warehouse-db-password')

with SSMTunnelConnector(instance_id='i-0123456789abcdef0', remote_host='10.0.1.20',
                        remote_port=5432, region='eu-west-1',
                        aws_access_key_id=key_id.get_raw(),
                        aws_secret_access_key=key_secret.get_raw()) as tunnel:
    db = PostgresConnector('127.0.0.1', 'warehouse', 'reporter', db_password.get_raw(),
                           port=tunnel.local_port)
    try:
        rows = db.query('SELECT count(*) AS n FROM orders')
    finally:
        db.close()
print(rows)
```
