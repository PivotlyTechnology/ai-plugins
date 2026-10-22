// Permission check for the signed-in user (native-apps reference §10.15). No claim needed.
// The check runs in the context set by X-App-Slug (and X-Tenant-Id when baked).
import { get, seg, isPreview } from '../bridge';

/** GET /v3/me/permissions/{code}?resourceId&requiredLevel → true | false (data.isAuthorized). */
export async function checkMyPermission(code, { resourceId, requiredLevel } = {}) {
  if (isPreview()) return true;
  const query = resourceId ? { resourceId, requiredLevel } : undefined;
  const body = await get(`/v3/me/permissions/${seg(code)}`, query);
  return body?.data?.isAuthorized === true;
}
