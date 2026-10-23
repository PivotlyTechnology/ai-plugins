`PivotlyAPI` methods for config items and domain publish, jobs and workers, variables and settings, prompts, and the event log (§6.2, §6.9, §6.11, §6.12, §7.2); read it when a script inspects or changes platform configuration. Every example assumes `api` was built as in `pivotly-api-auth.md`; "standard" errors are defined there.

# PivotlyAPI: platform

⚠️ marks calls that write; list them for the confirmation (SKILL.md rule 1).

## Config items

### ⚠️ `config_item_save`

`config_item_save(slug, item_type, cfg_data, name=None, description=None, id=None, version=None, enabled=True, user_id=1) -> dict`

- Without `id`: create, `POST /api/v3/config-items/{item_type}/`, permission `` `<item_type>` / `create` ``.
- With `id`: update, `PATCH /api/v3/config-items/{item_type}/{id}`, permission `` `<item_type>` / `change` ``.
- Body `{"parameters": {} or {"id": "<id>"}, "data": {"slug", "item_type", "name", "cfg_data", "enabled", "description"?, "version"?}}`.

| Arg | Type | Default | Notes |
| --- | --- | --- | --- |
| `slug`, `item_type` | str | required | `item_type` such as `script`, `domain`, `report`. |
| `cfg_data` | dict | required | The item's definition; its shape depends on the item type and is not described here. |
| `name` | str | `slug` | |
| `description` | str | — | Sent only when truthy. |
| `id` | str (uuid) | — | Present → update. |
| `version` | int | — | Sent only when not `None`. |
| `enabled` | bool | `True` | |
| `user_id` | int | `1` | Accepted and ignored. |

```python
api.config_item_save("nightly-sync", "script", {"script": "print('hi')"}, name="Nightly sync")
```

### `config_item_get`

`config_item_get(slug=None, id=None, version=None, item_type=None) -> dict` → `GET /api/v3/config-items/{item_type}/by-slug/{slug}` (slug wins when both given) or `GET /api/v3/config-items/{item_type}/{id}`. Permission `` `<item_type>` / `view` ``.

- `item_type` is **required** although the signature defaults it to `None`.
- `version` is sent but ignored: the current version is always returned.
- Raises `ValueError("Either 'slug' or 'id' must be provided")`, or, without `item_type`, `ValueError("'item_type' is required: configuration items are read through /api/v3/config-items/{item_type}/..., and no route resolves an item without its type. Pass item_type='report', 'script', 'domain', or whichever type the item has.")`; standard.

```python
item = api.config_item_get(slug="nightly-sync", item_type="script")["data"]
```

### `config_items_filter`

`config_items_filter(**filters) -> dict` → `GET /api/v3/config-items` with the keywords as the query. Permission `` `<itemType>` / `list` ``.

| Keyword | Notes |
| --- | --- |
| `itemType` | Effectively required: without it the answer is 403 (`API error (403): Unknown error`). |
| `id`, `slug`, `name`, `description`, `fullPath`, `version`, `depth`, `enabled`, `isDeleted`, `createdBy`, `modifiedBy`, `parentItemId` | Exact-match filters, AND-combined. |
| `page`, `limit` | **One-based** page (default `1`); `limit` default `25`, at most 100. |

Raises `ValueError("At least one filter parameter is required")` with no keywords. `data` is a list.

```python
scripts = api.config_items_filter(itemType="script", enabled="true")["data"]
```

### ⚠️ `domain_publish`

`domain_publish(slug: str) -> dict` → `POST /api/v3/domain-publish/{slug}`, no body. Permission `` `domain` / `publish` ``. Makes the domain's definition live: call it out separately in the confirmation.

```python
api.domain_publish("customers")
```

## Jobs and workers

All read-only.

| Method | Request | Permission |
| --- | --- | --- |
| `jobs_list(filters: dict \| None = None) -> dict` | `GET /api/v3/jobs/` | `` `job` / `view` `` |
| `job_get(id: str) -> dict` | `GET /api/v3/jobs/{id}` | `` `job` / `view` `` |
| `jobs_by_item(item_id: str) -> dict` | `GET /api/v3/jobs/item/{item_id}` | `` `job` / `view` `` |
| `workers_list(filters: dict \| None = None) -> dict` | `GET /api/v3/workers/` | `` `worker` / `list` `` |

`filters` takes the list parameters. `jobs_by_item` sends no query, so the route's default page applies.

```python
jobs = api.jobs_by_item(script_id)["data"]
```

## Variables and settings

| Method | Request | Permission | Notes |
| --- | --- | --- | --- |
| `variables_list(filters: dict \| None = None) -> dict` | `GET /api/v3/variables/` | `` `variable` / `list` `` | |
| ⚠️ `variable_save(data: dict, parameters: dict \| None = None) -> dict` | `POST /api/v3/variables/`, body `{"parameters": parameters or {}, "data": data}` | `` `variable` / `create` `` or `` `variable` / `change` `` (one is enough) | `data` holds `slug`, `variable_type` (`env` or `secret`), `value` and other fields. A `secret`-type value goes to the secret vault: take it from `get_privileged_secret`, never a literal. Other save rules are not documented. |
| `settings_list(filters: dict \| None = None) -> dict` | `GET /api/v3/settings/` | `` `setting` / `list` `` | |
| ⚠️ `setting_save(data: dict, parameters: dict \| None = None) -> dict` | `POST /api/v3/settings/`, same body shape | `` `setting` / `create` `` | The value goes in `value_text` or `value_json`. Other save rules are not documented. |

```python
api.variable_save({"slug": "default-region", "variable_type": "env", "value": "emea"})
api.setting_save({"slug": "sync-window", "value_json": {"start": "01:00", "end": "05:00"}})
```

To **read** a single `env` variable in a script, use `get_env_variable` (`secrets-variables-connections.md`), not `variables_list`.

**Not working in a user script:** `get_secret(secret_key)`. With only a bearer token the route refuses (`Secret retrieval requires a signed request token. ...`), so it raises `RuntimeError("Failed to fetch secret '<k>': Failed to make API request: API error (<status>): Secret retrieval requires a signed request token. ...")`. It returns a `Secret` only if the key is already cached. Use `get_privileged_secret(secret_key)`.

## Prompts

⚠️ `prompt_invoke(slug: str, variables: dict | None = None, timeout: int | None = None) -> dict` → `POST /api/v3/prompts/{slug}/invoke`, body `{"variables": variables or {}}`. Permission `` `prompt` / `run` ``; needs the explicit `PivotlyAPI` client (no runner token is minted for prompts). `timeout` overrides the client timeout for this call: model calls can be slow, and the run's own time limit still applies. Response shape not documented.

```python
answer = api.prompt_invoke("summarize-ticket", {"ticket_text": text}, timeout=25)["data"]
```

## Event log

⚠️ `app_event_log(event: dict) -> None` writes an event to the platform's event log (`POST /api/v3/app-events`, permission `` `admin-log` / `create` ``). It swallows **every** error, so a malformed event is lost silently. Fields and an example are in `messaging.md`.
