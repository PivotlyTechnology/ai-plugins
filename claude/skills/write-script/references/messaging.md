# Messaging: e-mail, the notification gate and the event log (doc §7)

Read this when a script sends an e-mail, a text message or any other notification, or writes to the event log, or when a run fails with `NotificationBlockedError`, `send_sms is not yet implemented`, or a 403 on `setting.view`. It covers `send_email`, `send_sms`, `apply_gate`, `notification_gate_evaluate` and `app_event_log`.

**Every message a script sends is a side effect.** List each `send_email` call, and each connector or HTTP call that sends a message, with its recipients, before any save, `test_run` or `run`. Never send mail or change data without that confirmation.

| Need | Use |
|---|---|
| an e-mail | `send_email`: it asks the gate for you |
| a message through Outlook, Teams, Slack, Gmail or another channel | `apply_gate` first, then send with the values it returns |
| a text message | `TwilioConnector`, after `apply_gate` with the channel `phone` (`send_sms` doesn't work) |

## The notification gate

Every e-mail sent with `send_email` passes Pivotly's notification gate first. The gate's answer comes from the platform and can:

- let the message through;
- **restrict** it: prefix the subject and body, and deliver only to some addresses;
- **block** it.

Other channels pass the gate only if the script calls `apply_gate` or `notification_gate_evaluate` itself: no connector asks the gate for you. **Run `apply_gate` before sending through Outlook, Teams or another channel.**

**How the gate decides.** The environment's `NOTIFICATION_MODE` setting sets the mode:

| `NOTIFICATION_MODE` | `action` |
|---|---|
| not set, or `disabled` | always `block`, with `Notification blocked: NOTIFICATION_MODE is disabled` |
| `enabled` | always `allow` |
| any other value | each recipient is checked against the environment's allow list: it passes, is replaced by another address, or is dropped. All pass: `allow`. Nobody left: `block`. Otherwise `restrict` |

**How a recipient is checked.** The gate knows three channels, and an allow-list entry counts only for its own one:

| Channel | The recipient matches an entry when |
|---|---|
| `email` | it is the same address, or it belongs to the domain of a `*@<domain>` entry. Upper and lower case don't matter |
| `phone` | its digits and `+` are the same. Spaces, dashes and brackets don't matter |
| `webhook` | its text is exactly the same |

An entry can name another address, which then gets the message instead. A recipient without an entry goes to the channel's reroute address if the environment has one, and is dropped if not.

**A chat message (Slack, Teams and others)** has no channel of its own: use `webhook`, with the chat channel's id as the recipient. When the mode restricts, the allow list needs a `webhook` entry with exactly that id (an admin adds it). **Post only when the list you get back still holds the id:** an address that replaces it may not be a chat channel at all. The whole pattern is in `references/examples.md` §4.

**The gate's answer** holds `action`, `mode`, `environment_type`, `environment_label`, `banner_color`, `delivered_addresses` (who gets the message), `dropped_recipients` (who gets nothing), `rerouted_recipients` (whose message goes to another address), `recipient_resolution` (one entry per recipient: `original`, `outcome` (`pass_through`, `per_entry_reroute`, `global_reroute` or `dropped`) and `delivered_to`), `message` (the reason), and, unless the mode is `enabled` or `disabled`, `subject_prefix`, `body_prefix_text` and `body_prefix_html`.

Nothing in a script can unblock a gate decision; the gate's rules belong to the environment. Never work around a block (for example by sending through `EmailConnector`, which skips the gate) unless the user explicitly wants an ungated send and understands it bypasses the gate.

## `send_email` (writes: sends mail, and logs an event when the gate blocks or restricts)

```text
send_email(api, to, subject, body=None, html=None, cc=None, bcc=None, smtp_config=None,
           **kwargs) -> dict
```

A module-level function (`from pivotly import send_email`). Its first argument is a client: pass the ready `api`.

| Arg | Notes |
|---|---|
| `api` | used for the gate and event calls |
| `to` | `str` or `list[str]`; a string is split on commas; blanks dropped |
| `subject` | required string |
| `body`, `html` | plain-text and HTML parts; with both, the message has both parts |
| `cc`, `bcc` | split like `to`; `bcc` isn't shown in the headers |
| `smtp_config` | **required** dict: `host`, `user`, `pass` (non-empty), `port` (default 587), `secure` (`True` connects with SSL from the start; otherwise STARTTLS is always sent). `user` is also the `From` address. Values must be plain strings: pass `secret.get_raw()`, never the `Secret` |
| `source_item_id`, `source_job_id` | optional keyword UUIDs recorded on the gate event |

**Every other keyword argument is ignored, without an error.** That includes `attachments`, `reply_to`, `headers`, `priority` and a misspelled name: the e-mail goes out without them. To share a file, save it with `file_save` (`references/pivotly-api-data.md`) and say in the body where it is. `EmailConnector` can attach one, but it skips the gate, so its mail reaches the real recipients in every environment.

**Keep the SMTP host and user in `env` variables** (`get_env_variable`), not in the source, and the password in a secret. The sample uses literals only to stay short.

What happens:

1. Inputs are checked.
2. `to`, `cc` and `bcc` are merged without repeats, and the gate is asked about all of them (`POST /api/v3/notification-gate/evaluate`, which needs **`setting.view`** for the run identity; there is no way around that check in a script).
3. The gate's `action` decides:
   - `block`, **or no `action` key at all** (an empty answer included): a `notification_blocked` event is logged and `NotificationBlockedError` is raised. Nothing is sent.
   - `restrict`: `subject_prefix` goes before the subject; `body_prefix_text` before `body`, `body_prefix_html` before `html`; the mail goes only to `delivered_addresses`, all as `To`; `cc` and `bcc` are dropped; a `notification_gate_evaluated` event is logged.
   - anything else: sent as given; no event.
4. The SDK connects to your SMTP server directly from the script's process, logs in, sends and quits. **There is no SMTP timeout**: a server that never answers holds the script until its time limit. Whether the process can reach outside hosts at all isn't documented (gap).

The event call needs the admin-log create permission; if it fails, the failure is ignored.

Returns `{"sent": True, "recipients": [...], "gate": {"action", "mode", "environmentLabel", "deliveredAddresses", "droppedRecipients", "reroutedRecipients", "message"}}` (camelCase keys here, unlike the gate's own answer).

**`sent: True` doesn't mean everyone got the e-mail.** When the gate restricts, the people in `gate['droppedRecipients']` get nothing and no error is raised: print that list. When the mail server refuses some addresses and accepts others, there is no error either, and `recipients` still lists all of them; only when it refuses every address does an error (`SMTPRecipientsRefused`) reach the script.

| Exception | When |
|---|---|
| `ValueError: to is required` | `to` empty |
| `ValueError: subject is required` | `subject` empty or not a string |
| `ValueError: smtp_config is required` | missing or empty |
| `ValueError: smtp_config must include host, user, and pass` | one of them missing or empty |
| `ValueError: at least one recipient (to) is required` | `to` holds only commas or blanks |
| `requests.exceptions.HTTPError: Failed to make API request: API error (403): You do not have the setting.view permission.` | the gate call was refused; nothing sent |
| `NotificationBlockedError` | the gate blocked the message |
| `smtplib` and socket errors | login, TLS, connection or delivery failed; raised unchanged. A script can't import `smtplib`, so catch them with `except Exception as err` and print `type(err).__name__` with the text |

```python
import json
from pivotly import send_email, get_privileged_secret, NotificationBlockedError

smtp_pass = get_privileged_secret('smtp-password')

try:
    result = send_email(
        api,
        to=['ops@example.com'],
        subject='Nightly sync finished',
        body='All 42 records were loaded.',
        smtp_config={'host': 'smtp.example.com', 'port': 587,
                     'user': 'robot@example.com', 'pass': smtp_pass.get_raw()},
    )
    print(json.dumps({'sent': result['sent'], 'gate': result['gate']['action'],
                      'dropped': result['gate']['droppedRecipients']}))
except NotificationBlockedError as e:
    print(json.dumps({'sent': False, 'blocked': str(e)}))
```

The script imports `send_email` from `pivotly`; it must not import `smtplib` (blocked).

## `NotificationBlockedError`

`from pivotly import NotificationBlockedError`. `NotificationBlockedError(message, gate_result)`: `str(e)` is the gate's `message` (or `Notification blocked by gate`), and `e.gate_result` is the whole gate answer. Catch it when a blocked message is an expected outcome, and report it on stdout.

## `send_sms`: doesn't work

`send_sms(to, message, provider_config=None, **kwargs)` always raises `NotImplementedError: send_sms is not yet implemented. SMS connector support will be added in a future release.` and makes no call. To send a text message, use `TwilioConnector` (`references/connectors-catalog.md`), gated with `apply_gate`.

## `apply_gate`

```text
apply_gate(evaluate, log_event, channel, to, cc, bcc, subject, body, html) -> tuple
```

Applies the gate's decision to a message you send some other way. It sends nothing itself.

- `evaluate` is called as `evaluate(channel=..., recipients=[...])` and must return the gate result: pass `api.notification_gate_evaluate` (needs `setting.view`).
- `log_event` is called with the gate result before the decision is applied; any exception it raises is ignored. Build an event from the result, as in the sample. **Don't pass `api.app_event_log` itself:** the gate result isn't a valid event, so nothing is logged and nothing is raised.
- `channel` is `email`, `phone` or `webhook`.
- **`to`, `cc` and `bcc` must be lists** (a string would be split into single characters). Pass `[]` for none.
- `subject`, `body`, `html` are strings or `None`; they're prefixed when the gate restricts. A `None` subject becomes the text `<prefix> None`, so pass `''` when you have none.
- Returns `(subject, body, html, to_list, cc_list, bcc_list, assessment)`. `block` or no `action` raises `NotificationBlockedError`; `restrict` prefixes, keeps only `delivered_addresses` in `to` and empties `cc` and `bcc`. An error from `evaluate` passes through: send nothing.
- **Send the returned values, never your own.** Otherwise a restricted message reaches people whom the gate removed.

```python
from pivotly import apply_gate, NotificationBlockedError
from connectors import TwilioConnector

sms = TwilioConnector.from_connection('twilio-alerts')

def log_gate(assessment):
    api.app_event_log({'eventType': 'notification_gate_evaluated', 'eventCategory': 'notification',
                       'severity': 'info', 'sourceService': 'pump-alerts',
                       'message': f"gate: {assessment.get('action')}"})

try:
    subject, body, html, to, cc, bcc, gate = apply_gate(
        api.notification_gate_evaluate, log_gate, 'phone',
        ['+15550100'], [], [], '', 'Pump 3 is down', None)
except NotificationBlockedError as e:
    print(f'Blocked: {e}')
else:
    for number in to:
        sms.send_message(to=number, body=body, from_='+15550199')
    print(f"Sent to {len(to)} number(s), dropped: {gate.get('dropped_recipients')}")
finally:
    sms.close()
```

`TwilioConnector.from_connection` is called first, before the gate call, because its connection token lasts 60 seconds. Without a Twilio connection, use the constructor `TwilioConnector(account_sid, api_key_sid, api_secret, ...)` with values from `get_privileged_secret(...).get_raw()` (`references/connectors-catalog.md`).

## `notification_gate_evaluate`

```text
api.notification_gate_evaluate(channel, recipients) -> dict
```

- `POST /api/v3/notification-gate/evaluate`; permission `setting.view`.
- `channel`: `email`, `phone` or `webhook`; `recipients`: a non-empty list.
- Returns the envelope's **`data` only** (`{}` when none), not the whole envelope. Its keys are listed at the top of this file.
- **It only answers; the script has to obey.** Treat an error, `{}` or a missing `action` as `block`, and don't send. `apply_gate` does that for you, so prefer it.
- Raises `ValueError: channel is required`, `ValueError: recipients must be a non-empty list`, and the common errors.

## `app_event_log` (writes)

```text
api.app_event_log(event) -> None
```

- `POST /api/v3/app-events` with `event` as the body. Permission: the admin-log create permission.
- Body: `eventType`, `eventCategory`, `severity` (`info`, `warn`, `error` or `critical`), `sourceService`, `message` (all required, non-empty strings); optional `eventData` (dict), `sourceItemId`, `sourceJobId` (UUIDs). **Leave out an optional key that you have no value for:** the backend refuses `None` there, and the whole event is lost without an exception.
- **Returns `None` and never raises**: every failure, a refused or invalid request included, is swallowed. A failed request still prints `API request failed: <error>` to stderr (dropped on success). So don't rely on it to tell you whether the event was written.

```python
api.app_event_log({'eventType': 'sync_done', 'eventCategory': 'integration',
                   'severity': 'info', 'sourceService': 'nightly-sync',
                   'message': 'Loaded 42 records'})
```
