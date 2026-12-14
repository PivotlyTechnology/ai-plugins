# Permission codes (`cfg_data.security.permission_codes`)

Read before every `create` or `update`, and when a save fails with `INVALID_PERMISSION_DEFINITION` or `DUPLICATE_PERMISSION_CODE`. § numbers cite the internal app reference doc and `app-page.md`; neither is shipped with this skill. P ids are this skill's policies.

## 1. What it is and why the skill always fills it

- The app's permission catalog: the codes the role editor offers for this app's app-scoped and tenant-scoped roles (§6.5).
- The role editor reads the **saved** catalog: a save changes it at once, without publishing (§6.5).
- A save that sends `cfg_data` and adds a page view code (an enabled entry with `action` `view` whose `object` is a `pages[].page_slug`) also grants it to the app's two starter roles in the same save (§6.5, §8.4, §8.5).
- The platform keeps the key optional (§6.5). This skill always sends it as an array, also when the user never mentioned permissions; never omitted, never `null` (P1). The tool itself refuses a `create` or `update` whose `security.claims` has entries and whose `permission_codes` is missing or empty.

## 2. Which codes go in

Every code the platform checks when someone uses this app, each once (P2):

| Source | Codes | Read from |
|---|---|---|
| Platform gates | `app.access` and `app.view`, for every app, `form` included | §10.1, §10.2 (`app.access`); §13 (serving checks `app.view`, or else `app.access`) |
| App shell claims | every `security.claims[]` entry | the manifest being saved (§6.5) |
| Shell actions | every `runtime_services.actions[].required_claim` | the manifest being saved (§6.6) |
| Page access | per `pages[]` entry: `<page_slug>.view`, plus every other entry of that app page's `security.required_claims` | `<page_slug>.view` is always required (`app-page.md` §6.4); the rest from the saved app page, read with `config-item_app-page` `get_by_slug` |
| Page actions | every `required_claim` of that app page's `actions[]` | the saved app page (`app-page.md` §6.6) |
| Platform APIs the app calls directly | e.g. `data_view.run` | only codes the user or the calling skill names; never guessed |

- A listed page with no saved app page yet still gets `<page_slug>.view`; its other codes come on a later update (P4).
- An app page that can't be read (not found, refused): add `<page_slug>.view` only, and say on the card which page's codes are missing.
- **Never include:** wildcards or `*`; `app.publish` and the other authoring codes (`app.create`, `app.edit`, `app.delete`); a code nothing checks; the generic `page.view` as a page-access code (`app-page.md` §6.4).
- **Exception:** when a shell action's or page action's `required_claim` is `page.view`, it goes in like any other action claim, because that action checks it (`app-page.md` §6.6 allows it there).

## 3. Building an entry

P3, on the §6.5 entry shape:

1. Shape `{ "code", "object", "action", "description" }`; no other key. `object` and `action` are the two halves of `code`, split at the dot, exactly (§6.5).
2. `description`: short plain words for what the code allows, e.g. `Open Order Desk` (`app.access`), `See the Inbox page` (`order-inbox.view`, from the page's `label`), `Approve an order` (`orders.approve`). A description the user gave is used as given.
3. `enabled`: left out (absent means `true`, §6.5). Sent as `false` only when the user asks to stop offering a code.
4. Check each code against `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` before the save (§6.5). A source value that does not match is shown to the user, not put in the list.

## 4. Updating an existing list

Start from the stored list (`cfgData.security.permission_codes` of the read that starts the Update workflow), then (P4):

1. **Keep** every stored entry as it is, `description` and `enabled` included.
   - A stored entry with `enabled: false` counts as present: never add its code again, never turn it back on (by sending `enabled: true` or dropping `enabled`) unless the user asks.
   - Exception: when `validate_schema` or a failed save reports an issue at a stored entry's path (any §6.5 rule, or `DUPLICATE_PERMISSION_CODE`), show that entry on the card with the problem and the proposed fix (corrected entry, or removal). Fix or remove it only with the user's yes; without one, nothing is saved.
2. **Add** every section 2 code that is missing, built by section 3.
3. **Flag** stored codes no section 2 source produces any more (e.g. a removed page or action). Show them on the card as "no longer checked" and remove them only on a yes. Removing or disabling a code revokes nothing: roles that hold it keep it, and it keeps taking effect (§6.5).
4. Never reorder or rewrite kept entries (except a fix under step 1), and never remove a code the user did not agree to remove.

## 5. Apps saved without a list

An app read without `permission_codes` (saved before the field existed, or by another client) gets a full section 2 list on its next `update`, shown on the card as "added: N (the app had no permission codes)" (P6). When the user only reads the app, say once that its roles' permission catalog is empty and offer the update; never save without a yes.

## 6. Errors

Both arrive as `details[]` entries of a 400 `INVALID` `Validation failed` (§6.9), or as issues from `validate_schema`.

| `detail` (§6.5) | Fix |
|---|---|
| `security.permission_codes must be an array of permission definitions (may be empty).` | Send an array (P1); a `null` list is rejected. |
| `permission definition must be an object.` | Rebuild the entry by section 3. |
| `code is required and must be a lowercase two-segment <object>.<action> string (no wildcards).` | Fix the code; for a code the user gave, ask first. |
| `object and action must equal the segments of code (<object> / <action>).` | Re-split `code` (section 3, step 1). |
| `description must be a string when present.` | Send a string or leave it out. |
| `enabled must be a boolean when present (absent means true).` | Send `true`/`false` or leave it out. |
| `Unknown permission definition field "<key>". Allowed: code, object, action, description, enabled.` | Drop the key. |
| `DUPLICATE_PERMISSION_CODE` `permission code "<code>" appears more than once.` | Keep one entry per code; when both are stored entries, ask which to keep (section 4, step 1). |

A mechanical fix on entries this skill built is made directly and validated again; a fix to a stored entry or a user-given value is asked first (P4).
