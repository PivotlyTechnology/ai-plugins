How a script sends e-mail through the notification gate and writes to the event log: `notification_gate_evaluate`, `app_event_log`, `send_email`, `apply_gate`, `send_sms` (§7); read it whenever a script notifies people.

# Messaging

All are in `pivotly`. They need a `PivotlyAPI` client built as in `pivotly-api-auth.md`: the Runner mints no token for the gate or the event log.

⚠️ `send_email` sends real mail and `app_event_log` writes an event: list them for the confirmation (SKILL.md rule 1).

## The notification gate

`api.notification_gate_evaluate(channel: str, recipients: list[str]) -> dict` → `POST /api/v3/notification-gate/evaluate`, body `{"channel", "recipients"}`. Permission `` `setting` / `view` ``. Read-only. It decides whether a message may go to those recipients in this environment.

| Arg | Notes |
| --- | --- |
| `channel` | `email`, `phone` or `webhook`. |
| `recipients` | At least one address. |

Returns the envelope's `data` itself (not the envelope), or `{}`. The keys the SDK reads (what the SDK uses, not a verified contract):

| Key | Meaning |
| --- | --- |
| `action` | `allow` (send unchanged), `restrict` (send changed) or `block` (do not send). Only an **absent** `action` counts as `block`; `null` or another value is treated like `allow`. |
| `mode`, `environment_label`, `message` | Copied into the result and the logged event. |
| `delivered_addresses` | On `restrict`, the only addresses the message goes to. |
| `dropped_recipients`, `rerouted_recipients` | Copied into the result and the logged event. |
| `subject_prefix`, `body_prefix_text`, `body_prefix_html` | On `restrict`, put in front of the subject (with a space), the text body (with a newline) and the HTML body. |

Raises `ValueError("channel is required")`, `ValueError("recipients must be a non-empty list")`, or standard. Treat any failure as "do not send".

## ⚠️ `send_email`

`send_email(api, to, subject, body=None, html=None, cc=None, bcc=None, smtp_config=None, **kwargs) -> dict`

What it does:

1. Evaluates the gate for `email` with `to` + `cc` + `bcc` (de-duplicated).
2. On `block` or `restrict`, logs an event (`eventType` `notification_blocked` or `notification_gate_evaluated`, `eventCategory` `notification`, `sourceService` `python-runner`, severity `error` or `warn`). `allow` is not logged.
3. On `block`: raises `NotificationBlockedError`; nothing is sent.
4. Otherwise sends over SMTP. On `restrict` the recipients become `delivered_addresses`, `cc` and `bcc` are emptied, and the prefixes are applied.

SMTP: `secure` true → SMTP over TLS from the start; otherwise a plain connection upgraded with STARTTLS; then login with `user` and `pass`; `From` is `user`.

| Arg | Type | Notes |
| --- | --- | --- |
| `api` | `PivotlyAPI` | Required. |
| `to` | str or list of str | Required. A comma-separated string is split; lists may nest. |
| `subject` | str | Required, non-empty. |
| `body`, `html` | str | Plain-text and HTML parts. |
| `cc`, `bcc` | str or list of str | As `to`. |
| `smtp_config["host"]`, `["user"]`, `["pass"]` | str | Required. `pass` from `get_privileged_secret(...).get_raw()`, never a literal. |
| `smtp_config["port"]` | int | Default `587`. |
| `smtp_config["secure"]` | bool | Default `False`; `True` for an implicit-TLS port such as 465. |
| keywords `source_item_id`, `source_job_id` | str (uuid) | Added to the logged event when set. |

Returns:

```json
{
  "sent": true,
  "recipients": ["<every address the message went to>"],
  "gate": {
    "action": "allow | restrict",
    "mode": "...", "environmentLabel": "...",
    "deliveredAddresses": [], "droppedRecipients": [], "reroutedRecipients": [],
    "message": "..."
  }
}
```

| Raises | When |
| --- | --- |
| `ValueError` | `to is required` · `subject is required` · `smtp_config is required` · `smtp_config must include host, user, and pass` · `at least one recipient (to) is required` |
| `NotificationBlockedError` | Gate `block`; message is the gate's `message` or `Notification blocked by gate`; `.gate_result` holds the assessment. |
| `requests.exceptions.HTTPError` | The gate call failed; nothing was sent. |
| an SMTP error | Connection, login or delivery failed (also when `restrict` left no address). `smtplib` cannot be imported, so catch `Exception`. |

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

`EmailConnector` (`connectors.md`) sends over SMTP **without** the gate. Use `send_email` for messages to people. Never switch to `EmailConnector` to get around a gate `block` or `restrict`; if the user asks for `EmailConnector` anyway, say in the confirmation that it skips the gate.

## ⚠️ `app_event_log`

`api.app_event_log(event: dict) -> None` → `POST /api/v3/app-events`, body `event` as is. Permission `` `admin-log` / `create` ``.

| Key | Required | Notes |
| --- | --- | --- |
| `eventType`, `eventCategory`, `sourceService`, `message` | yes | Non-empty str. |
| `severity` | yes | `info`, `warn`, `error` or `critical`. |
| `eventData` | no | dict |
| `sourceItemId`, `sourceJobId` | no | uuid; leave the key out instead of sending `null`, which is refused. |

Returns `None` and swallows **every** error, including a 400 for a malformed event: a bad event is lost silently. Build events carefully.

```python
api.app_event_log({
    "eventType": "sync_finished", "eventCategory": "sync", "severity": "info",
    "sourceService": "nightly-sync", "message": "Synced 120 rows",
})
```

## `apply_gate`

`apply_gate(evaluate, log_event, channel, to, cc, bcc, subject, body, html) -> tuple`: applies the gate to a message you send yourself (for example through a connector).

- Builds recipients from `list(to) + list(cc) + list(bcc)` (de-duplicated), calls `evaluate(channel=..., recipients=...)`, then `log_event(assessment)` (its exceptions are ignored), then: `block` or an absent `action` raises `NotificationBlockedError`; `restrict` returns the prefixed texts, `delivered_addresses` as `to`, empty `cc` and `bcc`; anything else returns the inputs unchanged as lists.
- `evaluate`: normally `api.notification_gate_evaluate`.
- `log_event`: a function taking the assessment. Do **not** pass `api.app_event_log` directly: it would post the raw assessment, which the backend refuses and the SDK swallows. Wrap it.
- `to`, `cc`, `bcc`: **lists**; a plain string is split into characters. Pass `[]` for none.
- `subject`, `body`, `html`: str or `None`.
- Returns `(subject, body, html, to_list, cc_list, bcc_list, assessment)`.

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

## `send_sms`: not working in a user script

`send_sms(to, message, provider_config=None, **kwargs)` always raises `NotImplementedError("send_sms is not yet implemented. SMS connector support will be added in a future release.")`. There is no SMS path; offer `send_email` or a Teams message (`TeamsConnector`, `connectors.md`).
