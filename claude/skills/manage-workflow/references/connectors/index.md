# Connector index

Every active step connector in the catalog at Core `cac9bb0` (2026-11-17), checked 2026-11-18: 66 connectors, plus `code_script`, added from Core `843e8d9` (2026-11-26). Core has added other connectors since `cac9bb0`; this index doesn't list them yet. The catalog (`list_connectors`) stays the authority: a connector it lists that isn't here is catalog only.

**How to use it:**
- Find the connector here and open its card, if it has one.
- Read at most 5 cards for one build.
- A connector without a card is **catalog only**. Read its fields with `get_connector` / `get_operation_schema`, say that it's unverified, and offer one cheap read as a step test first.
- Connection lookups, dropdown values, the storage rule for `config` keys and the error table that apply to every connector are in `../connectors.md`.

| Connector | Category | Connection | Card |
|---|---|---|---|
| `airtable` | integration | connection | — |
| `aws_bedrock` | integration | connection | — |
| `aws_s3` | integration | connection | — |
| `azure_blob_storage` | integration | connection | — |
| `bamboohr` | integration | connection | — |
| `business_central` | integration | connection | — |
| `clickup` | integration | connection | — |
| `code_script` | pivotly | none | `code-script.md` |
| `compose` | generic | none | `builtins.md` |
| `confluence` | integration | connection | — |
| `cosential` | integration | key | `cosential.md` |
| `databricks` | integration | connection | — |
| `docusign` | integration | connection | — |
| `email` | integration | SMTP | `email.md` |
| `excel_business` | integration | OAuth (Microsoft) | `excel-business.md` |
| `gcs` | integration | connection | — |
| `github` | integration | connection | — |
| `google_calendar` | integration | connection | — |
| `google_drive` | integration | connection | — |
| `google_gemini` | integration | connection | — |
| `google_gmail` | integration | connection | — |
| `google_sheets` | integration | connection | — |
| `http` | generic | none | `http.md` |
| `hubspot` | integration | OAuth | `hubspot.md` |
| `intercom` | integration | connection | — |
| `jira` | integration | connection | — |
| `logic` | generic | none | `builtins.md` |
| `mailchimp` | integration | connection | — |
| `mysql` | database | database | `databases.md` |
| `onedrive` | integration | OAuth (Microsoft) | `onedrive.md` |
| `openweathermap` | integration | connection | — |
| `oracle` | database | database | `databases.md` |
| `outlook_personal` | integration | connection | — |
| `outlook_work` | integration | OAuth (Microsoft) | `outlook-work.md` |
| `pivotly_data` | pivotly | Pivotly | `pivotly-data.md` |
| `pivotly_data_view` | pivotly | Pivotly | `pivotly-data-view.md` |
| `pivotly_egress` | pivotly | Pivotly | — |
| `pivotly_files` | pivotly | Pivotly | `pivotly-files.md` |
| `pivotly_iam` | pivotly | Pivotly | `pivotly-iam.md` |
| `pivotly_ingest` | pivotly | Pivotly | `pivotly-ingest.md` |
| `pivotly_jobs` | pivotly | Pivotly | — |
| `pivotly_knowledge` | pivotly | Pivotly | — |
| `pivotly_prompt` | pivotly | Pivotly | `pivotly-prompt.md` |
| `pivotly_report` | pivotly | Pivotly | — |
| `pivotly_script` | pivotly | Pivotly | `pivotly-script.md` |
| `pivotly_transactions` | pivotly | Pivotly | — |
| `pivotly_variables` | pivotly | Pivotly | — |
| `pivotly_workers` | pivotly | Pivotly | — |
| `pivotly_workflow` | pivotly | Pivotly | `pivotly-workflow.md` |
| `postgres` | database | database | `databases.md` |
| `procore` | integration | connection | — |
| `pushover` | integration | connection | — |
| `quickbooks_online` | integration | connection | — |
| `salesforce` | integration | OAuth | `salesforce.md` |
| `servicenow` | integration | connection | — |
| `sharepoint` | integration | OAuth (Microsoft) | `sharepoint.md` |
| `shopify` | integration | connection | — |
| `slack` | integration | connection | — |
| `sqlserver` | database | database | `databases.md` |
| `syteline` | erp | connection | — |
| `teams` | integration | OAuth (Microsoft) | `teams.md` |
| `telegram` | integration | connection | — |
| `variable` | generic | none | `builtins.md` |
| `workday` | integration | connection | — |
| `x` | integration | connection | — |
| `zendesk` | integration | connection | — |
| `zoho_crm` | integration | connection | — |

**Families:** read the family card first, then the connector's own card.
- **Microsoft 365:** `outlook_work`, `teams`, `sharepoint`, `onedrive` and `excel_business` share OAuth through Microsoft, and their results arrive as `{ value: [...] }`. The family's notes are in `microsoft-365.md`.
- **Databases:** `postgres`, `mysql`, `sqlserver` and `oracle` share `databases.md`.
- **Built-ins:** `compose`, `logic` and `variable` share `builtins.md`.
