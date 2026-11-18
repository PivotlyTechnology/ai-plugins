# HubSpot (`hubspot`)

HubSpot CRM: contacts, companies, deals, tickets, engagements, lists and associations. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under both `hubspot` and `hubspot_connector` |
| Auth | OAuth, 21 scopes. Connections made before Core 00282 lack `tickets`, `crm.objects.owners.read` and `sales-email-read`, and must be reconnected |
| Live status | `get_owners` tried on dev 2026-10-28 (a scope error on that connection); the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **Create and update:** `body` is the record's properties, for example `{ "email": "${trigger_data.email}", "firstname": "…" }`. The catalog marks the create and update bodies with HubSpot's `{ "properties": … }` wrapper, and the batch bodies with a batch wrapper: send the properties only, and confirm the final shape with one step test before relying on it.
- **Batch operations:** `body` is the list of records.
- **Search operations:** nothing required but `search_engagements`' `path.engagementType`. Filter with `body.filterPropertyName`, `body.filterOperator` (`EQ` by default; also `NEQ`, `LT`, `LTE`, `GT`, `GTE`, `BETWEEN`, `IN`, `NOT_IN`, `HAS_PROPERTY`, `NOT_HAS_PROPERTY`, `CONTAINS_TOKEN`, `NOT_CONTAINS_TOKEN`) and `body.filterValue`; more filters in `body.extra_filters`; free text in `body.search_query`. `body.search_properties` picks the returned properties, `body.search_limit` is 1–200 (default 10), `body.sortPropertyName` + `body.sortDirection` (`ASCENDING` / `DESCENDING`) sort, and `body.search_after` asks for the next page.
- **Engagements:** `path.engagementType` is `notes` (default), `calls`, `meetings`, `tasks` or `emails`.
- **`get_company`, `get_contact`, `get_deal`, `get_ticket`, `get_engagement`:** optional `query.properties` names the properties to return. **`get_owners`:** optional `query.email`.
- **`create_association`:** HubSpot's v4 default association address: both object types and ids in `path`, and a `body` the catalog requires.
- **`add_contacts_to_list`, `create_list`, `get_list`:** HubSpot's older v1 contact-lists address (catalog).
- **`when_contact_created` / `when_contact_updated`:** create a webhook subscription for a HubSpot developer app (`path.appId`, the subscription in `body`). They don't start a Pivotly workflow by themselves: a webhook trigger does that. Catalog only.
- **Outputs** (HubSpot's API; not verified on dev):
  - one record is `{ id, properties, createdAt, updatedAt, archived }`, so use `${<id>.id}` and `${<id>.properties.email}`;
  - a search is `{ total, results[], paging }`, so use `${<id>.results[0].id}`, and `${<id>.paging.next.after}` for `body.search_after`.

## Traps

- Two connector names: connections exist under `hubspot` and `hubspot_connector`. Search both before saying none exists.
- An older connection without the 00282 scopes fails `get_owners` and the ticket operations. The connection's owner reconnects it in the Portal.
- Search results are paged by HubSpot. Read `paging` before assuming you have every record.
- CRM records are other people's data: read only what the user asked for.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `This app hasn't been granted all required scopes …` | The connection's OAuth grant lacks a scope (seen on dev 2026-10-28) | The connection's owner reconnects it with the current scopes |
| `hubspot.<operation> returned HTTP 4xx/5xx` + text | HubSpot refused the call | Read HubSpot's text: a missing property, a duplicate, or an id that doesn't exist |
