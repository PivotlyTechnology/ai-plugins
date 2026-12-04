// Saved prompts (native-apps reference §10.1 invoke, §10.2 run status). Claim: prompt.execute, in the request's
// context. No run_as_id is sent and a prompt has no default Run As account, so the run runs as the user, who must
// also view and execute the prompt when it is queued, decided with no app, where an access grant on any of
// their roles counts (§10.1, §3.3, §14.1, F40).
// Each accepted invoke is a new AI model call (with its cost); it is never retried automatically.
// Run replies are raw objects, not the standard envelope (§10.1, §10.2); a request refused before the run is queued
// (for example a 400 for a missing variable) is a standard error envelope.
import { post, get, seg, isPreview } from '../bridge';
import { pollUntil } from './poll';

// Sample run result object for preview mode (the shape of the §10.1 200 body and of §10.2 `response`).
const previewRunResult = () => ({
  status: 'complete',
  promptId: 'preview-prompt',
  promptVersion: 1,
  output: 'Preview output',
  usage: { provider: 'preview', model: 'preview', tokensInput: 0, tokensOutput: 0, tokensTotal: 0, estimatedCost: 0, latencyMs: 0 },
  validation: { outputContractResult: 'skipped', warnings: [] },
});

/**
 * POST /v3/prompts/{slug}/invoke?wait&timeoutMs, body { variables?, fileVariables? }.
 * Waits by default (45 s). Returns the raw reply:
 *   HTTP 200, finished: the run result object { status: 'complete', jobId, promptId, promptVersion, output,
 *     usage, validation: { outputContractResult, warnings } }. It has no `result`: read `output`.
 *   HTTP 202, still running: { status: 'processing', job_id, poll_url }; follow it with followPromptRun(job_id).
 * A run that finished with an error throws a PivotlyError with status 400 / 422 / 502 whose body is the run
 * result object with status 'error' (output null unless a strict output contract failed), or, on a 502 for a
 * run that ended without a result, { status: 'error', job_id, message }.
 */
export async function invokePrompt(slug, { variables, fileVariables, wait, timeoutMs } = {}) {
  if (isPreview()) {
    return { ...previewRunResult(), jobId: 'preview-job' };
  }
  const query = {};
  if (wait === false) query.wait = 'false';
  if (timeoutMs != null) query.timeoutMs = timeoutMs;
  const body = {};
  if (variables) body.variables = variables;
  if (fileVariables) body.fileVariables = fileVariables;
  return post(`/v3/prompts/${seg(slug)}/invoke`, body, { query });
}

/**
 * GET /v3/prompts/runs/{jobId} → a raw reply, HTTP 200 whether the run succeeded or failed:
 *   unfinished: { status: 'processing', job_id, queued_at, started_at, cancel_requested? };
 *   finished: { status: 'complete', result ('success' | 'warning' | 'error' | 'canceled'), job_id, started_at,
 *     ended_at, message?, response }. The output is response.output; response is null for a run that ended
 *     without an answer (§10.2).
 */
export async function getPromptRun(jobId) {
  if (isPreview()) {
    return { status: 'complete', result: 'success', job_id: jobId, started_at: null, ended_at: null, response: previewRunResult() };
  }
  return get(`/v3/prompts/runs/${seg(jobId)}`);
}

/** Read the run until it finished; resolves with the finished reply: check `result`, then `response?.output`. */
export function followPromptRun(jobId, opts) {
  return pollUntil(() => getPromptRun(jobId), (r) => r?.status === 'complete', opts);
}
