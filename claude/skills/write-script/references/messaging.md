# Messaging

The notification gate, the event log, gated e-mail (`send_email`), `send_sms` and `apply_gate` (§7); read it whenever a script sends a message to people or logs an event. All of them need a `PivotlyAPI` built with explicit credentials (`pivotly-api-auth.md`): the Runner mints no token for the gate or the event log.

Sending e-mail and logging events are side effects: list them in the confirmation (SKILL.md Rule 3), with the recipients.

## `notification_gate_evaluate` — read

```text
api.notification_gate_evaluate(channel: str, recipients: list[str]) -> dict
```

`POST /api/v3/notification-gate/evaluate`, body `{"channel", "recipients"}`. Permission `setting` / `view`.

| Arg | Type | Notes |
| --- | --- | --- |
| `channel` | str | `email`, `phone` or `webhook` |
| `recipients` | list of str | at least one address |

**Returns the envelope's `data`** (not the whole envelope), or `{}`. Keys the SDK reads (not a verified contract):

| Key | Meaning |
| --- | --- |
| `action` | `allow` (send unchanged), `restrict` (send changed) or `block` (don't send). Only an **absent** `action` counts as `block`; `null` or any other value is treated like `allow`. |
| `mode`, `environment_label`, `message` | copied into the result and the logged event |
| `delivered_addresses` | on `restrict`, the only addresses used |
| `dropped_recipients`, `rerouted_recipients` | copied into the result and the logged event |
| `subject_prefix`, `body_prefix_text`, `body_prefix_html` | on `restrict`, put in front of the subject (with a space), the text body (with a newline) and the HTML body |

Raises `ValueError("channel is required")`, `ValueError("recipients must be a non-empty list")`, standard. **Treat a failure as "do not send".**

```python
assessment = api.notification_gate_evaluate("email", ["ops@example.com"])
if assessment.get("action") == "block":
    print("blocked:", assessment.get("message"))
```

## `app_event_log` — WRITES an event

```text
api.app_event_log(event: dict) -> None
```

`POST /api/v3/app-events`, body `event` as is. Permission `admin-log` / `create`.

| Key | Type | Req. | Notes |
| --- | --- | --- | --- |
| `eventType`, `eventCategory`, `sourceService`, `message` | str | yes | non-empty |
| `severity` | str | yes | `info`, `warn`, `error` or `critical` |
| `eventData` | dict | no | |
| `sourceItemId`, `sourceJobId` | str (uuid) | no | leave the key out rather than send `null`, which is refused |

**Returns `None` and raises nothing:** every error, a 400 for a malformed event included, is swallowed. A bad event is lost silently, so build it carefully.

```python
api.app_event_log({
    "eventType": "sync_finished", "eventCategory": "sync", "severity": "info",
    "sourceService": "nightly-sync", "message": "Synced 120 rows",
})
```

## `send_email` — SENDS e-mail

```text
send_email(api, to, subject, body=None, html=None, cc=None, bcc=None, smtp_config=None, **kwargs) -> dict
```

What it does, in order:

1. `notification_gate_evaluate("email", <to + cc + bcc, de-duplicated>)`.
2. On `block` or `restrict`: `app_event_log(...)` with `eventType` `notification_blocked` (block) or `notification_gate_evaluated` (restrict), `eventCategory` `notification`, `sourceService` `python-runner`, severity `error` / `warn`. An `allow` is not logged.
3. On `block`: raise `NotificationBlockedError`; nothing is sent.
4. Otherwise send over SMTP to `smtp_config`. On `restrict` the recipients become `delivered_addresses`, `cc` and `bcc` are emptied, and the prefixes are applied.

SMTP: `secure` true → SMTP over TLS from the start; otherwise a plain connection upgraded with STARTTLS; then login with `user` / `pass`; `From` is `user`.

| Arg | Type | Req. | Default | Notes |
| --- | --- | --- | --- | --- |
| `api` | `PivotlyAPI` | yes | — | the explicit client |
| `to` | str or list of str | yes | — | a comma-separated string is split; lists may nest |
| `subject` | str | yes | — | non-empty |
| `body`, `html` | str | no | — | text and HTML parts |
| `cc`, `bcc` | str or list of str | no | — | as `to` |
| `smtp_config["host"]`, `smtp_config["user"]`, `smtp_config["pass"]` | str | yes | — | `pass` from `get_privileged_secret(...).get_raw()`, never a literal |
| `smtp_config["port"]` | int | no | `587` | |
| `smtp_config["secure"]` | bool | no | `False` | `True` for an implicit-TLS port such as 465 |
| `source_item_id`, `source_job_id` | str (uuid) | no | — | keywords; added to the logged event |

**Returns:**

```json
{
  "sent": true,
  "recipients": ["<every address the message went to>"],
  "gate": {
    "action": "allow | restrict",
    "mode": "...",
    "environmentLabel": "...",
    "deliveredAddresses": [],
    "droppedRecipients": [],
    "reroutedRecipients": [],
    "message": "..."
  }
}
```

Note the result uses camelCase (`environmentLabel`, `deliveredAddresses`) while the gate's own keys are snake_case (`environment_label`, `delivered_addresses`).

| Raises | Message / cause |
| --- | --- |
| `ValueError` | `to is required` · `subject is required` · `smtp_config is required` · `smtp_config must include host, user, and pass` · `at least one recipient (to) is required` |
| `NotificationBlockedError` | the gate's `message`, or `Notification blocked by gate`; `.gate_result` holds the assessment |
| `requests.exceptions.HTTPError` | the gate call failed; nothing was sent |
| SMTP errors | connection, login or delivery failed (e.g. `restrict` left no address). `smtplib` cannot be imported, so catch `Exception`. |

```python
from pivotly import send_email, NotificationBlockedError, get_privileged_secret, get_env_variable

smtp_password = get_privileged_secret("smtp-password")
smtp = {"host": get_env_variable("smtp-host"), "user": get_env_variable("smtp-user"),
        "pass": smtp_password.get_raw(), "port": 587}
try:
    sent = send_email(api, ["ops@example.com"], "Sync finished", body="120 rows", smtp_config=smtp)
except NotificationBlockedError as blocked:
    print("not sent:", blocked.gate_result.get("message"))
```

Prefer `send_email` over `EmailConnector` for messages to people: `EmailConnector` skips the gate.

## `send_sms` — not working in a user script

`send_sms(to, message, provider_config=None, **kwargs)` always raises `NotImplementedError("send_sms is not yet implemented. SMS connector support will be added in a future release.")`. There is no SMS route; for people, use `send_email` or a Teams message (`connectors.md`).

## `apply_gate` — gate your own channel

```text
apply_gate(evaluate, log_event, channel, to, cc, bcc, subject, body, html) -> tuple
```

Makes no request itself; it calls the two callables you pass. It builds recipients from `list(to) + list(cc) + list(bcc)` (de-duplicated), calls `evaluate(channel=..., recipients=...)`, then `log_event(assessment)` (exceptions ignored), then applies the decision: `block` or an absent `action` raises `NotificationBlockedError`; `restrict` returns the prefixed texts, `delivered_addresses` as `to`, and empty `cc` / `bcc`; anything else returns the inputs unchanged, as lists.

| Arg | Type | Notes |
| --- | --- | --- |
| `evaluate` | callable `(channel=, recipients=) -> dict` | normally `api.notification_gate_evaluate` |
| `log_event` | callable `(assessment) -> any` | gets the raw assessment. Passing `api.app_event_log` directly posts the assessment as an event, which is refused and swallowed: wrap it (below). |
| `channel` | str | `email`, `phone` or `webhook` |
| `to`, `cc`, `bcc` | **list** of str | must be lists: a string is split into single characters. `[]` for none. |
| `subject`, `body`, `html` | str or `None` | passed through, prefixed on `restrict` |

Returns `(subject, body, html, to_list, cc_list, bcc_list, assessment)`. Raises `NotificationBlockedError`, or whatever `evaluate` raises.

```python
from pivotly import apply_gate, NotificationBlockedError

def log_gate(assessment):
    api.app_event_log({"eventType": "notification_gate_evaluated", "eventCategory": "notification",
                       "severity": "info", "sourceService": "nightly-sync",
                       "message": assessment.get("message") or "gate evaluated"})

subject, body, html, to, cc, bcc, assessment = apply_gate(
    api.notification_gate_evaluate, log_gate, "email",
    ["ops@example.com"], [], [], "Sync finished", "120 rows", None)
```

`log_gate` calls `app_event_log` by name inside a wrapper; that is fine because `app_event_log` is not a capability call (Rule 6 covers only `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `from_connection`).

## `NotificationBlockedError`

`from pivotly import NotificationBlockedError`. Raised by `send_email` and `apply_gate` on `block`. `.gate_result` is the assessment; `str(e)` is the gate's message. Nothing to retry: report `gate_result["message"]`.
