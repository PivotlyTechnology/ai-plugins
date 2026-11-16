# Messaging: `send_email`, `apply_gate`, `send_sms`

How a script sends e-mail through the notification gate, how to run the same gate check for a message sent another way, and what to use for SMS. Read it whenever a script notifies someone, or fails with `NotificationBlockedError`, `smtp_config` errors or SMTP errors (§7).

Every message a script sends is a side effect: list each `send_email` call (and any connector or HTTP call that sends a message) in the side-effect list before any save, `test_run` or `run`, with its recipients. Never send mail without that confirmation.

## Which to use

| Need | Use |
|---|---|
| Send an e-mail | `send_email` (runs the gate check for you) |
| Send through `OutlookConnector`, `TeamsConnector` or `HttpConnector` | `apply_gate` first, then send with the values it returns |
| Send an SMS | `HttpConnector` to your SMS provider, after `apply_gate` with channel `phone` (`send_sms` does not work) |

## `send_email`

```python
from pivotly import (NotificationBlockedError, PivotlyAPI, get_env_variable,
                     get_privileged_secret, send_email)

# Capability calls first: their tokens expire 60 s after the Runner mints them.
client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
smtp_host = get_env_variable("smtp-host")
client_secret = get_privileged_secret("pivotly-api-client-secret")
smtp_password = get_privileged_secret("smtp-password")

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
try:
    result = send_email(
        api,
        to=["ops@example.com"],
        subject="Daily sales sync finished",
        body="120 orders exported.",
        smtp_config={
            "host": smtp_host,
            "port": 587,
            "user": "reports@example.com",
            "pass": smtp_password.get_raw(),
        },
    )
    print(result["gate"]["action"], result["recipients"])
except NotificationBlockedError as err:
    print("Not sent:", err)
finally:
    api.close()
```

**Signature:** `send_email(api: PivotlyAPI, to: Union[str, List[str]], subject: str, body: str = None, html: str = None, cc: Union[str, List[str]] = None, bcc: Union[str, List[str]] = None, smtp_config: Dict = None, **kwargs) -> Dict`

It needs a `PivotlyAPI` client with credentials (see `pivotly-api-auth.md`): there is no way to send mail from a script without one.

**What it does, in order:**

1. `api.notification_gate_evaluate("email", <recipients>)`, with `to`, `cc` and `bcc` together, without duplicates. Needs `setting:view`.
2. `api.app_event_log(...)` when the gate answers `block` or `restrict`. Needs admin\_log:create; without it the event is lost silently and the mail is still sent.
3. An SMTP session to `smtp_config["host"]`. The SMTP server decides who may send.

| Arg | Req. | Notes |
|---|---|---|
| `api` | yes | A client with credentials. |
| `to` | yes | A string is split on commas; blanks are dropped; at least one address must remain. |
| `subject` | yes | Non-empty string. |
| `body` | no | Plain-text part. |
| `html` | no | HTML part. With both, the message has both parts. |
| `cc`, `bcc` | no | Same rules as `to`. `bcc` is not put in a header. |
| `smtp_config` | yes | Keys below. |
| `source_item_id`, `source_job_id` | no (keyword) | UUIDs, added to the logged event. |

Other keyword arguments are accepted and **ignored**: `reply_to`, `priority`, `headers` and `attachments` have no effect. `send_email` cannot send attachments; to share a file, save it with `file_save` (see `pivotly-api-data.md`) and mention it in the body.

`smtp_config` keys:

| Key | Req. | Default | Notes |
|---|---|---|---|
| `host` | yes | | The SMTP server. Keep it in an `env` variable rather than hard-coding a real host. |
| `user` | yes | | Login name, and also the `From` address. |
| `pass` | yes | | Plain string from `get_privileged_secret(...).get_raw()`. Never a literal. |
| `port` | no | `587` | |
| `secure` | no | `False` | `True`: TLS from the start (port 465 style). `False`: plain, then STARTTLS; a server without STARTTLS fails. |

**What the gate's answer does:**

| `action` | Effect |
|---|---|
| `allow` | Sent unchanged; no event logged. |
| `restrict` | `subject_prefix` + space before the subject; `body_prefix_text` + new line before `body` and `body_prefix_html` before `html` (when set); sent only to `delivered_addresses`, all as `To`; `cc` and `bcc` dropped; a `notification_gate_evaluated` event (severity `warn`) logged. |
| `block` | A `notification_blocked` event (severity `error`) logged; nothing sent; `NotificationBlockedError` raised. |
| missing | Counts as `block`. |

**Returns:**

```json
{
  "sent": true,
  "recipients": ["ops@example.com"],
  "gate": {
    "action": "allow",
    "mode": "<mode>",
    "environmentLabel": "<label>",
    "deliveredAddresses": [],
    "droppedRecipients": [],
    "reroutedRecipients": [],
    "message": null
  }
}
```

`recipients` lists every address it went to: `To`, then `Cc`, then `Bcc`. Which `gate` values the database sends is an open question.

**Raises:**

| Error | Cause |
|---|---|
| `ValueError: to is required` | `to` empty or `None` |
| `ValueError: subject is required` | `subject` empty or not a string |
| `ValueError: smtp_config is required` | `smtp_config` empty or `None` |
| `ValueError: smtp_config must include host, user, and pass` | A key missing or empty |
| `ValueError: at least one recipient (to) is required` | `to` holds only blanks and commas |
| `NotificationBlockedError: <gate message>` | The gate answered `block` (text `Notification blocked by gate` when there is no message); `.gate_result` holds the whole answer |
| `requests.exceptions.HTTPError: Failed to make API request: ...` | The gate check failed; nothing sent |
| `smtplib.SMTPAuthenticationError`, other `smtplib` errors | The SMTP server refused the login or message |
| `ConnectionRefusedError`, `TimeoutError`, `socket.gaierror`, other `OSError` | SMTP server not reachable (whether the Runner's network lets SMTP out is a deployment question) |

`smtplib` is blocked for your own imports, so catch SMTP errors with `except Exception as err:` and read `type(err).__name__` if you need the kind.

## `apply_gate`

Runs the same gate check for a message you send yourself. It makes no REST call of its own; it calls the two functions you pass.

```python
from connectors import OutlookConnector
from pivotly import (NotificationBlockedError, PivotlyAPI, apply_gate,
                     get_env_variable, get_privileged_secret)

client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
client_secret = get_privileged_secret("pivotly-api-client-secret")
outlook = OutlookConnector.from_connection("con-outlook-mail")

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)


def log_gate(assessment):
    api.app_event_log({
        "eventType": "outlook_gate_checked",
        "eventCategory": "notification",
        "severity": "info",
        "sourceService": "daily-sales-sync",
        "message": assessment.get("message") or "notification gate checked",
        "eventData": {"action": assessment.get("action")},
    })


try:
    subject, body, html, to, cc, bcc, assessment = apply_gate(
        api.notification_gate_evaluate, log_gate, "email",
        ["ops@example.com"], [], [],
        "Daily sales sync finished", "120 orders exported.", None)
    outlook.send_mail("reports@example.com", to, subject, body, cc=cc, bcc=bcc)
except NotificationBlockedError as err:
    print("Not sent:", err)
finally:
    outlook.close()
    api.close()
```

**Signature:** `apply_gate(evaluate, log_event, channel, to, cc, bcc, subject, body, html)`

| Arg | Notes |
|---|---|
| `evaluate` | Called as `evaluate(channel=..., recipients=[...])`; must return the gate's answer as a `dict`. Pass `api.notification_gate_evaluate`. |
| `log_event` | Called as `log_event(assessment)` with the raw answer, for every action; its errors are swallowed. **Do not pass `api.app_event_log` itself**: the raw answer is not a valid event and is refused silently. Build an event as above. |
| `channel` | `email`, `phone` or `webhook`. |
| `to` | A **list** (a string would be split into characters). |
| `cc`, `bcc` | Lists; `[]` for none (`None` raises `TypeError`). |
| `subject`, `body`, `html` | Strings; `None` for a part you don't have. |

**Returns** a tuple of seven: `(subject, body, html, to_list, cc_list, bcc_list, assessment)`. **Send with the returned values, not your originals** (`restrict` changes them). `block` (or a missing `action`) raises `NotificationBlockedError`; an error from `evaluate` passes through and nothing should be sent.

## `send_sms` — never works

`send_sms(to: Union[str, List[str]], message: str, provider_config: Dict = None, **kwargs) -> Dict` always raises:

```text
NotImplementedError: send_sms is not yet implemented. SMS connector support will be added in a future release.
```

Instead call your SMS provider's REST API with `HttpConnector` (see `connectors.md`), with the provider's key from `get_privileged_secret`, after `apply_gate` with channel `phone`.
