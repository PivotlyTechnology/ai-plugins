# Cosential (`cosential`)

Cosential Compass CRM: companies, contacts and their addresses, projects, opportunities and revenue, personnel, leads, call logs and email attachments. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `cosential` |
| Auth | key-based: the connection holds the base address, firm id, user name, password and API key |
| Live status | `list_currencies` verified on dev 2026-10-26/28; the rest catalog only |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- Every key is a flat `config.<key>`, with no `path` or `body`.
- **Lists:** `size` and `from` page `list_companies`, `list_contacts`, `list_company_contacts`, `list_opportunities`, `list_leads`, `list_personnel`, `list_emails` and `list_call_logs`; `list_contacts` also takes `full`.
- **Searches:** `search_companies`, `search_contacts` and `search_contacts_with_operators` take `q`; `search_contacts_advanced` takes `query_string` (and optional `fields`). The field searches take `field` plus `value` (`search_contacts_exact_match`), `term` and optional `max_edits` (`search_contacts_fuzzy`), `phrase` and `distance` (`search_contacts_proximity`), `from_value`, `to_value` and optional `inclusive`, default `true` (`search_contacts_range`), or `pattern` (`search_contacts_wildcard`). All searches take `size`, `from` and `include_deleted`.
- **Projects:** `find_projects_by_name` / `find_projects_by_number` take `find_by_operator`: `ExactMatch` (default), `StartsWith` or `Contains`.
- **Changes:** `get_personnel_changes` / `get_revenue_changes` take optional `version`, `include_deleted` and `reverse`.
- **Writes:** `create_companies` takes a single `company_name`; `create_contacts` takes `contacts`. Addresses go in `addresses` (create) or `address` + `address_id` (update), for a company (`company_id`) or a contact (`contact_id`). `update_company` / `update_contact` take the record in `company` / `contact`.
- **Email attachments:** `create_email_attachments` takes `email_id` and `attachments`. The three uploads need an existing `attachment_id` plus `data` (`upload_email_attachment_base64`), `url` (`upload_email_attachment_from_url`), or `file_name` + `file_content` and optional `content_type` (`upload_email_attachment_multipart`).
- **Output:** `list_currencies` gave `{ CorporateCurrency, IsMultiCurrencyEnabled }` (2026-10-26/28). No other output has been seen.

## Traps

- Only `list_currencies` has run on dev: test each other operation once before relying on it.
- `delete_contact`, `delete_contact_address` and `delete_all_contact_addresses` remove CRM data: confirm with the user first.
- Contacts and personnel are other people's data: read only what the user asked for.

## Errors

- None known.
