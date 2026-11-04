# manage-form: layout, components, fields, client rules and preview

Read this before you propose or change a layout, place a component, choose a control, write a client rule or draw a preview.
- **§** cites the Form REST API reference, which isn't shipped.
- **P ids** cite this skill's policies. P6–P9 also say how the Portal's form editor and the Form App behave where the reference is silent; they are the skill's rules, not platform checks.

## 1. Grid and placement (P6)

### Keys written on every `create` and `update`

| Key | Rule |
|---|---|
| `layout.layout_type` | A string. `"form"` on create, and on an update whose stored layout has none. A stored `form` or `table` (§6.4) is kept (P6) |
| `layout.sections` | An array (P6). JSON `null` fails `TYPE` (§6.4) |
| `layout.default_columns` | `12` on a new form; the stored value is kept on an update (P2) |
| section `cols` | A new section gets the form's `default_columns`; a stored `cols` is kept. With neither, the Form App draws the section in 2 columns (P6) |
| new section | `id` `s_` plus 6 lowercase letters or digits, `name` `section_<n>`, and a `title` (P6). `id` and `name` are required (§6.4) |
| new entity | `id` `i_` plus 6 lowercase letters or digits; `name` as below; `type` from P4's 14 (§6.5.1); explicit `col`, `row`, `col_span`, `row_span`, whole numbers ≥ 1 (P6) |
| ids | Unique across every section and entity (`DUPLICATE_LAYOUT_ID`, §6.4); each `dex_slug` once per form (`DUPLICATE_DEX_SLUG`, §6.4) |
| on an update | Untouched items keep their `id`, `name` and position. Only added or moved items get new positions (P6) |

**Why `layout_type` and `sections` are mandatory (P6).** Without a string `layout_type` or a `sections` array, the Portal's form editor converts the form as it opens it:
- it drops every field's `format`, `constraints`, `source_attribute`, `source_locked` and `picklist`;
- it turns `logic` `expression` rules into `all` and drops their `expression`.

The next Portal save stores that loss.

**Entity names, as the editor writes them (P6).** Make each one unique across the layout with `_2`, `_3`, ….

| `type` | `name` |
|---|---|
| `field` | `<attribute>_field`, e.g. `status_field` |
| `pivotly:dex` | `<dex_slug>_block`, e.g. `dex-completion-checklist_block` |
| `action` | `<action_slug>_btn` |
| `pivotly:` widgets | `<widget>_widget`, e.g. `record_header_widget`, `action_bar_widget` |
| `layout:` items | `<item>_block`, e.g. `divider_block` |

### Width words (P6)

With c = the section's `cols`: full = c, half = c / 2, third = c / 3, quarter = c / 4, each rounded down and at least 1. The user can also give a number of columns.

### The three design answers (P6)

| Answer | Layout |
|---|---|
| **Suggest a layout** (recommended, default) | **Sections:** by topic, the groups the user names, else groups the attribute names suggest.<br>**Fields:** half width, two to a row, in the domain's order; `textarea` and `json` fields full width.<br>**Components:** the record header (P7) on the first row of the first section; data-extension slots full width after their section's fields; the action bar (P7) full width on the last row of the last section |
| **I'll place the fields** | For each section, ask which fields go in it, in which order, and each one's width. Place them in that order with the placement rule |
| **Editor defaults** | One section titled "New Section". Every item goes in the user's order at its default size (section 2), placed with the placement rule. This is what the Portal's editor produces when each item is clicked in its palette |

### Placement rule (P6)

1. **An item without a position from the user** takes the first free cell. Scan rows from 1 down, and in each row columns 1 to `cols − col_span + 1`, for the first cell where the item's `col_span` × `row_span` covers no placed item. If nothing fits in 50 rows, use column 1 of the row below the lowest item.
2. **An item the user puts at a position** goes there. Every item it overlaps moves down one row, repeatedly, until nothing overlaps.
3. **Rows stay contiguous.** After placing, renumber the rows in use to 1, 2, 3, … in order, as the editor does each time it opens a form.

Example, a 12-column section with three half-width fields: (`col` 1, `row` 1, `col_span` 6), (7, 1, 6), (1, 2, 6). A full-width `textarea` added next goes to (1, 3, 12) with `row_span` 3.

### Pre-flight, before `validate_schema` (P6)

| Check | If it fails |
|---|---|
| No two items in a section overlap | Move the later item down |
| `col + col_span − 1 ≤ cols` | Shrink the span, or move the item to column 1 of the next free row |
| `row_span ≤ 24` | Cap it at 24 |
| Ids unique across the layout | Give the new item a fresh id |
| No `layout:tabs` | Remove it and tell the user (P4) |

- **What the platform checks:** only the ids and `layout:tabs` (§6.4, §6.5.1).
- **What the Form App does with the rest:** an item past the last column adds columns, and overlapping items stack in no set order (P6).
- **Who fixes what:** fix mechanical problems yourself. Ask first before a fix that changes a position or width the user gave (P6).

## 2. Default sizes (P6)

`col_span` × `row_span` as the editor drops each item, with c = the section's `cols` and h = c / 2, rounded.

| Item | Size |
|---|---|
| `field`, any control but `textarea` | h × 1 |
| `field` with `control` `textarea` | c × 3 |
| `pivotly:dex` | c × 2 |
| `action` | 3 × 1 |
| `action_group`, `pivotly:record_header`, `pivotly:stage_navigator`, `layout:divider` | c × 1 |
| `pivotly:action_bar`, `pivotly:data_extension_host` (not in the editor's palette) | c × 1 |
| `pivotly:stage_readiness_checklist`, `layout:spacer` | h × 1 |
| `pivotly:related_tasks` | c × 4 |
| `pivotly:template_display` | c × 2 |
| `pivotly:record_attachments` | h × 2 |

## 3. Components (P7, §6.5)

| `type` | For | Keys (platform checks) | Needs | The Form App draws (P7) |
|---|---|---|---|---|
| `field` | One attribute of the record | `attribute` required (`FIELD_TYPE_REQUIRES_ATTRIBUTE`); flags, `picklist` (§6.5.2, §6.5.3) | An attribute of the target domain (P3) | An input; a dropdown when its picklist binding resolves (P8) |
| `pivotly:dex` | A data extension's section | `dex_slug` required, slug pattern, once per form (`DEX_REQUIRES_DEX_SLUG`, `DUPLICATE_DEX_SLUG`); an `attribute` on it is only a warning, `DEX_HAS_ATTRIBUTE` (§6.5.4) | A data extension whose `target_domain` is the form's (P3) | The data extension's own fields and rules, when resolve returns its `resolved_dex` (§10.2); otherwise a note asking for it |
| `pivotly:record_header` | The record's title bar | none (§6.5.5) | An existing record | The record's title (its `client_name`, else `request_number`, else its id) and its stage |
| `pivotly:action_bar` | The record's action buttons | none (§6.5.5) | An app page whose form binding is a process selection (`pe_selection`) | The process's actions as buttons. Removed on every other page |
| `pivotly:stage_navigator` | The process stages | none (§6.5.5) | A page bound to a process that has stages | A stepper there; a placeholder elsewhere |
| `pivotly:stage_readiness_checklist`, `pivotly:related_tasks`, `pivotly:template_display`, `pivotly:record_attachments`, `pivotly:data_extension_host` | Host widgets | none (§6.5.5) | — | A dashed placeholder, "rendered by the host app" |
| `action` | One action | none. A non-blank `action_slug` goes into the publication's `component_manifest.actions` (§6.5.5) | — | A placeholder, **no button** |
| `action_group` | Several actions | none (§6.5.5) | — | A placeholder |
| `layout:divider`, `layout:spacer` | Spacing | none (§6.5.5) | — | A placeholder; a divider draws no line |
| `layout:tabs` | — | Refused, `INVALID_FIELD_TYPE` (§6.6). Never send it (P4) | — | — |

**The component question (P7).** Ask it once after the fields on every `create`, and whenever the user asks what else a form can hold. Offer first:
- the domain's data extensions from P3's read, by name and slug;
- a record header;
- an action bar, saying it shows only on a page bound to a process.

Then one line: "The stage navigator, stage readiness checklist, related tasks, template display, record attachments, data extension host, single actions, action groups, dividers and spacers show only as placeholders in the Form App." Place one only when the user asks, and call it a placeholder on the card.

**Action slugs (P7)**, read only, through `config-item_action`:
- a slug the user names → `{ "operation": "get_by_slug", "args": { "slug": "<slug>" } }`;
- a name → `{ "operation": "list", "args": { "search": "<name>", "fetchType": "list" } }`.

Not found → say so; never guess a slug. Creating, changing or running an action belongs to the manage-action skill. The action bar takes no slug: its buttons come from the process (P7).

## 4. Fields (P8, P4, §6.5.2, §6.5.3, §6.6)

### Control from the attribute's `data_type` (P8)

P3's domain read gives each attribute's `data_type` in `cfg_data.schema`. The Portal's editor drops every type it doesn't know as `text`; this mapping is the skill's.

| `data_type` | `control` |
|---|---|
| `boolean` | `checkbox` |
| `smallint`, `integer`, `bigint`, `serial`, `numeric`, `decimal`, `real`, `double precision`, `money` | `number` |
| `date` | `date` |
| `timestamp`, `timestamp with time zone` | `datetime` |
| `jsonb` | `json` |
| an attribute with a picklist (the domain's default binding, or one the user names) | `select`, with the `picklist` binding |
| `text` the user calls long (notes, description, comments) | `textarea` |
| anything else (`text`, `text[]`, `uuid`, `time`, ranges, network and geometric types) | `text` |

### Editor keys each control takes (§6.6)

Stored as sent and read by nothing on the platform (§6.6, §14).

| `control` | Keys |
|---|---|
| `text` | `format`: `trim`, `transform` (`upper` \| `lower` \| `title`); `constraints`: `max_length`, `pattern` |
| `textarea` | `format`: `min_rows`, `max_rows`, `trim`, `transform`; `constraints`: `max_length` |
| `number` | `format`: `step`, `decimal_places`, `currency_code`, `percent`; `constraints`: `min`, `max` |
| `date` | `format`: `default_to_today`, `display_format`; `constraints`: `min`, `max` (`YYYY-MM-DD`) |
| `datetime` | `format`: `default_to_today`, `display_format`; `constraints`: `min`, `max` (`YYYY-MM-DDTHH:mm`) |
| `select`, `lookup` | a `picklist` binding; `format`: `allow_clear`, `multiple` |
| `checkbox` | — |
| `json` | `format`: `min_rows` |

### Picklists

- **The binding decides the widget (P8).** In the Form App, any field whose resolved binding isn't `null` draws a dropdown, whatever its `control`. The binding is the field's own `picklist`, else the domain's default for the attribute (§6.5.3, §10.2). A `static` picklist is a plain list; any other source is a searchable list that loads 50 options at a time. A `select` or `lookup` with no binding draws a text box (P8).
- **A dropdown** is `control` `select` with a `picklist` binding `{ "slug": "pkl-…" }` (P4). The slug pattern is checked; the picklist's existence isn't (§6.5.3).
- **No dropdown on one field:** `picklist: { "slug": "" }` resolves to `null`, so the domain's default isn't used either (§6.5.3).
- **Parameters:** `[{ "name": "p_…", "value": "<string>" }]`. A `value` is never `null` (`INVALID_PICKLIST_PARAMETER_SHAPE`, §6.5.3); the editor's empty rows fail the save (§6.6). In the Form App, `${record:x}` and `${x}` read the form's current value of `x`, and a bare string is first looked up as a field name (P8).
- **`record_label_attribute`:** an attribute name or dot path (§6.5.3).

### Flags, as the Form App draws them (P8, §6.5.2)

Send each as a JSON boolean: a value that isn't a boolean word saves, then breaks every resolve with 400 `22P02` (§6.5.2).

| Flag | The Form App |
|---|---|
| `visible: false` | Hidden; its space stays blank |
| `required: true` | A red asterisk only. The Form App doesn't stop an empty value, and the reference doesn't say the platform does |
| `enabled: false` | Read-only, with a "disabled" label |

### Keys read by nothing

`format`, `constraints`, `default_value`, `variant`, `color`, `ineligible_behavior` and action group `source` are stored as sent (§6.6, §14).
- Never offer `toggle` or `read_only` as a control: the Form App draws `toggle` as a checkbox, and `read_only` is the same as `enabled: false` (P8). The `read_only` key itself is retired (`LEGACY_READ_ONLY`, §6.5.2).

## 5. Client rules (P8, §6.7)

**The shape** (§6.7):
- rule: `{ slug?, logic?: all | any | expression, expression?, conditions?, output? }`;
- condition: `{ id?: ^c[0-9]+$, attribute?, op?, value? }`;
- output: `{ target_type: section | attribute, target_id, visible?, required?, enabled?, clear_value?, picklist? }`.

The platform never evaluates them: resolve returns them unchanged (§6.7).

**How the Form App applies them (P8):**
- **A rule hides its target.** Every attribute or section that any rule's `output` targets is hidden until a rule whose conditions match shows it (an output whose `visible` isn't `false`). An output `visible: false` means "always hidden".
- **The last matching rule wins** for a target. **A rule with no conditions always matches.**
- **Comparisons:** `eq` compares as text. `exists` treats `""` as empty; `is_null` doesn't.
- **Sections** are targeted by `id` (§6.7) and take `visible` only.

**Recipes (P8):**

| The user asks | Write |
|---|---|
| show X only when Y is v | One rule: condition `Y` `eq` `v`; output `{ "target_type": "attribute", "target_id": "X", "visible": true }` |
| hide X when Y is v | One rule: condition `Y` `neq` `v`; output `{ …X, "visible": true }` |
| make X required when Y is v | Two rules, in this order: (1) no conditions, output `{ …X, "visible": true }`; (2) condition `Y` `eq` `v`, output `{ …X, "visible": true, "required": true }` |
| make X read-only when Y is v | As required, with `"enabled": false` in rule (2) |
| show section S only when Y is v | Condition `Y` `eq` `v`; output `{ "target_type": "section", "target_id": "<S's id>", "visible": true }` |

Example, "make `closed_on` required when `status` is `closed`":

```json
"client_rules": [
  { "slug": "cr-1", "logic": "all", "conditions": [], "output": [ { "target_type": "attribute", "target_id": "closed_on", "visible": true } ] },
  { "slug": "cr-2", "logic": "all", "conditions": [ { "id": "c1", "attribute": "status", "op": "eq", "value": "closed" } ], "output": [ { "target_type": "attribute", "target_id": "closed_on", "visible": true, "required": true } ] }
]
```

- **Naming:** new rules get `slug` `cr-<n>` and condition ids `c1`, `c2`, … (P8, §6.7).
- **Operators** (§6.7): `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with`, `exists`, `not_exists`.
- **Before the card,** say in plain words what each rule does. Never write "hide when" as an output `visible: false` (P8).

## 6. Preview (P9)

### When and where

- **When.**
  - Every `create` and `update` Review card carries the preview of its exact payload.
  - "Show me the form" draws the same preview with no write and no buttons.
  - After a `resolve` (§10.2), the preview can be drawn from its result, which is the publication.
- **The HTML card:** an open panel `<details class="rc-panel" open><summary>Form preview</summary>…</details>`, after the buttons and before "All settings".
- **Preview only:** `show_widget` with the filled preview part alone, no buttons.
- **The Markdown fallback:** the text grid below, after the summary table.
- **An `.html` file** (`form-preview-<slug>.html`, the whole template filled):
  - only when the user asks for one, or when the host has no widget tool but can deliver or write files;
  - with a shell and a working folder, write it there and give the path;
  - never describe a preview the user can't open.

### Filling `form-preview.html` (P9)

1. **Copy:** the part between `preview:start` and `preview:end` goes in the card; the whole file is the `.html` file. Keep the `<style>` block unchanged. Add no URL, font, icon font or script.
2. **The note line:** "Draft" or "Published version n", "Form App look", the column count, and "rule targets show their condition" when there are rules.
3. **Sections:** one `<section class="fp-sec">` per section, in layout order. Its title, or "Untitled Section"; the CSS uppercases it. `--fp-n` is N = the section's `cols`, else `default_columns`, else 2.
4. **Entities:** one snippet each, in a `div` with `grid-column:<col> / span <min(col_span, N)>` and `grid-row:<row> / span <row_span>`. Without `col`, use `grid-column:span <min(col_span, N)>`; without `row`, leave `grid-row` out.
5. **Field:**
   - the label (else the attribute) and the attribute name;
   - `fp-req` when `required`; the "disabled" pill and `fp-off` when `enabled` is false; `fp-multi` for `textarea` and `json`;
   - the input text: "Select an option..." with `&#9662;` when a picklist binding resolves (P8), `[ ] false` for a checkbox, `0` for a number, `yyyy-mm-dd` for a date, `yyyy-mm-dd hh:mm` for a datetime, empty otherwise;
   - `fp-rule` "shown when …" when a client rule targets the field.
6. **Hidden field** (`visible: false`): the faint "hidden" slot, at the field's position.
7. **Data-extension slot:** the data extension's name from P3's read, and its `dex_slug`.
8. **Record header and action bar:** their own snippets. On the action bar, one `fp-btn` per action only when the actions are known.
9. **Everything else** is the placeholder snippet. Its badge is the Form App's label: Stage Navigator, Stage Readiness, Related Tasks, Template Display, Data Extensions (`pivotly:data_extension_host`). Otherwise it is the raw `type`, plus the `action_slug` for an action. A stage navigator adds "shows the stages on a page bound to a process".
10. **Escape** `<` as `&lt;` and `&` as `&amp;` in every label and value.

### Text grid (P9)

One fenced `text` block, one box per section, ASCII only.

| Part | Rule |
|---|---|
| Heading | `<SECTION TITLE> (<N> columns)` |
| Scale | 48 / N characters per column, rounded down (4 for 12 columns, 8 for 6, 2 for 24), so every box is about 49 characters wide. A cell spanning s columns is s × scale − 1 characters wide, with one leading space. When the text doesn't fit, cut the label with `..` and keep its markers |
| Rows | Each grid row is one line; a `row_span` of r adds r − 1 blank lines inside the cell |
| Borders | `+` at cell corners, `-` along tops and bottoms, a vertical bar on the sides. A cell that continues into the next row keeps its sides there instead of a bottom line |
| Empty columns | A cell of ` . . .` |
| Markers | `*` required, `[v]` picklist, `[ ]` checkbox, `[..]` textarea or json, `(off)` enabled false, `(hidden)` visible false, `~rule` a client-rule target, `[DEX] <dex_slug>` a data-extension slot, `[<badge>]` every other component |
| Legend | One line under the block, naming the markers used |
| Fallback | When N > 24, items overlap, or a row span can't be drawn: one Markdown list per section, e.g. "Row 1: Client name * (cols 1–6) · Status [v] (7–12)" |

Example:

```text
REQUEST DETAILS (12 columns)
+-----------------------+-----------------------+
| Client name *         | Status [v]            |
+-----------------------+-----------------------+
| Description [..]                              |
|                                               |
+-----------------------------------------------+
| [DEX] dex-completion-checklist                |
|                                               |
+-----------------------+-----------------------+
| Due date (off)        | . . . . . . . . . . . |
+-----------------------+-----------------------+
```
`*` required · `[v]` picklist · `[..]` multi-line · `(off)` read-only · `[DEX]` data-extension slot
