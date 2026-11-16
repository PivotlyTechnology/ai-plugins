# PivotlyAPI: config items, jobs, variables, settings, prompts, event log

The `PivotlyAPI` methods that read and save config items, read jobs and workers, manage variables and settings, run prompts, check the notification gate and log app events. Read it when a script works with Pivotly's own configuration or jobs, runs a prompt, or logs an event. Every method needs a client built as in `pivotly-api-auth.md`, and its errors follow the conventions there (§6.1, §6.4, §6.7, §6.8, §6.10).

[writes] marks a method that writes or starts work; list it in the side-effect list before any save, `test_run` or `run`.

## Config items

### `config_item_get`

```python
item = api.config_item_get(slug="daily-sales-sync", item_type="script")["data"]
source = item["cfgData"].get("script")
```

**Signature:** `config_item_get(slug: Optional[str] = None, id: Optional[str] = None, version: Optional[int] = None, item_type: Optional[str] = None) -> Dict`. `GET /api/v3/config-items/{item_type}/by-slug/{slug}` when `slug` is given (it wins over `id`), else `.../{item_type}/{id}`. Permission `<item_type>:view`.

- `item_type` is required in practice (`report`, `script`, `domain`, …).
- `version` is sent but ignored: you always get the current item.
- `data` keys: `id`, `itemType`, `slug`, `name`, `description`, `version`, `enabled`, `isDeleted`, `parentItemId`, `fullPath`, `depth`, `cfgData`, `area`, `aclRequired`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, plus `access` `{acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage}`. A domain read by id also has `publish_status`.

Errors: `ValueError: Either 'slug' or 'id' must be provided`; `ValueError: 'item_type' is required: configuration items are read through /api/v3/config-items/{item_type}/..., and no route resolves an item without its type. Pass item_type='report', 'script', 'domain', or whichever type the item has.`; 404 `<item_type> with slug "<slug>" not found`; 404 `Config item not found` or `Config item type mismatch: expected <a>, got <b>` (by id); 403 `Unknown error`.

### `config_items_filter`

```python
result = api.config_items_filter(itemType="script", enabled=True, limit=100)
slugs = [row["slug"] for row in result["data"]]
```

`config_items_filter(**filters) -> Dict`, `GET /api/v3/config-items` with the keyword arguments as query parameters. Permission `<itemType>:list` (checked first, so a call without `itemType` gets 403).

| Key | Notes |
|---|---|
| `itemType` | Required. |
| `id`, `slug`, `name`, `description`, `fullPath`, `createdBy`, `modifiedBy`, `parentItemId` | Exact match. |
| `version`, `depth` | Exact match, int. |
| `enabled`, `isDeleted` | `True`, `False`, `1` or `0`. |
| `page` | Starts at **1** here. Default 1. |
| `limit` | Default 25, at most 100. |

Keys are camelCase; others are dropped. `data` is a list of item rows (no `access`, no `pagination`). Errors: `ValueError: At least one filter parameter is required`; 403 `Unknown error`; 400 `Item type should be valid`; 500 `Failed to fetch config items by columns`.

### [writes] `config_item_save`

```python
item = api.config_item_get(slug="rpt-weekly-sales", item_type="report")["data"]
cfg = item["cfgData"]
# change cfg here
api.config_item_save(
    slug=item["slug"], item_type="report", cfg_data=cfg,
    name=item["name"], description=item["description"],
    enabled=item["enabled"], id=item["id"],
)
```

**Signature:** `config_item_save(slug: str, item_type: str, cfg_data: Dict, name: Optional[str] = None, description: Optional[str] = None, id: Optional[str] = None, version: Optional[int] = None, enabled: bool = True, user_id: int = 1) -> Dict`. Without `id`: `POST /api/v3/config-items/{item_type}/` (create, 201). With `id`: `PATCH /api/v3/config-items/{item_type}/{id}` (update, 200). Permission `<item_type>:create` for a new item, `<item_type>:edit` on the item for an update (`-` in the type becomes `_`, `data-view` → `data_view`).

| Arg | Default | Notes |
|---|---|---|
| `slug` | | 1 to 255 characters. |
| `item_type` | | In the path and body. |
| `cfg_data` | | A JSON object; Core checks its content. |
| `name` | the slug | At most 255. **Leaving it out on an update renames the item to its slug.** |
| `description` | `None` | At most 1000; not sent when empty. |
| `id` | `None` | Set to update, leave out to create. |
| `version` | `None` | Positive int; how Core uses it is an open question. |
| `enabled` | `True` | Always sent. **On an update pass the current value, or a disabled item is enabled again.** |
| `user_id` | `1` | Accepted, never sent. |

It cannot send `parent_item_id`, `full_path`, `area` or `acl_required`. Errors: 400 `Slug is required`, `Slug must be less than 255 characters`, `Name must be less than 255 characters`, `Description must be less than 1000 characters`, `Invalid UUID format`; 403 `Unknown error`; 409 when Configuration Transport locks the item; Core's 400/409 answers. It changes configuration: flag it.

## Jobs and workers (read only)

### `jobs_list`

```python
import json

result = api.jobs_list(filters={
    "pageSize": 10,
    "sortModel": json.dumps([{"field": "createdAt", "sort": "desc"}]),
    "filterModel": json.dumps([
        {"field": "itemSlug", "operator": "equals", "value": "daily-sales-sync"},
        {"field": "result", "operator": "equals", "value": "error"},
    ]),
})
for job in result.get("data") or []:
    print(job["id"], job["status"], job["result"], job["message"])
```

`jobs_list(filters: Optional[Dict] = None) -> Dict`, `GET /api/v3/jobs/`. Permission `job:view`. Newest first by default; with `pagination`.

- Row keys: `id`, `tenantId`, `scheduleId`, `createdAt`, `modifiedAt`, `duration`, `createdBy`, `createdByIdentity`, `modifiedByIdentity`, `modifiedBy`, `runAsId`, `runAsIdentity`, `effectiveRunAsId`, `runAsIdentityName`, `itemId`, `itemType`, `itemSlug`, `itemName`, `itemDescription`, `itemVersion`, `priority`, `queueName`, `workerName`, `dbPid`, `osPid`, `systemSlug`, `status`, `result`, `requestedToStartAt`, `startedAt`, `endedAt`, `message`, `retryOfRunId`, `retryCount`, `maxRetries`, `retryReason`.
- `status`: `pending`, `processing`, `cancel_requested`, `complete`. Once `complete`, `result` is `success`, `warning`, `error`, `canceled` or `skipped`; before that `not_set`.
- No input or output in the rows: use `job_get`.

### `job_get`, `jobs_by_item`

| Method | Route | Notes |
|---|---|---|
| `job_get(id: str)` | `GET /api/v3/jobs/{id}` | `job:view`. The row plus `inputData`, `configData`, `metaData`, `resultData` (for a script job: `output`, `error`), and `stepLogs` for workflows. 400 non-UUID; 404 `Job not found`. |
| `jobs_by_item(item_id: str)` | `GET /api/v3/jobs/item/{item_id}` | `job:view`. `item_id` is the item's **UUID**, not its slug. No paging is sent: only the first 25 jobs. For more, use `jobs_list` with a `filterModel` on `itemId` or `itemSlug`. |

```python
job = api.job_get("0b8e7f2c-3d4a-4f6b-9c1d-2e3f4a5b6c7d")["data"]
output = (job.get("resultData") or {}).get("output")
```

### `workers_list`

```python
result = api.workers_list(filters={"includeStale": "true", "pageSize": 100})
for worker in result.get("data") or []:
    print(worker["workerName"], worker["workerType"], worker["lastKnownStatus"])
print(result["meta"].get("hidden_stale_records"))
```

`workers_list(filters: Optional[Dict] = None) -> Dict`, `GET /api/v3/workers/`. Permission `worker:list`. Operators: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty` only. Extra keys `includeArchived` and `includeStale` must be the **strings** `"true"` / `"false"` (a Python `True` gets 400). Rows: `workerName`, `workerType`, `workerDisplayName`, `createdBy`, `createdByIdentity`, `createdAt`, `modifiedBy`, `modifiedByIdentity`, `modifiedAt`, `stopRequested`, `lastKnownStatus`, `info`; `meta.hidden_stale_records` counts hidden stale rows. Hidden by default: workers whose `workerType` is not `core_api` or `python_runner` (unless the `filterModel` names `workerType`), `archived` ones (unless `includeArchived` or a `lastKnownStatus` filter), and stale ones (`python_runner`, `stopped`, unchanged 24 h; unless `includeStale`).

## Variables, settings and secrets

To read one variable at run time use `get_env_variable`; to read a secret use `get_privileged_secret` (see `secrets-variables-connections.md`). These methods manage the stored rows.

### `variables_list`

```python
import json

result = api.variables_list(filters={
    "filterModel": json.dumps([{"field": "slug", "operator": "startsWith", "value": "erp-"}]),
})
```

`GET /api/v3/variables/`, permission `variable:list`. A filter `value` cannot be a list. Rows: `id`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `slug`, `variableType` (`env`, `secret`), `scope` (`global`, `tenant`, `app`, `job`, `prompt`), `scopeSlug`, `value`, `vaultAlias`, `origin` (`user_defined`, `system`), `isLocked`, `isActive`, `description`, `isSystemVar`. A `secret` variable has `value` `None` and `vaultAlias` set.

### [writes] `variable_save`

```python
api.variable_save(
    data={
        "slug": "erp-base-url",
        "variable_type": "env",
        "scope": "global",
        "value": "https://erp.example.com",
    },
)
```

`variable_save(data: Dict, parameters: Optional[Dict] = None) -> Dict`, `POST /api/v3/variables/` with `{"parameters": parameters or {}, "data": data}`. Permission `variable:create` or `variable:edit`. `data` has snake_case keys passed to Core; the backend reads `slug`, `variable_type`, `scope`, `scope_slug`, `value` (other keys Core accepts are an open question). `parameters["id"]` (the variable's UUID) updates an existing one. Scope `global` clears `scope_slug`. For `variable_type` `secret` the backend writes `value` to the secret store and saves the row with `vault_alias` = slug and `value` `None`. A script must never hard-code a secret `value`: take it from `get_privileged_secret` or do not write secrets from a script at all.

### `settings_list`, [writes] `setting_save`

```python
settings = {row["slug"]: row for row in api.settings_list(filters={"pageSize": 100}).get("data") or []}
api.setting_save(data={"slug": "report-footer", "value_text": "Internal use only"})
```

- `settings_list(filters)`: `GET /api/v3/settings/`, permission `setting:list`. Rows: `id`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `slug`, `valueText`, `valueJson`, `valueType`, `description`.
- `setting_save(data: Dict, parameters: Optional[Dict] = None)`: `POST /api/v3/settings/`, permission `setting:create` (new and existing). The backend reads `slug` and `value_text`. Extra checks: `CORS_ALLOWED_ORIGINS` must be a `|`-separated list of bare origins (scheme + host + optional non-default port, for example `https://pivotly.example.com` and `https://pivotly.example.com:8443` written as `<origin>|<origin>` with no spaces), else 400 `CORS_ALLOWED_ORIGINS must list at least one origin (pipe-separated)` or `Invalid CORS origin(s): <list>. ...`; `NOTIFICATION_MODE` and `ENVIRONMENT_TYPE` pass a database interlock check first (refusal: 400). Changing settings affects the whole platform: flag it clearly.

### `get_secret` — never works in a user script

The secrets route needs a signed runner or service token; the client sends only `Authorization: Bearer <JWT>`. Without `secret:view`: `RuntimeError: Failed to fetch secret '<key>': Failed to make API request: API error (403): Unknown error`; with it: `... API error (400): Secret retrieval requires a signed request token. ...`. It returns a value only when `get_privileged_secret` already cached that key. Use `get_privileged_secret`.

## Prompts

### [writes] `prompt_invoke`

```python
import time

result = api.prompt_invoke(
    "sentiment-analysis",
    variables={"input_text": "The delivery was late again."},
    timeout=60,
)
if result.get("status") == "processing":
    job_id = result["job_id"]
    for _ in range(10):
        time.sleep(3)
        job = api.job_get(job_id)["data"]
        if job["status"] == "complete":
            result = job.get("resultData") or {}
            break
print(result.get("output"))
```

**Signature:** `prompt_invoke(slug: str, variables: Optional[Dict] = None, timeout: Optional[int] = None) -> Dict`. `POST /api/v3/prompts/{slug}/invoke` with `{"variables": variables or {}}`. Permission `prompt:execute`. Each call queues a prompt run as a job (it uses the model provider and costs tokens): list it as a side effect.

- `variables` are checked against the prompt's variable list. The SDK cannot send file variables, so a prompt with a required file variable always fails.
- The backend waits for the run (45 s by default, never more than 55 s; deployment settings). Finished: the answer is the run's result. Not finished: 202 `{"status": "processing", "job_id": "<uuid>", "poll_url": "<path>"}`, returned without raising; poll `job_get(job_id)` (needs `job:view`) until `status` is `complete` and read `resultData`.
- **Always pass `timeout=60`.** With the default 30 s the client times out while the backend still waits, and the SDK's retry queues a new run each time. Leave room in the job's time limit.

The result is not an envelope:

```json
{
  "status": "complete",
  "jobId": "0b8e7f2c-3d4a-4f6b-9c1d-2e3f4a5b6c7d",
  "promptId": "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d",
  "promptVersion": 3,
  "output": {"sentiment": "negative"},
  "usage": {"provider": "<provider>", "model": "<model>", "tokensInput": 120, "tokensOutput": 8, "tokensTotal": 128, "estimatedCost": 0.0004, "latencyMs": 900},
  "validation": {"outputContractResult": "passed", "warnings": []}
}
```

`output` is the model's answer; `validation.outputContractResult` is `passed`, `failed` or `skipped`.

Errors: 404 `Config item not found`, `"<slug>" is not a prompt (found <type>)`, `Prompt "<slug>" is disabled`; 400 `Prompt "<slug>" has invalid configuration (missing template)`, `Prompt "<slug>" has incomplete model settings (need provider)`, variable errors joined by `; ` (for example `Required file variable "<name>" is missing`), `Prompt run could not be queued`; 403 `Unknown error`. A run that finished with `status: "error"`: 502 when a warning starts with `AI Provider error` or the run ended with no result (retried, so the prompt runs up to 4 times; seen as `Max retries exceeded`); 422 when the output contract failed; 400 otherwise. Those answers show as `API error (422): Unknown error`; the full result is on `err.__cause__.response.json()`.

## Notification gate and event log

`send_email` calls both of these itself (see `messaging.md`). Call them yourself only when you send through another channel and want the same check; `apply_gate` combines them.

### `notification_gate_evaluate`

```python
assessment = api.notification_gate_evaluate("email", ["ops@example.com", "cfo@example.com"])
if assessment.get("action", "block") == "block":
    print("Not sent:", assessment.get("message"))
```

`notification_gate_evaluate(channel: str, recipients: List[str]) -> Dict`, `POST /api/v3/notification-gate/evaluate`. Permission `setting:view`. `channel`: `email`, `phone` or `webhook`; `recipients`: at least one. Returns only the answer's `data`: `action` (`allow`, `restrict`, `block`; **missing counts as `block`**), `message`, `delivered_addresses`, `subject_prefix`, `body_prefix_text`, `body_prefix_html`, `mode`, `environment_label`, `dropped_recipients`, `rerouted_recipients` (which keys the database really sends is an open question). Errors: `ValueError: channel is required`; `ValueError: recipients must be a non-empty list`; 400 bad channel or recipient; 403 `Unknown error`. Treat any error as "do not send".

### [writes] `app_event_log`

```python
api.app_event_log({
    "eventType": "export_finished",
    "eventCategory": "integration",
    "severity": "info",
    "sourceService": "daily-sales-sync",
    "message": "Exported 120 orders to the ERP",
    "eventData": {"count": 120},
})
```

`app_event_log(event: Dict) -> None`, `POST /api/v3/app-events`. Permission admin\_log:create.

| Key | Req. | Notes |
|---|---|---|
| `eventType`, `eventCategory`, `sourceService`, `message` | yes | At least 1 character each. |
| `severity` | yes | `info`, `warn`, `error` or `critical`. |
| `eventData` | no | Any JSON object. |
| `sourceItemId`, `sourceJobId` | no | UUIDs. Leave the key out rather than sending `None` (refused). |

It **never raises**: the SDK swallows every error, so a refused event is lost silently. Check the keys yourself.
