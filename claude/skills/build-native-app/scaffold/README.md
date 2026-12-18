# Pivotly native-app scaffold (React + Vite + Mantine)

The skill copies this scaffold, builds the pages from the approved design, bakes the configuration,
verifies one single-file build per environment, and hands `dist/index.html` (the home environment) and
`dist/index.<environment>.html` (every other environment) over for upload.

## Wired to the Pivotly runtime contract (do not remove)
- `src/pivotly/config.js` — the baked values, from the environment's env file (`scripts/envs.mjs`, D-114):
  `VITE_PIVOTLY_API_BASE` (no version), `VITE_PIVOTLY_APP_SLUG`,
  optional `VITE_PIVOTLY_DATA_TENANT_ID`, the one tenant a build serves, baked only when `surface.json` lists
  `multi_tenant_domains`: sent as `parameters.tenant_id` on Core Data calls to those domains, and as `X-Tenant-Id`
  only on process-engine resolves and actions on those domains, on report runs, their status reads and PDF
  downloads, and on a `withTenant` permission check (`tenantHeaders()`). The retired
  `VITE_PIVOTLY_TENANT_ID` fails the build. Nothing is read from the URL, storage, the referrer or the injected config.
- `src/pivotly/bridge.js` — the only module that holds the token: `PIVOTLY_APP_READY` →
  `PIVOTLY_APP_CONFIG {authToken}`, refresh via `PIVOTLY_REFRESH_AUTH_TOKEN` → `PIVOTLY_AUTH_TOKEN_UPDATED {token}`;
  sender check (`event.source === window.parent` and the Portal origin); 15 s handshake and refresh timeouts (a late answer is still accepted); 30 s for a record read or save, a permission check and `/v3/me` (`timeLimit()`); one shared refresh;
  retry once; `USER_NOT_IN_IAM` never refreshed; `X-App-Slug` on every request, `X-Tenant-Id` only where a helper
  passes it.
  Status: `connecting` · `connected` · `offline` · `no-shell` · `dev`. Exports `request` / `get` / `post` / `put` /
  `patch` / `del` and the raw `fetchRaw` escape hatch.
- `src/pivotly/api/*` — one module per capability, each helper a standalone named export over the bridge:
  `records` (core-data read/write), `transactions`, `attachments`, `scripts`, `workflows`, `prompts`,
  `processEngine`, `permissions`, `views`, `picklists`, `reports` (run, follow, download the PDF), `resolve`
  (app / page), `me`, `variables` (Pivotly environment variables), `roles` (the members of the user group that holds one of the app's roles, when the design gate chose reading them in the app); `poll` for start-then-poll. `components/ReportView.jsx` shows a report's HTML preview in
  a sandboxed frame and downloads its PDF.
  `package.json` declares `"sideEffects": false`, so only the helpers the app imports end up in the build.
- `src/pivotly/storage.js` — browser storage with keys prefixed `pivotly.app.<app_slug>.` (the frame shares the
  Portal's storage; never `clear()`).
- `PivotlyProvider` resolves the app (visible pages, claims, data access) and exposes the connection status;
  `App.jsx` holds the connection and resolve states, the visible pages and in-memory navigation, and renders
  the layout, `shell/Shell.jsx`, around the current page: as shipped a Mantine `AppShell` set through
  `pivotly/shell.json` (`header` or `sidebar` layout, an embedded logo, menu icons from `pivotly/icons.jsx`),
  whose menu opens from a button on a phone; a layout written for the app keeps the same contract (the
  comment in `App.jsx`). Data the layout shows is declared in `surface.json` `shell.reads` and read through
  `pivotly/shellData.js` (`useShellDomainList`, `useShellView`); `pages/GenericPage.jsx` is the default page,
  with its typed fields and search field from `src/pivotly/pageFields.json` (keyed by `page_slug`; live and
  preview alike), and a page written under `pages/` renders only once it is registered in `pages/index.js` by
  its `page_slug`, as a literal key. Every page gets `navigate(page_slug, params)` and `back()`; a page with
  `show_in_menu: false` is a detail page, opened only that way (`components/PageNotice.jsx`: "You don't have
  access to this page", "Choose a record first");
  `components/ConfirmDialog.jsx` replaces the blocked `window.confirm`.
- `pivotly/access.js` and `components/GatedButton.jsx` — permission gating (D-100): opening a form (its page's
  visibility, or a gated form's `route` action) and saving or deleting (the record action and the domain's data
  access) are checked apart, when the page loads; a control the user may not use is disabled with "You don't
  have permission to perform this action.", the same message a write refused by data access or row rules shows.
- `pivotly/palette.js` — Pivotly's palette (`PIVOTLY_TOKENS`, generate mode's theme through `pivotly/theme.js`)
  and `appCssVariables`, which `main.jsx` passes to `MantineProvider`: the darker text shades the `lightText` token
  names, in the light scheme only (F35, D-102). Shipped as is, so an app keeping an older `theme.js` still builds.
- `components/ButtonIcon.jsx` — icons on buttons (F35, D-102): `buttonIcon(action)` gives a button's leading
  icon when `pivotly/design.json` has `"buttonIcons": true` (generate mode), else nothing; the stock components
  use it, and so does page code in generate mode.
- `components/TypedInput.jsx` — the input for one field by its kind (date, time, date-time, integer, decimal,
  currency, percentage, yes/no, tags, JSON, text), from its `type`, its `input` (a typed value stored as text) or
  its `format`; the stock form uses it, and page code uses it for every typed field, styled to match the design
  (D-74). `pivotly/format.js` shows the same kinds in tables.
- `pivotly/lazyOptions.js` and `components/LazySelect.jsx` — selects over a domain or a data view load page by
  page, searched on the server; static lists load whole (`pivotly/options.js`).
- `styles/fonts.css` — the design's font from npm (`@import '@fontsource/<font>/latin-<weight>.css'` lines).
- `styles/app.css` — the global stylesheet (`@font-face`, Mantine CSS variables per colour scheme, `body`);
  a page's or the layout's own look is a CSS module beside its file. `pivotly/design.json` holds the colour
  scheme, `buttonIcons` (true in generate mode) and, in handoff mode, the design's values `verify` compares the rendered app with.

## Build & verify
Every value the build takes from the environment lives in one env file per environment in this folder (D-114,
D-115): `.env.<environment>` for each environment LLD-2 records, named as `pivotly_server_info` lists them in
`environment_urls` or as the user added them (`.env.development` and `.env.production` when the server lists
none). `src/pivotly/environments.json` names the home environment, the one the app is built and tested in
(`{ "home": "<name>" }`; `development` without the file). There is no shared `.env` and no `.local` file. Each
file holds the same keys, as `KEY=value`:

```bash
VITE_PIVOTLY_API_BASE=https://<host>/<prefix>/api   # that environment's API base, without the version
VITE_PIVOTLY_APP_SLUG=<app_slug>                    # the same in every file
VITE_PIVOTLY_DATA_TENANT_ID=                        # that environment's tenant UUID, only for a multi-tenant domain
VITE_APP_<NAME>=                                    # the app's own values that differ per environment
```

A file holds only `VITE_` keys and never a secret: its values are compiled into an `index.html` anyone who opens
the app can read. An absolute URL or a UUID the app needs is read from `import.meta.env`, never written in `src/`.

```bash
npm ci
VERIFY_REQUIRE_BROWSER=1 npm run verify
```
`npm ci` installs exactly the versions in `package-lock.json`, which ships with the scaffold and travels in the
app kit (D-103). Run `npm install` only after adding or removing a dependency (or merging a source's
`package.json`), and keep the lockfile it writes; never delete the lockfile to get past an install error.
`package.json` pins Node 26, the latest LTS (`engines`); another Node major only warns.

`npm run build` (`scripts/build.mjs`) builds every complete environment: `dist/index.html` for the home one and
`dist/index.<environment>.html` for every other one. An environment whose file lacks its API base, its slug or
(for a multi-tenant domain) its tenant is not built and is named; the home one must be complete. The build
refuses a base that is not absolute, ends in `/v<N>` or names localhost; a slug longer than 100 characters; a
tenant that is not a UUID, or one set while `src/pivotly/surface.json` lists no multi-tenant domain; the
retired `VITE_PIVOTLY_TENANT_ID`; a non-`VITE_` or secret-looking key; env files with different keys or slugs;
and a `VITE_` value set in the shell. `npm run verify` builds, then runs `scripts/verify.mjs` on every built file
(static checks on each, and on `src/`), then a browser render walk on `dist/index.html` when a browser is
available (`VERIFY_REQUIRE_BROWSER=1` makes the walk mandatory).

Upload every built file into the app's version folder, under the same name, and point the app's
`runtime_package.path` at that folder's id (`package_type: "react_vite"`, `entry_file: "index.html"`).

## Preview while authoring
```bash
npm run dev            # dev mode: real layout, SAMPLE data from src/pivotly/preview.js, no API calls
```
Every built file also previews outside Pivotly (no injected runtime config → sample data).
It shows live data only when the Portal opens the published app.
