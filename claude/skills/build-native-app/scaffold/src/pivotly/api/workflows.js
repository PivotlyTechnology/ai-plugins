// Published workflows (native-apps reference §10.14 run, §10.15 execution).
// Permission: the caller must view the workflow (workflow.view or an access grant, request context); the run's
// identity (no run_as_id is sent: the workflow's default Run As account, else the user) must view and execute
// its publication, decided with no app (§10.14, §3.3, §14.1, F40). A page never runs a schedule-only workflow: its
// call starts no run (§10.14, F7). Reading a run: workflow_execution.view (§10.15).
import { post, get, seg, isPreview } from '../bridge';
import { pollUntil } from './poll';

/**
 * POST /v3/workflows/{slug}/run?wait&timeoutMs&version, body { max_steps? }. Waits by default
 * (timeoutMs default 60000, max 180000). Never retried automatically.
 * Every success is HTTP 200 and returns the envelope's data in one of four shapes:
 *  - unfinished (not waiting, or the wait timed out): { execution_id, status: 'running' }, the only one to
 *    follow, with followWorkflowExecution(slug, execution_id);
 *  - finished: { execution_id, status: 'complete', result, message }; a failed run is not thrown: only
 *    result (anything but 'success') shows it;
 *  - finished with result 'success' and a response set by the workflow ({ statusCode?, headers?, body? },
 *    native-apps reference §10.14): that response object, as set, with no execution_id; its statusCode,
 *    else 200, becomes the envelope status while error stays false;
 *  - schedule-only workflow, armed and not run: { workflow_slug, scheduled: true, published_version,
 *    schedule_sync }, with no execution (schedule_sync.skipped lists the triggers that were not armed);
 *    unexpected, since a page never runs a schedule-only workflow (F7): no run started.
 */
export async function runWorkflow(slug, { wait, timeoutMs, version, maxSteps } = {}) {
  if (isPreview()) return { execution_id: 'preview-execution', status: 'complete', result: 'success' };
  const query = {};
  if (wait === false) query.wait = 'false';
  if (timeoutMs != null) query.timeoutMs = timeoutMs;
  if (version != null) query.version = version;
  const body = maxSteps ? { max_steps: maxSteps } : {};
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
