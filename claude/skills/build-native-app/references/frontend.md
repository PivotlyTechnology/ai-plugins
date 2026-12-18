# Frontend: building the app from the scaffold

Read at Step 5 (frontend and preview) and Step 7 (final build and checks). The scaffold under `<skill>/scaffold/`
is the source where this file and the code disagree. In these commands `<skill>` is this skill's folder,
`<app folder>` the scaffold copy and `<docset>` the folder holding the design set (F27).

## The four build modes

The mode is the user's answer to intake field 2; the supplied files only check it: a contradiction is named and
the mode confirmed before going on (F21).

| Mode | What Step 5 starts from |
|---|---|
| generate (describe) | the scaffold, copied as below, with the default layout set through `shell.json` (F21, F29) |
| Claude Design handoff | the scaffold, with every handoff file read first, the look honoured through Mantine and the theme bridge, the handoff's own layout, the fidelity map from the design gate and the visual check before the preview (F21, F32, F33, F34) |
| source `.zip` | a scaffold-shaped source is refreshed (below); any other source is ported first, as `port.md` says (F43, D-66) |
| `index.html` used as is | no scaffold, no preview and no build: the file is used as supplied and this file does not apply to it (F21, F26) |

**A scaffold-shaped source `.zip`** (D-27) is laid out like the scaffold, such as an app this skill built: it has
`src/pivotly/bridge.js`, `src/pivotly/preview.js`, `src/pivotly/surface.json`, `scripts/verify.mjs` and
`scripts/check_surface.py`. It is refreshed, and the same refresh is what `amend.md`, "Restoring the design set
and source", uses for a restored source (F21):

1. For a saved app whose `src/pivotly/options.js` calls `getPicklistValues` and never reads `picklist_values`,
   F19's picklist `decision` comes first (D-304; `amend.md`).
2. Unpack it into `<app folder>`. Do not install anything yet (F13, F21).
3. Replace each file that stays as shipped with the current scaffold's, and name each one replaced (see "Copying the scaffold: customized vs as shipped" below). Its layout stays (`src/shell/`, `src/pivotly/shell.json`);
   one with no `src/shell/` follows F29 (see "The layout (`src/shell/Shell.jsx`)" below).
4. **When to ask:** a shipped file that differs from the current scaffold may hold a hand change that would be
   lost: name it and ask before replacing it (such a change belongs in a component under `src/pages/`) (F21).
5. A kept `src/pivotly/theme.js` from before D-102 is brought up to date as "Fonts, icons and styling" below
   says, before the palette or a `lightText` entry is set in it (F21, F35).
6. Add every customized file it lacks from the scaffold: `src/pages/index.js` (with its pages registered),
   `src/pivotly/shell.json`, `src/pivotly/pageFields.json` (filled from LLD-1 for the pages `GenericPage`
   renders, D-49), `src/pivotly/design.json`, `src/styles/fonts.css` and `src/styles/app.css` (as shipped until a
   handoff fills them, F34, F35), and `src/pivotly/environments.json` (an app built before D-115 lacks it: its
   home is `development` until the amend writes it from LLD-2, P17 point 13). Add every shipped file it lacks
   too (such as `src/components/PageNotice.jsx` and `src/pivotly/lazyOptions.js`): the current `App.jsx` and
   `main.jsx` import them, so without them the source does not build (F21).
7. Packages: when the source's `dependencies` or `devDependencies` differ from the current scaffold's, F19's
   package-set `decision` comes first, before any merge (D-103). Then merge its `package.json` with the
   scaffold's (D-29): the scaffold's `scripts` and `sideEffects` always win. On "Move to the new package set" its
   `dependencies`, `devDependencies` and `engines` win too and its `package-lock.json` replaces the source's,
   then `npm install` (it keeps those pins and resolves only the source's own additions); on "Keep this app's
   versions" the source's `dependencies`, `devDependencies`, `engines` and `package-lock.json` stay, then
   `npm ci`. The source's other dependencies are kept either way: name every difference, and ask before changing
   or dropping any entry of the source's. With no difference, `npm ci`. A source without a `package-lock.json`
   runs `npm install` once and keeps the lockfile it writes (F21).
8. From then on nothing is skipped: the design set, the preview, `verify` and `check_surface.py` run as in
   generate mode, and it builds one self-contained file per complete environment with the baked values (F21,
   P1–P3, P17).

**Any other source** is ported first (F43, D-66), as `port.md` says; its Step 7 build follows F43 point 7: the
same build and checks as here, with every file kept word for word whose code breaks a `verify` rule listed in
`src/pivotly/ported.json` (`{ "files": [{ "path", "sha256", "waive": [rule ids], "why" }] }`); the security rules
are never waived for such a file (F43, D-103).

## Copying the scaffold: customized vs as shipped

Copy `<skill>/scaffold/` as `<app folder>`, then run `npm ci` in `<app folder>` before `npm run dev`, a build or
`npm run verify`: it installs exactly the versions in the shipped `package-lock.json` (F13, D-103). `npm install`
only after adding or removing a dependency, or after a merge that changed `package.json`, keeping the lockfile it
writes; for a source `.zip`, never right after unpacking it, only after the merge and its package-set decision
(F21, D-103). After every install, settle the known issues in its packages before anything else runs (see "Known
issues in packages" below; F15, D-394).

Customized per app (F13); everything else stays as shipped:

| File | What goes in it |
|---|---|
| `src/pivotly/theme.js` | the theme tokens and `components` (F20, F35) |
| `src/pivotly/preview.js` | the sample data of the preview (F13) |
| `src/pivotly/pageFields.json` | the field specs of each page `GenericPage` renders (F13, D-49) |
| `src/pivotly/surface.json` | every page the app builds, its reads, writes and forms, the shell reads, `multi_tenant_domains` (F15, F20) |
| `src/pivotly/shell.json` | the default layout's settings (F29) |
| `src/pivotly/design.json` | the colour scheme, the design's values and, in generate mode, `buttonIcons` (F34, F35) |
| `src/styles/fonts.css`, `src/styles/app.css` | the font imports; the global stylesheet's short list (F35) |
| `src/pages/index.js` | the page registry (F20) |
| `src/pivotly/environments.json` | the home environment, written at Steps 5 and 7 from LLD-2 (P17 point 9, F13) |
| new files under `src/pages/` | the app's own pages, each with its CSS module beside it when it needs one (F13) |
| `src/styles/fonts/` | the design's font files (F35) |
| `src/shell/` | in the handoff and source modes only: the layout, `Shell.jsx` and the components it uses (F29) |

Written by the work itself: the env files `.env.<name>` (see "Baking and `verify`" below), `manifests/`, and,
when a decision needs them, `src/pivotly/audit-accepted.json` (F15) and `src/pivotly/ported.json` (F43).

**Stays as shipped** (F13): the rest of `src/pivotly/` (`config.js`, `bridge.js`, `api/`, `hooks.js`,
`storage.js`, `PivotlyProvider.jsx`, `useMe.js`, `format.js`, `options.js`, `lazyOptions.js`, `schema.js`,
`shellData.js`, `icons.jsx`, `palette.js`, and the scaffold's `access.js` and `safeUrl.js`), `App.jsx`,
`main.jsx`, `src/components/`, `GenericPage.jsx`, `index.html`, `vite.config.js`, `scripts/` and `README.md`;
in generate mode also `src/shell/Shell.jsx`. A page that needs other behaviour gets its own component under
`src/pages/`. `package.json` and `package-lock.json`: the scaffold's `scripts`, `"sideEffects": false`,
`engines`, `dependencies` and `devDependencies` are kept (the shipped files import them); an app only adds the
dependencies its own pages need, each named in LLD-2; a source `.zip`'s are merged after its package-set
decision (D-29, D-103).

### Mantine and the theme bridge

Pages and the layout compose Mantine primitives with the theme bridge, `src/pivotly/theme.js`: `buildTheme`
takes the tokens (colours, fonts, radius, spacing, …) and `components` for the look of Mantine components the
tokens cannot reach (the menu's active link, the menu and page backgrounds), styled in the order "Fonts, icons and
styling" below gives (F20, K-09). Never a private UI kit of raw `<div>` / `<span>` with inline styles: it loses
focus handling, ARIA, keyboard use, the colour schemes and the typed inputs (K-09). A colour Mantine takes in
`colors` is a ten-shade palette: a single design colour is expanded to ten shades first (`theme.js`, F35). Modals
that hold input do not close on an outside click (F20).

## The layout (`src/shell/Shell.jsx`)

**`App.jsx`'s contract (F29, D-53).** `src/App.jsx` stays as shipped in every build mode: it holds the
connection and resolve states, the visible pages, in-memory navigation and the preview's drift check, and
renders the layout, `src/shell/Shell.jsx`, around the current page with these props:

| Prop | Meaning |
|---|---|
| `app` | the resolved app (`app.identity.name` is its name) |
| `pages` | the menu: the visible pages with `show_in_menu` not false, by `display_order` |
| `current` | the menu page to highlight: for a detail page, the one it was opened from |
| `navigate(page_slug)` | the only way to change page |
| `connection` | the bridge status (`offline` shows the Offline indicator) |
| `preview` | true in preview mode |
| `children` | the page, inside `<div data-pivotly-page>` |

Each page gets `pageSlug`, `params`, `navigate(page_slug, params)` and `back()` (see "Detail pages and
navigation" below; F31).

**The layout per build mode (F29, D-55).**

- **Generate mode** uses `Shell.jsx` as shipped, set only through `src/pivotly/shell.json`, filled from the
  description and confirmed in the design set:
  - `layout`: `header` (a top bar with the app name, the menu on the left) or `sidebar` (no top bar, a
    full-height menu with the logo and the app name at its top);
  - `logo`: `null`, or a logo file the user gives, embedded as a `data:image/…` URI, never a link;
  - `icons`: `page_slug` → a name `src/pivotly/icons.jsx` offers;
  - `user`: `true` by default (the signed-in user's name, from `useMe()`, at the foot of the menu); `false`
    hides it;
  - `signOut`: `false` by default; `true` only when the design gate recorded a Sign out control (D-128): a
    **Sign out** button at the foot of the menu, under the user's name, in both layouts and on a phone, which
    asks "Sign out of Pivotly?" in a `ConfirmDialog` before it calls `signOutOfPortal()` (D-133).

  Any other layout wish (a user block, data in the menu, another arrangement) is recorded as a gap in the open
  items, and handoff mode is offered, in exactly this sentence: "Describe mode builds the standard layout: a top bar or a full-height side menu, your logo, an icon beside each page, and your name in the menu; anything else in the layout needs a design, a Claude Design handoff or a source with its own layout."
- **Handoff mode** builds the layout as designed: `Shell.jsx` and the components it uses, under `src/shell/`,
  written from the handoff's app shell (menu, branding, top bar or none, user block, data in the menu, the phone
  layout), with the theme bridge's tokens and `components` for what the tokens cannot reach, styled in the order
  of "Fonts, icons and styling" (F29, F20).
- **A source `.zip`** keeps its `src/shell/` and `src/pivotly/shell.json`. One with no `src/shell/` (built
  before the layout was split from `App.jsx`) gets the current `App.jsx` and the default `Shell.jsx`; when its
  own `App.jsx` differed from the shipped one (a layout of its own), name that and ask: rewrite that layout as
  `src/shell/Shell.jsx`, or use the default layout (F29, F21, D-27).
- **Index.html mode** keeps its file as is (F29).

Icons in the layout and in pages: see "Fonts, icons and styling" below (F35).

**What every layout keeps, and how `verify` checks it (F29, F15).** The menu comes only from `pages`, never from
`surface.json`; a page changes only through `navigate`, never path routing; the Offline indicator shows when
`connection` is `offline` and "Preview · sample data" shows in preview mode; `children` is rendered once and
never covered: at 375 px wide a menu that would cover the page opens from a control and closes when a page is
chosen, or stacks above the page. `verify` fails on: no `src/shell/Shell.jsx` exporting `Shell`; a `Shell.jsx`
that never uses `pages`, `navigate`, `children`, `connection` or `preview`; an `App.jsx` that does not render
`<Shell>` around `<div data-pivotly-page>`; a file under `src/shell/` that reads `surface.json` or makes a page
read; a shell hook called outside `src/shell/`, with a slug that is not a string literal, or for a source
`surface.json` `shell.reads` does not declare; a `shell.reads` entry that is not a domain or a view with a slug,
or a view without a claim; a `shell.json` with another `layout`, a `logo` that is not a `data:image/…` URI, a
`user` that is not a boolean, or an icon `icons.jsx` does not offer (an icon named for a page `surface.json` does
not list only warns). Its render walk fails when the page is off screen or covered, at the browser's default
width or at 375 px (F15).

**Shell reads (F29, D-54).** Data the layout shows (a list in the menu, counts, totals) is a shell read:

1. **Declared** in `surface.json` `shell.reads` as `{ "kind": "domain" | "view", "slug": …, "claim": … }` and
   in the app's `runtime_services.data` (F17).
2. **Read** only in `src/shell/`, through `useShellDomainList` / `useShellView` (`src/pivotly/shellData.js`), the
   slug written as a string literal.
3. **The access check:** a shell read runs only when the app resolve's `data_access` entry for its source allows
   reading (a domain in `multi_tenant_domains` skips that test, since resolve counts no tenant role: its read
   decides, F20) and the claim it declares, if any, is held (`app.md` §6.6, §10.2); otherwise the hook's
   `allowed` is false and the layout hides what it would show.
4. **The view's claim:** a view's entry always reads true, so a view read declares a claim
   `<app_slug>.<name>`, listed in the app's `security.claims`; running the view still needs Read on the view
   (§10.25, F40).
5. **Shell domains are published before the app** (Phase 0, F14): an unpublished one fails the app resolve for
   every user (500 `DATA_SOURCE_UNRESOLVED`, `app.md` §10.2).
6. The signed-in user (`useMe()`, P8; no claim needed, §10.19) is not a shell read.
7. **The preview's `shell` part:** `preview.js`'s `shell` holds `claims` and one `data_access` entry per shell
   read, with sample rows for each (F13).

The Technical Design's §4 records the layout: in generate mode the `shell.json` settings; in the other build
modes each element of the design's layout and where it is built, and every shell read with its claim (F29, F10).

**Why a layout element is missing.** A layout element that is not built is explained by its own reason
(describe mode's standard layout, a gap the user accepted, or a runtime rule such as one self-contained file),
never by the platform or the Portal's frame. When the user asks why the layout differs from the design, say
exactly this sentence first: "The layout around the pages is this app's own code (`src/shell/Shell.jsx`); the Portal's frame adds no header, menu or breakpoint." (F29)

## Detail pages and navigation

All from F31 (D-58):

- **Navigation.** Every page gets `pageSlug`, `params`, `navigate` and `back` from `App.jsx` (F29).
  `navigate(page_slug, params)` opens a page with plain values (a record id, a mode such as `new`): opening a
  menu page starts a new history, opening any other page pushes it onto that history, and `back()` returns to
  the page before it with its params. Params live in memory only, so a reload starts at the first menu page
  (P13).
- **A detail page** is a page with `show_in_menu: false`: opened only through `navigate`, never from the menu,
  with its own component under `src/pages/` (`GenericPage` does not read params) and its `<page_slug>.view`
  claim like any page. Opened without the params it needs, it shows `ChooseRecordFirst` from
  `src/components/PageNotice.jsx` ("Choose a record first", with a way back).
- **No swap.** A page the user cannot see is never swapped for another one: `App.jsx` shows "You don't have
  access to this page".
- **`current`** is the menu page to highlight: for a detail page, the menu page it was opened from.
- **The stock tables open detail pages.** `RecordCrud` and `DataTable` take `navigate` with `detailPage` (a row
  click opens it with `{ id }`); `RecordCrud` also takes `formPage` (its insert and edit actions open it with
  `{ mode: 'new' }` or `{ mode: 'edit', id }` instead of the form dialog). `GenericPage` passes both from its
  `pageFields.json` entry (`"detailPage"`, `"formPage"`).
- **A form the design shows as a page** is a detail page opened this way, never a dialog. The form page opens
  only for those who hold its own `<page_slug>.view`: its opener is disabled, with F20's permission message, when
  the user cannot see the form page; a role gets that `.view` only when the design grants it (F40, D-100); and the
  form page's manifest carries the domain source and the record actions its Save needs (F20).
- **Where each detail page is recorded:** the Technical Design's §4 (what opens it and its params);
  `surface.json` (`"show_in_menu": false`, `"params"`); the app's `pages[]` (`show_in_menu: false`, F17);
  `preview.js` (`params[<page_slug>]`, its sample params, F13).
- **Checks.** `verify` fails on a `navigate('<slug>')`, `detailPage` or `formPage` that names no `surface.json`
  page, and warns on a detail page that nothing opens or that has no component; its render walk opens each detail
  page with its sample params (a "Choose a record first" there warns). `check_surface.py` fails when a page's
  `show_in_menu: false` is in `surface.json` and not in the app's `pages[]`, or the other way round (F15). The
  acceptance run opens every detail page in the live app the way the app opens it, from the Scenario
  Walkthrough's check for it (F18).

## Fonts, icons and styling

All from F35 (D-62, D-102).

**The font, in this order:**

1. An open font on npm: `@fontsource/<font>`, added to `package.json`. `src/styles/fonts.css` (customized,
   imported by `main.jsx` before `app.css`) holds only `@import` lines of the subset files of each weight the
   design uses: `@import '@fontsource/<font>/latin-<weight>.css';`, plus `latin-ext-<weight>.css` only when the
   design's text needs characters beyond basic Latin, and `latin-<weight>-italic.css` only when the design uses
   that weight in italic (about 75 KB a weight once embedded). Never the bare package, a weight file without its
   subset or an `@fontsource-variable/` package, which embed every subset.
2. The font files in the handoff, copied under `src/styles/fonts/`, with an `@font-face` in `src/styles/app.css`.
3. Else ask the user to upload it, in exactly this sentence: "The design uses the font ‹font›, which I can't get from an open package or from the handoff. Upload its .woff2 or .ttf files (it's available from ‹source›), or tell me to use ‹stand-in› instead." (‹source›: the design's font notes, the foundry's or designer's site, or a
   font library such as Google Fonts or Adobe Fonts; ‹stand-in›: the closest open font.)
4. Declined, or no files: the stand-in, named in the Technical Design's §4 and the fidelity map.

A font is never linked from another host (P14); the theme's `fontFamily` and `headingsFontFamily` name it.

**Icons**, in exactly this sentence: "Icons are built as the design draws them: inside a Mantine control (a Select's chevron, a Modal's close button, the menu's burger) the control's own icon; any other icon from the design's own SVG, embedded as a component under `src/shell/` (or beside the page that uses it), else the same icon from `@tabler/icons-react`, else an SVG the user uploads or the user's yes to leave it out; never a text symbol. An icon replaced or left out is named in the Technical Design's §4."

**Generate mode's button icons (D-102).** With no design to draw them, buttons carry icons wherever one fits:
every labelled `Button` gets a leading Tabler icon in its `leftSection` (`size={16}`, `stroke={1.75}`,
`aria-hidden`), from `buttonIcon(<action>)` in `src/components/ButtonIcon.jsx` (its action table; a "Next"
button's chevron goes in its `rightSection`); an action the table lacks gets the closest `@tabler/icons-react`
icon by meaning, or none when nothing fits; a row action with no label is an `ActionIcon` with an `aria-label`
and a `Tooltip`. In generate mode set `src/pivotly/design.json` `buttonIcons` to `true` (the scaffold ships `false`). Then the stock components (`RecordCrud`, `RecordForm`, `ConfirmDialog`, `JsonDialog`, `PageNotice`,
`ReportView`, `GenericPage`'s disabled action placeholders, `App.jsx`'s Retry) show theirs too; in the other
build modes it stays `false`, and buttons follow the design. Page code that opens `ConfirmDialog` passes `confirmIcon`, the `ButtonIcon` action of its confirm button (`'delete'` for a delete; the default `'confirm'` is a check mark), as `RecordCrud` does.

**Generate mode's Pivotly palette (D-102).** With no design to take colours from, the app uses Pivotly's brand
palette: `PIVOTLY_TOKENS` in `src/pivotly/palette.js`, which ships as is, imported in `src/pivotly/theme.js` and
set there as `export const appTheme = buildTheme(PIVOTLY_TOKENS)`, with `design.json` `colorScheme` left `auto`.

| Role | Colour |
|---|---|
| primary | the logo's blue (`#00ADE1`) |
| accents (badges, charts, highlights) | the logo's green (success), pink, yellow (a warning) |
| errors and destructive actions | Mantine's red (the logo's pink is not an error colour) |
| text | the wordmark's dark grey `#333333`; `autoContrast` puts it on the filled blue, where white would be too faint |

Text drawn in a palette colour on a light background (links, outlines, light and subtle buttons, the active menu
item) uses the darker shades `PIVOTLY_TOKENS.lightText` names (blue 8 and 9, green 9, pink 8, yellow `#806D00`,
and Mantine's red 9 for destructive light buttons, whose entry also sets the error colour), through
`appCssVariables` in `palette.js`, which `main.jsx` passes to `MantineProvider` as its `cssVariablesResolver`, so
it reads at 4.5:1 or more in the light scheme; filled controls keep their colours, and the dark scheme keeps
Mantine's own. `palette.js` ships as is in every build mode, so an app that keeps an older `theme.js` (one built
before D-102, kept by a refresh, F21) still builds after a refresh: its theme has no `lightText`, and
`appCssVariables` then changes nothing. A kept `src/pivotly/theme.js` whose `buildTheme` does not pass `autoContrast` and `lightText` on (one built before D-102) gets the current scaffold's `buildTheme`, its `VALUE_KEYS` and its token comment before `PIVOTLY_TOKENS` or a `lightText` entry is set in it; its own tokens, `components` and `appTheme` are kept, and the change is named. `verify` fails a `theme.js` that sets
`PIVOTLY_TOKENS`, `lightText` or `autoContrast` without passing them on. The user's colours go in `theme.js`, never in `palette.js`, which stays as shipped.

**The user's colours win.** Colours or a colour scheme the user gives (in the description, at field 5, at the
design set's review or in a later change) replace `PIVOTLY_TOKENS`: they become the theme tokens (a ten-shade
palette from each colour named). They get the same test: a palette whose main shade reads below 4.5:1 as text on
white gets a `lightText` entry too. The Technical Design's §4 records which colours are used and where they came
from (the user's, or Pivotly's default). The logo is never Pivotly's: `shell.json` `logo` stays the user's own or
`null` (F29).

**Styling, first choice first:** theme tokens; the theme's `components`; Mantine style props; a CSS module beside
the page or layout file (`Board.module.css`); `src/styles/app.css`; an inline `style={{}}` only for a computed
value. `src/styles/app.css` (customized, imported once in `main.jsx` after Mantine's styles) holds only:

- `@font-face` rules;
- Mantine CSS variables per colour scheme (such as `--mantine-color-body` for the page background);
- `body` basics.

**The colour scheme** comes from the design: `design.json` `colorScheme` `light` or `dark` for a design with only
that one (`main.jsx` forces it), `auto` otherwise.

**What `verify` fails and warns on (F35, F15).** It fails on an `@import` in the app's CSS outside `fonts.css`,
anything in `fonts.css` but those subset imports, a `url()` to another host, an `@fontsource` import elsewhere
that is not a subset file of the static package (`latin-` or `latin-ext-`, a weight, optionally `-italic`), and a
missing `src/styles/app.css`, which `main.jsx` imports. It warns on a font the theme names that no `@font-face` or
`@fontsource` import loads; a text symbol used as an icon (a JSX text, or an icon prop, made only of one or two
arrows, technical symbols, shapes, dingbats or emoji, in `src/pages/`, `src/shell/` and `src/components/`; a
symbol the design itself draws as text is marked `// pivotly-ui-exception: <reason>` and listed in the map); CSS
that targets Mantine's internal `.mantine-…` classes; and an `app.css` rule outside its list.

## The visual check before the preview

Handoff mode only; all from F34 (D-61):

1. **The pairs.** Each page, and each detail page opened with its sample params, is screenshotted at the
   design's width (from its screenshots or static HTML; 1440 px when unknown) beside the design's screenshot of
   that screen (F32), and the pair is checked against that screen's rows of the fidelity map (F33). At 375 px the
   phone layout is checked against the design's phone screens when it has any, otherwise only F29's rule that the
   page is never covered.
2. **Fixing.** A difference that is not an accepted row is fixed and the pair taken again. Pixel-diff scores are
   not used (sample data never matches the design's text exactly).
3. **Sample content.** The preview's sample data uses the design's own content: the same names, rows and counts
   as its screenshots (F13).
4. **The preview message** shows, for each screen, the pair as one image and the list of what matches, each
   accepted substitution and each remaining difference with its reason. It says the preview matches the design
   only when nothing remains. The preview is offered only after this check (F13).
5. **`design.json`** (customized; shipped with `colorScheme` `auto`, `width` null and an empty `expect`) holds the
   design's colour scheme (F35), its width and `expect`: the values the rendered app must show, taken from the
   design source or from the stand-in the map accepted, each optional: `pageBackground`, `bodyFont`,
   `headingFont`, `primaryColor`, `radius` and `menuWidth` (the layout marks its menu with `data-pivotly-menu`,
   else the first `nav` is measured). `verify`'s render walk compares each with the computed styles at that width
   and fails on a difference, and on a font `expect` names that is not loaded; an empty `expect` compares nothing
   (F15).

At Step 7, `check_handoff.py` runs again from the local working directory (F27), the same command as at the
design gate with `--surface <app folder>/src/pivotly/surface.json --design <app folder>/src/pivotly/design.json`
added; it then also fails on a `surface.json` page with no section or no screenshot, a section that is not a
page, and a `design.json` that expects nothing (F33). Exit 2: bad usage, a missing or unreadable file, or a path
outside the working folder (F27).

## `surface.json` and the page registry

`src/pivotly/surface.json` declares every page the app builds (slug, path, required claims, reads, writes, forms)
and the multi-tenant domains it uses (`multi_tenant_domains`, F20). `check_surface.py` compares it with the
manifests, and in preview `App.jsx` compares it with the resolved pages; the navigation comes from the resolved
app pages (visible ones, by `display_order`), never from it (F15).

- A report a page runs is declared in that page's reads as `{ "kind": "report", "slug": … }`, one per published
  report (the `html` one it previews and the `pdf` one it downloads), with a sample in `preview.js` (F30; the
  page code is in `data-layer.md`, "Reports").
- Every form a page shows is declared in `forms[]` as `{ name, kind, modes, gated?, page? }` (F20, D-100).
- A detail page adds `"show_in_menu": false` and `"params"` (F31).

Example entry, with the gated modal form `order-intake`:

```json
{
  "page_slug": "apg-orders",
  "path": "/orders",
  "required_claims": ["apg-orders.view"],
  "reads": [
    { "kind": "domain", "slug": "orders" },
    { "kind": "picklist", "slug": "order-status" },
    { "kind": "picklist", "slug": "order-owner" },
    { "kind": "report", "slug": "rpt-orders-summary" }
  ],
  "writes": [{ "domain": "orders" }],
  "forms": [{ "name": "order-intake", "kind": "modal", "modes": ["create", "edit"], "gated": true }]
}
```

**The page registry (F20).** Each page component under `src/pages/` is registered in `src/pages/index.js` by its
`page_slug` as a literal key of `PAGES` (`'<page_slug>': Component`); never a spread, a computed key or a later
assignment: `verify` reads only literal keys and fails the others, and fails a page file that is not registered. A
page with no entry renders with `GenericPage`.

## `pageFields.json`

A page resolve carries no field specs (`app-page.md` §10.1), so fill `src/pivotly/pageFields.json` (shipped as
`{}`) from LLD-1 for every page `GenericPage` renders (F13, D-49). `GenericPage` reads it in live and preview mode
alike, so the preview shows the live form (F13, D-49).

| Key | Holds |
|---|---|
| `fields` | each `{ name, label, type, required }`, the type named as in `domain.md` §7.3, each one of the page's domain attributes (D-49); plus `picklist` (`{ slug }`), `options` (a static list) or `fk` (`{ targetDomain, labelField }`) when it has one; `input` and `format` for a typed field (see "Typed fields" below) |
| `searchField` | the field searched (else `GenericPage` takes the first text field, F20) |
| `actions` | `"<action_key>": "<button label>"`: each of the page's actions labelled in the user's words, from LLD-4 §2 (F13, D-290) |
| `detailPage`, `formPage` | the detail page a row opens and the form page New and Edit open (F31) |
| `form` | the page's gated modal form (F20, D-100) |

- A dynamic picklist field is `"dynamic": true` in its `picklist`, with its `source` from Phase 0, as F36 says:
  `{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute` (F13, F36).
- A page `GenericPage` renders names its gated modal form in `"form"` and its form page in `"formPage"` (F20,
  D-100); `verify` checks this wiring both ways (see "`verify` and permission gating" below).
- Button text is always a readable label, never an `action_key`, a slug or another code: `RecordCrud` and
  `GenericPage` take it from `"actions"` through `actionLabel` (`src/pivotly/format.js`), which makes a key with
  no label readable (`edit_item` → "Edit item"); a page written by hand labels every button from the design the
  same way (F20, D-290).
- **Picklists:** every picklist a `pageFields.json` field names is one of that page's `surface.json` reads, in both examples
  (D-49), so `check_surface.py` lists it to confirm published.

Example for the `apg-orders` page above (its `surface.json` entry declares the gated modal form `order-intake`);
it is read in live and preview mode alike (F13, D-49):

```json
{
  "apg-orders": {
    "fields": [
      { "name": "reference_no", "label": "Reference", "type": "text", "required": true },
      { "name": "status", "label": "Status", "type": "text", "required": true, "picklist": { "slug": "order-status" } },
      { "name": "owner_id", "label": "Owner", "type": "text", "required": false,
        "picklist": { "slug": "order-owner", "dynamic": true,
          "source": { "type": "domain_query", "domain": "employees", "value_attribute": "employee_no", "label_attribute": "full_name" } } },
      { "name": "due_date", "label": "Due date", "type": "text", "required": false, "input": "date" },
      { "name": "amount", "label": "Amount", "type": "numeric", "required": false, "format": { "currency": "EUR" } },
      { "name": "rush", "label": "Rush order", "type": "boolean", "required": true, "default": true }
    ],
    "searchField": "reference_no",
    "actions": { "record_insert": "New order", "record_update": "Edit order", "record_delete": "Delete order" },
    "form": "order-intake"
  }
}
```

`verify` fails when a `surface.json` page that `GenericPage` renders (no component in `src/pages/index.js`) and
that writes a domain has no entry, or an entry with no fields, a field without a name or listed twice, or a
`searchField` that is not one of its fields (F15, D-49). `surface.json` names no attributes, so `verify` does not
check a field against the domain: write each from LLD-1 (F15). It warns on a picklist whose `source` is
`domain_query` or `data_view` without `"dynamic": true`, or a dynamic one without a `source` (F36).

## The preview on sample data and its approval

All from F13 (K-03). Before it: the install's known issues settled (F15, D-394) and, in handoff mode, the visual
check (F34).

Fill every part of `src/pivotly/preview.js` for the app, as its header lists; a part left at its stock value shows
stock content, which is not a preview of the design:

| Part | Holds |
|---|---|
| `app.identity.name` | the app name (as shipped it reads "Pivotly App (preview)") |
| `app.pages` | the navigation, one entry per page as in `surface.json`; a detail page with `show_in_menu: false` |
| `params[<page_slug>]` | sample params for each detail page (F31) |
| `pages[<page_slug>]` | each page's resolve: `pages[<page_slug>]`: `page.identity`, `page.actions` as authored, `data_access` and `actions` as evaluated, and nothing else (no field specs: they come from `pageFields.json`) |
| `rows` | sample rows for every domain and data view the pages read; `rows.default` is the fallback; a domain's rows built from its page's field specs, `rowsFor('<page_slug>')` |
| `columns.default` | the fields of the stock sample page |
| `picklists` | options for every picklist the pages use (a dynamic one searched and paged as resolve does, F36) |
| `me` | when the layout or the design shows the user (the default layout does, F29) |
| `reports` | a sample run per report a page runs: `{ htmlContent }` (an HTML fragment) for an `html` one, `{ pdf: true }` for a `pdf` one (F30) |
| `shell` | `claims` and one `data_access` entry per shell read, with sample rows for each (F29) |

Dev or preview mode makes no API calls. Show it where the user can open it: when the user works on the machine
that holds the working folder, run `npm run dev` and give the local address; otherwise build `dist/index.html`
with the baked values (P1–P3, P17: the home environment's env file written from LLD-2, the slug from intake) and
deliver that file with the host's file-delivery capability (or show it with the host's own preview capability).
Opened outside Pivotly it runs in preview mode on the sample data.

Ask whether it opened and works, and ask for the 5a approval only after the user has used it; never describe a
preview the user could not open. Nothing is saved, published or uploaded. The preview may take several rounds. A
change asked for at the preview is a design change: it goes back through F19 first and is batched as F19 says,
never applied on its own as it arrives (D-102; `amend.md`); a new preview round follows the delta. Stop for the
user's explicit approval (5a) in a later turn; only then does anything persist (F13).

## Baking and `verify`

The baked values are written out in `baked-values.md` ("Environments", "The tenant"); this section only applies
them.

1. **Env files.** In `<app folder>`, write one env file `.env.<name>` for every environment LLD-2 names, and
   `src/pivotly/environments.json` (`{ "home": "<name>" }`, the home environment), with exactly the values LLD-2
   §6a records for each, from LLD-2's tables, never from a fresh read (P17 point 9, P1). Every env file holds
   every key P17 point 6 names: `VITE_PIVOTLY_API_BASE` (the API base, P1), `VITE_PIVOTLY_APP_SLUG` (the app
   slug, the same in every file, P2), `VITE_PIVOTLY_DATA_TENANT_ID` (the tenant, when one is recorded, P3) and
   one `VITE_APP_<NAME>` per value of the app's own that differs per environment, which page code reads as
   `import.meta.env.VITE_APP_<NAME>` (`baked-values.md`, P17). No value check is restated here: a recorded value
   the build refuses is corrected in LLD-2 first, as `baked-values.md` says (P1, P17). Never set a `VITE_` value
   in the shell: the build refuses one (P17).
2. **Run `verify`** in `<app folder>` as exactly this command:

   ```bash
   VERIFY_REQUIRE_BROWSER=1 npm run verify
   ```

   Set `VITE_PIVOTLY_DATA_TENANT_ID` in each env file exactly as LLD-2 §6a records it for that environment, empty when it records none. The build and `verify` fail when `multi_tenant_domains` is listed and the home environment's env file sets no tenant (another environment without one is incomplete: not built, and a `verify` warning, P17 point 8), and while the retired `VITE_PIVOTLY_TENANT_ID` is set.

3. **What it does (F15, K-08).** It builds one single-file build per complete environment (`dist/index.html` for
   the home one, `dist/index.<environment>.html` for each other one; each one self-contained HTML file, P14,
   §6.5), then runs `scripts/verify.mjs`: static checks on each file and on `src/`, then a render walk in a
   browser on `dist/index.html`. With no browser found, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (or `CHROME_PATH`)
   to an installed Chrome or Edge (a Windows host usually has Edge), or install one (`npx playwright install
   chromium`), and run it again. Only if neither is possible, run without the flag: the walk is then skipped,
   which is not a pass; tell the user the runtime check did not run and ask before uploading that build (F15).

**Its checks** (each FAIL blocks the upload; a warning prints `⚠` and does not block, F15):

| Check | Fails on | Warns on |
|---|---|---|
| UI (F15, F20, K-09) | only a private UI kit: a file in `src/` that exports two or more components named like Mantine primitives (`Card`, `Button`, `Select`, …) without importing them from `@mantine/core`, built from inline-styled raw `<div>` / `<span>` | in a file under `src/pages/`, heavy inline styling (8 or more `style={{`) and a raw `<div onClick>`: they still break F20, so fix them or take the exception below |
| reports (F30) | an `<iframe>` with `srcDoc` whose `sandbox` is not empty; a report slug the code runs (`runReport`, `startReport`, `followReportRun`, `previewSlug`, `pdfSlug`) that no `surface.json` page declares in its reads | a declared report with no sample in `preview.js` |
| data layer (F20, K-09) | a `createContext` store that reads domains (`coreDataRead` or `executeView` beside `createContext`); `all: true` passed to `coreDataRead`; reads (or a bootstrap hook) in the shell or router parent (`App.jsx`, `src/shell/`) | an aggregator above the pages that fans out three or more reads and joins their loading state |
| field specs (F15, D-49) | as "`pageFields.json`" above says | — |
| source | a document token (`<html`, `<head`, `<!doctype`) in `src/`: build documents with DOM APIs, never an HTML string; an absolute URL or a UUID written in `src/` (sample ids `00000000-0000-0000-0000-…` excepted) (F15, P17 point 6) | — |

Layout, detail pages, fonts and CSS, the design's values, lazy selects and typed fields are checked as their
sections say (F15, F29, F31, F34, F35, F36, F41); permissions, packages and security as "`verify` and permission
gating" and "Packages and security checks" below say.

**Opt-out pragmas.** A justified exception is written under TD § Exceptions and the file marked (F20):
`// pivotly-ui-exception: <reason>` skips every UI check for that file; `// pivotly-datalayer-exception:
<reason>` the context-store and `all: true` checks; `// pivotly-eager-load-exception: <reason>` the shell-read and
aggregator checks.

## The manifests

After `verify`, write the manifests from LLD-4 into the app folder (`<app folder>/manifests/`) as JSON files of their `cfg_data`: `manifests/app.json` and one `manifests/<page_slug>.json` per page; `runtime_package.path` holds the base folder's id until the upload (F15, F6).

## `check_surface.py`

Run it from the app folder with `python3` (the host's other Python 3 name where `python3` is missing or a stub,
F27); every argument must be an existing `.json` file inside the app folder (F15, F27):

```bash
python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …
```

A non-zero exit from it or from `verify` blocks the upload (F15).

**Errors (exit 1, F15):** the page sets differ, matched three ways (the `surface.json` pages, the `app_page`
manifests given, the app's `pages[]`); a surface page's `required_claims` lack `<page_slug>.view` or are not
exactly its page manifest's `security.required_claims`; a domain the page reads or writes is not a
`source_type: domain` entry of that page's `data[]`, or a view it reads is not a `source_slug` there; the shell
reads and the app's `runtime_services.data` differ, a view read declares no claim, or a shell read's claim is not
in the app's `security.claims` (F29); the app's `security.permission_codes` is missing or empty (F17); no
`pages[]`; a `shell.reads` entry that is not a domain or a view with a slug; a detail page's `show_in_menu: false`
on one side only (F31). **The form checks (F20, D-100):** a `forms[]` entry not shaped `{ name, kind: page | modal
| inline, modes, gated?, page? }`; a name that is not lowercase letters, digits, `-` or `_` starting with a letter
or digit, or not unique on its page; two forms of the app producing the same code (this app's pages only); a gated
modal or inline form without, for each mode, a `route` action in its page manifest whose `required_claim` is
`<page_slug>-<form>-form.create` or `.edit`, and such a `route` action that no gated form declares, checked both
ways.

**Warnings:** the shell domains to publish before the app; a `<page_slug>.view` or a form code missing from the
app's `security.claims`; an app gate (`app.access`), app claim, page claim or action claim missing from
`permission_codes`; and the permission-catalog warning, which names a wildcard, the generic `page.view` or an
authoring code found in `security.permission_codes` (it never looks for them in `security.claims`). F17 requires
both lists complete: fix every one before the save (F15).

**Only listed:** every read and write slug, picklist and report reads included (a report is no page data source,
F30), to confirm published, picklists through `manage-picklist` (F15). Exit 2: wrong arguments, an argument that is
not an existing, readable `.json` file, or a path outside the app folder (F27).

## `verify` and permission gating

D-100's checks in `verify` (F20):

- **Fails** app code (every source file under `src/` except the scaffold's own helpers in `src/pivotly/`) that
  writes a record, through `coreDataWrite` or `useRecordWrite` under any local name, without calling
  `writeErrorText` or `isForbidden` from `src/pivotly/access.js` (named, aliased or through a namespace import). A
  file whose writes another file reports carries `// pivotly-permission-exception: <why>`, with a reason.
- **Fails** forms not wired as `surface.json` declares them on a page `GenericPage` renders, checked both ways: a
  gated modal form that is not the entry's `"form"`, a form page that is not its `"formPage"`, a `"form"` that
  `surface.json` does not declare as a gated modal form on that page, and two gated modal forms or a gated inline
  form, which need the page's own component.
- **Warns** on a `RecordCrud` without `access` (pass the page resolve's `data_access` entry for its domain), or
  with `form` and no `pageSlug`, and on a page whose own component declares gated forms but never calls
  `formGate` or passes `form` to `RecordCrud`.

The gating rules themselves (`GatedButton`, `formGate`, `canWrite`, the permission message) are in
`data-layer.md`.

## Code rules for page code

Every snippet and every file the skill writes from the scaffold follows these 13 rules (SonarQube, Sonar way):

1. Test a longer value before a prefix of it (`timestamp*` before `time*`).
2. `Number.isNaN` only on numbers; for a `Date`, `Number.isNaN(d.getTime())`.
3. Scripts that take paths resolve them and accept them only inside the folder they run from, with a direct
   condition on the resolved path (`if not real.startswith(root + os.sep)`), never a boolean computed elsewhere;
   the docs say where to run them from (F27): the design-set scripts from the local working directory,
   `check_surface.py` from the app folder.
4. Cognitive complexity at most 15 per function: lookup tables and small helpers over long `if` / `switch`
   chains; one function per CLI command behind a dispatch table.
5. No nested ternaries; one statement per line, braces on every `if`.
6. Sequential async work is chained (a recursive step or a reduce), never `await` inside a loop; a
   fire-and-forget call is prefixed with `void` and catches its own errors.
7. No empty `catch`: a comment says why ignoring the error is safe. Catch parameters are named `error`
   (`error_` when `error` is taken).
8. Prefer `?.`, `node:` imports, `String.raw`, `Number.isNaN`, `String.fromCodePoint`; `{ ...x }` without an
   `|| {}` fallback; `a || b` over `a ? a : b`; `sort()` always with a comparator.
9. Regex: no `\s+X\s+` splits and no `/\/+$/` (strip trailing slashes with a loop); a character class over a
   single-character alternation; `{n}` over repeated spaces; no f-string without fields.
10. A helper is defined once per file, never copied between sections; no redundant `return`; no nested template
    literals.
11. A local test server never maps a request path onto the file system: it serves the known files only.
12. React: keys come from the item (id, else content; repeats suffixed), never the array index; a Context `value`
    is memoized.
13. Default parameters go last; membership lists are `Set`s.

## Deliverables kept for the user

The copies of the built files and the app kit are handed over only after the Step 9 saves and their publishes and,
in the build modes, the kit's landing check, never after the build (F22, D-81): copies handed over earlier hold
the base folder's id and are later read as out of date. The hand-over for every mode is in `publish.md`, "The
copies kept for the user", since index.html mode skips this file.

## Typed fields

All from F41 (D-74):

- A field's input and display follow its kind, never only the look the design draws.
  `src/components/TypedInput.jsx` picks a date picker, a time input, a date-time picker, a number input (integer,
  decimal, currency with its symbol, percentage), a checkbox, tags, JSON or text; `src/pivotly/format.js` shows the
  same kinds in tables (`fieldKind`).
- The kind comes from the field spec (`pageFields.json`, or the field spec a page passes): its `input`, for a typed value
  an attribute stores as text (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`; the input
  then writes the text form: `YYYY-MM-DD`, `HH:mm`, an ISO date-time, a number as a string); its `format`
  (`{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }`); else its data `type`. LLD-1 §2
  records each attribute's input and format, and the field specs carry them.
- The stock form uses `TypedInput`; page code uses it for every field whose kind is not text, styled to match the
  design (every prop after the field's reaches the Mantine input), which the fidelity map records as `same look,
  other means` (F33).
- `verify` warns on a plain `TextInput` in page or layout code whose label names a typed field of
  `pageFields.json` or reads like one (F15).

## Offline

A level other than online-only is built as `offline.md` says (F44). Every IndexedDB database is named with
`appDbName(name)` from `src/pivotly/storage.js` (`pivotly.app.<app_slug>.<name>`); `verify` fails one opened or
deleted under another name, a listing of every database, the service worker API and the Cache API (F44).

## Packages and security checks

All under D-103 unless marked.

- **Installing:** `npm ci` from the shipped `package-lock.json`; `npm install` only after adding or removing a
  dependency or a merge that changed `package.json`, keeping the lockfile it writes (the app kit carries it);
  never delete the lockfile to get past an install error (F13, D-103).
- **Node:** Node 26, the latest LTS, pinned in `package.json` `engines`; a build on another major goes on with
  `verify`'s warning (F13).
- **The scaffold's majors:** React 19, Mantine 9, Vite 8. A Mantine date picker passes strings since Mantine 8
  (`"YYYY-MM-DD"`, a date-time `"YYYY-MM-DD HH:mm:ss"` in local time), so page code that handles a picker's
  `onChange` itself never calls `Date` methods on the value and never builds a `Date` from a `"YYYY-MM-DD"` string
  (that is UTC midnight, the day before west of UTC). `TypedInput` does both right.
- **The lockfile rule:** `verify` fails on a `package-lock.json` missing, without a root entry, or out of step
  with `package.json` (a `dependencies` or `devDependencies` entry that differs) (F15).
- **The security rules**, checked in every file under `src/`, none with an exception marker and none waivable
  for a ported file (F15, F43):

| Rule | Catches | Fix |
|---|---|---|
| `html-sink` | raw HTML: `dangerouslySetInnerHTML`, an `innerHTML` / `outerHTML` assignment, `insertAdjacentHTML`, `document.write`, `createContextualFragment`, a `srcdoc` set from code, a Blob or File of HTML | show text as text; HTML from data only inside an `<iframe sandbox="" srcDoc>` |
| `code-eval` | code run from text: `eval`, `Function`, a timer given a string, an event handler set from text | a function instead of text run as code |
| `url-scheme` | a `javascript:`, `vbscript:` or `data:text/html` URL; a link, form target, frame address or navigation built from a value without `safeUrl()` | pass the value through `safeUrl()` from `src/pivotly/safeUrl.js`, which returns `undefined` for anything but `http:`, `https:`, `mailto:`, `tel:`, `blob:` and `#…`; a form action that is a function is written as `onSubmit` or `onClick` instead, since `action` and `formAction` on `<form>`, `<button>` and `<input>` must be a `safeUrl()` URL (a component's own `action` prop is not checked) |
| `remote-code` | code loaded from elsewhere: an `import()` of a URL or a computed specifier, `importScripts`, a script element or a worker created at run time, a `src` or `href` set at run time | the code bundled |

- **The built file:** `verify` also fails a remote `import()` in each built file.
- **The dependency audit:** `verify` runs `npm audit` and fails on every finding not accepted (below). When the
  audit cannot reach the npm registry `verify` fails; with `VERIFY_SKIP_AUDIT=1` it goes on, which is not a pass:
  tell the user the audit did not run and ask before uploading that build (F15).

### Known issues in packages

From F15 (D-394, D-395):

1. **When.** After every install or `npm update`, before `npm run dev` or a build, run `npm audit --json
   --include=dev` in the app folder; `verify` runs the audit again.
2. **Stop.** Every finding that `src/pivotly/audit-accepted.json` does not hold stops the work, at any severity,
   whether the package ships in the app or only builds it.
3. **Show** all of them in one list, each with the package and its version, the severity, what the issue lets
   someone do in plain words, whether the package ships in the app (`npm audit --json --omit=dev` lists it too),
   and the patched version with its age (`npm view <package> time --json`).
4. **Ask** one `decision` for each package, or one for all the packages one update fixes:
   - the app can take a patched version at least 7 days old: update (recommended), or accept the risk;
   - every patched version it can take is younger: update now, or accept the risk until the patch is 7 days old;
     say why its age matters (a tampered release is usually found in its first days); recommend the update for a
     high or critical issue in a package that ships, otherwise accepting it for now;
   - it can take none (the audit's `fixAvailable` is `false` or has `isSemVerMajor: true`; a new major comes only
     with a scaffold change, F19): accept the risk, or stop until there is one; an app that kept its earlier
     package set can also move to the scaffold's (F19).

   Never choose for the user: without an answer the work stays stopped.
5. **Update:** `npm update <package> --before=<date>`, the date being 7 days ago or, for a younger patch, the day
   after the patched version that has been out longest was published, for this update only (D-395). For a package
   others bring in (`npm ls <package>`), name those in the same command too, up to the app's own dependency: they
   can hold it back. For a version in the same major but outside `package.json`'s range, run `npm install
   <package>@<version> --before=<date>`. Run the audit again: a finding still listed is asked as in the third case.
   Remove the accepted entries of what was updated. During a build or an amend the update is part of it; for a live
   app with neither under way it is the "update packages" amend (F19).
6. **Accept:** record the `decision` in LLD-2 §8a and each finding in `src/pivotly/audit-accepted.json`:

   ```json
   { "accepted": [{ "advisory": "GHSA-<id>", "package": "<package>", "why": "<reason>", "date": "<YYYY-MM-DD>" }] }
   ```

   `verify` fails an entry whose `advisory` is not a GHSA id or that lacks `package`, `why` or `date`, and prints an
   accepted finding as a warning. At each later amend, an accepted finding that now has a patch at least 7 days old
   is asked again (F19).

## Field details in the preview and `pageFields.json`

- **In `preview.js`:** a field left out of a non-empty `write_attributes` of a domain's `data_access` entry
  previews as disabled, as the live form disables a field `canWriteField` refuses (F20, D-346).
- **In a `pageFields.json` field spec:** `"default": true` on a required yes/no (`boolean`) field whose
  `default_value` is the literal `true` (F13, D-336). A new record's required yes/no field starts as `false`, or
  as `true` with it, and is always sent on a create unless the user can't write it (F20).
