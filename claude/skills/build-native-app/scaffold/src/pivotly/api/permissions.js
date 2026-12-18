// Permission check for the signed-in user (native-apps reference §10.20). No claim needed.
// The check runs in the context set by X-App-Slug; withTenant adds the baked tenant (X-Tenant-Id), the context of
// the calls that carry it (report runs and their reads, process-engine calls on a multi-tenant domain), so a
// button for a process-engine action is checked as the call will be (P3). A platform code (report.execute,
// attachment.delete, …) held only on an app's role passes here and is refused by the call: it belongs on the
// app's services role (F40, D-303).
import { get, seg, isPreview, timeLimit, PivotlyError } from '../bridge';
import { tenantHeaders } from '../config';

/**
 * GET /v3/me/permissions/{code}?resourceId&requiredLevel → true | false (data.isAuthorized). resourceId is used
 * only with a `folder.*` code, and then requiredLevel (no_access | read | edit | write | admin) is required:
 * §10.20 answers 400 without it, so a call missing it is refused here before any request.
 */
export async function checkMyPermission(code, { resourceId, requiredLevel, withTenant = false } = {}) {
  if (resourceId && !requiredLevel) {
    throw new PivotlyError('checkMyPermission: requiredLevel is required when resourceId is given', { kind: 'config' });
  }
  if (isPreview()) return true;
  const query = resourceId ? { resourceId, requiredLevel } : undefined;
  const body = await get(`/v3/me/permissions/${seg(code)}`, query, { signal: timeLimit(), headers: withTenant ? tenantHeaders() : undefined });
  return body?.data?.isAuthorized === true;
}
