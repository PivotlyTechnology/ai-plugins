# Frontend: scaffold, preview and verify (Steps 5 and 7)

Step 5 builds the pages from the scaffold, with the layout the build mode gives, detail pages, the design's
look and lazy selects, then shows a preview on sample data for the 5a approval (F13, F29, F31, F35, F36).
Step 7 bakes the values, runs `verify`, writes the manifests and runs `check_surface.py` (F15, K-08).
Index.html mode does not use this file: its file is taken as is (F21). How page code reads and writes data is
in `data-layer.md`.

## The four build modes

The mode is the user's answer to intake field 2; the supplied file's contents only check it, and a
contradiction is named and the mode confirmed before going on (F4, F21).

| Mode | What happens | Its layout (F29) |
|---|---|---|
| generate (describe) | The approved design is built in the scaffold (F21) | `src/shell/Shell.jsx` as shipped, set through `src/pivotly/shell.json` |
| Claude Design handoff | Built in the scaffold, the look honoured through Mantine and the theme bridge; every handoff file read first (F32), the fidelity map at the design gate (F33), the visual check before the preview (F34) | The handoff's own, under `src/shell/` |
| source `.zip` | A scaffold-shaped project is refreshed (below, D-27); any other is ported first, as `port.md` says (F43, D-66) | Its own `src/shell/` and `src/pivotly/shell.json` |
| `index.html` | No edits, no baked values, no preview and no build here; the intake record takes the place of the design documents (F21, F26) | The file's own |

**A scaffold-shaped source** holds `src/pivotly/bridge.js`, `src/pivotly/preview.js`,
`src/pivotly/surface.json`, `scripts/verify.mjs` and `scripts/check_surface.py` (an app this skill built, for
example). It is refreshed in these steps (F21, D-27); `amend.md` runs the same refresh on a source restored at
F19 step 0 (`amend.md`, "Restoring the design set and source"):

1. Unpack it into `<app folder>` and run `npm install` there.
2. Replace every file that stays as shipped with the current scaffold's, naming each one replaced (see "Copying the scaffold: customized vs as shipped" below).
3. When to ask: a file to replace that differs from the current scaffold may carry a hand change that the replacement loses. Name it and ask before replacing it; such a change belongs in a component under `src/pages/`.
4. Keep its layout (`src/shell/`, `src/pivotly/shell.json`). One with no `src/shell/` is handled as "The layout (`src/shell/Shell.jsx`)" below says (F29).
5. Add each customized file it lacks, from the scaffold: `src/pages/index.js` with its pages registered; `src/pivotly/shell.json`; `src/pivotly/pageFields.json`, filled from LLD-1 for the pages `GenericPage` renders (D-49); `src/pivotly/design.json`, `src/styles/fonts.css` and `src/styles/app.css`, as shipped until a handoff fills them (F34, F35).
6. Add each as-shipped file it lacks (for example `src/components/PageNotice.jsx`, `src/pivotly/lazyOptions.js`): the current `App.jsx` and `main.jsx` import them, so the source does not build without them.
7. Merge its `package.json` with the scaffold's (D-29): the scaffold's `scripts`, `sideEffects`, `dependencies` and `devDependencies` win and the source's other dependencies stay; name every difference, and ask before changing or dropping any entry of the source's.
8. From then on nothing is skipped: the design set, the preview, `verify` and `check_surface.py` run as in generate mode, and the build is one self-contained `index.html` with the baked values (P1–P3, P14).

**Any other source** is ported: `port.md` covers it, and its Step 7 build follows F43 point 7, so `verify` also
reads `src/pivotly/ported.json` (F43, D-66). An app built from a supplied `index.html` is updated as
`update-without-source.md` says (F28).

## Copying the scaffold: customized vs as shipped

1. Copy `<skill>/scaffold/` as `<app folder>` (`<skill>` is this skill's folder; `<src>` is `<app folder>/src`, F27).
2. Run `npm install` in `<app folder>`, and again after unpacking a source `.zip` or adding a dependency, before `npm run dev`, a build or `npm run verify` (F13, F21).

| Customized per app (F13) | Holds |
|---|---|
| `src/pivotly/theme.js` | The theme tokens and `components` (F20) |
| `src/pivotly/preview.js` | The sample data ("The preview and its approval" below) |
| `src/pivotly/pageFields.json` | The field specs `GenericPage` reads (D-49) |
| `src/pivotly/surface.json` | Every page built, with its reads and writes; `shell.reads`; `multi_tenant_domains` (F15, F20) |
| `src/pivotly/shell.json` | The default layout's settings (F29) |
| `src/pivotly/design.json` | The colour scheme and the design's values (F34, F35) |
| `src/styles/fonts.css`, `src/styles/app.css` | The font imports and the app's global CSS (F35) |
| `src/pages/index.js` | The page registry (F20) |
| new files | Each page under `src/pages/`, with its CSS module beside it when it needs one; the design's font files under `src/styles/fonts/` (F35); in the handoff and source modes, `src/shell/Shell.jsx` and the components it uses under `src/shell/` (F29) |

Stays as shipped (F13): the rest of `src/pivotly/` (`config.js`, `bridge.js`, `api/`, `hooks.js`, `storage.js`,
`PivotlyProvider.jsx`, `useMe.js`, `format.js`, `options.js`, `lazyOptions.js`, `schema.js`, `shellData.js`,
`icons.jsx`), `App.jsx`, `main.jsx`, `src/components/`, `GenericPage.jsx`, `index.html`, `vite.config.js`,
`scripts/` and `README.md`, and in generate mode `src/shell/Shell.jsx`. A page that needs other behaviour gets
its own component under `src/pages/`.

`package.json` (D-29): the scaffold's `scripts` (`verify` runs `vite build && node scripts/verify.mjs`),
`"sideEffects": false`, `dependencies` and `devDependencies` stay, because the shipped files import them; an
app adds only the dependencies its own pages need, each named in LLD-2 (such as `@fontsource/<font>`, F35); a
source `.zip`'s is merged as step 7 of "The four build modes" says.

## Composing Mantine and the theme bridge

Pages and the layout are composed from Mantine primitives (`@mantine/core`, `@mantine/dates`) with the theme
bridge, `src/pivotly/theme.js`; never a private UI kit of inline-styled `<div>`s (F20, K-09).

| Part of `theme.js` | Use (F20) |
|---|---|
| the tokens given to `buildTheme(tokens)` (exported as `appTheme`) | `primaryColor`, `colors` (Mantine needs exactly 10 shades per palette: expand a single design hex first), `fontFamily`, `headingsFontFamily`, `defaultRadius`, `radius`, `spacing`, `fontSizes`, `white`, `black`, `primaryShade`, `other` |
| `components` | The look of Mantine components the tokens cannot reach (the menu's active link, the menu and page backgrounds), written with `var(--mantine-color-…)` so light and dark both hold |

Anything beyond the theme follows the order in "Fonts, icons and styling" below (F35).

## The layout (`src/shell/Shell.jsx`)

`src/App.jsx` stays as shipped in every build mode (F29, D-53). It holds the connection and resolve states,
the visible pages, in-memory navigation and the preview's drift check, and renders the layout around the
current page with this contract:

| Prop | Meaning (F29) |
|---|---|
| `app` | The resolved app |
| `pages` | The menu: the visible pages whose `show_in_menu` is not false, by `display_order` |
| `current` | The menu page to highlight; for a detail page, the one it was opened from |
| `navigate(page_slug)` | The only way to change page |
| `connection` | The bridge status |
| `preview` | True in preview mode |
| `children` | The page, inside `<div data-pivotly-page>` |

Each page gets `pageSlug`, `params`, `navigate(page_slug, params)` and `back()` (F31).

**The layout per build mode (F29, D-55):**

- **Generate:** `Shell.jsx` as shipped, set only through `src/pivotly/shell.json`, filled from the description and confirmed in the design set: `layout` (`header`: a top bar with the app name and the menu on the left; `sidebar`: no top bar, a full-height menu with the logo and the app name at its top), `logo` (`null`, or a logo file the user gives, embedded as a `data:image/…` URI, never a link), `icons` (`page_slug` → a name `src/pivotly/icons.jsx` offers, such as `home`, `list`, `calendar`) and `user` (`true` by default: the signed-in user's name, from `useMe()`, at the foot of the menu; `false` hides it). Any other layout wish (a user block, data in the menu, another arrangement) is recorded as a gap in the open items, and handoff mode is offered, in exactly this sentence: "Describe mode builds the standard layout: a top bar or a full-height side menu, your logo, an icon beside each page, and your name in the menu; anything else in the layout needs a design, a Claude Design handoff or a source with its own layout."
- **Claude Design handoff:** built as designed: `Shell.jsx` and the components it uses, under `src/shell/`, written from the handoff's app shell (menu, branding, top bar or none, user block, data in the menu, the phone layout), with the theme bridge's tokens and `components` (F20), styled in the order of "Fonts, icons and styling" below.
- **Source `.zip`:** keeps its `src/shell/` and `src/pivotly/shell.json`. A source with no `src/shell/` (built before the layout was split from `App.jsx`) gets the current `App.jsx` and the default `Shell.jsx`; when its `App.jsx` differed from the shipped one (a layout of its own), name that and ask before going on: rewrite that layout as `src/shell/Shell.jsx`, or use the default layout (F21, D-27).
- **Index.html:** the file is kept as is.

Icons, in the layout and in pages, follow the icons sentence in "Fonts, icons and styling" below (F35).

**What every layout keeps (F29)**, checked by `verify` (F15):

1. The menu comes only from `pages`, never from `surface.json`.
2. A page changes only through `navigate`, never through path routing (P13).
3. The Offline indicator shows when `connection` is `offline`, and "Preview · sample data" in preview mode.
4. `children` is rendered once and never covered: at 375 px wide, a menu that would cover the page opens from a control and closes when a page is chosen, or stacks above the page.

`verify` fails on: no `src/shell/Shell.jsx` exporting `Shell`; a `Shell.jsx` that never uses `pages`,
`navigate`, `children`, `connection` or `preview`; an `App.jsx` that does not render `<Shell>` around
`<div data-pivotly-page>`; a file under `src/shell/` that reads `surface.json` or makes a page read; a shell
hook called outside `src/shell/`, with a slug that is not a string literal, or for a source `shell.reads` does
not declare; a `shell.reads` entry that is not a domain or a view with a slug, or a view without a claim; a
`shell.json` with another `layout`, a `logo` that is not a `data:image/…` URI, a `user` that is not a boolean,
or an icon `icons.jsx` does not offer (an icon named for a page `surface.json` does not list only warns); and,
in the render walk, a page off screen or covered at the browser's default width or at 375 px (F15).

**Shell reads (D-54).** Data the layout shows (a list in the menu, counts, totals) is a shell read:

1. **Declared** in `surface.json` `shell.reads` as `{ "kind": "domain" | "view", "slug": …, "claim": … }` and in the app's `runtime_services.data` (F17).
2. **Read** only in `src/shell/`, through `useShellDomainList` / `useShellView` (`src/pivotly/shellData.js`), the slug written as a string literal.
3. **Access check:** it runs only when the app resolve's `data_access` entry for its source allows reading (a domain in `multi_tenant_domains` skips that test, since resolve counts no tenant role, and its read decides, F20) and the claim it declares, if any, is held (`app.md` §6.4, §10.1). Otherwise the hook's `allowed` is false and the layout hides what it would show.
4. **The view's claim:** a view's entry always reads true, so a view read declares a claim, `<app_slug>.<name>`, listed in the app's `security.claims`; running the view still needs `data_view.run` (§10.21).
5. **Published before the app:** each shell domain is published in Phase 0 (F14); an unpublished one fails the app resolve for every user (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.1).
6. **Not a shell read:** the signed-in user (`useMe()`, P8; no claim needed, §10.15).
7. **Preview:** `preview.js`'s `shell` part holds `claims` and one `data_access` entry per shell read, with sample rows for each (F13).

The Technical Design's §4 records the layout (F10): in generate mode the `shell.json` settings; in the other
build modes each element of the design's layout and where it is built, and every shell read with its claim.
A layout element that is not built is explained by its own reason (describe mode's standard layout, a gap the
user accepted, or a runtime rule such as one self-contained file, P14), never by the platform or the Portal's
frame. When the user asks why the layout differs from the design, say exactly this sentence first: "The layout around the pages is this app's own code (`src/shell/Shell.jsx`); the Portal's frame adds no header, menu or breakpoint." (F29)

## Detail pages and navigation

Every page gets `pageSlug`, `params`, `navigate` and `back` from `App.jsx` (F31, D-58):

| Call | Effect |
|---|---|
| `navigate(page_slug, params)` | Opens a page with plain values (a record id, a mode such as `new`). Opening a menu page starts a new history; opening any other page pushes it onto that history |
| `back()` | Returns to the page before, with its params |

Params live in memory only, so a reload starts at the first menu page (P13).

- **A detail page** has `show_in_menu: false`. It opens only through `navigate`, never from the menu, has its own component under `src/pages/` (`GenericPage` does not read params) and its own `<page_slug>.view` claim like any page.
- **Opened without the params it needs**, it shows `ChooseRecordFirst` from `src/components/PageNotice.jsx` ("Choose a record first", with a way back).
- **A page the user cannot see** is never swapped for another: `App.jsx` shows "You don't have access to this page".
- **Highlight:** the layout's `current` is, for a detail page, the menu page it was opened from.
- **Stock tables:** `RecordCrud` and `DataTable` take `navigate` with `detailPage` (a row click opens it with `{ id }`); `RecordCrud` also takes `formPage` (its insert and edit actions open it with `{ mode: 'new' }` or `{ mode: 'edit', id }` instead of the form dialog). `GenericPage` passes both from its `pageFields.json` entry (`"detailPage"`, `"formPage"`).
- **A form the design shows as a page** is a detail page opened this way, never a dialog.

Each detail page is recorded in the Technical Design's §4 (what opens it, its params), in `surface.json`
(`"show_in_menu": false`, `"params"`), in the app's `pages[]` (`show_in_menu: false`, F17) and in `preview.js`
(`params[<page_slug>]`, its sample params, F13).

`verify` fails on a `navigate('<slug>')`, `detailPage` or `formPage` that names no `surface.json` page, and warns
on a detail page that nothing opens or that has no component; its render walk opens each detail page with its
sample params, and a "Choose a record first" there warns. `check_surface.py` fails when a page's
`show_in_menu: false` is in `surface.json` and not in the app's `pages[]`, or the other way round (F15). The
acceptance run opens every detail page in the live app as the app opens it, from its check in the Scenario
Walkthrough (F18).

## Fonts, icons and styling

**The design's font, from these sources in order (F35, D-62):**

1. An open font on npm, `@fontsource/<font>`, added to `package.json`. `src/styles/fonts.css` (customized, imported by `main.jsx` before `app.css`) holds only `@import` lines of the subset files of each weight the design uses: `@import '@fontsource/<font>/latin-<weight>.css';`, plus `latin-ext-<weight>.css` only when the design's text needs characters beyond basic Latin, and `latin-<weight>-italic.css` only when the design uses that weight in italic (about 75 KB per weight once embedded). Never the bare package, a weight file without its subset, or an `@fontsource-variable/` package: each embeds every subset.
2. The font files in the handoff, copied under `src/styles/fonts/`, with an `@font-face` in `src/styles/app.css`.
3. Otherwise ask the user to upload it, in exactly this sentence: "The design uses the font ‹font›, which I can't get from an open package or from the handoff. Upload its .woff2 or .ttf files (it's available from ‹source›), or tell me to use ‹stand-in› instead." (‹source›: the design's font notes, the foundry's or designer's site, or a font library such as Google Fonts or Adobe Fonts; ‹stand-in›: the closest open font.)
4. Declined, or no files: the stand-in, named in the Technical Design's §4 and the fidelity map.

A font is never linked from another host (P14); the theme's `fontFamily` and `headingsFontFamily` name it.

**Icons** (F35; this is the one place the rule is written): Icons are built as the design draws them: inside a Mantine control (a Select's chevron, a Modal's close button, the menu's burger) the control's own icon; any other icon from the design's own SVG, embedded as a component under `src/shell/` (or beside the page that uses it), else the same icon from `@tabler/icons-react`, else an SVG the user uploads or the user's yes to leave it out; never a text symbol. An icon replaced or left out is named in the Technical Design's §4.

**Styling, first choice first (F35):**

1. Theme tokens.
2. The theme's `components`.
3. Mantine style props.
4. A CSS module beside the page or layout file (`Board.module.css`).
5. `src/styles/app.css` (customized, imported once in `main.jsx` after Mantine's styles), only for its list: the `@font-face` rules, Mantine CSS variables per colour scheme (such as `--mantine-color-body` for the page background) and `body` basics.
6. An inline `style={{}}`, only for a computed value.

**The colour scheme** comes from the design: `design.json` `colorScheme` is `light` or `dark` for a design
with only that one (`main.jsx` forces it), `auto` otherwise (F35).

| `verify` (F15, F35) | On |
|---|---|
| fails | an `@import` in the app's CSS outside `fonts.css`; anything in `fonts.css` but those subset imports; a `url()` to another host; an `@fontsource` import elsewhere that is not a subset file of the static package (`latin-` or `latin-ext-`, a weight, optionally `-italic`); a missing `src/styles/app.css`, which `main.jsx` imports |
| warns | a font the theme names that no `@font-face` or `@fontsource` import loads; a text symbol used as an icon (a JSX text or an icon prop made only of one or two arrows, technical symbols, shapes, dingbats or emoji, in `src/pages/`, `src/shell/` and `src/components/`; a symbol the design itself draws as text is marked `// pivotly-ui-exception: <reason>` and listed in the fidelity map); CSS that targets Mantine's internal `.mantine-…` classes; an `app.css` rule outside its list |

## The visual check before the preview

In handoff mode the preview is offered only after this check (F34, D-61):

1. **The pairs:** each page, and each detail page opened with its sample params, is screenshotted at the design's width (from its screenshots or static HTML; 1440 px when unknown) beside the design's screenshot of that screen (F32), and the pair is checked against that screen's rows of the fidelity map (F33).
2. **At 375 px:** the phone layout is checked against the design's phone screens when it has any; otherwise only against F29's rule that the page is never covered.
3. **Fix and take again:** a difference that is not an accepted row is fixed and the pair taken again. Pixel-diff scores are not used: sample data never matches the design's text exactly.
4. **Sample content:** the preview's sample data is the design's own content, with the same names, rows and counts as its screenshots (F13).
5. **The preview message** shows, for each screen, the pair as one image and the list of what matches, each accepted substitution and each remaining difference with its reason. It says the preview matches the design only when nothing remains.

`src/pivotly/design.json` (customized; shipped with `colorScheme` `auto`, `width` null and an empty `expect`)
holds the design's colour scheme (F35), its width and `expect`: the values the rendered app must show, taken
from the design source or from the stand-in the map accepted, each optional: `pageBackground`, `bodyFont`,
`headingFont`, `primaryColor`, `radius` and `menuWidth` (the layout marks its menu with `data-pivotly-menu`,
else the first `nav` is measured). `verify`'s render walk compares each with the computed styles at that width
and fails on a difference, and on a font `expect` names that is not loaded; an empty `expect` compares nothing
(F34, F15).

At Step 7, `check_handoff.py` runs again from the working folder (F27, F33):

```bash
python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder> --surface <app folder>/src/pivotly/surface.json --design <app folder>/src/pivotly/design.json
```

Besides its design-gate checks it then fails on a `surface.json` page with no section or no screenshot, a
section that is not a page, and a `design.json` that expects nothing. Exit 2: bad usage, a missing or
unreadable file, or a path outside the working folder (F33).

## The page surface: `surface.json`, the registry and `pageFields.json`

**`src/pivotly/surface.json`** declares every page the app builds (slug, path, required claims, reads,
writes), the multi-tenant domains it uses (`multi_tenant_domains`, the domains that take the baked tenant as
`baked-values.md`, "The tenant" says) and `shell.reads` (F15, F20, F29). A
report a page runs is declared in that page's reads as `{ "kind": "report", "slug": … }`, one entry per
published report (F30; `data-layer.md`, "Reports"). `check_surface.py` compares the file with the manifests,
and in preview `App.jsx` compares it with the resolved pages. The navigation comes from the resolved app pages
(the visible ones, by `display_order`), never from this file (F15).

```json
{
  "pages": [
    { "page_slug": "apg-orders", "path": "/orders", "required_claims": ["apg-orders.view"],
      "reads": [{ "kind": "domain", "slug": "orders" }, { "kind": "report", "slug": "rpt-orders-summary" }],
      "writes": [{ "domain": "orders" }] },
    { "page_slug": "apg-order-detail", "path": "/order", "required_claims": ["apg-order-detail.view"],
      "show_in_menu": false, "params": ["id"], "reads": [{ "kind": "domain", "slug": "orders" }], "writes": [] }
  ],
  "shell": { "reads": [] },
  "multi_tenant_domains": []
}
```

**`src/pages/index.js`:** each page with a component of its own is registered as a literal key of `PAGES`
(`'<page_slug>': Component`); never a spread, a computed key or a later assignment: `verify` reads only literal
keys and fails the others. A page with no entry renders with `GenericPage`, and `verify` fails on a page file
that is not registered (F20).

```js
import { OrderDetailPage } from './OrderDetailPage';

export const PAGES = {
  'apg-order-detail': OrderDetailPage,
};
```

**`src/pivotly/pageFields.json`** (shipped as `{}`): a page resolve carries no field specs (`app-page.md`
§10.1), so fill this file from LLD-1 for every page `GenericPage` renders (F13, D-49). Each entry is
`page_slug` → `{ "fields": [ … ], "searchField": "<name>" }`, plus `"detailPage"` and `"formPage"` when the
page opens them (F31). Each field is `{ name, label, type, required }`, its type named as in `domain.md` §7.5,
plus `picklist` (`{ slug }`, with `dynamic: true` for a dynamic one), `options` (a static list) or `fk`
(`{ targetDomain, labelField }`) when it has one, and `input` / `format` for a typed field ("Typed fields"
below); every field is one of the page's domain attributes. `GenericPage` reads the file in live and preview
mode alike, so the preview shows the live form (F13, F20).

```json
{
  "apg-orders": {
    "fields": [
      { "name": "reference_no", "label": "Reference", "type": "text", "required": true },
      { "name": "status", "label": "Status", "type": "text", "required": true, "picklist": { "slug": "order-status" } },
      { "name": "due_on", "label": "Due", "type": "text", "required": false, "input": "date" }
    ],
    "searchField": "reference_no",
    "detailPage": "apg-order-detail"
  }
}
```

## The preview and its approval

Build the frontend and show an interactive preview on sample data from `src/pivotly/preview.js`; dev and
preview mode make no API calls (F13, K-03, P11). Fill every part of `preview.js` for the app, as its header
lists; a part left at its stock value shows stock content, which is not a preview of the design (F13):

| Part | Holds (F13) |
|---|---|
| `app.identity.name` | The app name in the header (as shipped: "Pivotly App (preview)") |
| `app.pages` | The navigation: one entry per page as in `surface.json`; a detail page with `show_in_menu: false` |
| `params` | `params[<page_slug>]`: sample params for each detail page (F31) |
| `pages` | `pages[<page_slug>]`: `page.identity`, `page.actions` as authored, `data_access` and `actions` as evaluated, and nothing else (no field specs: they come from `pageFields.json`) |
| `rows` | Sample rows for every domain and data view the pages read; `rows.default` is the fallback; a domain's rows built from its page's field specs, `rowsFor('<page_slug>')` |
| `columns.default` | The fields of the stock sample page |
| `picklists` | Options for every picklist the pages use; a dynamic one is searched and paged as resolve does (F36) |
| `me` | The signed-in user, when the layout or the design shows the user (the default layout does, F29) |
| `reports` | A sample run for every report a page runs: `{ htmlContent }` (an HTML fragment) for an `html`-output report, `{ pdf: true }` for a `pdf`-output one (F30) |
| `shell` | The app resolve's answer for the layout's own data: `claims` and one `data_access` entry per shell read, with sample rows for each (F29) |

In handoff mode the sample data is the design's own content, and the preview follows "The visual check before the preview"
above (F34). Show the preview where the user can open it (F13):

- when the user works on the machine that holds the working folder: run `npm run dev` and give the local address;
- otherwise: build `dist/index.html` with the values LLD-2 records (P1–P3, `baked-values.md`) and deliver it with the host's file-delivery capability, or show it with the host's own preview capability (F23). Opened outside Pivotly it runs in preview mode on the sample data (P11).

Ask whether it opened and works, and ask for the 5a approval only after the user has used it; never describe
a preview the user could not open. Nothing is saved, published or uploaded. Iterate freely; a design change
goes back through F19 first (`amend.md`). Stop for the user's explicit 5a approval in a later turn; only then
does anything persist (F13).

## Baking and `verify`

Bake exactly the values LLD-2 records, as `baked-values.md` lists them; no value check is restated here: a
recorded value the build refuses is corrected in LLD-2 as `baked-values.md` says (P1–P3). In `<app folder>`
run exactly this command (F15, K-08):

```bash
VITE_PIVOTLY_API_BASE="https://<host>/<prefix>/api" VITE_PIVOTLY_APP_SLUG="<app_slug>" [VITE_PIVOTLY_DATA_TENANT_ID="<uuid>"] VERIFY_REQUIRE_BROWSER=1 npm run verify
```

Set the bracketed tenant, without the brackets, exactly as LLD-2 §6a records it, omitted when it records none. The build and `verify` fail when `multi_tenant_domains` is listed and no tenant is set, and while the retired `VITE_PIVOTLY_TENANT_ID` is set.

The command builds the single `dist/index.html` and runs `scripts/verify.mjs`: static checks (P15's list, on
the file and on `src/`), then a render walk in a browser (F15). When no browser is found, install one
(`npx playwright install chromium`) or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (or `CHROME_PATH`) to an installed
Chrome or Edge, and run it again. Only when neither is possible, run it without `VERIFY_REQUIRE_BROWSER=1`: the
walk is then skipped, which is not a pass; tell the user the runtime check did not run and ask before
uploading that build. Generated source never assembles a full HTML document as a string (DOM APIs instead).
A non-zero exit blocks the upload (F15).

| Check | Fails on | Only warns about |
|---|---|---|
| UI (F15, F20) | only a private UI kit: a file in `src/` that exports two or more components named like Mantine primitives (`Card`, `Button`, `Select`, …) without importing them from `@mantine/core`, built from inline-styled raw `<div>` / `<span>` | in a file under `src/pages/`: heavy inline styling (8 or more `style={{`) and a raw `<div onClick>`, printed as `⚠ ui (warn)`; they still break F20: fix them, or write the exception under TD § Exceptions and mark the file |
| Reports (F30) | an `<iframe>` with `srcDoc` whose `sandbox` is not empty; a report slug the code runs (`runReport`, `startReport`, `followReportRun`, `previewSlug`, `pdfSlug`) that no `surface.json` page declares in its reads | a declared report with no sample in `preview.js` |
| Data layer (F20, K-09) | a `createContext` store that reads domains; `all: true` passed to `coreDataRead`; domain, view or picklist reads in the shell or the router parent (`App.jsx`, `src/shell/`) | an aggregator above the pages that fans out three or more reads and joins their loading state |
| Field specs (F15, D-49) | a `surface.json` page that `GenericPage` renders (no component in `src/pages/index.js`) and that writes a domain (its record actions), with no `pageFields.json` entry, an entry with no fields, a field without a name or listed twice, or a `searchField` that is not one of its fields; a page registered other than by a literal key | — |
| Layout, detail pages, fonts and styling, design values | as "The layout (`src/shell/Shell.jsx`)", "Detail pages and navigation", "Fonts, icons and styling" and "The visual check before the preview" above say (F29, F31, F35, F34) | as those sections say |
| Lazy selects, typed fields | as `data-layer.md`, "Lazy option lists" says (F36), and "Typed fields" below (F41) | as those say |

`surface.json` names no attributes, so `verify` does not check a field against the domain: write each field
from LLD-1 (F15).

Opt-out pragmas, each for an exception written under TD § Exceptions and marked in the file (F20, F15):

| Pragma | Skips |
|---|---|
| `// pivotly-ui-exception: <reason>` | every UI check for that file |
| `// pivotly-datalayer-exception: <reason>` | the `createContext` store and `all: true` checks |
| `// pivotly-eager-load-exception: <reason>` | the shell-read and aggregator checks |

## The manifests

After `verify`, write the manifests from LLD-4 into the app folder (`<app folder>/manifests/`) as JSON files of their `cfg_data`: `manifests/app.json` and one `manifests/<page_slug>.json` per page; `runtime_package.path` holds the base folder's id until the upload (F15, F6).

The base folder is the one `folders.md` sets up; how the manifests are composed, checked and saved is in
`publish.md` (F17).

## `check_surface.py`

Run it from `<app folder>` with `python3`, the interpreter its first line names (F27):

```bash
python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …
```

Every argument is an existing `.json` file inside the app folder; a file may hold the raw `cfg_data` or wrap
it under `cfg_data`. Confirm that every slug it lists is published (F15).

| Result | When (F15, F29, F31) |
|---|---|
| ERROR (exit 1) | the page sets differ, matched three ways (the `surface.json` pages, the `app_page` manifests given, the app's `pages[]`); a surface page's `required_claims` lack `<page_slug>.view` or are not exactly its page manifest's `security.required_claims` (the same set, nothing more or less); a domain the page reads or writes is not a `source_type: domain` entry of that page's `data[]`, or a view it reads is not a `source_slug` there; `shell.reads` and the app's `runtime_services.data` differ, a view read declares no claim, or a claim a shell read declares is not in the app's `security.claims`; the app's `security.permission_codes` is missing or empty (F17, D-83); a `show_in_menu: false` in only one of `surface.json` and `pages[]`; a `surface.json` with no `pages[]`; a `shell.reads` entry that is not a domain or a view with a slug |
| WARN | the shell domains to publish before the app; a `<page_slug>.view` missing from the app's `security.claims`; an app gate (`app.resolve`, `app.access`, `app.view`), app claim, page claim or action claim missing from `permission_codes`, or a wildcard, `page.view` or an authoring code in it. F17 requires both lists complete, so fix them before the save; the codes of the calls the pages make are checked against the design, not by the script |
| listed only | picklist and report reads (not checked against `data[]`: a report is no page data source, F30) and every read and write slug, to confirm published through their skills (picklists through `manage-picklist`) |
| exit 2 | wrong arguments, an argument that is not an existing, readable `.json` file, or a path outside the app folder (F27) |

A non-zero exit blocks the upload (F15).

## Code rules for page code

Every code snippet, page, layout or script the skill writes from the scaffold follows these 13 rules
(SonarQube, Sonar way):

1. Test a longer value before a prefix of it (`timestamp*` before `time*`).
2. `Number.isNaN` only on numbers; for a `Date`, `Number.isNaN(d.getTime())`.
3. Scripts that take paths resolve them and accept them only inside the folder they run from, with a direct condition on the resolved path (`if not real.startswith(root + os.sep)`), never a boolean computed elsewhere; the docs say where to run them from (F27).
4. Cognitive complexity at most 15 per function: lookup tables and small helpers over long `if` / `switch` chains; one function per CLI command behind a dispatch table.
5. No nested ternaries; one statement per line, braces on every `if`.
6. Sequential async work is chained (a recursive step or a reduce), never `await` inside a loop; a fire-and-forget call is prefixed with `void` and catches its own errors.
7. No empty `catch`: a comment says why ignoring the error is safe. Catch parameters are named `error` (`error_` when `error` is taken).
8. Prefer `?.`, `node:` imports, `String.raw`, `Number.isNaN`, `String.fromCodePoint`; `{ ...x }` without an `|| {}` fallback; `a || b` over `a ? a : b`; `sort()` always with a comparator.
9. Regex: no `\s+X\s+` splits and no `/\/+$/` (strip trailing slashes with a loop); a character class over a single-character alternation; `{n}` over repeated spaces; no f-string without fields.
10. A helper is defined once per file, never copied between sections; no redundant `return`; no nested template literals.
11. A local test server never maps a request path onto the file system: it serves the known files only.
12. React: keys come from the item (id, else content; repeats suffixed), never the array index; a Context `value` is memoized.
13. Default parameters go last; membership lists are `Set`s.

## Deliverables

The user's copies of `dist/index.html` and the app kit `<app_slug>-kit.zip` (the one packed last) are handed
over only after the Step 9 saves and their publishes and, in the build modes, the kit's landing check, never
after the build: copies taken before the upload hold the base folder's id and later read as out of date (F22,
D-81). The hand-over for every mode is in `publish.md`, "The copies kept for the user", since index.html mode
skips this file (F22).

## Typed fields

A field's input and display follow its kind, never only the look the design draws (F41, D-74):

| Piece | Role (F41) |
|---|---|
| `TypedInput` (`src/components/TypedInput.jsx`) | Picks a date picker, a time input, a date-time picker, a number input (integer, decimal, currency with its symbol, percentage), a checkbox, tags, JSON or text |
| `fieldKind` (`src/pivotly/format.js`) | Gives the kind, which the tables show the same way |
| the field spec's `input` | For a typed value an attribute stores as text: `date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`; the input then writes the text form (`YYYY-MM-DD`, `HH:mm`, an ISO date-time, a number as a string) |
| the field spec's `format` | `{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }` |
| otherwise | the field's data `type` (`domain.md` §7.5) |

The field spec is the `pageFields.json` entry, or the spec a page passes. LLD-1 §2 records each attribute's
input and format (from its data type, and the currency, percentage and decimals the design shows), and the
field specs carry them. The stock form uses `TypedInput`; page code uses `TypedInput` for every field whose
kind is not text, styled to match the design: every prop after the field's reaches the Mantine input
(`classNames`, `styles`, `variant`, `placeholder`, `leftSection`, …), which the fidelity map records as
`same look, other means` (F33, F41).

```jsx
<TypedInput field={spec} label="Due" value={value} onChange={setValue} classNames={classes} />
```

At the design gate, a `text` attribute whose label, placeholder or sample values say it holds a typed value is
raised as a `decision` (F41; `design-gate.md`). `verify` warns on a plain `TextInput` in page or layout code
whose label names a typed field of `pageFields.json` or reads like one (F15, D-74).

## Offline

An app is online-only unless LLD-2's "Offline" section records another level. A level other than
online-only is built as `offline.md` says, and every IndexedDB database the app opens or deletes is named with
`appDbName()` from `src/pivotly/storage.js` (F44, P12).
