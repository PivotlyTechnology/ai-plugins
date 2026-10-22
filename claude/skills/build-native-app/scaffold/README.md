# Pivotly native-app scaffold (React + Vite + Mantine)

The skill copies this scaffold, builds the pages from the approved design, bakes the configuration,
verifies the single-file build, and hands `dist/index.html` over for upload.

## Wired to the Pivotly runtime contract (do not remove)
- `src/pivotly/config.js` — the baked values: `VITE_PIVOTLY_API_BASE` (no version), `VITE_PIVOTLY_APP_SLUG`,
  optional `VITE_PIVOTLY_TENANT_ID` (sent as `X-Tenant-Id` on every call) and `VITE_PIVOTLY_DATA_TENANT_ID` (sent
  only as `parameters.tenant_id` on Core Data calls to the domains in `surface.json` `multi_tenant_domains`; unset,
  those calls use `VITE_PIVOTLY_TENANT_ID`). Nothing is read from the URL, storage, the referrer or the injected config.
- `src/pivotly/bridge.js` — the only module that holds the token: `PIVOTLY_APP_READY` →
  `PIVOTLY_APP_CONFIG {authToken}`, refresh via `PIVOTLY_REFRESH_AUTH_TOKEN` → `PIVOTLY_AUTH_TOKEN_UPDATED {token}`;
  sender check (`event.source === window.parent` and the Portal origin); 15 s handshake and refresh timeouts (a late answer is still accepted); one shared refresh;
  retry once; `USER_NOT_IN_IAM` never refreshed; `X-App-Slug` on every request, `X-Tenant-Id` only when baked.
  Status: `connecting` · `connected` · `offline` · `no-shell` · `dev`. Exports `request` / `get` / `post` / `put` /
  `patch` / `del` and the raw `fetchRaw` escape hatch.
- `src/pivotly/api/*` — one module per capability, each helper a standalone named export over the bridge:
  `records` (core-data read/write), `transactions`, `attachments`, `scripts`, `workflows`, `prompts`,
  `processEngine`, `permissions`, `views`, `picklists`, `resolve` (app / page), `me`; `poll` for start-then-poll.
  `package.json` declares `"sideEffects": false`, so only the helpers the app imports end up in the build.
- `src/pivotly/storage.js` — browser storage with keys prefixed `pivotly.app.<app_slug>.` (the frame shares the
  Portal's storage; never `clear()`).
- `PivotlyProvider` resolves the app (visible pages, claims, data access) and exposes the connection status;
  `App.jsx` is a Mantine `AppShell` with in-memory navigation; `pages/GenericPage.jsx` is the default page,
  with its typed fields and search field from `src/pivotly/pageFields.json` (keyed by `page_slug`; live and
  preview alike), and a page written under `pages/` renders only once it is registered in `pages/index.js` by
  its `page_slug`, as a literal key;
  `components/ConfirmDialog.jsx` replaces the blocked `window.confirm`.

## Build & verify
```bash
npm install
VITE_PIVOTLY_API_BASE="https://<host>/<prefix>/api" VITE_PIVOTLY_APP_SLUG="<app_slug>" npm run verify
```
`vite build` refuses to run without a valid base (absolute, no `/v<N>` at the end, not localhost) and slug
(at most 100 characters), with a tenant or data tenant that is not a UUID, with both set to different UUIDs
(one build serves one tenant), or with `multi_tenant_domains` listed in `src/pivotly/surface.json` and no
tenant baked. `npm run verify` builds the single
self-contained `dist/index.html` and runs `scripts/verify.mjs` (static checks on the file and on `src/`, then a
browser render walk when a browser is available; `VERIFY_REQUIRE_BROWSER=1` makes the walk mandatory).

Upload **only** `dist/index.html` into the app's version folder, and point the app's `runtime_package.path`
at that folder's id (`package_type: "react_vite"`, `entry_file: "index.html"`).

## Preview while authoring
```bash
npm run dev            # dev mode: real layout, SAMPLE data from src/pivotly/preview.js, no API calls
```
The built `dist/index.html` also previews outside Pivotly (no injected runtime config → sample data).
It shows live data only when the Portal opens the published app.
