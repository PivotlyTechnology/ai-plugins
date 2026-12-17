# Form design: layout, components, fields, client rules, preview

Read this before proposing or changing a layout, placing a component, choosing a control, writing a client rule, adding a button, or drawing a preview. `§` numbers cite the form reference doc, which is not shipped; P ids are the skill's policies. Statements cited by a P id alone about the Portal's form editor or the Form App are the maintainers' guidance from the Portal, not platform rules.

## Grid and placement

**Written on every `create` and `update`** (P6 item 2; §6.4, §6.5):

| Key | Rule |
|---|---|
| `layout.layout_type` | A string: `"form"` on create, and on an update whose stored layout has no string `layout_type`. A stored `form` or `table` is kept (§6.4) |
| `layout.sections` | An array (§6.4) |
| `layout.default_columns` | 12 on a new form, else the stored value, unless the user asks (P2) |
| section `cols` | On every section. A new section gets the form's `default_columns`; a stored `cols` is kept (P6) |
| new section | `id` `s_` plus 6 lowercase letters or digits; `name` `section_<n>`; a `title` (P6; §6.6) |
| new entity | `id` `i_` plus 6 lowercase letters or digits; `name` as below; explicit `col`, `row`, `col_span`, `row_span`, whole numbers ≥ 1 (P6; §6.5) |
| ids | Unique across every section and entity id of the form, or save and publish refuse `DUPLICATE_LAYOUT_ID` (§6.4) |
| on an update | Untouched items keep their `id`, `name` and position; only added or moved items get new positions (P6) |

**Why** (P6 item 2; §6.7): when `layout_type` is not a string, or the sections use `items`, the Portal's form editor converts the form as it opens it. The conversion resets every item's own `visible`, `required` and `enabled` to `true`, `false` and `true`; drops an inline `default_value`; turns a `picklist` object into `null`; drops `format`, `constraints`, `source_attribute`, `source_locked` and every other field key; turns `logic` `expression` rules into `all` without their `expression`; and sets a missing position to 1. A Portal save after a layout or rule edit stores that loss. A section with neither `cols` nor `default_columns` is drawn in 2 columns by the Form App.

**Entity names** (P6; §6.7): as the editor writes them: `<attribute>_field`, `<dex_slug>_block`, `<action_slug>_btn`, `<widget>_widget` (`record_header_widget`) or `<item>_block` (`divider_block`), lowercased, with every run of characters other than `a-z`, `0-9` and `_` turned into `_` (so `dex-completion-checklist` gives `dex_completion_checklist_block`), and made unique across the layout with `_2`, `_3`, …. Two entries may share a `name` for the platform; only ids must be unique (§6.5).

**Width words** (P6 item 3), where c = the section's `cols`: full = c, half = c / 2, third = c / 3, quarter = c / 4, rounded down and at least 1.

**Placement** (P6 item 4):
- **An item without a position from the user** takes the first free cell. Scan rows from 1 down, and in each row columns 1 to `cols − col_span + 1`, for the first cell where the item's `col_span` × `row_span` covers no placed item. If nothing fits in 50 rows, use column 1 of the row below the lowest item. This last part is the skill's own rule: the Portal's editor puts such an item at column 1, row 1 and pushes the others down (§6.7).
- **An item the user puts at a position** goes there. Every item it overlaps moves down one row until nothing overlaps.

**Rows stay contiguous** (P6 item 5): after placing, renumber the rows in use to 1, 2, 3, … in order, as the editor does each time it opens a form (§6.7).

**Pre-flight, before `validate_schema`** (P6 item 6):
- in each section, no two items overlap;
- every `col + col_span − 1 ≤ cols`;
- every `row_span ≤ 24`;
- ids are unique;
- no `layout:tabs`.

Save and publish refuse duplicate ids and `layout:tabs` (§6.4, §6.5); positions and spans are stored as sent (§6.5). In the Form App, an item past the last column adds columns, and overlapping items stack in no set order (P6). Fix a mechanical problem yourself (move the later item down, or shrink a span to fit). Ask before a fix that changes a position or width the user gave.

**Placement example** (12 columns; P6): three half-width fields at (`col`, `row`, `col_span`) = (1, 1, 6), (7, 1, 6) and (1, 2, 6), then a full-width `textarea` at (1, 3, 12) with `row_span` 3 (`status` and `priority` take the domain's default picklists; other field keys left out here):

```json
[
  { "id": "i_cli001", "name": "client_name_field", "type": "field", "attribute": "client_name", "control": "text", "col": 1, "row": 1, "col_span": 6, "row_span": 1 },
  { "id": "i_sta001", "name": "status_field", "type": "field", "attribute": "status", "control": "select", "col": 7, "row": 1, "col_span": 6, "row_span": 1 },
  { "id": "i_pri001", "name": "priority_field", "type": "field", "attribute": "priority", "control": "select", "col": 1, "row": 2, "col_span": 6, "row_span": 1 },
  { "id": "i_not001", "name": "notes_field", "type": "field", "attribute": "notes", "control": "textarea", "col": 1, "row": 3, "col_span": 12, "row_span": 3 }
]
```

## Default sizes

`col_span` × `row_span` as the editor drops them, where c = the section's `cols` and h = c / 2, rounded (P6 item 3):

| Item | Size |
|---|---|
| `field`, any control but `textarea` | h × 1 |
| `field` with `control` `textarea` | c × 3 |
| `pivotly:dex` | c × 2 |
| `action` | 3 × 1 |
| `action_group`, `pivotly:record_header`, `pivotly:stage_navigator`, `layout:divider` | c × 1 |
| `pivotly:action_bar`, `pivotly:data_extension_host` (not in the editor's palette; full width by this rule) | c × 1 |
| `pivotly:stage_readiness_checklist`, `layout:spacer` | h × 1 |
| `pivotly:related_tasks` | c × 4 |
| `pivotly:template_display` | c × 2 |
| `pivotly:record_attachments` | h × 2 |

## Components

Every entity needs a non-blank `id`, `name` and `type`; `kind` is refused (`LEGACY_KIND_DISCRIMINATOR`); `col`, `row`, `col_span`, `row_span` are stored as sent; any other key is stored as sent (§6.5). Only these 14 types are accepted (`INVALID_FIELD_TYPE`); `dex` is refused (`LEGACY_DEX_CONTROL`) (§6.5).

| `type` | What it is for | Keys (what save and publish refuse) | Default size | Needs | What the Form App draws |
|---|---|---|---|---|---|
| `field` | One attribute of the record (§6.5.1) | `attribute` non-blank (`FIELD_TYPE_REQUIRES_ATTRIBUTE`); `picklist` `null` or an object (`TYPE`); `read_only` and the flat picklist keys refused; editor keys stored as sent | h × 1; `textarea` c × 3 | An attribute of the domain (P3) | The control (see "Fields"); its `label`, else the attribute (§6.7) |
| `pivotly:dex` | A data extension's fields and rules (§6.5.2) | `dex_slug` non-blank, slug pattern (`DEX_REQUIRES_DEX_SLUG`, `VALUE`), at most once per form (`DUPLICATE_DEX_SLUG`); an `attribute` is only a warning (`DEX_HAS_ATTRIBUTE`) | c × 2 | A data extension of the domain (P3) | Its fields and rules when resolve returns its `resolved_dex` (§10.2; P7) |
| `pivotly:record_header` | A title bar with the record's title and stage | none beyond the common keys (§6.5.5) | c × 1 | — | Titled with the record's `client_name`, else `request_number`, else its id; "Record" on a new record (§6.7; P7) |
| `pivotly:action_bar` | The record's action buttons | none (§6.5.5) | c × 1 | A page bound to a process (`pe_selection`) | The process's buttons, only on such a page; removed everywhere else and in query mode (P7) |
| `action` | One action | `action_slug` stored as sent, whether or not the action exists; `variant`, `color`, `ineligible_behavior` stored (§6.5.4) | 3 × 1 | An `action_slug` a read returned (P7) | A placeholder, no button (P7) |
| `action_group` | A group of actions | `source` stored (§6.5.4) | c × 1 | — | A placeholder (P7) |
| `pivotly:stage_navigator` | The stage stepper | none (§6.5.5) | c × 1 | — | A placeholder; a real stepper only on a page bound to a process that has stages (P7) |
| `pivotly:stage_readiness_checklist` | The stage readiness checklist | none | h × 1 | — | A placeholder (P7) |
| `pivotly:related_tasks` | Related tasks | none | c × 4 | — | A placeholder (P7) |
| `pivotly:template_display` | Template display | none | c × 2 | — | A placeholder (P7) |
| `pivotly:record_attachments` | Record attachments | none | h × 2 | — | A placeholder (P7) |
| `pivotly:data_extension_host` | The data extension host | none | c × 1 | — | A placeholder (P7) |
| `layout:divider` | A divider | none | c × 1 | — | A placeholder; it draws no line (P7) |
| `layout:spacer` | A spacer | none | h × 1 | — | A placeholder (P7) |

Never `layout:tabs`: the editor offers it, and save and publish refuse it (`INVALID_FIELD_TYPE`, §6.6; P4).

**The component question** (P7 item 1), once after the fields on every `create`, and whenever the user asks what else a form can hold. Offer these first, each with what it does:
- each data extension P3 read for the domain (its name and slug), as a `pivotly:dex` slot;
- a record header (`pivotly:record_header`);
- an action bar (`pivotly:action_bar`): choosing it starts the button flow, way (b), to show which buttons it will carry.

Then one line naming the rest, as placeholders: the stage navigator (a real stepper only on a page bound to a process that has stages), the stage readiness checklist, related tasks, template display, record attachments, the data extension host, single actions, action groups, dividers and spacers. The Form App draws each as a dashed placeholder, "rendered by the host app" (a divider draws no line). Place one only when the user asks for it, and call it a placeholder in the card (P7).

**The button flow** (P7 item 2), whenever the user adds a button (a single action) or the action bar, or asks which buttons a form can have.
- **What the Form App draws.** A single `action` entity draws no button: it shows as a placeholder. A non-blank `action_slug` is collected into the publication's `component_manifest.actions` (§6.5.4, §9.1). The action bar takes no slug: it shows the buttons of the process the page is bound to, and only on such a page (P7).
- **Three ways to choose,** offered together, as a constrained choice when the host has one (as in P6 item 1):
  - **(a) A slug the user gives:** `config-item_action` `get_by_slug`. Not found → the choices of "Missing references".
  - **(b) The actions of the form's domain.** The domain's rule sets name its actions in their `action_selection` rules (`action.md` §1; `rule-set.md` §6.6). One call each, in order:
    1. `config-item_process` `list` with `{ "filterModel": { "items": [ { "field": "cfgData", "operator": "contains", "value": "\"<target_domain>\"" } ] } }`, the domain in double quotes. `contains` is a case-insensitive text match, and `_` and `%` act as wildcards (`process.md` §5), so keep only items whose `cfgData.target_domain` equals the form's `target_domain`, character for character. Count every exact match, enabled or not: a process with `enabled: false` still publishes (`process.md` §9.1). This is the skill's only process read.
    2. `config-item_rule-set` `list` with the same filter, keeping the items whose `cfgData.domain` equals `target_domain` (`target_domain` there is its synonym and must equal it, `rule-set.md` §6.1). Collect the slugs of every rule whose `topic` is `action_selection`: each `output` entry is a slug, or an object with a `slug` (`rule-set.md` §6.6). Read nothing else from the rule sets.
    3. `config-item_action` `list` with `fetchType` `list` and `slug` `isAnyOf` those slugs, as in "Missing references" step 3, for each action's `name` and `enabled`. A slug no action returns is flagged as in "Missing references".

    Show each action's name and slug, whether it is enabled, and the process that uses the domain.
    - **No process** → say the action bar shows nothing for this domain, and offer (a), (c), or the manage-process and build-process-engine skills.
    - **A process but no action** → offer the manage-action and manage-rule-set skills.
    - **A button shows only after the domain's process is published with it** (`rule-set.md` §6.8); that publish is the manage-process skill's. Never read the publication history to find the live buttons, and never page through or list every process or rule set.
  - **(c) Enabled actions:** `config-item_action` `list` with `filterModel` `{"items":[{"field":"enabled","operator":"equals","value":true}]}` (a JSON string for that tool), a search word from the user (`search`, on name or slug), `pageSize` 25 and `sortModel` `[{"field":"name","sort":"asc"}]`; offer the next page. An action has no publication of its own (`action.md` §1): whether it shows depends on its domain's process. An action from another domain can only be a single action here, a placeholder.
- **The pick.** The user picks.
  - **From (b), when a process uses the domain:** offer the action bar first, since it shows those buttons on a page bound to that process; then give P10's note (below).
  - **Otherwise:** place a single `action` with the chosen `action_slug`; never one without a slug, or with a slug no read returned (§6.5.4; P7).
- **The card** confirms the item and its place (P6), and says: "A single action shows as a placeholder in the Form App; the action bar shows the process's buttons, only on a page bound to that process."
- Creating or changing an action is the manage-action skill's; adding it to a rule set is the manage-rule-set skill's (P7).

**P10 · The Fields rule note (button flow only).** On a page bound to a process, the Form App draws each field with the state the process gives it at the record's stage. A field that no Fields rule (`field_rules`) of the domain's rule set names comes back hidden and read-only, and a flag that a matching rule leaves out comes back `false` (`process-engine.md` §6.6, §14 #8; the maintainers confirmed the first case in the platform code). A direct form applies no stage rules (P10).
1. **When:** only in the button flow, when the user picks the action bar or actions from way (b) and a process uses the form's domain. Say it once per form, before the card. Never in `create` or `update` otherwise, and never as a check of its own.
2. **The words,** with the process's `name` from way (b):

   > "On a page bound to the *<process>* process, every field of this form is hidden and read-only (the stage shows no fields) unless the domain's rule set has a Fields rule that shows it, and makes it editable, at that stage. A direct form applies no stage rules."

   It doesn't block the save, and it never changes the payload: the form's own `visible`, `required` and `enabled` flags don't replace a Fields rule. When it is given, the card's preview note also says the preview shows the form's own flags only, not the stage's.
3. **The hand-off:** offer the manage-rule-set skill to add or check the Fields rules, one per stage that opens this form, naming the fields to show and edit. Never write, change or publish a rule set from this skill. The process, its stages and its buttons are the manage-process, build-process-engine and manage-action skills' work.
4. **On request** ("why are all the fields hidden on the process page"): explain the same in plain words. The hidden and read-only flags are on the resolved form's layout fields, not in `field_state`, which lists only the fields a rule names. Offer the manage-rule-set skill.

## Fields

**1. Control from the domain attribute's `data_type`** (P8 item 1; P3 reads the types from the domain's `cfg_data.schema`). The Portal's editor drops every type it doesn't know as `text`; this mapping is the skill's (P8):

| `data_type` | `control` |
|---|---|
| `boolean` | `checkbox` |
| `smallint`, `integer`, `bigint`, `serial`, `numeric`, `decimal`, `real`, `double precision`, `money` | `number` |
| `date` | `date` |
| `timestamp`, `timestamp with time zone` | `datetime` |
| `jsonb` | `json` |
| an attribute with the domain's default picklist (its `schema[].picklist`) | `select`, with no binding of its own: at resolve, the published domain's picklist for the attribute applies, if any (§6.5.1, §6.5.3) |
| an attribute with a picklist the user names, found by "Missing references" step 4 | `select`, with that `picklist` binding, once the card confirms it |
| `text` the user calls long (notes, description, comments) | `textarea` |
| anything else (`text`, `text[]`, `uuid`, `time`, ranges, network and geometric types) | `text` |

Use only P4's controls: `text`, `textarea`, `number`, `date`, `datetime`, `select`, `lookup`, `checkbox`, `json` (P4; §6.6). Never add, replace or remove a field's `picklist` binding on your own ("Missing references" step 8). A binding is written only for a picklist the user names and P3 found (P8, P3).

**2. A picklist decides the widget** (P8 item 2; §6.7):
- In the Form App, a field whose `control` is `checkbox` or `toggle` draws a checkbox, even when a binding resolves. Any other field whose resolved binding is not `null` draws a dropdown, whatever its `control`: its own `picklist`, or the domain's default (§6.5.3, §10.2). A static picklist is a plain list; any other source is a searchable list that loads 50 options at a time, and its search matches the typed text anywhere in an option (P8).
- A `select` or `lookup` whose resolved binding is `null` (no binding of its own and no domain default) draws a text box (§6.7). So send `select` or `lookup` only with a binding: the field's own, or the domain's default (P4).
- To turn off the domain's default dropdown for one field, send `picklist: { "slug": "" }`, which resolves to `null` (§6.5.3).
- Binding shape (§6.5.3): `{ "slug"?, "record_label_attribute"?, "parameters"?: [ { "name": "p_<…>", "value": "<string>" } ] }`. `slug` matches `^[a-z][a-z0-9_-]{0,127}$` (`INVALID_PICKLIST_SLUG`); parameter names match `^p_[a-z][a-z0-9_]*$`; values are strings, never `null` (`INVALID_PICKLIST_PARAMETER_SHAPE`; the editor's empty rows fail the save, §6.6). `record_label_attribute`: an attribute name or dot path where the record holds the option's label (§6.5.3). A value may hold `${…}` placeholders, filled from the record at resolve (§6.5.3). In the Form App, `${record:x}`, `${context:x}` and `${x}` read the form's current value of `x`, and a bare string is first looked up as a field name (P8).

**3. Flags,** as the Form App draws them (P8 item 3). Send each as a JSON boolean (§6.5.1): resolve fails the whole form with 400 on a value it can't read as a boolean (§10.2).
- `visible: false`: hidden, and its space stays blank (default `true`).
- `required: true`: a red asterisk. The Form App saves an empty value too (default `false`).
- `enabled: false`: read-only, with a "disabled" label (default `true`).

**4. Stored, and read by no runtime:** `format`, `constraints` and the action keys `variant`, `color` and `ineligible_behavior` (§6.6, §14), and `default_value` (stored as sent, §6.5.1; that the Form App doesn't read it comes from the Portal, P8). Never describe one as a limit the user's entry must meet. Never offer `toggle` or `read_only` as a control: the Form App draws `toggle` as a checkbox, and `read_only` is the same as `enabled: false`; save and publish refuse a field's `read_only` key (`LEGACY_READ_ONLY`, §6.5.1; P8 item 4).

## Missing references

P3 runs before every `create` or `update` approval, and whenever the user changes `target_domain` (P3). Steps 1–2 (read the domain with `config-item_domain` `get_by_slug`, stop when it is missing or has no `schema`; read its data extensions with `config-item_data-extension` `list`, keeping items whose `cfg_data.target_domain` is the form's) are in the skill's workflow. Then:

3. **Read the actions the form names,** only when it has `action` entities with a non-blank `action_slug`: one `config-item_action` `list` with `fetchType` `list` and `{ "filterModel": { "items": [ { "field": "slug", "operator": "isAnyOf", "value": [ <the slugs> ] } ] } }` (the action tool takes `filterModel` as a JSON string). A slug that names no action is simply absent from the result (P3).
4. **Read the picklists the form names,** only when a field has a non-blank `picklist.slug`: one `config-item_picklist` `list`, the same way. Save and publish take any slug of the right format; a slug that names no picklist gives its field no options at resolve (§6.5.3, §10.2).
5. **Compare** with the form, and list each problem by section title and by the item's label or name (P3):
   - every field whose `attribute` isn't one of the domain's attribute names (the `name` of each entry of its `cfg_data.schema`);
   - every data-extension slot whose `dex_slug` isn't one of step 2's data extensions;
   - every `action_slug` step 3 didn't return;
   - every `picklist.slug` step 4 didn't return;
   - every client rule whose conditions or outputs refer to a missing attribute or section.
6. **Nothing missing** → go on (P3).
7. **A missing attribute** → show the list, and offer (P3):
   - **drop the references:** remove those fields, remove the conditions and outputs that refer to them, and remove any client rule left with no conditions or no outputs, as the Portal's "Load Schema" does;
   - **keep them:** a field's `attribute` is stored as sent at save and publish (§6.5.1, §6.8), so the save succeeds, but those fields have no value to show or save. The card then warns "{fields} aren't attributes of {target_domain}: they show no value.";
   - **fix the names** the user gives.
8. **A missing data extension, action or picklist** → never add, drop or fix it on your own. Flag each one: which slug, and where (section and item). Each is stored as sent at save and publish (§6.5.2–§6.5.4, §6.8): a slot for a data extension that doesn't exist saves and publishes, then resolves as `unresolved` (§10.2). Offer (P3):
   - **create it** with its own skill: manage-data-extension, manage-action or manage-picklist, never from this skill. Come back to the form once it exists;
   - **pick another:** one of step 2's data extensions; an action from the button flow; a picklist from `config-item_picklist` `list` with a search word (`search`), 25 at a time;
   - **leave it out:** remove the slot, the `action` entity, or the field's binding (`picklist: null`). Without a binding of its own a field uses the domain's default picklist for its attribute, if there is one (§6.5.3): say so.

   The same holds for a slot, an action or a binding being added: place it only with a slug a read returned. Never drop, keep or change anything without the user's choice, and no save until each item listed has one. Then run `validate_schema` on the result (P3).

## Client rules

**Shape** (§6.9): `client_rules` is an array of `{ "slug"?, "logic"?: all | any | expression, "expression" (required when `logic` is `expression`), "conditions"?: [ { "id"?: c<n>, "attribute"?, "op"?, "value"? } ], "output"?: [ { "target_type": section | attribute, "target_id", "visible"?, "required"?, "enabled"?, "clear_value"?, "picklist"? } ] }`. Save and publish refuse a bad `logic` (`INVALID_CLIENT_RULE_LOGIC`), a blank `expression` with `logic` `expression`, a condition `id` not matching `^c[0-9]+$` (`INVALID_CONDITION_ID`), an unknown `op` (`INVALID_CONDITION_OP`), and an output without `target_type` (`section` or `attribute`, `INVALID_TARGET_TYPE`) or `target_id`. Everything else is stored as sent; no endpoint evaluates the rules (§6.9, §14).

**Operators** (§6.9): `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with`, `exists`, `not_exists`. Use `eq` and `neq` for the recipes below; `exists` treats `""` as empty, `is_null` doesn't (P8).

**How the Form App applies them** (P8 item 5):
- **A rule hides its target.** Every attribute or section that any rule's `output` targets is hidden until a rule whose conditions match shows it (an output whose `visible` isn't `false`). An output `visible: false` therefore means "always hidden".
- **The last matching rule wins** for a target. **A rule with no conditions always matches.** `eq` compares as text.
- **Sections** are targeted by `id` (the Form App also matches a section's `name`) and take `visible` only.
- **New rules** get `slug` `cr-<n>`, with the next number no rule of the form uses (the editor counts the rules, so its number can repeat after a delete), and condition ids `c1`, `c2`, … (§6.9).

**Recipes** (P8 item 5):

| The user asks | Write |
|---|---|
| show X only when Y is v | one rule: condition `Y` `eq` `v`; output `{ target X, visible: true }` |
| hide X when Y is v | one rule: condition `Y` `neq` `v`; output `{ target X, visible: true }` |
| make X required (or read-only) when Y is v | two rules, in this order: (1) no conditions, output `{ target X, visible: true }`; (2) condition `Y` `eq` `v`, output `{ target X, visible: true, required: true }` (or `enabled: false`) |
| show section S only when Y is v | condition `Y` `eq` `v`; output `{ target_type: section, target_id: <S's id>, visible: true }` |

Say in plain words what each rule does before the card. Never write "hide when" as an output `visible: false` (P8).

**Example: make `closed_on` required when `status` is `closed`** (P8):

```json
[
  { "slug": "cr-1", "logic": "all", "conditions": [], "output": [ { "target_type": "attribute", "target_id": "closed_on", "visible": true } ] },
  { "slug": "cr-2", "logic": "all", "conditions": [ { "id": "c1", "attribute": "status", "op": "eq", "value": "closed" } ], "output": [ { "target_type": "attribute", "target_id": "closed_on", "visible": true, "required": true } ] }
]
```

## Preview

**When** (P9 item 1):
- every `create` and `update` Review card carries the preview of its exact payload;
- "show me the form" or "what will it look like" draws the same preview, with no write and no buttons;
- after a `resolve` (§10.2), the preview can be drawn from the resolve result, which is the publication;
- the note at the top says which it shows (draft, or published version n) and the column count used; after P10's note, it also says the preview shows the form's own flags only, not the stage's (P10).

**Where** (P9 item 2):
- **In the HTML card:** an open panel, `<details class="rc-panel" open><summary>Form preview</summary>…</details>`, after the buttons and before "All settings". Fill it from `references/form-preview.html`: copy the part between `preview:start` and `preview:end`, keep its `<style>` block unchanged, and repeat only the marked snippets. Escape `<` as `&lt;` and `&` as `&amp;` in every label and value. (One SECTION per section, one PLACE wrapper per item, and inside it the FIELD, HIDDEN FIELD, DATA EXTENSION SLOT, RECORD HEADER, ACTION BAR or PLACEHOLDER snippet that fits.)
- **In the Markdown fallback:** the text grid, after the summary table.
- **As an `.html` file,** the whole template filled, named `form-preview-<slug>.html`: only when the user asks for one, or when the host has no widget tool but can deliver or write files. Escape `<` and `&` in every label and value, as in the HTML card. With a shell and a working folder, write it there and give the path. Never describe a preview the user can't open.

**What it draws** (the Form App look; P9 item 3):
- **Columns:** N = the section's `cols`, else `default_columns`, else 2. `col_span` is capped at N (§6.7).
- **Rows** are as tall as their content; sections are stacked in order.
- **Titles** are upper case, "Untitled Section" when blank.
- **Fields:** a `*` when required, a "disabled" label when `enabled` is false.
- **Hidden fields** keep their space, drawn as a faint "hidden" slot.
- **Client-rule targets** carry "shown when …".
- **Data-extension slots** are a panel with the slug.
- **The record header and the action bar** are drawn as themselves, with their context note (P7).
- **Every other widget, `action`, `action_group` and layout item** is a placeholder chip. Its badge is the Form App's label (Stage Navigator, Stage Readiness, Related Tasks, Template Display, Data Extensions), else the raw `type`, plus the `action_slug` for an action.
- **No URL, font, icon font or script.**

**The text grid** (P9 item 4). One fenced `text` block, one box per section, ASCII only:
- **Heading:** `<SECTION TITLE> (<N> columns)`.
- **Scale:** 48 / N characters per column, rounded down (4 for 12 columns, 8 for 6, 2 for 24), so every box is about 49 characters wide. A cell spanning s columns is s × scale − 1 characters wide, with one leading space. When the text doesn't fit, cut the label with `..` and keep its markers.
- **Rows:** each grid row is one line, and a `row_span` of r adds r − 1 blank lines inside the cell.
- **Borders:** `+` at cell corners, `-` along tops and bottoms, `|` on the sides. A cell that continues into the next row keeps its sides there instead of a bottom line.
- **Empty columns** are a cell of ` . . .`.
- **Markers:** `*` required, `[v]` picklist, `[ ]` checkbox, `[..]` textarea or json, `(off)` enabled false, `(hidden)` visible false, `~rule` a client-rule target, `[DEX] <dex_slug>` a data-extension slot, `[<badge>]` every other component.
- **Legend:** one line under the block naming the markers used.

Example, the placement example above in a section titled "Request" (P9):

```text
REQUEST (12 columns)
+-----------------------+-----------------------+
| Client name *         | Status [v]            |
+-----------------------+-----------------------+
| Priority [v]          | . . .                 |
+-----------------------+-----------------------+
| Notes [..]                                    |
|                                               |
|                                               |
+-----------------------------------------------+
```
Legend: `*` required, `[v]` picklist, `[..]` textarea or json, ` . . .` empty columns.

**Fallback:** when N > 24, items overlap, or a row span can't be drawn, use one Markdown list per section instead: "Row 1: Client name * (cols 1–6) · Status [v] (7–12)" (P9).
