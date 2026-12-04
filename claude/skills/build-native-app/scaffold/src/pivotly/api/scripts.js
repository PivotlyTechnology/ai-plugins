// Published scripts (native-apps reference §10.11 run, §10.12 status, §10.13 long-poll; job handles §7.5).
// Permission: none for the caller at the run; the run's identity (no run_as_id is sent: the script's default
// Run As account, else the user) must view and execute the script, decided with no app (§10.11, §3.3, §14.1, F40).
// Reading a run needs script_job.view (§10.12, §10.13).
// Two job shapes: the run's data.row and the /wait answer are the full job record (camel case: id, status,
// result, resultData, …); GET /v3/python-jobs/{id} answers a summary (snake case: job_id, status, result,
// result_data, error?, …). The preview samples below follow the same shapes.
import { post, get, seg, isPreview } from '../bridge';
import { pollUntil } from './poll';

// Preview samples in the live shapes: the full job record (§10.11 data.row, §10.13) and the summary (§10.12).
const previewRecord = (id) => ({ id, status: 'complete', result: 'success', message: null, resultData: { status_code: 0, result_code: 0, result_data: null } });
const previewSummary = (id) => ({ job_id: id, status: 'complete', result: 'success', result_data: { status_code: 0, result_code: 0, result_data: null }, message: null });

/**
 * POST /v3/python-jobs/run/{script_slug}. paramInputs: [{ name, value, data_type, description? }].
 * mode: 'queue' (default; waits up to ~30 s) | 'queue_nowait' | 'immediate'. Never retried automatically.
 * Returns { completed, jobId, job, skipped, raw }:
 *   completed → job holds the finished job record (data.row);
 *   not completed → jobId to follow (data.save.jobId, or data.jobId for queue_nowait);
 *   skipped → the queue skipped it (data.save.kind / data.kind is 'skipped').
 * job is the full job record (camel case: resultData). When execution limits refuse the run, the call throws a
 * PivotlyError with status 409 and code 'MAX_QUEUED_EXCEEDED' (from details.reasonCode; details.jobId is the
 * skipped job record).
 */
export async function runScript(scriptSlug, { paramInputs, mode } = {}) {
  if (isPreview()) return { completed: true, jobId: 'preview-job', job: previewRecord('preview-job'), skipped: false, raw: null };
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

/** GET /v3/python-jobs/{job_id} → data { job_id, status, result, result_data, message, error?, … } (§10.12). */
export async function getScriptJob(jobId) {
  if (isPreview()) return previewSummary(jobId);
  const body = await get(`/v3/python-jobs/${seg(jobId)}`);
  return body?.data ?? null;
}

/**
 * GET /v3/python-jobs/{job_id}/wait?timeout= (1000–300000 ms; 30000 when absent) → the full job record (camel
 * case, §10.13). It answers HTTP 500 both for a job that finished with result `error` ("Job <id> failed: …")
 * and for a timeout or an unknown id ("Job <id> did not complete within timeout"): tell them apart by the
 * message, or read the job with getScriptJob.
 */
export async function waitScriptJob(jobId, { timeout } = {}) {
  if (isPreview()) return previewRecord(jobId);
  const body = await get(`/v3/python-jobs/${seg(jobId)}/wait`, timeout ? { timeout } : undefined);
  return body?.data ?? null;
}

/** Follow a job until status is complete; the outcome is in result / result_data. */
export function followScriptJob(jobId, opts) {
  return pollUntil(() => getScriptJob(jobId), (j) => j?.status === 'complete', opts);
}
