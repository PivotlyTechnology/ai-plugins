# Pivotly API: config items, transactions, jobs and workers, prompts and reports, variables and settings (doc §6.1, §6.4, §6.6, §6.7)

Read this when a script reads or saves config items, publishes a domain, looks at transactions, jobs or workers, invokes a prompt, runs a report, or lists or saves variables and settings. Methods are called on `api`, act as the run identity, and return the envelope (result in `['data']`) unless the entry says otherwise: **`prompt_invoke` doesn't**. Common errors, the list rules (pages, sorting, filtering), the timeouts for slow calls and the answers whose keys you must print first ("Never guess a key") are in `references/pivotly-api-auth.md`. Methods marked **writes** are side effects to list before any save, test or run. The event log is in `references/messaging.md`.

## Config items and publishing

### `config_item_save` (writes)

```text
api.config_item_save(slug, item_type, cfg_data, name=None, description=None, id=None,
                     version=None, enabled=True, user_id=1) -> dict
```

- Without `id`: `POST /api/v3/config-items/{item_type}/` (create, 201). With `id` (UUID): `PATCH /api/v3/config-items/{item_type}/{id}` (update). Permission: decided by Core for the item.
- `slug` 1–255 characters; `item_type` 1–100 (for example `script`, `domain`, `report`); `name` up to 255; `description` up to 1000 (an update without it keeps the stored one); `version` a positive integer; `user_id` isn't used.
- `cfg_data` is the item's definition; its shape depends on the item type and Core checks it. Don't guess a shape: the item's own skill (for example `manage-domain`) knows it.
- The backend also takes `area`, `parent_item_id`, `full_path`, `acl_required` and `acl_grant`, which this method can't send. Use `call` for them.

**An update without `name` and `enabled` renames the item and turns it back on.** The SDK always sends both: the slug as `name`, and `enabled=True`. And `cfg_data` replaces the stored definition as a whole; it isn't merged. So to change one thing, read the item first and send its current values back:

```python
item = api.config_item_get(slug='tpl-weekly', item_type='template')['data']
cfg = item['cfgData']
cfg['content'] = 'Hello again'
api.config_item_save(item['slug'], 'template', cfg, id=item['id'],
                     name=item['name'], enabled=item['enabled'])
```

A create (the keys of `cfg_data` depend on the item type):

```python
saved = api.config_item_save('tpl-weekly', 'template', {'content': 'Hello'}, name='Weekly')
```

| Error | Cause |
|---|---|
| 409 `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<id>).` | create, and an item of the same type has the slug |
| 400 `Slug "<slug>" already exists with item_type "<type>"; cannot save as "<other>".` | create, and an item of another type has it |
| 400 `Validation failed`, with `A new data view slug must start with dvw_ and use only lowercase letters, digits and _ (no -).` | a new data view slug. Existing ones keep theirs, even with `dvw-` |
| 400 `Slug mismatch for id <id> (existing="<slug>", provided="<other>")` | an update can't rename the slug (only an unpublished domain can be renamed) |
| 400 `Item type conflict for slug "<slug>" (existing="<type>", provided="<other>")` | an update with another type |
| 400 `ID mismatch between URL and body.` | the `id` differs |
| 409 `"<slug>" came from <source> and is locked. Change it in <source> and promote it again, or override the lock.` (`error_code` `CFG_ITEM_LOCKED`) | an update of an item that Configuration Transport brought from another environment. Changing only `enabled` still works: send `cfg_data`, `name` and `description` as they are |

A script that writes config items changes the platform's configuration: say so plainly in the confirmation.

### `config_item_get`

```text
api.config_item_get(slug=None, id=None, version=None, item_type=None) -> dict
```

- By `slug` (wins when both are given) or `id`. **`item_type` is required** although it defaults to `None`. Permission: decided by Core for the item.
- `version` is sent but not read: the answer is always the current version.
- `data` is the item, with camelCase keys: `id`, `slug`, `itemType`, `name`, `description`, `enabled`, `version`, `cfgData` and others, plus `published_area` and `access`.
- Raises `ValueError: Either 'slug' or 'id' must be provided`, or `ValueError: 'item_type' is required: configuration items are read through /api/v3/config-items/{item_type}/..., and no route resolves an item without its type. Pass item_type='report', 'script', 'domain', or whichever type the item has.`

```python
item = api.config_item_get(slug='rpt-sales', item_type='report')['data']
```

### `config_items_filter`

```text
api.config_items_filter(**filters) -> dict
```

- `GET /api/v3/config-items` with the keyword arguments as the query; each is an exact match. At least one is needed (`ValueError: At least one filter parameter is required`).
- **`itemType` is required, in camelCase** (missing: 400). Also: `id`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `depth`, `createdBy`, `modifiedBy`, `parentItemId`, `isDeleted`, `include_locked`; `page` (**1-based**) and `limit` (at most 100, default 25). Other keys are dropped.
- **Use it to find an item, not to read everything:** there is no total and no order, so pages can repeat or skip items.

```python
found = api.config_items_filter(itemType='script', enabled='true', name='Daily sync')['data']
```

Every item of a type, through the paged route:

```python
import json
from pivotly import call

scripts, page = [], 0
while True:
    rows = call('/api/v3/config-items/script/', method='GET', params={
        'page': page, 'pageSize': 100,
        'sortModel': json.dumps([{'field': 'slug', 'sort': 'asc'}])})['data']
    scripts.extend(rows)
    if len(rows) < 100:
        break
    page += 1
```

### `domain_publish` (writes)

```text
api.domain_publish(slug, confirm_data_loss=False) -> dict
```

- `POST /api/v3/domain-publish/{slug}`. It changes the domain's live structure; removed fields disappear from it. Core needs `domain.publish`, and the domain's own publish access when it is restricted; without it: 403 `domain.publish (and the item's resource ACL publish when restricted) is required`.
- Without `confirm_data_loss`, a publish that removes fields, or makes old values unrestorable, is refused with 409; the message ends `Confirm in the Portal, or send confirm_data_loss: true.` Never set `confirm_data_loss=True` without the user's explicit yes for that domain.
- **Read the outcome from `data['response']`:** `result` is `success` or `warning`, and `meta` holds `pub_id`, `slug`, `create_result`, `prune_result` and `archive result` (with a space). `data['step_responses']` holds the answers of `publish`, `prune` and `archive`. Don't read `data['pub_id']`, `data['statuses']` or `data['has_warnings']`: they are always empty or `False`.
- **After an error, the new structure can already be live:** when the first step worked and `prune` or `archive` failed, the call fails with 409 or 500 but nothing is undone.
- A domain that doesn't exist, or that the run identity may not see, answers 404.
- 409 `VERSION_BACKFILL_REQUIRED: domain "<domain>" has <n> rows still needing version repair ...`: more than 100,000 old rows. Nothing is published, and an admin must run that repair first. With fewer rows Core repairs them during the publish; when that fails, you only see `... too many 500 error responses`.
- It takes no `timeout`, and a repeated call publishes again. For a large domain, call it on `PivotlyAPI(timeout=120)`.

```python
done = api.domain_publish('customer')['data']['response']
if done['result'] != 'success':
    print('Published with warnings:', done['meta'])
```

## Transactions, jobs and workers (read only)

The list methods take a `filters` dict: `page`, `pageSize` (at most 100), and `sortModel` and `filterModel` as **JSON strings** with **camelCase** field names. Rules and a loop that reads every page: "Lists" in `references/pivotly-api-auth.md`. `tenantId` as a key is ignored; use a `filterModel` entry on the field `tenantId`. Ids must be UUIDs.

| Method | Permission | Notes |
|---|---|---|
| `transaction_get(id)` | `transaction.view` | the way to follow your own writes (below). Unknown id: 404 `Transaction not found` |
| `transactions_archive_list(filters=None)` | `transaction_archive.list` | same rows, without `input`, `response`, `changes` and `log` |
| `transaction_archive_get(id)` | `transaction_archive.view` | unknown id: 404 `Transaction archive not found` |
| `transactions_list(filters=None)` | `transaction.list` | **doesn't work in a normal run** (below) |
| `jobs_list(filters=None)` | `job.view` | |
| `job_get(id)` | `job.view` | the keys of `jobs_list` plus `inputData`, `configData`, `metaData`, `resultData`, and `stepLogs` for a workflow run |
| `jobs_by_item(item_id)` | `job.view` | the config item's **id**, not its slug; only its 25 newest jobs. For more, `jobs_list` with a filter on `itemId` |
| `workers_list(filters=None)` | `worker.list` | also `includeArchived` and `includeStale`, each the text `'true'` or `'false'` |

**`transactions_list` needs a tenant that a script can't send.** Unless the run identity has the all-access permission, it answers 400 `... is tenant-scoped and p_auth.tenant_id is missing`, and `call` doesn't help. Use `transaction_get` with the `tx_id` from each write's `meta`.

**Transaction keys:** `id`, `tenantId`, `transactionTargetType`, `opTypeReq`, `opTypePerf`, `latency`, `domain`, `system`, `coreRecordId`, `jobSlug`, `jobId`, `createdBy`, `createdAt`, `modifiedAt`, `status`, `result`, `skipped`, `versionChanged`, `attemptCount`, `maxAttempts`, `bundleId`, `bundleSeq`, `groupId`, `parentTxId`, `input`, `response`, `changedCols`, `changes`, `log`. **`input`, `response`, `changes` and `log` are JSON text or `None`:** use `json.loads`. `status` is `complete` when Core is done, and `result` (`success`, `skipped`, `warning`, `error`) says how it ended. `opTypePerf` only repeats `opTypeReq`; what Core really did is `transaction_type_performed` in `response`.

```python
import json

tx = api.transaction_get(tx_id)['data']
if tx['status'] == 'complete' and tx['result'] != 'success':
    answer = json.loads(tx['response'] or '{}')
    print(tx['result'], answer.get('result', {}).get('message') or answer.get('message'))
```

**Job keys:** `id`, `itemId`, `itemType`, `itemSlug`, `itemName`, `itemVersion`, `status`, `result`, `message`, `createdAt`, `requestedToStartAt`, `startedAt`, `endedAt`, `duration`, `createdBy`, `runAsId`, `runAsIdentityName`, `scheduleId`, `queueName`, `workerName`, `priority`, `retryCount`, `maxRetries`, `retryReason` and others.

**`status` `complete` only means that the job ended.** `result` says how: `success`, `warning`, `error`, `skipped`, `cleared` or `canceled` (a script's job never ends with `cleared`). Until then, `status` is `pending`, `processing` or `cancel_requested`, and `result` is `not_set`.

The ten newest jobs of one script:

```python
import json

latest = api.jobs_list({
    'pageSize': 10,
    'sortModel': json.dumps([{'field': 'createdAt', 'sort': 'desc'}]),
    'filterModel': json.dumps([{'field': 'itemSlug', 'operator': 'equals', 'value': 'daily-sales-sync'}]),
})['data']
```

**Workers:** archived and stale workers, and worker types other than `core_api` and `python_runner`, are left out by default; `meta['hidden_stale_records']` counts the stale ones. For another type, filter on `workerType`. Only the operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty` and `isNotEmpty` work here. Keys: `workerName`, `workerType`, `workerDisplayName`, `createdAt`, `modifiedAt`, `stopRequested`, `lastKnownStatus`, `info` and others.

A script can't learn its own job id through the SDK.

## Prompts

### `prompt_invoke` (writes: each call is a new, paid AI run)

```text
api.prompt_invoke(slug, variables=None, timeout=None) -> dict
```

- `POST /api/v3/prompts/{slug}/invoke`. Permission: `prompt.execute`. A prompt with a required file variable can't run through this method: it sends no files.
- **Always pass `timeout=60` or more.** The server waits 45 seconds for the run by default, and 55 at most. The client's default is 30: it would give up first and send the prompt again, and every attempt is another paid run.
- **It returns the prompt's own answer, not the envelope: there is no `data` key.** Check `status` first:

| `status` | Meaning | Other keys |
|---|---|---|
| `complete` | the run ended in time | `output` (the model's answer), `jobId`, `promptId`, `promptVersion`, `usage`, `validation` |
| `processing` | the run goes on | `job_id`, `poll_url` |

- On `processing`, ask for the run; **don't invoke the prompt again**. `GET /api/v3/prompts/runs/{job_id}` needs only `prompt.execute` and has no envelope either. Its `status` is `processing`, then `complete`. Then `result` `success` or `warning` means `response` holds the answer in the first shape, without `jobId`; `error` or `canceled` means there is no answer to use. `job_get(job_id)` works too, with `job.view`: the answer is in `data['resultData']`.
- **Print the run's id before you wait, and end the wait yourself.** When the Runner stops the script, everything it printed is lost, the id too, and a new start pays for the prompt again.

```python
import time

from pivotly import call

reply = api.prompt_invoke('prm-summarize', {'text': body}, timeout=70)
if reply['status'] == 'processing':
    job_id = reply['job_id']
    print('Prompt run:', job_id)
    for _ in range(24):   # two minutes: needs a time limit of 4 minutes or more (below)
        time.sleep(5)
        run = call(f'/api/v3/prompts/runs/{job_id}', method='GET')
        if run['status'] == 'complete':
            break
    else:
        raise SystemExit(f'Prompt run {job_id} is still going. Read it later; do not invoke it again.')
    if run['result'] not in ('success', 'warning'):
        raise RuntimeError(f"Prompt run {job_id} ended with {run['result']}")
    reply = run['response']
print(reply['output'])
```

- A `complete` answer can still break the prompt's output rules: then `validation['outputContractResult']` is `failed` and `validation['warnings']` says why. Warnings alone don't mean that.
- `usage` holds `provider`, `model`, `tokensInput`, `tokensOutput`, `tokensTotal`, `estimatedCost`, `latencyMs`.
- The wait counts toward the run's time limit, 30 seconds by default. A script can't change it: tell the user an admin must raise `SCRIPT_TIMEOUT` when prompts take longer. The sample waits up to 70 seconds for the first answer and then two minutes. With a lower limit, use fewer rounds, so that the script ends by itself before the limit.
- Errors: 404 `Prompt "<slug>" is disabled` or `"<slug>" is not a prompt (found <type>)`; 400 `Prompt "<slug>" has invalid configuration (missing template)` or `Prompt "<slug>" has incomplete model settings (need provider)`; 400 with the problems of your variables, joined with `; `, for example `Required file variable "<name>" is missing`; 400 or 422 `Unknown error` (the run itself failed; 422 = the answer broke the output rules; read the run's job); `... too many 502 error responses` (the provider failed, and the prompt was already sent four times).

## Reports

### `report_execute` (writes: starts a report run; file outputs are saved)

```text
api.report_execute(slug, parameters=None, data=None, wait=False, timeout=None) -> dict
```

- `POST /api/v3/reports/{slug}/execute` (plus `?wait=true`). Permission: `report.execute` for the run identity.
- **Without `wait`** (preferred): 202, `data = {executionId, statusUrl}`. It only means the run was accepted; a failure shows only in `report_execution_status`. A script can't stop a report once it runs.
- **With `wait=True`**, pass a `timeout` longer than the whole report: when the client gives up, the server stops that run and the SDK starts a new one. Add up the data sources, which run one after another (a script source may take its own `timeout`, 60 seconds by default; domain and data view sources have no limit), then the output: up to 15 s for `interactive` and `html`, 30 for `csv`, 60 for `pdf`, 180 for `xlsx`, tried once more after 5 s. 360 is enough for most reports with quick sources, but not for `xlsx`.
- Both ways count toward the run's own time limit (30 seconds by default).
- With `wait=True`, `data` holds `jobId`, `slug`, `outputFormat`, `sources`, sometimes `warnings`, and the output: `resolvedSections` with `resultInBlob` (`interactive`; a large result has `fileKey` and `downloadUrl` instead), `htmlContent` (`html`), or `fileKey` (for `file_get`) and `downloadUrl` (for `download_file`).
- `warnings` lists only the data sources that returned no rows.
- The body also accepts `filters` and `run_as_id`, which this method can't send. A `run_as_id` doesn't change whose permission is checked.
- Errors: 404 `Report has not been published not found` (not published, or no such report); 400 `Parameter validation failed`, with the reasons in the details; 400 `Unsupported render combination: reportType="<type>" + outputFormat="<format>"` (an `interactive` report gives `interactive` or `pdf`, an `html` report `html` or `pdf`, a `dataset` report `csv` or `xlsx`: change the report's definition); with `wait`, 400/403/409/422 `Report data source "<key>" failed: <message>`. Any other failure with `wait` is a 500, so the report runs again and the text is lost; run it without `wait` to see `error`.

Start it, then wait for it:

```python
import time

execution_id = api.report_execute('rpt-sales', parameters={'region': 'emea'})['data']['executionId']
print('Report run:', execution_id)
for _ in range(4):   # 20 seconds: stay below the time limit of the run
    time.sleep(5)
    st = api.report_execution_status('rpt-sales', execution_id)['data']
    if st['status'] not in ('pending', 'running'):
        break
else:
    raise SystemExit(f'Report run {execution_id} is still going. Read its status later.')
if st['status'] != 'complete':
    raise RuntimeError(f"Report {st['status']}: {st['error']}")
print(st['downloadUrl'], st['warnings'])
```

In one call, for a report whose output isn't `xlsx`:

```python
report = api.report_execute('rpt-sales', parameters={'region': 'emea'}, wait=True, timeout=360)['data']
print(report['jobId'], report.get('downloadUrl'), report.get('warnings'))
```

### `report_execution_status`

```text
api.report_execution_status(slug, execution_id) -> dict
```

- Permission: `report.execute`. `data` is `{executionId, slug, status, outputFormat, createdAt, startedAt, completedAt, sources, error, downloadUrl, htmlContent, resolvedSections, resultInBlob, warnings}`.
- `status` is `pending`, `running`, `complete`, `failed` or `cancelled`. `error` is `None`, or a dict with `phase`, `code`, `message` and sometimes `sourceKey` and `detail`. An unknown id, or one from another report: 404 `Execution not found`. One that isn't a UUID: a 500, so you only see `... too many 500 error responses`.

### Retired: `report_execution_result`, `report_execution_cancel`

Both routes always answer 410 (`Execution result retrieval is deprecated. ...`, `Cancellation via DELETE is deprecated. ...`). Never use them; use `report_execute(..., wait=True)` or `report_execution_status`.

## Variables, settings and secrets

### `variables_list`, `settings_list`

```text
api.variables_list(filters=None) -> dict    # permission variable.list
api.settings_list(filters=None) -> dict     # permission setting.list
```

- `filters`: `page`, `pageSize`, `sortModel`, `filterModel` (list rules as above). Without them you get only the 25 newest.
- Variable rows: `id`, `slug`, `variableType` (`env` or `secret`), `scope`, `scopeSlug`, `value` (always `None` for a secret), `vaultAlias`, `origin`, `isLocked`, `isActive`, `isSystemVar`, `description`, `createdAt`, `modifiedAt` and others. Setting rows: `id`, `slug`, `valueText`, `valueJson`, `valueType`, `description`, `createdAt`, `modifiedAt` and others.
- To read one variable's value, use `get_env_variable` (`references/secrets-variables-connections.md`). One setting's value:

```python
import json

only = json.dumps([{'field': 'slug', 'operator': 'equals', 'value': 'sync-batch-size'}])
found = api.settings_list({'filterModel': only})['data']
batch_size = int(found[0]['valueText']) if found else 500
```

### `variable_save` (writes)

```text
api.variable_save(data, parameters=None) -> dict
```

`POST /api/v3/variables/`. Permission: `variable.create` or `variable.edit`. **`parameters` decides between create and change;** a `slug` in `data` never finds an existing variable.

- **Create:** leave `parameters` out. `data` needs `slug`, `variable_type` (`env` or `secret`), `scope` (`global`, `tenant`, `app`, `job` or `prompt`) and `value`. A scope other than `global` also needs `scope_slug`.
- **Change:** name the variable in `parameters`, by `id`, or by `slug` with its `scope_slug` (a `slug` alone finds only a global one). Only the keys in `data` change.
- `data` keys are snake_case: `slug`, `variable_type`, `scope`, `scope_slug`, `value`, `description`, `is_active`. The returned row is snake_case too.
- **Never use it to set up what the script itself needs.** An `env` variable or secret the script reads is created and approved by an admin; a script may save a variable only as part of the job the user asked for, such as the date of its last sync.
- Use each slug once: `get_env_variable` takes only a slug, so a script can't say which scope it means.

```python
api.variable_save({'slug': 'last-sync', 'variable_type': 'env', 'scope': 'global',
                   'value': '2026-12-15'})

api.variable_save({'value': '2026-12-16'}, {'slug': 'last-sync'})
```

When you don't know if it exists, look first:

```python
import json

only = json.dumps([{'field': 'slug', 'operator': 'equals', 'value': 'last-sync'},
                   {'field': 'scope', 'operator': 'equals', 'value': 'global'}])
found = api.variables_list({'filterModel': only})['data']
if found:
    api.variable_save({'value': '2026-12-16'}, {'id': found[0]['id']})
else:
    api.variable_save({'slug': 'last-sync', 'variable_type': 'env', 'scope': 'global',
                       'value': '2026-12-16'})
```

- 409 `duplicate key value violates unique constraint "..."`: a create, but the slug exists in that scope; send `parameters`. 409 `... violates check constraint "..."`: no `scope_slug`. 400 `invalid input value for enum ...`: unknown `variable_type` or `scope`.
- **Other refusals are 500s whose text is lost.** Usual causes: a create without `slug`, `variable_type`, `scope` or `value`; `parameters` that match no variable (check `scope_slug`); a change that sets `value` to `None`; a change of a secret's value without `variable_type` and `slug` in `data`; a new slug or scope for a system variable.
- **Secrets:** to change one, send `variable_type`, `slug` and `value` in `data` and its `id` in `parameters`. If the save is then refused, the stored secret has already changed. The value must come from `get_privileged_secret` or the outside system, never from the source. Never store a credential as type `env`: variables aren't redacted.

### `setting_save` (writes: settings apply to the whole platform)

```text
api.setting_save(data, parameters=None) -> dict
```

`POST /api/v3/settings/`. Permission: `setting.create`, for changes too.

- **Create:** leave `parameters` out; `data` needs `slug`, and `value_text` or `value_json`.
- **Change:** name the setting in `parameters`, by `id` or `slug`. Only the keys in `data` change.
- `data` keys: `slug`, `value_text` (text), `value_json` (any JSON), `value_type` (a free label), `description`. `key` and `value` are ignored.
- 409 `duplicate key value ...`: a create, but the slug exists. A 500 (text lost): no `slug`, no value, or `parameters` that match no setting.
- 400 when a value breaks one of these rules: `CORS_ALLOWED_ORIGINS` is one text with at least one origin, separated with `|` (an origin is a scheme and a host, with a port if needed, and no path); `NOTIFICATION_MODE` can be `enabled` only while `ENVIRONMENT_TYPE` is `prod`, and `ENVIRONMENT_TYPE` can't become `nonprod` while the mode is `enabled`.

```python
api.setting_save({'slug': 'sync-batch-size', 'value_text': '500'})

api.setting_save({'value_text': '250'}, {'slug': 'sync-batch-size'})
```

### `get_secret`: doesn't work in a script

`api.get_secret(secret_key)` sends only the run identity header, but the route needs a signed runner token. A key already fetched with `get_privileged_secret` comes back from the cache; anything else raises `RuntimeError: Failed to fetch secret '<key>': Failed to make API request: API error (400): Secret retrieval requires a signed request token. ...` (403 without `secret.view`). Always use `get_privileged_secret`.
