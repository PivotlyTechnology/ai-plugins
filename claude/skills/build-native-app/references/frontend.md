# Frontend (Steps 5 and 7)

## The four build modes

The mode is the user's answer to intake field 2; the file's contents only check it: a contradiction is named and
the mode confirmed before going on (F21).

- **generate:** describe, then build from the scaffold (F21).
- **Claude Design handoff:** build in the scaffold, honoring the look through Mantine and the theme bridge, as
  "Composing Mantine and the theme bridge" below says (F21).
- **source `.zip`:** scaffold projects only: a project laid out like the scaffold, such as an app this skill
  built, holding `src/pivotly/bridge.js`, `src/pivotly/preview.js`, `src/pivotly/surface.json`,
  `scripts/verify.mjs` and `scripts/check_surface.py` (D-27). Unpack it into `<app folder>` and refresh it: each
  file that stays as shipped is replaced with the current scaffold's and named; one that differs from the current
  scaffold may hold a hand change that would be lost, so name it and ask before replacing it (such a change
  belongs in a component under `src/pages/`); a customized file it lacks is added from the scaffold, and its
  `package.json` is merged (see "Copying the scaffold: customized vs as shipped" below). `amend.md` uses this same
  refresh for a restored source. From then on it skips nothing: the design set, the preview, `verify` and
  `check_surface.py` run as in generate mode, and it must build one self-contained `index.html` with the baked
  values (F21, P1, P2, P3). Any other source is refused for this mode: say why, and offer generate mode with the source as a reference (its pages, logic and look read and listed in the design set for the user to confirm, as `update-without-source.md` path 4 says: each marked as seen in the running app, read from the code, or not determined; nothing undetermined is assumed; D-27) or `index.html` mode with the file it builds.
- **`index.html` used as is:** no edits and no baked values. It skips the design documents (the intake record is
  written instead), Step 2 and this file, but not intake, gap analysis, manifests, upload, save and publish (F21,
  F26). Updating an app built from a supplied `index.html` follows `update-without-source.md` (F28).

## Copying the scaffold: customized vs as shipped

Copy `<skill>/scaffold/` as `<app folder>`, then run `npm install` in `<app folder>` (again after unpacking a
source `.zip` or adding a dependency) before `npm run dev`, a build or `npm run verify` (F13, F21).

- **Customized per app, and only these:** `src/pivotly/theme.js` (the theme tokens), `src/pivotly/preview.js`,
  `src/pivotly/pageFields.json`, `src/pivotly/surface.json` and `src/pages/index.js` (the page registry); the
  app's own pages are new files under `src/pages/` (F13).
- **As shipped:** the rest of `src/pivotly/` (`config.js`, `bridge.js`, `api/`, `hooks.js`, `storage.js`,
  `PivotlyProvider.jsx`, `useMe.js`, `format.js`, `options.js`, `schema.js`), `App.jsx`, `main.jsx`,
  `src/components/`, `GenericPage.jsx`, `index.html`, `vite.config.js`, `scripts/` and `README.md`. A page that
  needs other behaviour gets its own component under `src/pages/` (F13).
- **`package.json`:** keeps the scaffold's `scripts`, `"sideEffects": false`, `dependencies` and
  `devDependencies` (the shipped files import them); an app only adds the dependencies its own pages need, each
  named in LLD-2. A source `.zip`'s is merged: the scaffold's entries win, the source's other dependencies are
  kept; name every difference and ask before changing or dropping any entry of the source's (D-29).

## Composing Mantine and the theme bridge

Pages compose Mantine primitives with the theme bridge, `src/pivotly/theme.js`: map the design's tokens (primary
color, 10-shade palettes, fonts, radius, spacing) into `buildTheme(tokens)`, which returns the override for
`MantineProvider`; a single hex is expanded to a 10-shade palette first. Never a hand-rolled, inline-styled UI
kit. A justified exception is written under TD § Exceptions and marked in source
(`// pivotly-ui-exception: <reason>`) (F20, F21, K-09).

## `surface.json`

`src/pivotly/surface.json` declares every page the app builds (`page_slug`, `path`, `required_claims`, `reads`,
`writes`) and `multi_tenant_domains`, the domains the app uses whose schema has `multi_tenant: true` or whose FK
targets one (F15, F20). A page's `required_claims` are its manifest's `security.required_claims` (F17).
`check_surface.py` compares it with the manifests; in preview `App.jsx` compares it with the resolved pages. The
navigation comes from the resolved app pages (visible ones, by `display_order`), never from `surface.json` (F15).

## The page registry

Register each page written under `src/pages/` in `src/pages/index.js` by its `page_slug`, as a literal key of
`PAGES`:

```js
import { OrdersPage } from './OrdersPage';

export const PAGES = {
  'apg-orders': OrdersPage,
};
```

Never a spread, a computed key or a later assignment: `verify` reads only literal keys and fails the others. A
page with no entry renders with `GenericPage`; `verify` fails on a page file that is not registered (F20).

## `src/pivotly/pageFields.json`

A page resolve carries no field specs (`app-page.md` §10.1), so fill `pageFields.json` (shipped as `{}`) from
LLD-1 for every page `GenericPage` renders (F13, D-49):

```json
{ "apg-orders": { "fields": [ { "name": "status", "label": "Status", "type": "text", "required": true,
  "picklist": { "slug": "order-status" } } ], "searchField": "status" } }
```

Each field is `{ name, label, type, required }`, its type named as in §7, plus `picklist` (`{ slug }`, with
`dynamic: true` for a dynamic one), `options` (a static list) or `fk` (`{ targetDomain, labelField }`) when it has
one; each field is one of the page's domain attributes. `GenericPage` reads it in live and preview mode alike, so
the preview shows the live form; a page it does not list shows its source's `read_attributes` as text fields
(F13, F20, D-49).

## The preview and its approval

Show an interactive preview on sample data before anything persists (F13, K-03). Fill every part of
`src/pivotly/preview.js` its header lists: the app name (`app.identity.name`), the navigation (`app.pages`, one
entry per page as in `surface.json`), each page's resolve (`pages[<page_slug>]`: `page.identity`, `page.actions` as authored, `data_access` and `actions` as evaluated, and nothing else (no field specs: they come from `pageFields.json`)), sample `rows` for every domain and data view the pages read (`rows.default` is the fallback;
a domain's rows built with `rowsFor('<page_slug>')`), `columns.default`, options for every picklist used, and `me`
when the design shows the user. A part left at its stock value is not a preview of the design. Dev and preview
mode make no API calls (F13).

Show it where the user can open it: on the machine that holds the working folder, `npm run dev` and the local
address; otherwise build `dist/index.html` with the baked values and deliver it with the host's file-delivery
capability (or its preview capability). Ask whether it opened and works; ask for the 5a approval only after the
user has used it, in a later turn. Never describe a preview the user could not open. Nothing is saved, published
or uploaded; a design change goes back through `amend.md` first (F13, F19).

## Baking and `verify`

Bake exactly the values LLD-2 records; their sources and checks are in `baked-values.md`, and a recorded value the
build refuses is corrected in LLD-2 as that file says (P1, P2, P3, F15). Run in `<app folder>`:

```bash
VITE_PIVOTLY_API_BASE="https://<host>/<prefix>/api" VITE_PIVOTLY_APP_SLUG="<app_slug>" [VITE_PIVOTLY_TENANT_ID="<uuid>"] [VITE_PIVOTLY_DATA_TENANT_ID="<uuid>"] VERIFY_REQUIRE_BROWSER=1 npm run verify
```

Set each bracketed tenant variable, without the brackets, exactly as LLD-2 §6a records it, omitted when it records none. Nothing checks a header tenant left out: the build and `verify` fail only when `multi_tenant_domains` is listed and no tenant is set.

`verify` builds the single `dist/index.html`, runs static checks, then a render walk in a browser. With no
browser, install one (`npx playwright install chromium`) or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (or
`CHROME_PATH`) to an installed Chrome or Edge and run it again; only if neither is possible, run without the flag:
the walk is skipped, which is not a pass, so tell the user and ask before uploading that build. A non-zero exit
blocks the upload (F15, K-08).

| Check | Fails on | Only warns on | Opt-out |
|---|---|---|---|
| UI | a private UI kit: a file in `src/` exporting two or more components named like Mantine primitives (`Card`, `Button`, `Select`, …) without importing them from `@mantine/core`, built from inline-styled raw `<div>` / `<span>` | heavy inline styling (8 or more `style={{`) and a raw `<div onClick>` in a file under `src/pages/` (`⚠ ui (warn)`); they still break F20: fix them, or write the exception | `// pivotly-ui-exception: <reason>`, which skips every UI check for that file |
| data layer | a `createContext` store that reads domains; `all: true` passed to `coreDataRead`; reads in the shell or router parent | an aggregator that fans out reads (`⚠ data-layer (warn)`) | `// pivotly-datalayer-exception: <reason>` for the first two; `// pivotly-eager-load-exception: <reason>`, citing the requirement, for the shell and the aggregator |
| field specs | a `surface.json` page that `GenericPage` renders and that writes a domain with no `pageFields.json` entry, or an entry with no fields, a field without a name or listed twice, or a `searchField` that is not one of its fields (D-49); a page registered other than by a literal key | — | none |

(F15, F20.) A pragma's exception is also written under TD § Exceptions (F20). `surface.json` names no attributes,
so no field is checked against the domain: write each from LLD-1 (F13). Generated source never assembles a full
HTML document as a string; it uses DOM APIs (F15).

## The manifests

After `verify`, write the manifests from LLD-4 into the app folder (`<app folder>/manifests/`) as JSON files of their `cfg_data`: `manifests/app.json` and one `manifests/<page_slug>.json` per page; `runtime_package.path` holds the base folder's id until the upload (F15, F6).

## `check_surface.py`

From the app folder: `python3 scripts/check_surface.py src/pivotly/surface.json manifests/app.json manifests/<page_slug>.json …`.
Every argument is an existing `.json` file inside the app folder; exit 2 is wrong arguments or a path outside it
(F27). A non-zero exit blocks the upload (F15).

- **Errors (exit 1):** the page sets differ across the `surface.json` pages, the `app_page` manifests given and the
  app's `pages[]`; a surface page's `required_claims` lack `<page_slug>.view` or are not exactly its manifest's
  `security.required_claims`; a domain the page reads or writes is not a `source_type: domain` entry of its
  `data[]`, or a view it reads is not a `source_slug` there (F15).
- **Warns:** a `<page_slug>.view` missing from the app's `security.claims`; F17 requires that superset, so fix it
  before the save (F15).
- **Only lists:** every read and write slug, picklists included (not checked against `data[]`), to confirm each is
  published (F15).

## Code rules

For every line of page code written from the scaffold:

1. Test a longer value before a prefix of it (`timestamp*` before `time*`).
2. `Number.isNaN` only on numbers; for a `Date`, `Number.isNaN(d.getTime())`.
3. Scripts that take paths resolve them and accept them only inside the folder they run from, with a direct
   condition on the resolved path (`if not real.startswith(root + os.sep)`), never a boolean computed elsewhere;
   the docs say where to run them from (F27).
4. Cognitive complexity at most 15 per function: lookup tables and small helpers over long `if` / `switch` chains;
   one function per CLI command behind a dispatch table.
5. No nested ternaries; one statement per line, braces on every `if`.
6. Sequential async work is chained (a recursive step or a reduce), never `await` inside a loop; a
   fire-and-forget call is prefixed with `void` and catches its own errors.
7. No empty `catch`: a comment says why ignoring the error is safe; catch parameters are named `error` (`error_`
   when `error` is taken).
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

## Deliverables

The user's copies of `dist/index.html` and the app kit are handed over after the Step 9 saves, never after the
build: copies taken earlier hold the base folder's id (F22). The hand-over for every mode is in `publish.md`, "The copies kept for the user".
