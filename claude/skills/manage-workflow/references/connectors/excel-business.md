# Excel Business (`excel_business`)

Reads and writes the worksheets, ranges and tables of an Excel workbook named by a drive id and an item id. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `excel_business` |
| Auth | Microsoft OAuth (MSAL, the catalog's auth type), as for OneDrive; see `microsoft-365.md` |
| Live status | catalog only (added to the catalog after 2026-10-27; no step guide yet) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- Shared Microsoft notes (results, paging, re-consent): `microsoft-365.md`.
- **The workbook:** `path.drive_id` and `path.item_id` on every operation, except `search_workbooks` (`path.drive_id` only). Then `path.worksheet`, `path.table`, `path.range_address` (e.g. `A1:C10`) and `path.row_index`, as the table shows.
- **Writes:** `add_table_rows` and `add_table_column` take `body.values`; `create_table` takes `body.address` and `body.hasHeaders`; `write_range` and `update_table_row` take `body`.
- **Outputs** (Graph's API; not verified on dev): a range (`read_range`, `get_used_range`) is `{ address, values, … }`, with `values` as rows of cells, so `${<id>.values[0][0]}`; `list_table_rows` is `{ value: [{ index, values }] }`.

## Traps

- Nothing has run on dev: run one read (`list_worksheets`) first, and test each write once on a copy of the workbook.
- `write_range`, `clear_range`, `update_table_row` and `delete_table_row` overwrite or remove cells other people may rely on: confirm with the user first.
- The drive and item ids are the ones the OneDrive and SharePoint connectors return; whether this connector's connection can open the same drives wasn't checked.

## Errors

- None known.
