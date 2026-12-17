// Published reports (native-apps reference §10.21 run, §10.22 run status, §10.9 file download).
// Claims: report.execute (run and status); folder.download plus a read grant on the platform's shared "Report
// Outputs" folder (report.md §10.1) to download a PDF (§10.9; folder access §10.9, §10.20, levels §7). The app
// uses only `html` reports: one published with output `html` for the preview (its htmlContent comes back inline,
// with no downloadUrl) and one with output `pdf` for the download (every run stores a new file in "Report Outputs" and
// returns its downloadUrl). An `interactive` report is never offered as a PDF: that output doesn't use the call's
// filters, parameters or data: it is drawn from the report's current saved definition (§10.21, §14.5; D-101).
// Reports run as the signed-in user, unless the page sends run_as_id (ReportView's runAsVariable, F30, D-248): the report
// then runs as that service account, whose report.execute and data access decide, so everyone who runs it sees what
// it sees (§3.4, §10.21, §6.6). A script source runs as the run's Run As account, else its script's default Run As
// account when it has one, and is refused like a script run when that identity may not view and execute it
// (§10.21, §10.14, F40). A run is recorded only when its identity may view and execute the report itself, decided
// with no app (§10.21, §3.3, F40).
// The run, its status reads and the file download all carry the baked
// tenant as X-Tenant-Id (the run's tenant, P3), while report.execute and folder.download count only from
// platform roles, whatever the tenant: the app's services role holds them (F40, D-303). Defaults
// and macros such as {{today}} and {{userId}} are filled in by the platform; pages send every parameter whose
// default depends on the caller or the time (§10.21, F30). In wait mode a failing
// source can keep its own 4xx status and code, its message starting `Report data source "<key>" failed` (report.md
// §10.1); another failing step answers 500, a failed rendering with a
// message naming the rendering service's status and message; a run started without wait records the run's error, read through
// §10.22 (§10.21, §11).
// A run is a start: never inside useQuery, never repeated automatically.
import { post, get, fetchRaw, seg, isPreview, responseError, PivotlyError } from '../bridge';
import { tenantHeaders } from '../config';
import { pollUntil } from './poll';
import { PREVIEW } from '../preview';

const FINISHED = new Set(['complete', 'failed', 'cancelled']);

// An execution the platform could not record answers with an empty id (§10.21): the run may still proceed,
// but it cannot be polled (§10.22 answers 500 for a non-UUID id). Never poll it.
function notRecorded() {
  return new PivotlyError('The report run could not be recorded: the result cannot be polled', { kind: 'not-recorded' });
}

function previewReport(slug) {
  const sample = PREVIEW.reports?.[slug];
  if (!sample) throw new PivotlyError(`Preview mode: no sample for report "${slug}" in preview.js`, { kind: 'preview' });
  return sample;
}

// A one-page PDF saying it is a preview, so the download path can be tried on sample data.
function previewPdf(title) {
  const text = String(title).replaceAll(/[()\\]/g, ' ').slice(0, 80);
  const stream = `BT /F1 18 Tf 72 720 Td (${text}) Tj 0 -28 Td /F1 12 Tf (Preview - sample data, not from Pivotly.) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}

/**
 * POST /v3/reports/{slug}/execute?wait=true → the run's data: { jobId, slug, outputFormat, sources,
 * warnings?, htmlContent? (html output), fileKey?, downloadUrl? (pdf output) }. body: { parameters, data,
 * filters }. A 400 "Parameter validation failed" carries body.details.parameterErrors[]. A jobId of "" means
 * the execution was not recorded; the result in this answer is still usable, but the run cannot be read back.
 */
export async function runReport(slug, body = {}) {
  if (isPreview()) {
    const sample = previewReport(slug);
    return { jobId: 'preview', slug, outputFormat: sample.pdf ? 'pdf' : 'html', sources: [], htmlContent: sample.htmlContent ?? null, downloadUrl: sample.pdf ? 'preview' : null };
  }
  const res = await post(`/v3/reports/${seg(slug)}/execute`, body, { query: { wait: 'true' }, headers: tenantHeaders() });
  return res?.data ?? {};
}

/**
 * POST …/execute without wait → { executionId, statusUrl } (202); follow it with followReportRun. Throws a
 * PivotlyError of kind 'not-recorded' when executionId is "" (the run cannot be polled).
 */
export async function startReport(slug, body = {}) {
  if (isPreview()) return { executionId: 'preview', statusUrl: null };
  const res = await post(`/v3/reports/${seg(slug)}/execute`, body, { query: { wait: 'false' }, headers: tenantHeaders() });
  const data = res?.data ?? {};
  if (!data.executionId) throw notRecorded();
  return data;
}

/**
 * GET /v3/reports/{slug}/executions/{executionId}/status until `status` is complete, failed or cancelled.
 * A failed run is a 200 with status "failed" and error { phase, code, message }: it is returned, not thrown.
 */
export async function followReportRun(slug, executionId, opts) {
  if (isPreview()) {
    const sample = previewReport(slug);
    return { executionId, slug, status: 'complete', htmlContent: sample.htmlContent ?? null, downloadUrl: sample.pdf ? 'preview' : null, error: null, warnings: [] };
  }
  if (!executionId) throw notRecorded();
  const read = async () => (await get(`/v3/reports/${seg(slug)}/executions/${seg(executionId)}/status`, undefined, { headers: tenantHeaders() }))?.data ?? {};
  return pollUntil(read, (run) => FINISHED.has(run.status), opts);
}

// The file id and folder id in a downloadUrl (<public API base>/v3/files/<id>/download/parent-folder/<id>).
// The request goes to the baked API base, never to the URL's own host (§10.21 returns an
// absolute downloadUrl).
const DOWNLOAD_PATH = /\/v3\/files\/([0-9a-f-]{36})\/download\/parent-folder\/([^/?#]+)/i;

/** GET /v3/files/{fileId}/download/parent-folder/{folderId} for a run's downloadUrl → Blob (§10.9). */
export async function downloadReportFile(downloadUrl, { title = 'Report' } = {}) {
  if (isPreview()) return previewPdf(title);
  const m = DOWNLOAD_PATH.exec(String(downloadUrl || ''));
  if (!m) throw new PivotlyError('The report run returned no file to download', { kind: 'no-file' });
  const res = await fetchRaw(`/v3/files/${seg(m[1])}/download/parent-folder/${seg(m[2])}`, { method: 'GET', headers: { ...tenantHeaders(), Accept: '*/*' } });
  if (!res.ok) throw await responseError(res);
  return res.blob();
}

/**
 * What a failed report call means for the user, from the PivotlyError: 'run-as' (a Run As refusal, §3.4, or the Run As
 * account's per-item refusal, §10.21: the code names it, D-248), 'no-permission' (no report.execute, or
 * no folder.download for the file), 'no-folder-access' (no read grant on "Report Outputs"), 'parameters'
 * (with the parameter errors), 'not-published', 'not-recorded' (the run cannot be polled), or 'failed'
 * (anything else; the message says why).
 */
export function reportProblem(error) {
  const body = error?.body;
  if (error?.kind === 'not-recorded') return { kind: 'not-recorded', message: error.message };
  // A data source's own refusal (report.md §10.1), never the person's report.execute: shown as it came (D-311).
  if (/^Report data source "/.test(error?.message || '')) return { kind: 'failed', message: error.message };
  // Run As refusals are checked before report.execute (§10.21); the account's per-item refusal (22023, ACCESS_DENIED: only
  // with run_as_id on a report run) comes after it, when the run is recorded (§10.21, D-248).
  if (/^(RUN_AS_|ACCESS_DENIED$|22023$)/.test(error?.code || '')) return { kind: 'run-as', code: error.code, message: error.message };
  if (error?.status === 403 && body?.message === 'You do not have access to this folder') return { kind: 'no-folder-access' };
  if (error?.status === 403) return { kind: 'no-permission' };
  if (error?.status === 400 && Array.isArray(body?.details?.parameterErrors)) return { kind: 'parameters', errors: body.details.parameterErrors };
  if (error?.status === 404 && /has not been published/.test(error.message || '')) return { kind: 'not-published' };
  return { kind: 'failed', message: error?.message || String(error) };
}
