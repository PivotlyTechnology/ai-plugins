# Share a Portal draft as a PDF

A Portal draft can be handed to someone who has the Portal permissions the user lacks. This file is the
procedure. The skill's own **Share as PDF** section in `SKILL.md` says what fills each part for that skill.

## 1. When

| Situation | Do |
|---|---|
| The user asks: "share this", "make a PDF", "send this to my admin", "I can't do this myself" | Make the PDF from the draft already in the conversation |
| The user asks before there is a draft | Write the draft as the skill says, and send it and the PDF in the same reply |
| The user reports the Portal refused a step: a 403, "Request failed with status code 403", "Failed to create Role", a missing button | Answer the failure as the skill says, and add one line offering the PDF. Once per conversation |
| Anything else | Nothing. The draft's closing line already tells the user the PDF exists |

- Never check the user's permissions before drafting or offering. The skill's own rules on that stand.
- The PDF carries the same values as the chat draft. If the user changed a value since, redraft first.

## 2. Build the spec

Write a JSON spec from the draft, then run the script on it (section 3).

- Values come from the draft, unchanged: codes, names, options, messages, menu paths.
- **No placeholders.** A message the skill writes with placeholders, like `Added {code} ({effect}) to {role code}`,
  is filled in from the draft. When it differs per row, fill it for the first row and say so in `when`:
  `{"when": "After each press, e.g. row 1", "message": "Added orders.approve (allow) to app_order_desk_approver"}`.
  The script refuses a spec with a `{placeholder}` left in it.
- **Steps:** one per numbered draft step that happens in the Portal. Anything the skill keeps out of drafts
  stays out of the spec. Anything its **Share as PDF** section sends to **Not in the Portal** goes in
  `not_in_portal`, never in `steps`. No Portal step left → no PDF: say so, as the skill does.
- **No API routes.** The PDF is for a person using the Portal: screen paths and menu paths only.
- **Requester:** what the user said about themselves (name, team). Nothing said → leave `requested_by` out, and
  the PDF gets an empty field to fill in. Never ask just for the PDF.
- **Why:** the reason the user gave. None given → one sentence on what the change makes possible, from the
  draft. Never invent a business reason.
- **Portal address:** `portal_url` is the host of the draft's screen links, from `pivotly_server_info`'s
  `portal_url`. A step's `link` is only the path after it, starting with `/`. No `portal_url` in the draft →
  leave it out: the PDF then prints the menu path only. Never invent a host.
- **Date:** today, `YYYY-MM-DD`.
- **Text:** only `**bold**` and `` `code` `` are formatted; everything else prints as typed. Bold Portal labels
  as the draft does.

### Top-level keys

| Key | Need | Value |
|---|---|---|
| `area` | yes | The skill's area name, from its **Share as PDF** section |
| `ref` | yes | The main record's code or slug. It names the file |
| `title` | yes | The action, e.g. "Create the Order approver role" |
| `subtitle` | no | A string or a list of short facts, shown joined with " · " |
| `date` | yes | `YYYY-MM-DD` |
| `requested_by` | no | A string, or `{"name", "team"?}` |
| `who_can` | yes | e.g. "Someone who can create roles in the Portal" |
| `portal_url` | no | e.g. `https://portal.example.com` |
| `why` | yes | A string or a list of paragraphs |
| `glance` | yes | `{"intro"?, "table"}`: the end result |
| `needs` | yes | A string or a list: the permissions the person needs |
| `not_in_portal` | no | A string or a list. Only when it applies |
| `steps` | yes | A list of steps |
| `fails` | yes | A list of `{"shows", "means", "do"}`: Portal messages and what to do |
| `send_back_to` | no | Who gets the PDF back. Default: the requester's name |
| `changes_example` | no | e.g. "a different role code", shown next to **Changes from this request** |

### Step keys

| Key | Need | Value |
|---|---|---|
| `title` | yes | The step's action |
| `link` | no | The screen path, e.g. `/admin/roles?scope=app&app=app-order-desk`. Needs `menu` |
| `menu` | with `link` | The menu path, e.g. `**Platform › Admin › Roles**` |
| `lead` | no | One line: what to press and fill in |
| `fields` | no | A list of `{"field", "enter", "enter_style"?, "note"?, "warning"?}` |
| `table` | no | `{"columns", "rows"}`: another table, e.g. permissions |
| `expect` | no | A list of success messages: a string, or `{"when", "message"}` |
| `watch_out` | no | A string or a list |
| `small_print` | no | A fallback or an aside |

- `enter_style`: `text` (default), `code` (codes and slugs), `choice` (an option to pick, shown bold), or
  `secret` (no `enter`: see section 6). A `warning` prints in amber under the note.
- `columns`: strings, or `{"title", "style"?}`. `style` is `text`, `code`, `effect` (Allow in green, Deny in
  red), `bold`, `muted` or `num`. Each row has one value per column. There is no width: the script sizes each
  column from its content.

### Example

```json
{
  "area": "Roles & permissions", "ref": "app_order_desk_approver", "title": "Create the Order approver role",
  "date": "2026-11-03", "who_can": "Someone who can create roles in the Portal",
  "portal_url": "https://portal.example.com",
  "why": "Order Desk staff need to approve orders.",
  "glance": {"table": {"columns": [{"title": "Permission", "style": "code"}, {"title": "Effect", "style": "effect"}],
                       "rows": [["orders.approve", "Allow"]]}},
  "needs": "`role.create` and `role_permission.create`, from a platform role.",
  "steps": [
    {"title": "Create the role", "link": "/admin/roles?scope=app&app=app-order-desk",
     "menu": "**Platform › Admin › Roles**, list **App Roles**",
     "lead": "Press **Add Role**, fill in the form, then press **Create Role**.",
     "fields": [{"field": "Role Code", "enter": "order_desk_approver", "enter_style": "code",
                 "note": "Required. The form adds the `app_` prefix itself."}],
     "expect": ["Created successfully!"]}
  ],
  "fails": [{"shows": "“Failed to create Role”", "means": "A permission is missing, or the code is taken.",
             "do": "Check your platform role."}]
}
```

## 3. Run

Write the spec as UTF-8 to a temporary file outside the output folder, then run, where `<skill>` is the folder
that holds this skill's `SKILL.md`:

```
python3 <skill>/scripts/handoff_pdf.py <spec.json> <output folder>
python3 <skill>/scripts/handoff_pdf.py <spec.json> --markdown <output folder>
```

On Windows, use `py -3` or `python` when `python3` is missing. Given a folder, the script names the file
`<ref>-portal-request-<YYYY-MM-DD>.pdf` (or `.md`), e.g. `app-order-desk-approver-portal-request-2026-11-03.pdf`.

| The script prints | Exit | Do |
|---|---|---|
| `WROTE <path> (<n> pages, reportlab <version>)` | 0 | Section 5 |
| `SPEC INVALID: …` and one line per problem | 2 | Fix each problem in the spec and run again. Never drop a draft value to pass, except a secret or credential, which never belonged there |
| `NO FOLDER: …` | 2 | Use the folder in section 4 |
| `NO REPORTLAB: …` | 3 | Section 4, fallbacks |

## 4. Where the file goes, and fallbacks

| Client | Output folder |
|---|---|
| Claude with file creation (`/mnt/user-data/outputs/` exists) | `/mnt/user-data/outputs` |
| Local clients (Claude Code, Codex, …) | The current working folder, unless the user named one |

When the PDF can't be made, don't ask first and don't hold the handoff back. Send it as Markdown in the same
reply, in a collapsible section, with one line on how to get the PDF:

| Situation | The Markdown | The one line |
|---|---|---|
| `NO REPORTLAB` | Run the same spec with `--markdown` (section 3). It needs Python but no packages | "A PDF needs the reportlab package (`python3 -m pip install reportlab`). Say yes and I'll install it and make the PDF." |
| No Python | Write it in the reply, from the same values (below) | "A PDF needs Python 3 with the reportlab package." |
| No code execution | Write it in the reply, from the same values (below) | "This chat can't run the PDF script, so the handoff is in Markdown." |

- Never install anything without the user's yes. After a yes: install, run the PDF command again, then reply as
  in section 5.
- The user asks for Markdown rather than a PDF: the same collapsible section, from `--markdown` when Python is
  there, without the PDF line.

The collapsible section has exactly this shape. Keep the blank lines, or the Markdown inside won't render:

```
<details>
<summary><ref> · Portal change request (Markdown)</summary>

<the Markdown>

</details>
```

- From `--markdown`, the Markdown is the file the script wrote, unchanged. Give its full path under the section.
- Some clients show the two tags as plain text. The handoff still reads correctly: keep the section as it is.
- Written in the reply, it follows the PDF's order: title and facts; Requested by, Date, Who can do this, Portal;
  Why; At a glance; You'll need; Not in the Portal; each step with "Done: ☐", the screen link or menu path, the
  lead, a Field | Enter | Note table, any other table, Expect, Watch out and small print; If something fails;
  Send this back to the requester with Done by, Date and Changes from this request. No `- [ ]` boxes.

## 5. Reply

When the PDF is made, one short message:

- the full path the script printed, or the download in the outputs folder;
- what is in it: the number of steps, and **Not in the Portal** when it has one;
- that the PDF is fillable: a **Done** box per step, and **Done by**, **Date** and **Changes from this request**
  at the end; plus **Requested by** when it was left empty.

Don't paste the spec, don't resend the draft (unless the draft and the PDF go together, section 1), and don't
repeat the draft's closing line.

## 6. Secrets

- A secret's value never goes in the spec, the PDF or the Markdown, even when the user typed it in the
  conversation. Neither do tokens, passwords or keys.
- A secret's value row is `{"field": "Value", "enter_style": "secret"}` with no `enter`. The PDF then reads:
  "Not in this document. Get it through your team's usual channel for secrets and type it yourself."
- The script refuses a spec with an `enter` on a secret row, and any text that looks like a token or a key.
  Remove that text; never work around the check.
