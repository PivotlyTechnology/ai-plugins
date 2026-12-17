# Building `security.permission_codes`

`§` cites the internal app API reference doc, `app-page.md` § the app page reference doc (neither is shipped); `P` ids are this skill's policies.

## 1. What it is and why the skill always fills it

- `cfg_data.security.permission_codes` is the app's own permission catalog: the codes the Portal's role editor offers for this app's app-scoped and tenant-scoped roles. Only enabled entries can be granted to such a role (§6.5).
- The role editor reads the **saved draft**, not the published app: a save changes what it offers at once, without publishing (§6.5).
- A save that adds an enabled `<page_slug>.view` code for a listed page also grants it to the app's two starter roles in the same save; that needs `role_permission.create` or ACL manage on the app, or the whole save rolls back (§6.5, §8.4, §8.5).
- The platform keeps the key optional; this skill always sends it as an array on every `create` and `update`, never omitted, never `null` (P1). It is empty only if P2 finds no code, which can't happen for a valid app.

## 2. Which codes go in

Every code the platform checks when someone uses this app, each once (P2):

| Source | Codes | Read from |
|---|---|---|
| Platform gates | `app.access`, for every app; never `app.view` | Opening the app checks only `app.access` (§10.1, §10.2); `app.view` is checked only by the two browser-serving routes, from platform roles only, and they let `app.access` in this app through (§3.3, §13) |
| App shell claims | every `security.claims[]` entry | the manifest being saved (§6.5) |
| Shell actions | every `runtime_services.actions[].required_claim` | the manifest being saved (§6.6) |
| Page access | per `pages[]` entry: `<page_slug>.view`, plus every other entry of that app page's `security.required_claims` | `<page_slug>.view` is always required (`app-page.md` §6.4); the rest from the saved page, `config-item_app-page` `get_by_slug` |
| Page actions | every `required_claim` in that app page's `actions[]` | the saved page (`app-page.md` §6.6) |
| Platform APIs the app calls | none | a platform code such as `data_view.run` counts only from platform roles with no app and no tenant (§3.3); on an app role it counts only where the app's codes count (§6.5) |

- A listed page with no saved app page yet still gets `<page_slug>.view`; its other codes come on a later update (P4).
- A page that can't be read (not found, refused): add `<page_slug>.view` only, and say on the card which page's codes are missing.
- **Never include:** wildcards or `*`; authoring codes (`app.publish`, `app.create`, `app.edit`, `app.delete`); a code nothing checks; the generic `page.view` as a page-access code (`app-page.md` §6.4).
- **`page.view` as an action claim:** when a shell action's or page action's `required_claim` is `page.view`, it goes in like any other action claim, because that action checks it.

## 3. Building an entry

1. Shape `{ "code", "object", "action", "description" }`, no other key. `object` and `action` are the two halves of `code` split at the dot, exactly (§6.5, P3).
2. Check each code against `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` before the save; a source value that doesn't match is shown to the user, not put in the list (§6.5, P3).
3. `description`: short plain words for what the code allows: `Open Order Desk` (`app.access`), `See the Inbox page` (`order-inbox.view`, from the page's `label`), `Approve an order` (`orders.approve`). A description the user gave is used as given (P3).
4. `enabled`: left out (absent means `true`). Sent as `false` only when the user asks to stop offering a code; a disabled code stays in the catalog but can't be granted (§6.5, P3).

## 4. Updating an existing list

Start from the stored list, `cfgData.security.permission_codes`, from the read that starts the Update workflow (P4).

1. **Keep** every stored entry as it is, `description` and `enabled` included.
   - A stored entry with `enabled: false` counts as present: never add its code again and never turn it back on (by sending `enabled: true` or dropping `enabled`) unless the user asks.
   - Exception, an entry the platform rejects: when `validate_schema` or a failed save reports an issue at a stored entry's path (any §6.5 rule, or `DUPLICATE_PERMISSION_CODE`), show it on the card with the problem and the proposed fix (corrected entry, or removal). Fix or remove it only on the user's yes; without one, nothing is saved.
2. **Add** every P2 code that is missing, built as in section 3.
3. **Flag** stored codes no P2 source produces any more (a removed page or action). Show them on the card as "no longer checked" and remove them only if the user says yes. Removing a code does not revoke it from roles that hold it (backend-confirmed 2026-12-15).
4. Never reorder or rewrite kept entries (except an entry fixed under the exception) and never remove a code the user didn't agree to remove.

## 5. Apps saved without a list

An app read without `permission_codes` (saved before the field existed, or by another client) gets a full P2 list on its next `update`, shown on the card as "added: N (the app had no permission codes)". When the user only reads the app, say once that its roles' permission catalog is empty and offer the update; never save without a yes (P6).

## 6. Errors

`400` `INVALID`, `message` `Validation failed`; each `details[]` item has `path` `$.cfg_data.security.permission_codes[<i>]` (§6.5, §6.8):

| `code` / `detail` | Fix |
|---|---|
| `INVALID_PERMISSION_DEFINITION` `security.permission_codes must be an array of permission definitions (may be empty).` | Send an array, never `null` (P1) |
| `INVALID_PERMISSION_DEFINITION` `permission definition must be an object.` | Rebuild the entry as an object (section 3) |
| `INVALID_PERMISSION_DEFINITION` `code is required and must be a lowercase two-segment <object>.<action> string (no wildcards).` | Lowercase `<object>.<action>`, no `*` |
| `INVALID_PERMISSION_DEFINITION` `object and action must equal the segments of code (<object> / <action>).` | Split `code` at the dot again |
| `INVALID_PERMISSION_DEFINITION` `description must be a string when present.` | Send a string, or leave it out |
| `INVALID_PERMISSION_DEFINITION` `enabled must be a boolean when present (absent means true).` | Send `true` / `false`, or leave it out; never `null` |
| `INVALID_PERMISSION_DEFINITION` `Unknown permission definition field "<key>". Allowed: code, object, action, description, enabled.` | Drop the key |
| `DUPLICATE_PERMISSION_CODE` `permission code "<code>" appears more than once.` (path `$.cfg_data.security.permission_codes`) | Keep one entry per code; a stored duplicate is fixed only on a yes (section 4) |

The tool also refuses a `create` or `update` whose `claims` has entries while `permission_codes` is missing or empty (tool listing): build the list as above.
