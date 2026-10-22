# Baked values (Steps 3, 4, 5 and 7)

The build bakes four values into the bundle; nothing is read at run time from a message, storage or the URL (P1,
P2, P3).

## The values and their sources

| Variable | Value | Source |
|---|---|---|
| `VITE_PIVOTLY_API_BASE` | the absolute API base, without the version | `pivotly_server_info`'s `api_base_url`, trailing `/` stripped; absent → asked once per app at Step 4 (P1, D-05) |
| `VITE_PIVOTLY_APP_SLUG` | the app's slug, sent as `X-App-Slug` on every request | the app manifest (P2, C-16) |
| `VITE_PIVOTLY_TENANT_ID` | the header tenant (optional) | the user's choice, as "The tenants" below says (P3) |
| `VITE_PIVOTLY_DATA_TENANT_ID` | the data tenant (optional) | the user's choice, as "The tenants" below says (P3) |

## Each value's checks, and what a wrong one does

| Variable | Checked (at Step 4 before it is recorded, and by the build and `verify`) | A wrong one |
|---|---|---|
| `VITE_PIVOTLY_API_BASE` | an absolute URL, not ending in `/v<digits>`, not naming `localhost` or `127.0.0.1` (the public address a browser reaches); an answer that fails is pointed out and asked again, never changed silently | the build and `verify` fail when it is unset or ends in a version (P1) |
| `VITE_PIVOTLY_APP_SLUG` | matches `^[a-z][a-z0-9_-]{0,99}$` (P16) | the build refuses it; at run time a slug other than the Portal's `appSlug` is an App configuration error (P2) |
| each tenant | a UUID, used only when non-empty after trimming | set but invalid: the build and `verify` fail; ask the user to correct it or leave it unset (P3) |

The injected `apiBaseUrl` is never used: it is the fixed path `/api/v3`, with no host (§2.2, P1). A recorded value
the build or `verify` refuses is pointed out, asked again and corrected in LLD-2 through an amend (F19) before the
next build, never only in the build (P1, P3).

## The tenants

Default: both unset; one build serves one tenant (P3, D-34). Opening the app never uses a tenant (P3).

- **`VITE_PIVOTLY_TENANT_ID`, the header tenant,** is sent as `X-Tenant-Id` on every request. With `X-App-Slug`, a
  tenant limits role claims to the assignments made for that tenant and this app, plus platform roles (§3.1,
  §3.4), so app roles assigned without a tenant stop counting and an allowed call can become a 403: a role assigned with that tenant and the app slug must exist and be given to the app's users, or allowed calls become 403s (P3, C-17).
- **`VITE_PIVOTLY_DATA_TENANT_ID`, the data tenant,** is sent only as `parameters.tenant_id` on Core Data calls to
  the domains in `surface.json` `multi_tenant_domains`, never as a header; Core Data then counts that tenant's
  roles in addition to the app's (`core-data.md` §3.3). Unset, those calls use the header tenant (P3).
- **Core Data read and write ignore `X-Tenant-Id`** and take the tenant only from `parameters.tenant_id`
  (`core-data.md` §3.2; §10.3, §10.4).
- **`multi_tenant_domains`:** a domain with `multi_tenant: true` or an FK to one is listed in `surface.json`; the
  helpers add `tenant_id`, page code never does; a listed domain with no tenant fails the build and `verify` (F20,
  D-24).

When each is baked, only by the user's choice:

1. **Step 3, a multi-tenant domain,** raised as a `decision` (F7, D-24): the user gives the UUID, then confirms
   its scope: records only (the data tenant), or every call (the header tenant: also `X-Tenant-Id` on every
   request), after the warning: a role assigned with that tenant and the app slug must exist and be given to the app's users, or allowed calls become 403s. Or another domain.
2. **Step 4, while LLD-2's baked values are written,** ask once, "Are this app's roles assigned per tenant?" (a
   Step 4 stop). No → the header tenant stays unset. Yes → the warning (a role assigned with that tenant and the app slug must exist and be given to the app's users, or allowed calls become 403s), then the UUID, recorded as the header tenant, every call. When a data tenant is already
   recorded, it is that UUID (one build serves one tenant): confirm it. A different tenant replaces the data tenant
   too, since a set data tenant is what the helpers send as `tenant_id`, and LLD-2 records both; the build refuses
   two different tenants. Not asked when a Step-3 domain already chose every call: that choice answers it (P3,
   D-34).

Each UUID given is checked as the build checks it and, if it fails, pointed out and asked again before it is
recorded (P3).

**Index.html mode:** nothing is baked and the question is not asked; only a check of what the file sends (F7,
F26). A header tenant the file sends is recorded in the intake record with the warning: a role assigned with that tenant and the app slug must exist and be given to the app's users, or allowed calls become 403s (P3, §6.2).

## How LLD-2 records them

LLD-2's baked values record (P1, P3, D-32):

- each value with its source: `pivotly_server_info` or the user's answer for the base; the manifest for the slug;
  the user's answer for each tenant;
- each tenant's scope (records only, or every call);
- that the warning was given;
- the answer to the per-tenant-roles question.

Steps 5 and 7 bake exactly the values LLD-2 records (P1).
