// Members of the user group that holds one of this app's roles (user-groups reference §10.1 user groups,
// §10.13 a user group's members; D-241). Used only when the design gate chose reading them in the app: its services
// role (F40, D-303) then holds group.list and user_group.list, which let every holder list every user group and its members, emails
// included, inside or outside the app (recorded in the Technical Design's Exceptions). Every code a page lists is
// declared in surface.json as a page read { "kind": "user_group", "code" } (verify). Only memberships valid now are
// listed, one row per user; a member is listed even if the user group no longer holds the role. Codes are named
// <app_slug>-<role_code>; an unknown one throws. The bridge sends no X-Tenant-Id here: the services
// role counts without one.
import { get, seg, isPreview } from '../bridge';
import { PREVIEW } from '../preview';

const PAGE_SIZE = 100;
// shortcut: stops at 2,000 memberships; a larger user group needs a design change.
const MAX_PAGES = 20;

/** The id of the user group with that code (user-groups reference §10.1 lists only live ones); none, or more than one, is an error. */
async function userGroupId(code) {
  const body = await get('/v3/iam/groups', {
    pageSize: 100,
    filterModel: [{ field: 'code', operator: 'equals', value: code }],
  });
  // Checked again here: a filterModel the server cannot read is dropped without an error, which widens the list.
  const rows = (body?.data ?? []).filter((r) => r.code === code);
  // A code is unique only within a tenant: two user groups with no tenant can share it.
  if (rows.length > 1) throw new Error(`More than one user group has the code ${code}.`);
  // An unknown or renamed code is a setup error, shown as one, never an empty picker (D-241).
  if (!rows.length) throw new Error(`No user group has the code ${code}.`);
  return rows[0].id;
}

/** Valid now: validFrom ≤ now < validTo, an empty value no limit (user-groups reference §10.13 lists expired memberships too). */
function validNow(r, now) {
  return (!r.validFrom || Date.parse(r.validFrom) <= now) && (!r.validTo || now < Date.parse(r.validTo));
}

/**
 * GET /v3/iam/groups, then every page of GET /v3/iam/groups/{groupId}/users sorted on id → [{ userId,
 * displayName, email, username, validFrom, validTo }], one per user, valid now. An unknown code throws.
 * Throws the PivotlyError on 403 (the services role lacks group.list or user_group.list) and any other failure.
 */
export async function listUserGroupMembers(code) {
  if (isPreview()) return PREVIEW.userGroupMembers?.[code] ?? [];
  const id = await userGroupId(code);
  const now = Date.now();
  const byUser = new Map();
  for (let page = 0; page < MAX_PAGES; page++) {
    const body = await get(`/v3/iam/groups/${seg(id)}/users`, { page, pageSize: PAGE_SIZE, sortModel: [{ field: 'id', sort: 'asc' }] });
    const rows = body?.data ?? [];
    for (const r of rows) {
      if (r.groupId === id && validNow(r, now) && !byUser.has(r.userId)) {
        byUser.set(r.userId, { userId: r.userId, displayName: r.userDisplayName, email: r.userEmail, username: r.userUsername, validFrom: r.validFrom, validTo: r.validTo });
      }
    }
    if (rows.length < PAGE_SIZE || (page + 1) * PAGE_SIZE >= (body?.pagination?.total_records ?? Infinity)) return [...byUser.values()];
  }
  throw new Error(`The user group ${code} has more than ${MAX_PAGES * PAGE_SIZE} memberships.`);
}
