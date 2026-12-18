# Frontend: building the app from the scaffold

Read at Steps 5 and 7. In these paths `<skill>` is this skill's folder (the one holding `SKILL.md`), `<app
folder>` the scaffold copy, `<src>` is `<app folder>/src` and `<docset>` the folder holding the design set (F27).

## The four build modes

The mode is the user's answer to intake field 2 (F4); the actual contents only check it: a contradiction is named
and the mode confirmed before going on (F21).

| Mode | What Step 5 starts from | Layout (see "The layout (`src/shell/Shell.jsx`)" below) |
|---|---|---|
| generate (describe) | a copy of the scaffold (F21) | `Shell.jsx` as shipped, set through `shell.json` (F29) |
| Claude Design handoff | a copy of the scaffold, honouring the look through Mantine and the theme bridge; every file of the handoff read first (F32), the fidelity map at the design gate (F33), the visual check before the preview (F34) | the handoff's own, under `src/shell/` (F29) |
| source `.zip` | the source itself: refreshed when scaffold-shaped, otherwise ported first (F21, F43, D-66) | the source's own (F29) |
| `index.html` used as is | nothing: no edits and no baked values, so this file does not apply; its Phase 0 gates Step 9 (F14, F21, F26) | the file's own |

**A scaffold-shaped source `.zip` is refreshed (F21, D-27).** It is laid out like the scaffold, such as an app this
skill built: it has `src/pivotly/bridge.js`, `src/pivotly/preview.js`, `src/pivotly/surface.json`,
`scripts/verify.mjs` and `scripts/check_surface.py`; lacking any of the five, it is ported (F43). The same refresh
is used by `amend.md` for a source restored in an amend (F19 step 0).

First, for a saved app whose `src/pivotly/options.js` calls `getPicklistValues` and never reads `picklist_values`, F19's picklist `decision` (`amend.md`, "Apps built before the permission rules", D-304). Then:

1. Unpack it into `<app folder>`.
2. Replace each file that stays as shipped with the current scaffold's, and name each one replaced (see "Copying the scaffold: customized vs as shipped" below). Keep its layout (`src/shell/`, `src/pivotly/shell.json`); one with no `src/shell/` follows F29 (see "The layout (`src/shell/Shell.jsx`)" below). Its `src/pivotly/theme.js` is customized, so it is kept; one built before D-102 is brought up to date before the palette or a `lightText` entry is set in it (see "A `theme.js` kept from before D-102" below; F21, F35, D-102).
3. A file that should stay as shipped but differs from the current scaffold may hold a hand change that would be lost: name it and ask before replacing it (such a change belongs in a component under `src/pages/`).
4. Add every customized file it lacks from the scaffold: `src/pages/index.js` (with its pages registered), `src/pivotly/shell.json`, `src/pivotly/pageFields.json` (filled from LLD-1 for the pages `GenericPage` renders, D-49), and `src/pivotly/design.json`, `src/styles/fonts.css` and `src/styles/app.css` (as shipped until a handoff fills them, F34, F35), and `src/pivotly/environments.json`, which an app built before D-115 lacks: its home is `development` until the amend writes it from LLD-2 (P17 point 13).
5. Add every as-shipped file it lacks (such as `src/components/PageNotice.jsx` and `src/pivotly/lazyOptions.js`): the current `App.jsx` and `main.jsx` import them, so without them the source does not build.
6. When its `dependencies` or `devDependencies` differ from the current scaffold's, F19's package-set `decision` comes first, before any merge (`amend.md`, "Packages at an amend", D-103). A ported app's library-version decision, recorded in LLD-2, settled the port only: it is shown there as context, never applied silently (F43 point 7).
7. Then merge its `package.json` with the scaffold's (D-29). The scaffold's `scripts` and `sideEffects` always win, and the source's other dependencies are kept either way; name every difference, and ask before changing or dropping any entry of the source's. Then:
   - **"Move to the new package set":** the scaffold's `dependencies`, `devDependencies` and `engines` win too and its `package-lock.json` replaces the source's; then `npm install`, which keeps those vetted pins and resolves only the source's own additions.
   - **"Keep this app's versions":** the source's `dependencies`, `devDependencies`, `engines` and `package-lock.json` stay; then `npm ci`.
   - **No difference:** `npm ci`.

   Never install before the merge (F13); a source without a `package-lock.json` runs `npm install` once and keeps the lockfile it writes (F21). After the install, settle the known issues in its packages (see "Known issues in packages" below, F15, D-394).

From then on it skips nothing: the design set, the preview, `verify` and `check_surface.py` run as in generate
mode, and it builds one self-contained file per complete environment from the env files written from LLD-2 (P1–P3, P14, P17; the env files of a kit this skill packed are the app's own, any other source's `.env*` files are named, never read, quoted or copied).

**Any other source is ported first** (F43, D-66), as `port.md` says: its warning and choice come at intake, its
study at Step 1b. Its Step 7 build follows F43 point 7: each file kept word for word whose code breaks a `verify`
rule (and F44 point 7's `src/port/migrate.js`) is listed in `src/pivotly/ported.json` as `{ "files": [{ "path",
"sha256", "waive": [rule ids], "why" }] }`. `verify` excuses only `data-layer`, `ui`, `storage` (direct use, and
an IndexedDB name not made by `appDbName` only for F44's one-time move; never clearing all storage, P12), `fetch`
and `request-path`, only for problems naming that file, and prints each as a warning; history routing (P13), the
service-worker, Cache API and database-listing rules (F44) and every other rule apply to it too. `verify` fails
when a kept file's SHA-256 no longer matches: rewrite it onto the helpers, or re-approve its waivers as a
`decision`. A kept file that calls `fetch` directly bypasses the bridge, so the sample-data preview can make live
calls: the analysis names it and the preview is checked for it (F43).

## Copying the scaffold: customized vs as shipped

1. Copy `<skill>/scaffold/` as `<app folder>` (F13, F27).
2. Run `npm ci` in `<app folder>` before `npm run dev`, a build or `npm run verify`: it installs exactly the versions in the shipped `package-lock.json`. Run `npm install` only after adding or removing a dependency or after a merge that changed `package.json`, and keep the lockfile it writes. For a source `.zip`, never right after unpacking it, only after the merge and its package-set decision (F21). See "Packages and security checks" below (F13, D-103). After every install, settle the known issues in its packages before anything else runs (see "Known issues in packages" below, F15, D-394).

**Customized per app** (F13):

| File | Holds |
|---|---|
| `src/pivotly/theme.js` | the theme tokens, and `components` for Mantine components the tokens cannot reach (F20) |
| `src/pivotly/preview.js` | the sample data (see "The preview on sample data and its approval" below) |
| `src/pivotly/pageFields.json` | the field specs of the pages `GenericPage` renders (D-49) |
| `src/pivotly/surface.json` | the declared surface (F15) |
| `src/pivotly/shell.json` | the default layout's settings (F29) |
| `src/pivotly/design.json` | the colour scheme, the design's values and, in generate mode, `buttonIcons` (F34, F35) |
| `src/styles/fonts.css`, `src/styles/app.css` | the font imports and the global stylesheet (F35) |
| `src/pages/index.js` | the page registry (F20) |
| `src/pivotly/environments.json` | the home environment, written at Steps 5 and 7 from LLD-2 (P17 point 9, F13) |
| new files under `src/pages/` | the app's own pages, each with its CSS module beside it when it needs one |
| new files under `src/styles/fonts/` | the design's font files (F35) |
| `src/shell/Shell.jsx` and the components it uses under `src/shell/` | in the handoff and source modes only: the app's own layout (F29) |

**As shipped** (F13): the rest of `src/pivotly/` (`config.js`, `bridge.js`, `api/`, `hooks.js`, `storage.js`,
`access.js`, `PivotlyProvider.jsx`, `useMe.js`, `format.js`, `options.js`, `lazyOptions.js`, `schema.js`,
`shellData.js`, `icons.jsx`, `palette.js`), `App.jsx`, `main.jsx`, `src/components/`, `GenericPage.jsx`, `index.html`,
`vite.config.js`, `scripts/`, `README.md`, and in generate mode `src/shell/Shell.jsx`. A page that needs other
behaviour gets its own component under `src/pages/`.

**`package.json` and `package-lock.json`** keep the scaffold's `scripts`, `"sideEffects": false`, `engines`,
`dependencies` and `devDependencies` (the shipped files import them) and the versions the lockfile pins. An app adds only the
dependencies its own pages need, each named in LLD-2, and keeps the lockfile `npm install` then writes; a source
`.zip`'s are merged after its package-set decision, as "The four build modes" above says (D-29, D-103).

**Composing Mantine and the theme bridge (F20, K-09).** Pages and the layout compose Mantine primitives with the
theme bridge, `src/pivotly/theme.js`: the tokens, and `components` for the look of Mantine components the tokens
cannot reach (the menu's active link, the menu and page backgrounds).
Styling follows F35's order (see "Fonts, icons and styling" below).
A page opens another as F31 says (see "Detail pages and navigation" below).
Modals that hold input do not close on an outside click (F20).

## The layout (`src/shell/Shell.jsx`)

**`App.jsx`'s contract (F29, D-53).** `src/App.jsx` stays as shipped in every build mode: it holds the connection
and resolve states, the visible pages, in-memory navigation and the preview's drift check, and renders the layout,
`src/shell/Shell.jsx`, around the current page with these props:

| Prop | Is |
|---|---|
| `app` | the resolved app |
| `pages` | the menu: the visible pages with `show_in_menu` not false, by `display_order` |
| `current` | the menu page to highlight: for a detail page, the one it was opened from |
| `navigate(page_slug)` | the only way to change page |
| `connection` | the bridge status |
| `preview` | true in preview mode |
| `children` | the page, inside `<div data-pivotly-page>` |

Each page gets `pageSlug`, `params`, `navigate(page_slug, params)` and `back()` (F31).

**The layout per build mode (F29, D-55).**

- **Generate mode** uses `Shell.jsx` as shipped, set only through `src/pivotly/shell.json`, filled from the description and confirmed in the design set:

  | Setting | Values |
  |---|---|
  | `layout` | `header`: a top bar with the app name, the menu on the left; `sidebar`: no top bar, a full-height menu with the logo and the app name at its top |
  | `logo` | `null`, or a logo file the user gives, embedded as a `data:image/…` URI, never a link |
  | `icons` | `page_slug` → a name `src/pivotly/icons.jsx` offers |
  | `user` | `true` by default: the signed-in user's name, from `useMe()`, at the foot of the menu; `false` hides it |
  | `signOut` | `false` by default; `true` only when the design gate recorded a Sign out control (D-128): a **Sign out** button at the foot of the menu, under the user's name, in both layouts and on a phone, which asks "Sign out of Pivotly?" in a `ConfirmDialog` before it calls `signOutOfPortal()` (D-133) |

  Any other layout wish (a user block, data in the menu, another arrangement) is recorded as a gap in the open items, and handoff mode is offered, in exactly this sentence:

  Describe mode builds the standard layout: a top bar or a full-height side menu, your logo, an icon beside each page, and your name in the menu; anything else in the layout needs a design, a Claude Design handoff or a source with its own layout.

- **Claude Design handoff:** the layout is built as designed: `Shell.jsx` and the components it uses, under `src/shell/`, written from the handoff's app shell (menu, branding, top bar or none, user block, data in the menu, the phone layout), with the theme bridge's tokens and `components` for the look of Mantine components the tokens cannot reach (the menu's active link, the menu and page backgrounds, F20), styled in F35's order.
- **Icons**, in the layout and in pages, are built as the icons sentence in "Fonts, icons and styling" below says (F35).
- **Source `.zip`:** keeps its `src/shell/` and `src/pivotly/shell.json`. One with no `src/shell/` (built before the layout was split from `App.jsx`) gets the current `App.jsx` and the default `Shell.jsx`; when its `App.jsx` differed from the shipped one (a layout of its own), name that and ask before going on: rewrite that layout as `src/shell/Shell.jsx`, or use the default layout (F21, D-27).
- **Index.html mode** keeps its file as is.

**What every layout keeps**, and `verify` checks (F15, F29):

- the menu only from `pages`, never from `surface.json`; a page change only through `navigate`, never path routing (P13);
- the Offline indicator when `connection` is `offline`, and the "Preview · sample data" indicator in preview mode;
- `children` rendered once and never covered: at 375 px wide a menu that would cover the page opens from a control and closes when a page is chosen, or stacks above the page.

`verify` fails on: no `src/shell/Shell.jsx` exporting `Shell`; a `Shell.jsx` that never uses `pages`, `navigate`,
`children`, `connection` or `preview`; an `App.jsx` that does not render `<Shell>` around `<div data-pivotly-page>`;
a file under `src/shell/` that reads `surface.json` or makes a page read; a shell hook called outside
`src/shell/`, with a slug that is not a string literal, or for a source `surface.json` `shell.reads` does not
declare; a `shell.reads` entry that is not a domain or a view with a slug, or a view without a claim; a
`shell.json` with another `layout`, a `logo` that is not a `data:image/…` URI, a `user` that is not a boolean, or
an icon `icons.jsx` does not offer. It only warns on an icon named for a page `surface.json` does not list. Its
render walk fails when the page is off screen or covered, at the browser's default width or at 375 px (F15).

**Shell reads (D-54).** Data the layout shows (a list in the menu, counts, totals) is a shell read:

1. **Declared** in `surface.json` `shell.reads` as `{ "kind": "domain" | "view", "slug": …, "claim": … }` and in the app's `runtime_services.data` (F17).
2. **Read** only in `src/shell/`, through `useShellDomainList` / `useShellView` (`src/pivotly/shellData.js`), the slug written as a string literal.
3. **The access check:** a shell read runs only when the app resolve's `data_access` entry for its source allows reading (a domain in `multi_tenant_domains` skips that test, since resolve counts no tenant role: its read decides, F20) and the claim it declares, if any, is held (`app.md` §6.6, §10.2); otherwise the hook's `allowed` is false and the layout hides what it would show.
4. **The view's claim:** a view's entry always reads true, so a view read declares a claim, `<app_slug>.<name>`, listed in the app's `security.claims` (running the view still needs Read on the view, §10.25, F40).
5. **Published before the app:** each shell domain is published in Phase 0 (F14); an unpublished one fails the app resolve for every user (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.2).
6. **The preview:** `preview.js`'s `shell` part (`claims`, and one `data_access` entry per shell read) and sample rows for each (F13).

The signed-in user (`useMe()`, P8; no claim needed, §10.19) is not a shell read.

**Recorded and explained.** The Technical Design's §4 records the layout (F10): in generate mode the `shell.json`
settings; in the other build modes each element of the design's layout and where it is built, and every shell
read with its claim. A layout element that is not built is explained by its own reason (describe mode's standard
layout, a gap the user accepted, or a runtime rule such as one self-contained file), never by the platform or the
Portal's frame. When the user asks why the layout differs from the design, say exactly this sentence first:

The layout around the pages is this app's own code (`src/shell/Shell.jsx`); the Portal's frame adds no header, menu or breakpoint.

## Detail pages and navigation

F31 (D-58):

1. **Navigation.** Every page gets `pageSlug`, `params`, `navigate` and `back` from `App.jsx` (F29). `navigate(page_slug, params)` opens a page with plain values (a record id, a mode such as `new`): opening a menu page starts a new history, opening any other page pushes it onto that history, and `back()` returns to the page before it with its params. Params live in memory only, so a reload starts at the first menu page (P13).
2. **A detail page** is a page with `show_in_menu: false`: opened only through `navigate`, never from the menu, with its own component under `src/pages/` (`GenericPage` does not read params) and its `<page_slug>.view` claim like any page. Opened without the params it needs, it shows `ChooseRecordFirst` from `src/components/PageNotice.jsx` ("Choose a record first", with a way back).
3. **No swap.** A page the user cannot see is never swapped for another one: `App.jsx` shows "You don't have access to this page".
4. **Highlight.** The layout's `current` is the menu page to highlight: for a detail page, the menu page it was opened from.
5. **Stock tables open detail pages.** `RecordCrud` and `DataTable` take `navigate` with `detailPage` (a row click opens it with `{ id }`), and `RecordCrud` also `formPage` (its insert and edit actions open it with `{ mode: 'new' }` or `{ mode: 'edit', id }` instead of the form dialog). `GenericPage` passes both from its `pageFields.json` entry (`"detailPage"`, `"formPage"`).
6. **A form shown as a page** in the design is a detail page opened this way, never a dialog. Its opener is disabled, with F20's permission message, when the user cannot see the form page; a role gets a form page's `<page_slug>.view` only when the design grants it (F40, D-100); and the form page's manifest carries the domain source and the record actions its Save needs (F20).
7. **Recorded in four places:** the Technical Design's §4 (what opens it and its params), `surface.json` (`"show_in_menu": false`, `"params"`), the app's `pages[]` (`show_in_menu: false`, F17) and `preview.js` (`params[<page_slug>]`, its sample params, F13).
8. **Checks.** `verify` fails on a `navigate('<slug>')`, `detailPage` or `formPage` that names no `surface.json` page, and warns on a detail page that nothing opens or that has no component; its render walk opens each detail page with its sample params (a "Choose a record first" there warns). `check_surface.py` fails when a page's `show_in_menu: false` is in `surface.json` and not in the app's `pages[]`, or the other way round (F15).
9. **Acceptance.** The acceptance run opens every detail page in the live app the way the app opens it, from the Scenario Walkthrough's check for it (F18).

## Fonts, icons and styling

F35 (D-62):

**The design's font**, from the first source that has it:

1. **An open font on npm**, `@fontsource/<font>`, added to `package.json`. `src/styles/fonts.css` (customized per app, imported by `main.jsx` before `app.css`) holds only `@import` lines of the subset files of each weight the design uses: `@import '@fontsource/<font>/latin-<weight>.css';`, plus `latin-ext-<weight>.css` only when the design's text needs characters beyond basic Latin, and the `-italic` file of a weight (`latin-<weight>-italic.css`) only when the design uses that weight in italic; about 75 KB a weight once embedded. Never the bare package, a weight file without its subset or an `@fontsource-variable/` package, which embed every subset.
2. **The font files in the handoff**, copied under `src/styles/fonts/`, with an `@font-face` in `src/styles/app.css`.
3. **Else the user is asked to upload it**, in exactly this sentence (‹source›: the design's font notes, the foundry's or designer's site, or a font library such as Google Fonts or Adobe Fonts; ‹stand-in›: the closest open font):

   The design uses the font ‹font›, which I can't get from an open package or from the handoff. Upload its .woff2 or .ttf files (it's available from ‹source›), or tell me to use ‹stand-in› instead.

4. **Declined, or no files:** the stand-in, named in the Technical Design's §4 and the fidelity map.

A font is never linked from another host (P14); the theme's `fontFamily` and `headingsFontFamily` name it.

**Icons**, in exactly this sentence:

Icons are built as the design draws them: inside a Mantine control (a Select's chevron, a Modal's close button, the menu's burger) the control's own icon; any other icon from the design's own SVG, embedded as a component under `src/shell/` (or beside the page that uses it), else the same icon from `@tabler/icons-react`, else an SVG the user uploads or the user's yes to leave it out; never a text symbol. An icon replaced or left out is named in the Technical Design's §4.

**Button icons in generate mode** (F35, D-102). Generate mode has no design to draw them, so buttons carry icons wherever one fits:

- Every labelled `Button` gets a leading Tabler icon in its `leftSection` (`size={16}`, `stroke={1.75}`, `aria-hidden`), from `buttonIcon(<action>)` in `src/components/ButtonIcon.jsx` (its action table); a "Next" button's chevron goes in its `rightSection`.
- An action the table lacks gets the closest `@tabler/icons-react` icon by meaning, or none when nothing fits.
- A row action with no label is an `ActionIcon` with an `aria-label` and a `Tooltip`.
- In generate mode set `src/pivotly/design.json` `buttonIcons` to `true` (the scaffold ships `false`). Then the stock components (`RecordCrud`, `RecordForm`, `ConfirmDialog`, `JsonDialog`, `PageNotice`, `ReportView`, `GenericPage`'s disabled action placeholders, `App.jsx`'s Retry) show theirs too; in the other build modes it stays `false`, and buttons follow the design. With it off, `buttonIcon()` returns `undefined`.
- Page code that opens `ConfirmDialog` passes `confirmIcon`, the `ButtonIcon` action of its confirm button (`'delete'` for a delete; the default `'confirm'` is a check mark), as `RecordCrud` does.

**Styling, first choice first:**

1. theme tokens;
2. the theme's `components`;
3. Mantine style props;
4. a CSS module beside the page or layout file (`Board.module.css`);
5. `src/styles/app.css` (customized per app, imported once in `main.jsx` after Mantine's styles), only for its list: the `@font-face` rules, Mantine CSS variables per colour scheme (such as `--mantine-color-body` for the page background) and `body` basics.

An inline `style={{}}` is only for a computed value.

**The colour scheme** comes from the design: `design.json` `colorScheme` `light` or `dark` for a design with only
that one (`main.jsx` forces it), `auto` otherwise.

**Pivotly's palette in generate mode** (F35, D-102). In generate mode there is no design to take colours from, so the app uses Pivotly's brand palette: `PIVOTLY_TOKENS` in `src/pivotly/palette.js`, which ships as is, imported in `src/pivotly/theme.js` and set there as `export const appTheme = buildTheme(PIVOTLY_TOKENS)` (the scaffold's `theme.js` ships `buildTheme({})`, with that import shown in its comment), with `design.json` `colorScheme` left `auto`.

| Role | Colour |
|---|---|
| Primary | the logo's blue, `#00ADE1` (the `pivotly` palette, shade 6) |
| Accents for badges, charts and highlights | the logo's green (success), pink and yellow (a warning): `pivotlyGreen`, `pivotlyPink`, `pivotlyYellow` |
| Errors and destructive actions | Mantine's red, since the logo's pink is not an error colour |
| Text | the wordmark's dark grey `#333333`; `autoContrast` puts it on the filled blue, where white text would be too faint |

**Palette text on light backgrounds** (F35, D-102). Text drawn in a palette colour on a light background (links, outlines, light and subtle buttons, the active menu item) uses the darker shades `PIVOTLY_TOKENS.lightText` names (blue 8 and 9, green 9, pink 8, yellow `#806D00`, and Mantine's red 9 for destructive light buttons, whose entry also sets the error colour), through `appCssVariables` in `palette.js`, which `main.jsx` passes to `MantineProvider` as its `cssVariablesResolver`, so it reads at 4.5:1 or more in the light scheme. Filled controls keep their colours, and the dark scheme keeps Mantine's own. `palette.js` ships as is in every build mode, so an app that keeps an older `theme.js` (one built before D-102, kept by a refresh, F21) still builds: its theme has no `lightText`, and `appCssVariables` then changes nothing. Colours the user gives get the same test: a palette whose main shade reads below 4.5:1 as text on white gets a `lightText` entry too.

**A `theme.js` kept from before D-102** (F21, F35, D-102). A kept `src/pivotly/theme.js` whose `buildTheme` does not pass `autoContrast` and `lightText` on (one built before D-102) gets the current scaffold's `buildTheme`, its `VALUE_KEYS` and its token comment before `PIVOTLY_TOKENS` or a `lightText` entry is set in it; its own tokens, `components` and `appTheme` are kept, and the change is named. `verify` fails a `theme.js` that sets `PIVOTLY_TOKENS`, `lightText` or `autoContrast` without passing them on (see "What `verify` checks (F15)" below), so a kept theme cannot hide unreadable text. A refresh (see "The four build modes" above, step 2) and an amend's restored source reach this before any colour is set.

Colours or a colour scheme the user gives (in the description, at field 5, at the design set's review or in a later change) win over it: those colours become the theme tokens instead (a ten-shade palette from each colour named). The user's colours go in `theme.js`, never in `palette.js`, which stays as shipped. The Technical Design's §4 records which colours are used and where they came from (the user's, or Pivotly's default). The logo is never Pivotly's: `shell.json` `logo` stays the user's own or `null` (F29).

**What `verify` checks (F15):**

| Fails on | Warns on |
|---|---|
| an `@import` in the app's CSS outside `fonts.css` | a font the theme names that no `@font-face` or `@fontsource` import loads |
| anything in `fonts.css` but those subset imports | a text symbol used as an icon (a JSX text, or an icon prop, made only of one or two arrows, technical symbols, shapes, dingbats or emoji, in `src/pages/`, `src/shell/` and `src/components/`); a symbol the design itself draws as text is marked `// pivotly-ui-exception: <reason>` and listed in the map |
| a `url()` to another host | CSS that targets Mantine's internal `.mantine-…` classes |
| an `@fontsource` import elsewhere that is not a subset file of the static package (`latin-` or `latin-ext-`, a weight, optionally `-italic`) | an `app.css` rule outside its list |
| a missing `src/styles/app.css`, which `main.jsx` imports | |
| a `src/pivotly/theme.js` that sets `PIVOTLY_TOKENS`, `lightText` or `autoContrast` but whose `buildTheme` does not pass `autoContrast` and `lightText` on (one kept from before D-102: bring it up to date as "A `theme.js` kept from before D-102" above says; F35, D-102) | |

## The visual check before the preview

Handoff mode only. F34 (D-61):

1. **The pairs.** Before the preview is offered (F13), each page, and each detail page opened with its sample params, is screenshotted at the design's width (from its screenshots or static HTML; 1440 px when unknown) beside the design's screenshot of that screen (F32), and the pair is checked against that screen's rows of the fidelity map (F33). At 375 px the phone layout is checked against the design's phone screens when it has any, otherwise only F29's rule that the page is never covered.
2. **Fixing.** A difference that is not an accepted row is fixed and the pair taken again. Pixel-diff scores are not used (sample data never matches the design's text exactly).
3. **Sample content.** The preview's sample data uses the design's own content: the same names, rows and counts as its screenshots (F13).
4. **The preview message** shows, for each screen, the pair as one image and the list of what matches, each accepted substitution and each remaining difference with its reason. It says the preview matches the design only when nothing remains.
5. **`src/pivotly/design.json`** (customized per app; shipped with `colorScheme` `auto`, `width` null, an empty `expect` and `buttonIcons` `false`) holds the design's colour scheme (F35), its width and `expect`: the values the rendered app must show, taken from the design source or from the stand-in the map accepted, each optional: `pageBackground`, `bodyFont`, `headingFont`, `primaryColor`, `radius` and `menuWidth` (the layout marks its menu with `data-pivotly-menu`, else the first `nav` is measured). `verify`'s render walk compares each with the computed styles at that width and fails on a difference, and on a font `expect` names that is not loaded; an empty `expect` compares nothing (F15).

**At Step 7, `check_handoff.py` runs again** (F33), from the local working directory (F27), with `--surface` and
`--design`:

```
python3 <skill>/scripts/check_handoff.py <docset>/01_<…>.md --handoff <handoff folder> --surface <app folder>/src/pivotly/surface.json --design <app folder>/src/pivotly/design.json
```

Besides its design-gate checks, it then also fails on a `surface.json` page with no section or no screenshot, a
section that is not a page, and a `design.json` that expects nothing (F34). Exit 2: bad usage, a missing or
unreadable file, or a path outside the working folder (F27).

## `surface.json`, the page registry and `pageFields.json`

**`src/pivotly/surface.json`** declares every page the app builds (slug, path, required claims, reads, writes) and
the multi-tenant domains it uses (`multi_tenant_domains`, F20). `check_surface.py` compares it with the manifests,
and in preview `App.jsx` compares it with the resolved pages; the navigation comes from the resolved app pages
(visible ones, by `display_order`), never from `surface.json` (F15). Per page:

- a report the page runs is declared in its reads as `{ "kind": "report", "slug": … }`, one entry per published report (F30);
- a detail page adds `"show_in_menu": false` and `"params"` (F31);
- every form the page shows is in `forms[]` as `{ name, kind, modes, gated?, page? }` (F20, D-100): kind `page` (its own detail page, named in `page`, F31), `modal` or `inline`; modes `create`, `edit` or both. A name is lowercase letters, digits, `-` or `_`, starting with a letter or digit, unique on its page, and no two forms of the app may produce the same code. A modal or inline form is gated only when the design says so (`"gated": true`, a `decision` at the design gate, F40): its page manifest then has one `route` action per mode, `action_key` `open_<form>_form_<mode>`, `slug` the form's name and `required_claim` `<page_slug>-<form>-form.create` or `.edit` (F17); an ungated form opens for everyone who can see the page. The gating itself: `data-layer.md`, "Permission gating".

The app-level `shell.reads` holds the layout's own data (see "The layout (`src/shell/Shell.jsx`)" above). The
helpers send the tenant for the `multi_tenant_domains`; page code never does (`baked-values.md`, "The tenant").
`picklist_values` stays `false` in a new app, whose picklists all load through resolve (`data-layer.md`,
"Picklists: static and dynamic", D-304).
The example the rest of this file uses, the `apg-orders` page with the gated modal form `order-intake`:

```json
{
  "pages": [
    {
      "page_slug": "apg-orders",
      "path": "/orders",
      "required_claims": ["apg-orders.view"],
      "reads": [
        { "kind": "domain", "slug": "orders" },
        { "kind": "picklist", "slug": "order-status" },
        { "kind": "picklist", "slug": "pkl-regions" },
        { "kind": "report", "slug": "rpt-orders-summary" }
      ],
      "writes": [{ "domain": "orders" }],
      "forms": [{ "name": "order-intake", "kind": "modal", "modes": ["create", "edit"], "gated": true }]
    }
  ],
  "shell": { "reads": [] },
  "multi_tenant_domains": []
}
```

**The page registry, `src/pages/index.js`** (F20). Each page with its own component is registered by its
`page_slug` as a literal key of the `PAGES` object, `'<page_slug>': Component`; never a spread, a computed key or a
later assignment: `verify` reads only literal keys and fails the others. A page with no entry renders with
`GenericPage`, and `verify` fails on a page file under `src/pages/` that is not registered.

```js
import { OrderBoard } from './OrderBoard';

export const PAGES = {
  'apg-order-board': OrderBoard,
};
```

**`src/pivotly/pageFields.json`** (shipped as `{}`). A page resolve carries no field specs (`app-page.md` §10.1),
so fill it from LLD-1 for every page `GenericPage` renders (F13, D-49). `GenericPage` reads it in live and preview
mode alike, so the preview shows the live form. Entry shape, keyed by `page_slug`:

| Key | Holds |
|---|---|
| `fields` | each `{ name, label, type, required }`, its type named as in `domain.md` §7.3, plus `picklist` (`{ slug }`; a dynamic one `"dynamic": true` with its `source` from Phase 0, as F36 says: `{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute`), `options` (a static list) or `fk` (`{ targetDomain, labelField }`) when it has one, `"default": true` on a required `boolean` whose `default_value` is the literal `true` (D-336), and `input` / `format` for a typed field (see "Typed fields" below); each field one of the page's domain attributes |
| `searchField` | the search field (else the first text field, F20) |
| `detailPage` | the detail page a row click opens with `{ id }` (F31) |
| `formPage` | the page's form page, opened by New and Edit (F20, F31, D-100) |
| `form` | the page's gated modal form (F20, D-100) |
| `actions` | each page action's button label in the user's words, keyed by `action_key`, from LLD-4 §2; never the key itself as button text (F20, D-290) |

A page `GenericPage` renders names its gated modal form in `"form"` and its form page in `"formPage"`; a page with
two gated modal forms, or a gated inline form, gets its own component (F20). A page the file does not list shows
its source's `read_attributes` as text fields (`write_attributes` when the user cannot read the domain, for the
New form, F20). As both examples show, every picklist a `pageFields.json` field names is one of that page's
`surface.json` reads (D-49). The `apg-orders` entry, whose `surface.json` above declares the gated modal form
`order-intake`, read in live and preview mode alike (F13, D-49):

```json
{
  "apg-orders": {
    "fields": [
      { "name": "order_no", "label": "Order", "type": "text", "required": true },
      { "name": "status", "label": "Status", "type": "text", "required": true, "picklist": { "slug": "order-status" } },
      { "name": "customer_id", "label": "Customer", "type": "uuid", "required": true, "fk": { "targetDomain": "customers", "labelField": "name" } },
      { "name": "region", "label": "Region", "type": "text", "required": false, "picklist": { "slug": "pkl-regions", "dynamic": true, "source": { "type": "domain_query", "domain": "regions", "value_attribute": "code", "label_attribute": "name" } } },
      { "name": "amount", "label": "Amount", "type": "numeric", "required": false, "format": { "currency": "EUR" } }
    ],
    "searchField": "order_no",
    "form": "order-intake"
  }
}
```

## The preview on sample data and its approval

F13 (K-03): build the frontend and show an interactive preview on sample data, `src/pivotly/preview.js`; dev or
preview mode makes no API calls (P11). Fill every part of `preview.js` for the app, as its header lists:

| Part | Holds |
|---|---|
| `app.identity.name` | the app name in the header (as shipped it reads "Pivotly App (preview)") |
| `app.pages` | the navigation, one entry per page as in `surface.json`; a detail page with `show_in_menu: false` |
| `params[<page_slug>]` | sample params for each detail page (F31) |
| `pages[<page_slug>]` | each page's resolve, as the line below the table says; a `data_access` entry's `create`, `update` or `delete`, or an action's `enabled`, set false previews a disabled button and its permission message (D-100); a field left out of a non-empty `write_attributes` previews as disabled (D-325, D-346) |
| `rows` | sample rows for every domain and data view the pages read; `rows.default` is the fallback; a domain's rows built from its page's field specs, `rowsFor('<page_slug>')` |
| `columns.default` | the fields of the stock sample page |
| `picklists` | options for every picklist the pages use; a dynamic one is searched and paged (F36) |
| `me` | when the layout or the design shows the user (the default layout does, F29) |
| `reports` | a sample run for every report a page runs: `{ htmlContent }`, an HTML fragment, for an `html`-output report; `{ pdf: true }` for a `pdf`-output one (F30) |
| `shell` | the app resolve's answer for the layout's own data: `claims` and one `data_access` entry per shell read, with sample rows for each (F29) |

Each page's resolve, in exactly these words:

`pages[<page_slug>]`: `page.identity`, `page.actions` as authored, `data_access` and `actions` as evaluated, and nothing else (no field specs: they come from `pageFields.json`)

A part left at its stock value shows stock content, which is not a preview of the design. In handoff mode the
sample data is the design's own content, and the preview is offered only after the visual check
(see "The visual check before the preview" above).

**Showing it (F13, F23).** When the user works on the machine that holds the working folder, run `npm run dev` and
give the local address. Otherwise build `dist/index.html` with the baked values (P1–P3, P17: the home environment's env file, written from LLD-2: the base LLD-2 records, P1,
the slug from intake, P2, and the tenant as LLD-2 records it, P3) and deliver that file with the host's file-delivery capability (or show it with the host's
own preview capability). Opened outside Pivotly it runs in preview mode on the sample data (P11).

**Its approval (5a).** Ask whether it opened and works, and ask for the 5a approval only after the user has used
it; never describe a preview the user could not open. Nothing is saved, published or uploaded. The preview may
take several rounds. A change asked for at the preview is a design change: it goes back through F19 first and is
batched as F19 says (`amend.md`, "Batching"), never applied on its own as it arrives (D-102); a new preview round
follows the delta. Stop for the user's explicit approval of the preview in a later turn; only then does anything
persist (F13).

## Baking and `verify`

**Baking (P1–P3, P17, F15).** Write each env file (`.env.<name>` for every environment LLD-2 names) and
`src/pivotly/environments.json` (the home environment) in `<app folder>` with exactly the values LLD-2 §6a records for it, every key P17 point 6 names (`baked-values.md`, "Environments",
P17): the API base, the app slug, the tenant when one is recorded (`baked-values.md`, "The tenant") and each
`VITE_APP_<NAME>` value. Never a
fresh read: a recorded value the build refuses is corrected in LLD-2 first, as `baked-values.md` says, never only in
the build (P1). Set no `VITE_` value in the shell: the build refuses one (P17).

**`npm run verify` (F15, K-08)**, run in `<app folder>` as exactly this command:

```
VERIFY_REQUIRE_BROWSER=1 npm run verify
```

Set `VITE_PIVOTLY_DATA_TENANT_ID` in each env file exactly as LLD-2 §6a records it for that environment, empty when it records none. The build and `verify` fail when `multi_tenant_domains` is listed and the home environment's env file sets no tenant (another environment without one is incomplete: not built, and a `verify` warning, P17 point 8), and while the retired `VITE_PIVOTLY_TENANT_ID` is set.

It builds one single-file build per complete environment, `dist/index.html` for the home environment and
`dist/index.<environment>.html` for the others, and runs `scripts/verify.mjs`: the static checks P15 lists on each,
then a render walk in a browser on `dist/index.html` (P17). If no browser is found, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (or `CHROME_PATH`) to an installed
Chrome or Edge (a Windows host usually has Edge), or install one (`npx playwright install chromium`), and run it
again (F15, D-109). Only if
neither is possible, run without `VERIFY_REQUIRE_BROWSER=1`: the walk is then skipped, which is not a pass; tell the
user the runtime check did not run and ask before uploading that build (F15). Generated source never assembles a
full HTML document as a string (use DOM APIs, F15).

**Its UI checks (F15, F20, K-09):**

- **Fail** only on a private UI kit: a file in `src/` that exports two or more components named like Mantine primitives (`Card`, `Button`, `Select`, …) without importing them from `@mantine/core`, built from inline-styled raw `<div>` / `<span>`.
- **Warn** in a file under `src/pages/` on heavy inline styling (8 or more `style={{`) and a raw `<div onClick>`: they print `⚠ ui (warn)` and do not block, but still break F20. Fix them, or write the exception under TD § Exceptions and mark the file `// pivotly-ui-exception: <reason>`, which skips every UI check for that file.

**Its report checks (F30):**

- **Fail** on an `<iframe>` with `srcDoc` whose `sandbox` is not empty, and on a report slug the code runs (`runReport`, `startReport`, `followReportRun`, `previewSlug`, `pdfSlug`) that no `surface.json` page declares in its reads as `{ "kind": "report", "slug": … }`.
- **Warn** on a report with no sample in `preview.js`.

**Its data-layer checks (F20, K-09)**, each opt-out a justified exception written under TD § Exceptions and marked
in source:

| Check | Result | Opt-out pragma |
|---|---|---|
| a `createContext` store that reads domains (`createContext` with `coreDataRead` / `executeView`) | fails | `// pivotly-datalayer-exception: <reason>` |
| `all: true` passed to `coreDataRead` | fails | `// pivotly-datalayer-exception: <reason>` |
| reads in the shell or router parent (`App.jsx`, the layout in `src/shell/`): a domain, view or picklist read, or a bootstrap hook | fails | `// pivotly-eager-load-exception: <reason>` |
| an aggregator (outside `src/pages/` and `src/pivotly/`) that fans out three or more reads and joins their loading state | warns | `// pivotly-eager-load-exception: <reason>` |

The permission-gating checks are in "`verify`'s permission-gating checks" below.

**Its field-spec check (F15, D-49).** `verify` fails when a `surface.json` page that `GenericPage` renders (no
component for it in `src/pages/index.js`) and that writes a domain (its record actions) has no entry in
`src/pivotly/pageFields.json`, or an entry with no fields, a field without a name or listed twice, or a
`searchField` that is not one of its fields. It reads the registry's literal keys only, and fails a page
registered through a spread, a computed key or a later assignment (F20). `surface.json` names no attributes, so
`verify` does not check a field against the domain: write each from LLD-1 (F13).

It also fails and warns on detail pages (F31), the design's values (F34), fonts, icons and the app's CSS (F35), as
the sections above say, and on lazy selects (F36): it fails page or layout code that calls `resolvePicklist`
directly and, unless `surface.json` has `"picklist_values": true`, any file outside `src/pivotly/` that reads `/values` or
calls `getPicklistValues` (D-304), and warns on that key when it is set, on `usePicklist` with `dynamic: true` and on a `pageFields.json` picklist whose `source` is
`domain_query` or `data_view` without `"dynamic": true`, or that is dynamic without a `source`.

It also fails on the lockfile, the security rules and the dependency audit: see "Packages and security checks"
below (F15, D-103).

A non-zero exit from `verify` or `check_surface.py` blocks the upload (F15).

## The manifests

After `verify`, write the manifests from LLD-4 into the app folder (`<app folder>/manifests/`) as JSON files of their `cfg_data`: `manifests/app.json` and one `manifests/<page_slug>.json` per page; `runtime_package.path` holds the base folder's id until the upload (F15, F6).

## `check_surface.py`

Run from the app folder with `python3`, every argument an existing `.json` file inside it (F15, F27):

```
python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …
```

**Errors (exit 1):**

1. the page sets differ, matched three ways (the `surface.json` pages, the `app_page` manifests given, the app's `pages[]`);
2. a surface page's `required_claims` lack `<page_slug>.view` or are not exactly its page manifest's `security.required_claims` (the same set, nothing more or less);
3. a domain the page reads or writes is not a `source_type: domain` entry of that page's `data[]`, or a view it reads is not a `source_slug` there;
4. the layout's shell reads (`surface.json` `shell.reads`) and the app's `runtime_services.data` differ, a view read declares no claim, or a claim a shell read declares is not in the app's `security.claims` (F29); a `shell.reads` entry is not a domain or a view with a slug;
5. a page's `show_in_menu: false` is in `surface.json` and not in the app's `pages[]`, or the other way round (F31);
6. the app's `security.permission_codes` is missing or empty (F17, D-83);
7. `surface.json` has no `pages[]`;
8. the forms (F20, D-100): a `forms[]` entry without a valid name (lowercase letters, digits, `-` or `_`, starting with a letter or digit), kind or modes, or with a `gated` that is not a boolean; a name used twice on a page; a `page` form marked gated, or whose `page` is not a `surface.json` detail page; a gated modal or inline form whose page manifest lacks the `route` action with `required_claim` `<page_slug>-<form>-form.<mode>` for one of its modes; a `route` action gating a form code no gated form declares; a form code on another action type; two forms of the app producing the same code (this app's pages only).

**Warnings:**

- the shell domains to publish before the app (F29);
- a `<page_slug>.view` missing from the app's `security.claims`, and a form code missing from it;
- the permission catalog: the app gate (`app.access`, D-252), app claim, page claim or action claim missing from `security.permission_codes`, and a wildcard, the generic `page.view` or an authoring code (`app.create`, `app.edit`, `app.delete`, `app.list`, `app.publish`) found in `security.permission_codes`, never in `security.claims`.

These are only warnings, but F17 requires both lists complete: fix them before the save. The codes of the calls the
pages make are checked against the design, not by the script.

**Only listed:** every read and write slug, to confirm published through its skill (`manage-domain`,
`manage-data-view`, `manage-picklist`, `manage-report`); picklist and report reads are not checked against
`data[]` (a report is no page data source, F30).

**Exit 2:** wrong arguments, an argument that is not an existing, readable `.json` file, or a path outside the app
folder (F27). On a path outside the folder, say so and move the file or change folder; never work around the
check (F27).

## `verify`'s permission-gating checks

D-100's checks, beside the data-layer checks above (F20); the gating itself is in `data-layer.md`, "Permission gating".
App code is every source file under `src/` except the scaffold's own helpers in `src/pivotly/`.

| `verify` | On |
|---|---|
| fails | app code that writes a record (through `coreDataWrite` or `useRecordWrite`, under any local name) without calling `writeErrorText` or `isForbidden` from `src/pivotly/access.js` (named, aliased or through a namespace import); a file whose writes another file reports carries `// pivotly-permission-exception: <why>`, with a reason |
| fails | forms not wired as `surface.json` declares them on a page `GenericPage` renders, checked both ways: its gated modal form not the entry's `"form"`, its form page not the entry's `"formPage"`, an entry's `"form"` that is not a gated modal form declared on that page, two gated modal forms or a gated inline form (the page needs its own component) |
| warns | a `RecordCrud` without `access`, or with `form` and no `pageSlug` |
| warns | each page whose own component declares gated forms but never calls `formGate` or passes `form` to `RecordCrud` |

`GenericPage` passes `access`, `pageSlug` and `form` to `RecordCrud`; page code that uses `RecordCrud` passes the
same. A control the user may not use is disabled, never hidden, through `GatedButton`
(`src/components/GatedButton.jsx`, `allowed={false}`), whose tooltip says "You don't have permission to perform this action." (F20, D-100).

## Code rules for page code

Every page, layout or helper written from the scaffold, and every code snippet, follows these 13 rules (SonarQube,
Sonar way):

1. Test a longer value before a prefix of it (`timestamp*` before `time*`).
2. `Number.isNaN` only on numbers; for a `Date`, `Number.isNaN(d.getTime())`.
3. A script that takes paths resolves them and accepts them only inside the folder it runs from, with a direct condition on the resolved path (`if not real.startswith(root + os.sep)`), never a boolean computed elsewhere; where to run it from is stated (F27).
4. Cognitive complexity at most 15 per function: lookup tables and small helpers over long `if` / `switch` chains; one function per CLI command behind a dispatch table.
5. No nested ternaries; one statement per line; braces on every `if`.
6. Sequential async work is chained (a recursive step or a reduce), never `await` inside a loop; a fire-and-forget call is prefixed with `void` and catches its own errors.
7. No empty `catch`: a comment says why ignoring the error is safe. Catch parameters are named `error` (`error_` when `error` is taken).
8. Prefer `?.`, `node:` imports, `String.raw`, `Number.isNaN`, `String.fromCodePoint`; `{ ...x }` without an `|| {}` fallback; `a || b` over `a ? a : b`; `sort()` always with a comparator.
9. Regex: no `\s+X\s+` splits and no `/\/+$/` (strip trailing slashes with a loop); a character class over a single-character alternation; `{n}` over repeated spaces; no f-string without fields.
10. A helper is defined once per file, never copied between sections; no redundant `return`; no nested template literals.
11. A local test server never maps a request path onto the file system: it serves the known files only.
12. React: keys come from the item (id, else content; repeats suffixed), never the array index; a Context `value` is memoized.
13. Default parameters go last; membership lists are `Set`s.

## Deliverables kept for the user

The copies of every built file (`dist/index.html` and each `dist/index.<environment>.html`, P17) and the app kit `<app_slug>-kit.zip` (the one packed last, holding the source and
the full design set, F16, D-42, D-43) are handed over after the Step 9 saves and their publishes and, in the build
modes, the kit's landing check has passed (or the kit's LLD-4 line says "not stored": then give the copies at once
and say they are the only ones); never right after the build (F22, D-81). Tell the user to keep the kit: a later
change in another session needs it when the kit in the app's folder cannot be used (F19 step 0). Copies handed over
earlier hold the base folder's id, and are later read as out of date. Fresh copies follow every amend, after its
republish (for a saved app that is not live, after its last save; F22, D-44).
The hand-over for every mode is in `publish.md`, "The copies kept for the user", since index.html mode skips this file.

## Typed fields

F41 (D-74): a field's input and its display follow its kind, never only the look the design draws.

- **`TypedInput` and `fieldKind`.** `src/components/TypedInput.jsx` picks a date picker, a time input, a date-time picker, a number input (integer, decimal, currency with its symbol, percentage), a checkbox, tags, JSON or text; `src/pivotly/format.js` shows the same kinds in tables (`fieldKind`).
- **The kind** comes from the field spec (`pageFields.json`, or the spec a page passes): its `input`, for a typed value an attribute stores as text (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`; the input then writes the text form: `YYYY-MM-DD`, `HH:mm`, an ISO date-time, a number as a string); its `format` (`{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }`); else its data `type`. LLD-1 §2 records each attribute's input and format (from its data type, and the currency, percentage and decimals the design shows), and the field specs carry them.
- **In page code.** The stock form uses `TypedInput`; page code uses it for every field whose kind is not text, styled to match the design (every prop after the field's reaches the Mantine input), which the fidelity map records as `same look, other means` (F33).
- **At the design gate**, a `text` attribute whose label, placeholder or sample values say it holds a date, a time, a date-time, a number, an amount or a percentage is raised as a `decision`: change the attribute's type (for a new domain in its design; for an existing one an update in Phase 0, with the warning that the values already stored must convert), or keep it as text with its `input` set.
- **The `verify` warning:** a plain `TextInput` in page or layout code whose label names a typed field of `pageFields.json` or reads like one (F15).

## Offline

Online-only is the default and builds nothing more (F44). A level other than online-only (offline reading or
offline edits) is built as `offline.md` says, and every IndexedDB database the app opens or deletes is named with
`appDbName(name)` from `src/pivotly/storage.js` (`pivotly.app.<app_slug>.<name>`, F44, P12). The app never
registers, unregisters or messages a service worker, never uses the Cache API and never lists IndexedDB databases;
`verify` fails each of these (F44).

## Packages and security checks

D-103 (F13, F15).

- **Installing.** `npm ci` in `<app folder>` installs exactly the versions in the shipped `package-lock.json`.
  Run `npm install` only after adding or removing a dependency, or after a merge that changed `package.json`;
  keep the lockfile it writes (the app kit carries it), and never delete it to get past an install error.
- **Node.** `package.json` pins Node 26, the latest LTS, in `engines`; a build on another Node major goes on
  with `verify`'s warning.
- **The scaffold's majors:** React 19, Mantine 9, Vite 8. Since Mantine 8 a date picker passes strings:
  `"YYYY-MM-DD"`, and for a date-time `"YYYY-MM-DD HH:mm:ss"` in local time. Page code that handles a picker's
  `onChange` itself never calls `Date` methods on the value and never builds a `Date` from a `"YYYY-MM-DD"`
  string: that is UTC midnight, the day before west of UTC. `TypedInput` does both right ("Typed fields" above).
- **The lockfile rule.** `verify` fails (`lockfile:`) on a `package-lock.json` missing or out of step with
  `package.json`: run `npm install` and keep the lockfile it writes.

**Its security rules**, on the code in `src/`. None has an exception marker, and none can be waived for a
ported file (`port.md`, "`src/pivotly/ported.json`", F43):

| Rule | Fails on | Fix |
|---|---|---|
| `html-sink` | raw HTML | text shown as text; HTML from data only inside an `<iframe sandbox="" srcDoc>` ("Its report checks" above) |
| `code-eval` | code run from text | a function instead of text run as code |
| `url-scheme` | a link, form target, frame address or navigation built from a value without `safeUrl()` | the value passed through `safeUrl()` from `src/pivotly/safeUrl.js`, which returns `undefined` for anything but `http:`, `https:`, `mailto:`, `tel:`, `blob:` and `#…`. A form action that is a function is written as `onSubmit` or `onClick` instead: `action` and `formAction` on `<form>`, `<button>` and `<input>` must be a `safeUrl()` URL (a component's own `action` prop is not checked) |
| `remote-code` | code loaded from elsewhere | the code bundled |

It also fails on a remote `import()` in the built file.

**The dependency audit** (`npm audit`, run by `verify`):

- Every known issue the user has not accepted fails, as "Known issues in packages" below says (F15, D-394).
- When the audit cannot reach the npm registry, `verify` fails; only with `VERIFY_SKIP_AUDIT=1` does it go on,
  which is not a pass: tell the user the audit did not run and ask before uploading that build (F15).

### Known issues in packages

F15 (D-394, D-395). After every install or `npm update` (F13), before `npm run dev` or a build, run
`npm audit --json --include=dev` in `<app folder>`; `verify` runs the audit again. Every finding that
`src/pivotly/audit-accepted.json` does not hold stops the work, at any severity, whether the package ships in the
app or only builds it.

**Show** all of them in one list, each with the package and its version, the severity, what the issue lets someone
do in plain words, whether the package ships in the app (`npm audit --json --omit=dev` lists it too), and the
patched version with its age (`npm view <package> time --json`).

**Ask** one `decision` for each package, or one for all the packages that one update fixes ("To update" below):

| The app can take | Ask |
|---|---|
| a patched version at least 7 days old | update (recommended), or accept the risk |
| only younger patched versions | update now, or accept the risk until the patch is 7 days old. Say why its age matters: a tampered release is usually found in its first days. Recommend the update for a high or critical issue in a package that ships, otherwise accepting it for now |
| none: the audit's `fixAvailable` is `false` or has `isSemVerMajor: true` (a new major comes only with a scaffold change, F19) | accept the risk, or stop until there is one; an app that kept its earlier package set can also move to the scaffold's (`amend.md`, "Packages at an amend", F19) |

Never choose for the user: without an answer the work stays stopped.

**To update:**

1. Run `npm update <package> --before=<date>`, the date being 7 days ago or, for a younger patch, the day after the
   patched version that has been out longest was published, for this update only (D-395). For a package that others
   bring in (`npm ls <package>`), name those in the same command too, up to the app's own dependency: they can hold
   it back. For a version in the same major but outside `package.json`'s range, run
   `npm install <package>@<version> --before=<date>`.
2. Run the audit again: a finding still listed is asked as in the table's last row.
3. Remove the accepted entries of what was updated.

During a build or an amend the update is part of it; for a live app with neither under way it is the "update
packages" amend (`amend.md`, "Packages at an amend", F19).

**To accept,** record the `decision` in LLD-2 §8a and each finding's GHSA id, package, reason and date in
`src/pivotly/audit-accepted.json`: `{ "accepted": [{ "advisory", "package", "why", "date" }] }`. At each later
amend, an accepted finding that now has a patch at least 7 days old is asked again (F19).
