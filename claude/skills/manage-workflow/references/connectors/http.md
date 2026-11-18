# HTTP Request (`http`)

Calls any HTTP address and answers a webhook caller. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | none: the step has no connection field. Put credentials only in `${secret:<slug>}` inside `headers`, never as text |
| Live status | verified on dev 2026-10-28 (options matrix), 2026-11-17 (output shape, retries) and 2026-11-18 (a field of a text body) |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`request`:** `url` (`${…}` allowed); `method` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE` and `HEAD` verified; `OPTIONS` catalog only); `headers {}`; `query {}` (flat, `${…}` allowed) or `query.request_query {}`; `body` (an object or text; nested `${…}` are resolved and keep their types).
- **Output** is the response body itself, with no `data` wrapper (2026-11-17): a JSON body's fields are `${<id>.field}`, a text or HTML body is `${<id>}`, and `HEAD` gives nothing.
- **`response`:** `statusCode`, `contentType`, `headers`, `body`. Use it only for a webhook trigger's answer. The catalog dropped the duplicate webhook_response operation in November 2026: offer to switch an old step that still names it to `response`.

## Traps

- ⚠️ A number in `headers`, or a `${…}` that gives a number, fails the whole request (`InvalidHeader`): wrap it in `str(…)` or quote it.
- ⚠️ `contentType` is ignored: bodies always go as `application/json`, so only JSON APIs are reliable (2026-10-28).
- ⚠️ `timeout` isn't applied (2026-10-28): don't promise one.
- ⚠️ A field read on a text or HTML body fails the step with `expression_error` (2026-11-18: `${<id>.body}` on a page): read a text body whole, as `${<id>}`. An unknown name still resolves to empty.
- `retries` is the step's Retries setting: with `onError: "retry"` the step is retried that many times, about 2 s apart, and only the last attempt is recorded (2026-11-17), so never say how many attempts failed. Without `onError: "retry"`, an HTTP 500 wasn't retried (2026-10-28).
- ⚠️ On `GET`, the extra options (`contentType`, `timeout`, `retries`, a `body`) are sent to the target as query parameters; on `DELETE`, as the body (2026-10-28). On those methods set only `url`, `method`, `headers`, `query`, and say so when you set Retries.
- ⚠️ `response` sends `${…}` in `body` unresolved (2026-10-26).

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `http.request returned HTTP <status>` | The target answered 4xx or 5xx; its body isn't available | Gate later steps on success, and add an "on failure" path if something should happen then. With `onError: "stop"` and no failure path, the run ends `error` (2026-11-17) |
| `DNS resolution failed for <host>` (a step test's `error.code`: `ssrf_blocked`) | The URL's host doesn't resolve, or the engine's outbound check refused it | Fix the URL |
| `request failed (InvalidHeader)` | A header value isn't text | `str(…)` it |
