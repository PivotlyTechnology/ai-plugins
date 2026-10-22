# PivotlyAPI: platform

`PivotlyAPI` methods for config items and `domain_publish`, jobs and workers, variables and settings (plus the non-working `get_secret`), and prompts (§6.2, §6.9, §6.11, §6.12); read it when a script reads or changes platform configuration. The event log (`app_event_log`) is in `messaging.md`. Build `api` as in `pivotly-api-auth.md`; "standard" errors and the envelope are described there.

**WRITES** marks a method to list in the confirmation (SKILL.md Rule 3).

## Config items (§6.2)

### `config_item_save` — WRITES

```text
config_item_save(slug, item_type, cfg_data, name=None, description=None, id=None,
                 version=None, enabled=True, user_id=1) -> dict
```

Without `id`: `POST /api/v3/config-items/{item_type}/` (create; permission `<item_type>` / `create`). With `id`: `PATCH /api/v3/config-items/{item_type}/{id}` (update; `<item_type>` / `change`). Body `{"parameters": {} or {"id": "<id>"}, "data": {"slug", "item_type", "name", "cfg_data", "enabled", "description"?, "version"?}}`.

| Arg | Type | Default | Notes |
| --- | --- | --- | --- |
| `slug` | str | — | required |
| `item_type` | str | — | required; e.g. `script`, `domain`, `report` |
| `cfg_data` | dict | — | required; shape per item type (a `script` holds its code in `cfg_data["script"]`) |
| `name` | str | `slug` | |
| `description` | str | — | sent only when truthy |
| `id` | str (uuid) | — | present → update |
| `version` | int | — | sent only when not `None` |
| `enabled` | bool | `True` | |
| `user_id` | int | `1` | accepted and **ignored** (never sent) |

The backend's body rules are per item type and not covered here.

```python
api.config_item_save("nightly-sync", "script", {"script": "print('hi')"}, name="Nightly sync")
```

### `config_item_get` — read

```text
config_item_get(slug=None, id=None, version=None, item_type=None) -> dict
```

`GET /api/v3/config-items/{item_type}/by-slug/{slug}` when `slug` is given (it wins over `id`), else `GET /api/v3/config-items/{item_type}/{id}`. Permission `<item_type>` / `view`.

- `item_type` is **required** although it defaults to `None`.
- `version` is sent but **ignored** by the backend: the current version always comes back.
- Raises `ValueError("Either 'slug' or 'id' must be provided")`; `ValueError("'item_type' is required: configuration items are read through /api/v3/config-items/{item_type}/..., and no route resolves an item without its type. Pass item_type='report', 'script', 'domain', or whichever type the item has.")`; standard.

```python
item = api.config_item_get(slug="nightly-sync", item_type="script")["data"]
```

### `config_items_filter` — read

```text
config_items_filter(**filters) -> dict
```

`GET /api/v3/config-items` with the keywords as the query. Permission `<itemType>` / `list`, taken from the `itemType` value.

- **`itemType` is effectively required**: without it the backend answers 403 (`API error (403): Unknown error`).
- Exact-match filters, AND-combined: `id`, `slug`, `name`, `description`, `fullPath`, `version`, `depth`, `enabled`, `isDeleted`, `createdBy`, `modifiedBy`, `parentItemId`.
- Paging here is `page` (one-based, default `1`) and `limit` (default `25`, ≤ 100) — not the `page` / `pageSize` keys of the `*_list` methods.
- `data` is a list. Raises `ValueError("At least one filter parameter is required")`; standard.

```python
scripts = api.config_items_filter(itemType="script", enabled="true")["data"]
```

### `domain_publish` — WRITES (makes a domain live)

```text
domain_publish(slug: str) -> dict
```

`POST /api/v3/domain-publish/{slug}`, no body. Permission `domain` / `publish`. Publishing is a stage change: list it in the confirmation on its own line.

```python
api.domain_publish("customers")
```

## Jobs and workers (§6.9) — read

| Method | REST | Permission |
| --- | --- | --- |
| `jobs_list(filters: dict \| None = None)` | `GET /api/v3/jobs/` | `job` / `view` |
| `job_get(id: str)` | `GET /api/v3/jobs/{id}` | `job` / `view` |
| `jobs_by_item(item_id: str)` | `GET /api/v3/jobs/item/{item_id}` | `job` / `view` |
| `workers_list(filters: dict \| None = None)` | `GET /api/v3/workers/` | `worker` / `list` |

`filters` uses the list query keys. `jobs_by_item` takes the config item's **id** and sends no query, so the route's default page applies.

```python
jobs = api.jobs_by_item(script_id)["data"]
```

## Variables and settings (§6.11)

| Method | REST | Permission | Side effect |
| --- | --- | --- | --- |
| `variables_list(filters: dict \| None = None)` | `GET /api/v3/variables/` | `variable` / `list` | read |
| `settings_list(filters: dict \| None = None)` | `GET /api/v3/settings/` | `setting` / `list` | read |
| `variable_save(data: dict, parameters: dict \| None = None)` | `POST /api/v3/variables/`, body `{"parameters": parameters or {}, "data": data}` | `variable` / `create` or `variable` / `change` (either) | WRITES |
| `setting_save(data: dict, parameters: dict \| None = None)` | `POST /api/v3/settings/`, same body shape | `setting` / `create` | WRITES |

- `variable_save`: `data` holds `slug`, `variable_type` (`env` or `secret`), `value` and the variable's other fields. A `secret`-type value is written to the secret vault. Never put a secret value in the script source to save it this way; which fields are required is not documented.
- `setting_save`: `data` holds the setting with its value in `value_text` or `value_json`. Required fields are not documented.

```python
envs = api.variables_list({"pageSize": 100})["data"]
api.variable_save({"slug": "default-region", "variable_type": "env", "value": "emea"})
api.setting_save({"slug": "sync-window", "value_json": {"start": "01:00", "end": "05:00"}})
```

### `get_secret` — not working in a user script

`get_secret(secret_key: str) -> Secret` sends `GET /api/v3/secrets/{secret_key}` with only the client's bearer, and the route requires a signed request token. It raises `RuntimeError("Failed to fetch secret '<k>': Failed to make API request: API error (<status>): Secret retrieval requires a signed request token. ...")` (it returns a `Secret` only if the key is already in the process cache). **Use `get_privileged_secret(secret_key)` instead** (`secrets-variables-connections.md`).

## Prompts (§6.12)

### `prompt_invoke` — RUNS a prompt

```text
prompt_invoke(slug: str, variables: dict | None = None, timeout: int | None = None) -> dict
```

`POST /api/v3/prompts/{slug}/invoke`, body `{"variables": variables or {}}`. Permission `prompt` / `run`; the Runner mints no prompt token for a user script, so the explicit client of `pivotly-api-auth.md` is needed. `timeout` overrides the client timeout for this call (model calls can be slow); the run's own time limit still applies. The shape of `data` is not documented.

```python
answer = api.prompt_invoke("summarize-ticket", {"ticket_text": text}, timeout=120)["data"]
```
