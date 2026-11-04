# Building `security.permission_codes`

Read before every `create` or `update`, and on `INVALID_PERMISSION_DEFINITION` or `DUPLICATE_PERMISSION_CODE`. § = the app reference, `app-page.md` § = the app page reference, P = this skill's policies.

## 1. What it is and why the skill always fills it

- The app's own catalog: the role editor offers these codes for this app's roles of scope `app` and `tenant` (§6.5.2). A code granted on a tenant-scoped role never takes effect at resolve (§6.5.2, §10.1).
- It grants nothing and is never compared with claims, pages, actions or existing grants (§6.5.1, §6.5.2).
- The role editor reads it from the **saved record** (the latest save, published or not, of an app not marked deleted): a successful `create` or `update` changes it at once, without publishing (§6.5.2). Absent → the catalog is empty.
- Optional on the platform; **always sent by this skill** as an array, never left out, never `null` (P1). Never empty: the platform gates always apply (P1, P2).

## 2. Which codes go in

Every code the platform checks when someone uses this app, each once (P2):

| Source | Codes | Read from |
|---|---|---|
| Platform gates | `app.resolve`, `app.access` and `app.view`, for every app whatever its `app_type` (`form` included) | §3.3, §10.1; `app.view`: §7.3, §13 (both serving routes check it); P2 |
| App shell claims | every `security.claims[]` entry | the manifest being saved (§6.4.1) |
| Shell actions | every `runtime_services.actions[].required_claim` | the manifest being saved (§6.4.3) |
| Page access | per `pages[]` entry: `<page_slug>.view`, plus every other entry of that app page's `security.required_claims` | `<page_slug>.view` always (`app-page.md` §6.3); the rest from the saved app page: `config-item_app-page` `get_by_slug` |
| Page actions | every `required_claim` in that app page's `actions[]` | the saved app page (`app-page.md` §6.5) |
| Platform APIs the app calls directly (e.g. `data_view.run`) | only codes the user or the calling skill names | never guessed |

- A page with no saved app page yet still gets `<page_slug>.view`; its other codes come on a later update (P4).
- An app page that can't be read (not found, refused): add `<page_slug>.view` only, and say on the card which page's codes are missing (P2).
- **Never include:** wildcards or `*`; `app.publish` and the authoring codes `app.create`, `app.change`, `app.delete`, `app.list`; a code nothing checks; the generic `page.view` as a page-access code (`app-page.md` §6.3) (P2).
- **`page.view` required by an action:** when a shell or page action's `required_claim` is `page.view`, add it like any other action claim, since that action checks it (P2).

## 3. Building an entry

- Shape `{ "code", "object", "action", "description" }`; no other key (P3). The platform accepts only `code`, `object`, `action`, `description` and `enabled` (§6.5.1).
- `object` and `action` are exactly the two halves of `code`, split at the dot (§6.5.1, P3).
- `code` must match `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` and be unique in the list (§6.5.1). A source value that doesn't match is shown to the user, not put in the list (P3).
- `description`: short plain words for what the code allows, e.g. `Open Order Desk` (`app.access`), `See the Inbox page` (`order-inbox.view`, from the page `label`), `Approve an order` (`orders.approve`). A description the user gave is used as given (P3).
- `enabled`: left out (absent = `true`, §6.5.1). Sent as `false` only when the user asks to stop offering a code (P3).

Example: `{ "code": "orders.approve", "object": "orders", "action": "approve", "description": "Approve an order" }`.

## 4. Updating an existing list

Start from the stored list, `cfgData.security.permission_codes` from the read that opens the Update workflow (P4).

1. **Keep** every stored entry as it is, with its `description` and `enabled`.
   - **A disabled entry counts as present:** never add its code again, and never turn it back on (`enabled: true`, or dropping `enabled`) unless the user asks.
   - **Exception, an entry the platform rejects:** when `validate_schema` or a failed save reports an issue at a stored entry (section 6), show it on the card with the problem and the proposed fix (the corrected entry, or its removal). Fix or remove it only on the user's yes; no yes, no save.
2. **Add** every section 2 code that is missing, built as in section 3.
3. **Flag** stored codes no section 2 source produces any more (a removed page or action). Show them on the card as "no longer checked" and remove them only on the user's yes: removing a code does not revoke it from roles that hold it (§6.5.2).
4. Never reorder or rewrite kept entries, except one fixed under the exception in step 1. Never remove a code the user did not agree to remove.

Card row (P5): added codes, flagged codes with the question, any rejected stored entry with its proposed fix, "unchanged: N".

## 5. Apps saved without a list

- An app read with no `permission_codes` (saved before the field existed, or by another client) gets a full section 2 list on its next `update`; the card says "added: N (the app had no permission codes)" (P6).
- When the user only reads the app, say once that its roles' permission catalog is empty and offer the update. Never save without a yes (P6).
- `soft_delete` sends no `cfg_data`, so a disabled app keeps its list (§8.6, P7).

## 6. Errors

The save fails with 400 `INVALID` (`Validation failed`). Each `details[]` entry has a `path`, the `code` `INVALID_PERMISSION_DEFINITION` (or `DUPLICATE_PERMISSION_CODE`) and one of these `detail` texts (§6.5.1, §6.7):

| `detail` (path) | Fix |
|---|---|
| `security.permission_codes must be an array of permission definitions (may be empty).` (`…permission_codes`) | Send an array; never `null` (P1). |
| `permission definition must be an object.` (`…[n]`) | Rebuild the entry (section 3). |
| `code is required and must be a lowercase two-segment <object>.<action> string (no wildcards).` (`…[n].code`) | Fix or drop the code; ask when it came from the user or the stored list (P4). |
| `object and action must equal the segments of code (<object> / <action>).` (`…[n]`) | Re-split `code` (section 3). |
| `description must be a string when present.` (`…[n].description`) | Send text or `null`. |
| `enabled must be a boolean when present (absent means true).` (`…[n].enabled`) | Send `true` / `false`, or leave it out. |
| `Unknown permission definition field "<key>". Allowed: code, object, action, description, enabled.` (`…[n].<key>`) | Remove the key. |
| `DUPLICATE_PERMISSION_CODE`: `permission code "<code>" appears more than once.` (`…permission_codes`) | Keep one entry per code: the stored one on update (P4). |

The tool itself rejects `create` / `update` (and `validate_schema` for them) when `claims` has entries and `permission_codes` is missing or `[]`, with one issue at `args.data.cfg_data.security.permission_codes` starting `T1:` (tool description); building the list per section 2 avoids it.
