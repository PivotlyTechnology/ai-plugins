// Process engine (native-apps reference §10.23 resolve, §10.24 action).
// X-App-Slug and X-Tenant-Id set the context of the per-item process decision, of each resolved action's
// `authorized` flag (§10.23) and of the action's own claims (§10.24). On a domain in surface.json
// multi_tenant_domains both the resolve and the action carry the baked tenant as X-Tenant-Id, so `authorized`
// is evaluated in the same context the action is checked in, and the tenant role holds the action's own
// permissions (P3). The caller must be allowed to view the domain's published process and, for an action, to
// execute it: an access grant on the app role (F40, D-303; process.view and process.execute count only from
// platform roles). Without view,
// resolve answers 500 NO_PUBLISHED_PROCESS and the action 500 `No published process found for domain "<domain>".`;
// without execute, the action answers 403 ACCESS_DENIED with meta.reason access_denied.
import { get, post, seg, isPreview, PivotlyError } from '../bridge';
import { tenantHeaders } from '../config';
import surface from '../surface.json';

const MULTI_TENANT_DOMAINS = new Set(surface.multi_tenant_domains || []);
const contextOpts = (domain) => (MULTI_TENANT_DOMAINS.has(domain) ? { headers: tenantHeaders() } : undefined);

// A refused or failed action, made readable (§10.24): a check refusal is HTTP 500 with no error_code and the
// reason in `message` and `meta.reason` (action_no_longer_valid, unauthorized, preconditions_not_met, …); a
// process the caller may view but not execute is 403 ACCESS_DENIED with meta.reason access_denied; a failed
// save is 400 with error_code P0001, message `persist_failed` and the save's own text in `details`. A process
// the caller may not view is 500 with no reason and is left as it is. The PivotlyError keeps status and body;
// `reason` and `detail` are added.
function actionError(error) {
  const body = error?.body;
  if (!(error instanceof PivotlyError) || !body || typeof body !== 'object') return error;
  const reason = typeof body.meta?.reason === 'string' ? body.meta.reason
    : (body.message === 'persist_failed' ? body.message : null);
  if (!reason) return error;
  const detail = typeof body.details === 'string' && body.details ? body.details : null;
  const failed = body.meta?.failed_claim ? ` (claim ${body.meta.failed_claim})` : '';
  const mapped = new PivotlyError(`Action refused: ${reason}${failed}${detail ? ': ' + detail : ''}`, { status: error.status, body, code: error.code || reason, kind: error.kind });
  mapped.reason = reason;
  mapped.detail = detail;
  return mapped;
}

/**
 * GET /v3/process-engine/{domain}/resolve/{recordId}?stage_attribute&debug&resolve_labels. Permission:
 * an access grant on the process, view, on the app role (F40, D-303). Carries the baked tenant on a multi-tenant domain, as the action does.
 */
export async function resolveProcessSpec(domain, recordId, { stageAttribute, debug, resolveLabels } = {}) {
  if (isPreview()) return { actions: [], stage: null };
  const query = {};
  if (stageAttribute) query.stage_attribute = stageAttribute;
  if (debug) query.debug = 'true';
  if (resolveLabels) query.resolve_labels = 'true';
  const body = await get(`/v3/process-engine/${seg(domain)}/resolve/${seg(recordId)}`, query, contextOpts(domain));
  return body?.data ?? null;
}

/**
 * POST /v3/process-engine/{domain}/action/{recordId}, body { action_slug!, caller_state?, override_notes?,
 * context?, dry_run?, version_token? }. Permission: an access grant on the process, view and
 * execute, on the app role (F40, D-303), then the action's own claims. Updates the record unless
 * dryRun is true; data is {} then (re-resolve to read the new state). Never retried automatically. A refusal
 * throws a PivotlyError whose `reason` is the §10.24 reason (and `detail` the save's text for persist_failed).
 */
export async function runProcessAction(domain, recordId, { actionSlug, callerState, overrideNotes, context, dryRun, versionToken }) {
  if (isPreview()) return { preview: true, action_slug: actionSlug };
  const body = { action_slug: actionSlug };
  if (callerState) body.caller_state = callerState;
  if (overrideNotes) body.override_notes = overrideNotes;
  if (context) body.context = context;
  if (dryRun != null) body.dry_run = dryRun;
  if (versionToken) body.version_token = versionToken;
  try {
    const res = await post(`/v3/process-engine/${seg(domain)}/action/${seg(recordId)}`, body, contextOpts(domain));
    return res?.data ?? null;
  } catch (error) {
    throw actionError(error);
  }
}
