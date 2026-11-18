# Email (`email`)

Sends an email over SMTP through an email connection. Read its operations and fields live with `get_connector` / `get_operation_schema`, and place each `config` key by the storage rule in `../connectors.md`; this card adds what the catalog can't say.

| | |
|---|---|
| Connection | required (`config.connection`); look it up with `list_by_connector` under both `email` and `email_connector` |
| Auth | SMTP user name and password, held by the connection (catalog auth type `basic`) |
| Live status | `send` tried on dev 2026-10-26/28 (it reached a Microsoft 365 mail server, which refused SMTP AUTH); no delivered mail or output seen |
| Checked against | Core `cac9bb0` (2026-11-17), checked 2026-11-18 |

## Inputs and outputs

- **`send`:** `to` is a list of objects, `[{ "email": "${trigger_data.email}" }]`; `subject`; `text` and/or `html` (expressions allowed, e.g. `"text": "${<id>.summary}"`).
- `cc` and `bcc` (lists of objects, like `to`), `attachments`, `headers`, `priority` (`high`, `normal` or `low`; default `normal`) and `replyTo`: catalog only.
- **Output:** not seen on dev.

## Traps

- ⚠️ The catalog marks `smtpConfig.host`, `smtpConfig.user` and `smtpConfig.pass` required, but the server, user and password come from the connection: leave `smtpConfig` out (2026-10-26/28). Never write a password into `config`.
- Microsoft 365 refuses SMTP AUTH unless a tenant admin turns it on for the mailbox. For a Microsoft 365 mailbox, the Outlook Work connector's Send Email operation over an OAuth connection is the other route (`outlook-work.md`).
- Mail goes out as the connection's account: tell the user which account will send it.

## Errors

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `SMTPAuthenticationError: (535, … 5.7.139 … SmtpClientAuthentication is disabled for the Tenant` | Microsoft 365 has SMTP AUTH off for that tenant or mailbox (seen on dev 2026-10-26/28) | A tenant admin enables SMTP AUTH for the mailbox, or send through an Outlook Work OAuth connection instead (`outlook-work.md`) |
