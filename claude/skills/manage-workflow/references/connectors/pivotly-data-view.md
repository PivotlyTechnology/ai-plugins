# Pivotly Data View (`pivotly_data_view`)

Runs a published Pivotly data view by its slug with parameter values and returns its rows. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under `pivotly` |
| Auth | a Pivotly connection |
| Live status | `read` verified on dev 2026-10-26/28 (both parameter shapes) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`read`:** the view's slug in `path.view_slug`; parameters in `body`, either flat (`{ "p_x": "${trigger_data.x}" }`) or wrapped (`{ "parameters": { "p_x": … } }`). Both ran.
- **Output:** a list of rows. Use `${<id>[0].<column>}`, or `${<id>}` as a loop's `items`.

## Traps

- Only a published view can be picked (the catalog reads the slug list from the views' publications).

## Errors

- None known.
