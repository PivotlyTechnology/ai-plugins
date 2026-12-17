// Published workflows (native-apps reference §10.17 run, §10.18 execution).
// Permission: the caller must view the workflow (an access grant, or workflow.view on the services role, D-303); the run's
// identity (the service account runAsVariable names, else the user: an app's workflow has no default Run As account)
// must view and execute its publication, decided with no app (§10.17, §3.3, F40). With runAsVariable the user needs a
// live delegation to the account (§3.4, F7, D-348). A page never runs a schedule-only workflow: its
// call starts no run (§10.17, F7). Reading a run: workflow_execution.view (§10.18).
import { post, get, seg, isPreview, PivotlyError } from '../bridge';
import { pollUntil } from './poll';
import { getRunAsId } from './variables';

// The server reads these body keys itself (§10.17); a data of only option names is a misplaced options object.
const RESERVED = ['_meta', 'max_steps', 'run_as_id'];
const OPTION_NAMES = ['wait', 'timeoutMs', 'version', 'maxSteps', 'runAsVariable'];

/**
 * POST /v3/workflows/{slug}/run?wait&timeoutMs&version, body { ...data, max_steps?, run_as_id? }. data is the run's trigger
 * data (§10.17): an object without _meta, max_steps or run_as_id, and not made only of option names. Waits by default
 * (timeoutMs default 60000, max 180000). Never retried automatically.
 * runAsVariable: only for a workflow the design runs as a service account (F7, D-348): the slug of the Pivotly variable
 * (<app_slug>-run-as-<name>) holding the account's id. Unreadable: the run fails, never falls back to the user.
 * Every success is HTTP 200 and returns the envelope's data in one of four shapes:
 *  - unfinished (not waiting, or the wait timed out): { execution_id, status: 'running' }, the only one to
 *    follow, with followWorkflowExecution(slug, execution_id);
 *  - finished: { execution_id, status: 'complete', result, message }; a failed run is not thrown: only
 *    result (anything but 'success') shows it;
 *  - finished with result 'success' and a response the workflow saved: that response object, unchanged
 *    (its shape is the workflow's, native-apps reference §10.17), with no execution_id; its statusCode,
 *    when it has one, else 200, becomes the envelope status while error stays false;
 *  - schedule-only workflow, armed and not run: { workflow_slug, scheduled: true, published_version,
 *    schedule_sync }, with no execution (schedule_sync's fields are not documented);
 *    unexpected, since a page never runs a schedule-only workflow (F7): no run started.
 */
export async function runWorkflow(slug, data = {}, { wait, timeoutMs, version, maxSteps, runAsVariable } = {}) {
  if (data == null || typeof data !== 'object' || Array.isArray(data)) {
    throw new PivotlyError('runWorkflow data must be an object of trigger data (§10.17)', { kind: 'config' });
  }
  const reserved = RESERVED.filter((k) => k in data);
  if (reserved.length) {
    throw new PivotlyError(`runWorkflow data may not hold ${reserved.join(', ')} (§10.17)`, { kind: 'config' });
  }
  const keys = Object.keys(data);
  if (keys.length && keys.every((k) => OPTION_NAMES.includes(k))) {
    throw new PivotlyError('runWorkflow options go in the third argument', { kind: 'config' });
  }
  if (isPreview()) return { execution_id: 'preview-execution', status: 'complete', result: 'success' };
  const query = {};
  if (wait === false) query.wait = 'false';
  if (timeoutMs != null) query.timeoutMs = timeoutMs;
  if (version != null) query.version = version;
  const body = maxSteps ? { ...data, max_steps: maxSteps } : { ...data };
  if (runAsVariable !== undefined) body.run_as_id = await getRunAsId(runAsVariable);
  const res = await post(`/v3/workflows/${seg(slug)}/run`, body, { query });
  return res?.data ?? null;
}

/** GET /v3/workflows/{slug}/executions/{id} → data { status, result, … }. */
export async function getWorkflowExecution(slug, id) {
  if (isPreview()) return { id, status: 'complete', result: 'success' };
  const body = await get(`/v3/workflows/${seg(slug)}/executions/${seg(id)}`);
  return body?.data ?? null;
}

/** Follow an execution until status is complete. */
export function followWorkflowExecution(slug, id, opts) {
  return pollUntil(() => getWorkflowExecution(slug, id), (x) => x?.status === 'complete', opts);
}
