// Process engine (native-apps reference §10.16 resolve, §10.17 action).
// X-App-Slug also sets the context of the action's own claims on §10.17.
import { get, post, seg, isPreview } from '../bridge';

/** GET /v3/process-engine/{domain}/resolve/{recordId}?stage_attribute&debug&resolve_labels. Claims: simulator.resolve or simulator.view. */
export async function resolveProcessSpec(domain, recordId, { stageAttribute, debug, resolveLabels } = {}) {
  if (isPreview()) return { actions: [], stage: null };
  const query = {};
  if (stageAttribute) query.stage_attribute = stageAttribute;
  if (debug) query.debug = 'true';
  if (resolveLabels) query.resolve_labels = 'true';
  const body = await get(`/v3/process-engine/${seg(domain)}/resolve/${seg(recordId)}`, query);
  return body?.data ?? null;
}

/**
 * POST /v3/process-engine/{domain}/action/{recordId}, body { action_slug!, caller_state?, override_notes?,
 * context?, dry_run?, version_token? }. Claims: action.run or simulator.run. Updates the record unless
 * dryRun is true. Never retried automatically.
 */
export async function runProcessAction(domain, recordId, { actionSlug, callerState, overrideNotes, context, dryRun, versionToken }) {
  if (isPreview()) return { preview: true, action_slug: actionSlug };
  const body = { action_slug: actionSlug };
  if (callerState) body.caller_state = callerState;
  if (overrideNotes) body.override_notes = overrideNotes;
  if (context) body.context = context;
  if (dryRun != null) body.dry_run = dryRun;
  if (versionToken) body.version_token = versionToken;
  const res = await post(`/v3/process-engine/${seg(domain)}/action/${seg(recordId)}`, body);
  return res?.data ?? null;
}
