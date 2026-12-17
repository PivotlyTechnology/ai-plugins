// Published scripts (native-apps reference §10.14 run, §10.15 status, §10.16 long-poll; job handles §7).
// Permission: none for the caller at the run; the run's identity (the service account runAsVariable names, else the
// user: an app's script has no default Run As account) must view and execute the script, decided with no app (§10.14,
// §3.3, F40). With runAsVariable the user needs a live delegation to the account (§3.4, F7, D-348).
// Reading a run needs script_job.view (§10.15, §10.16).
// Two job shapes: the run's data.row and the /wait answer are the full job record (camel case: id, status,
// result, resultData, …); GET /v3/python-jobs/{id} answers a summary (snake case: job_id, status, result,
// result_data, error?, …). The preview samples below follow the same shapes.
import { post, get, seg, isPreview, PivotlyError } from '../bridge';
import { PREVIEW } from '../preview';
import { pollUntil } from './poll';
import { getRunAsId } from './variables';

// Preview samples in the live shapes: the full job record (§10.14 data.row, §10.16) and the summary (§10.15).
const previewRecord = (id, printed = null) => ({ id, status: 'complete', result: 'success', message: null, resultData: { output: JSON.stringify(printed) } });
const previewSummary = (id) => ({ job_id: id, status: 'complete', result: 'success', result_data: { output: 'null' }, message: null });

/**
 * POST /v3/python-jobs/run/{script_slug}. paramInputs: [{ name, value, data_type, description? }].
 * mode: 'queue' (default; waits up to ~30 s) | 'queue_nowait' | 'immediate'. Never retried automatically.
 * runAsVariable: only for a script the design runs as a service account (F7, D-348): the slug of the Pivotly variable
 * (<app_slug>-run-as-<name>) holding the account's id. Unreadable: the run fails, never falls back to the user.
 * Returns { completed, jobId, job, skipped, raw }:
 *   completed → job holds the finished job record (data.row);
 *   not completed → jobId to follow (data.save.jobId, or data.jobId for queue_nowait);
 *   skipped → the queue skipped it (data.save.kind / data.kind is 'skipped').
 * job is the full job record (camel case: resultData). When execution limits refuse the run, the call throws a
 * PivotlyError with status 409 and code 'MAX_QUEUED_EXCEEDED' (from details.reasonCode; details.jobId is the
 * skipped job record).
 */
export async function runScript(scriptSlug, { paramInputs, mode, runAsVariable } = {}) {
  if (isPreview()) return { completed: true, jobId: 'preview-job', job: previewRecord('preview-job', PREVIEW.scripts?.[scriptSlug]), skipped: false, raw: null };
  const body = {};
  if (paramInputs) body.param_inputs = paramInputs;
  if (mode) body.mode = mode;
  if (runAsVariable !== undefined) body.run_as_id = await getRunAsId(runAsVariable);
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

/**
 * What a finished script printed, parsed: the script prints its result once, as JSON, and Pivotly returns it as raw
 * text (F7, D-356). job is runScript's job or what followScriptJob returns. Throws when the script failed (the call
 * itself still answers 200) or printed anything else.
 */
export function scriptOutput(job) {
  if (job?.result !== 'success') throw new PivotlyError('The script did not finish successfully', { kind: 'script' });
  try {
    return JSON.parse((job.resultData ?? job.result_data)?.output);
  } catch {
    throw new PivotlyError('The script did not print its result as JSON', { kind: 'script' });
  }
}

/** GET /v3/python-jobs/{job_id} → data { job_id, status, result, result_data, message, error?, … } (§10.15). */
export async function getScriptJob(jobId) {
  if (isPreview()) return previewSummary(jobId);
  const body = await get(`/v3/python-jobs/${seg(jobId)}`);
  return body?.data ?? null;
}

/**
 * GET /v3/python-jobs/{job_id}/wait?timeout= (1000–300000 ms; 30000 when absent) → the full job record (camel
 * case, §10.16). It answers HTTP 500 both for a job that finished with result `error` ("Job <id> failed: …")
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
