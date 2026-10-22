// Published scripts (native-apps reference §10.9 run, §10.10 status, §10.11 long-poll).
// Claims: script-job.run / script-job.view.
import { post, get, seg, isPreview } from '../bridge';
import { pollUntil } from './poll';

/**
 * POST /v3/python-jobs/run/{script_slug}. paramInputs: [{ name, value, data_type, description? }].
 * mode: 'queue' (default; waits up to ~30 s) | 'queue_nowait' | 'immediate'. Never retried automatically.
 * Returns { completed, jobId, job, skipped, raw }:
 *   completed → job holds the finished job record (data.row);
 *   not completed → jobId to follow (data.save.jobId, or data.jobId for queue_nowait);
 *   skipped → the queue skipped it (data.save.kind / data.kind is 'skipped').
 */
export async function runScript(scriptSlug, { paramInputs, mode } = {}) {
  if (isPreview()) return { completed: true, jobId: 'preview-job', job: { status: 'complete', result: 'success', result_data: null }, skipped: false, raw: null };
  const body = {};
  if (paramInputs) body.param_inputs = paramInputs;
  if (mode) body.mode = mode;
  const res = await post(`/v3/python-jobs/run/${seg(scriptSlug)}`, body);
  const d = res?.data || {};
  const save = d.save || (d.kind ? d : null);
  return {
    completed: d.completed === true,
    jobId: d.row?.id ?? save?.jobId ?? null,
    job: d.row ?? null,
    skipped: save?.kind === 'skipped',
    raw: res,
  };
}

/** GET /v3/python-jobs/{job_id} → data { status, result, result_data, … }. */
export async function getScriptJob(jobId) {
  if (isPreview()) return { id: jobId, status: 'complete', result: 'success', result_data: null };
  const body = await get(`/v3/python-jobs/${seg(jobId)}`);
  return body?.data ?? null;
}

/** GET /v3/python-jobs/{job_id}/wait?timeout= (1000–300000 ms; 120000 when absent). */
export async function waitScriptJob(jobId, { timeout } = {}) {
  if (isPreview()) return getScriptJob(jobId);
  const body = await get(`/v3/python-jobs/${seg(jobId)}/wait`, timeout ? { timeout } : undefined);
  return body?.data ?? null;
}

/** Follow a job until status is complete; the outcome is in result / result_data. */
export function followScriptJob(jobId, opts) {
  return pollUntil(() => getScriptJob(jobId), (j) => j?.status === 'complete', opts);
}
