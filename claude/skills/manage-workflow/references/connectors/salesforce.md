# Salesforce (`salesforce`)

Salesforce records, SOQL and SOSL queries, object metadata, Bulk API 2.0 ingest jobs, platform events and raw REST calls. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under both `salesforce` and `salesforce_connector` |
| Auth | OAuth, 3 scopes declared. The catalog's addresses are relative paths on REST API v58.0 |
| Live status | catalog only (no operation run on dev) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **Queries:** `execute_soql_query` takes SOQL in `query.q`; `execute_sosl_search` and `get_search_layouts` take their search in `query.q` too.
- **`get_account_records`, `get_case_records`, `get_contact_records`, `get_lead_records`, `get_opportunity_records`, `get_product_records`, `get_user_records`:** optional `query.select_fields`, `query.where`, `query.order_by` and `query.limit` (default 50), sent to the same query address as SOQL. That the step builds SOQL from them isn't verified: test once, or write the SOQL with `execute_soql_query`.
- **Records:** `path.objectType` and `path.recordId`; the fields go in `body` (`create_record`, `update_record`, `upsert_by_external_id`). `get_record` takes optional `query.fields`. The catalog's `objectType` list has 17 standard objects: Account, Contact, Opportunity, Case, Lead, Product2, User, Campaign, Task, Event, Note, Attachment, ContentDocument, ContentVersion, Contract, Order, Pricebook2.
- **External ids:** `path.externalIdField` + `path.externalId` (`get_record_by_external_id`, `upsert_by_external_id`); `get_external_id_fields` lists an object's candidates.
- **Changes:** `get_updated_records` / `get_deleted_records` need `query.start` and `query.end`.
- **Bulk API 2.0:** `create_job_v2` (the job in `body`), then `upload_job_data` (CSV text in `body`), `close_abort_job` (the new state in `body`), `get_job_info` until done, and `get_job_results`. Also `get_all_jobs` and `delete_job`.
- **`send_http_request`:** any REST path in `path.endpoint`; its method is stored as `path.method` too, query parameters as `query.queryParams`, plus `body`.
- **`publish_platform_event`:** the catalog marks every field optional, but the address needs `path.eventName`; the event goes in `body`. `composite_request` takes its requests in `body`.
- **Outputs** (Salesforce's API; not verified on dev):
  - a SOQL query is `{ totalSize, done, records[], nextRecordsUrl }`, so use `${<id>.records[0].Id}`;
  - `create_record` gives `{ id, success, errors }`, so `${<id>.id}`;
  - `get_record` gives the record's fields at the top level, e.g. `${<id>.Name}`;
  - `update_record` and `delete_record` answer with no body.

## Traps

- `when_record_created` and `when_record_modified` aren't subscriptions in the catalog: it sends them as a `POST` to the object's create address and a `PATCH` to the record, the same calls as `create_record` and `update_record`. **Don't use them:** not as a trigger (a Pivotly webhook trigger starts a workflow), and not as a write (use `create_record` / `update_record`).
- The connector's description mentions OData, but since Core 00282 no active operation uses the OData fields (`$filter`, `$top`, `$skip`).
- Custom objects (`…__c`) aren't in the catalog's `objectType` list and weren't tried.
- A query stops at Salesforce's batch size: `done: false` with a `nextRecordsUrl` means there's more (Salesforce's API).
- CRM records are other people's data: read only what the user asked for.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `salesforce.<operation> returned HTTP 4xx/5xx` + text | Salesforce refused the call | Read Salesforce's text (its API answers a list of `{ message, errorCode }`): a field that doesn't exist, a bad SOQL clause, or a missing permission |
