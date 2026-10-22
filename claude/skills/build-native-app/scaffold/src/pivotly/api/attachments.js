// Record attachments (native-apps reference §10.6 upload, §10.7 list, §10.8 download).
// Claims: attachment.create / attachment.view / attachment.download.
import { post, get, request, seg, isPreview, responseError } from '../bridge';

/**
 * POST /v3/attachments/{coreRecordId}/{domain}/save, multipart: one file part with a non-empty name,
 * plus optional tags (array → JSON text), parent_file_id, sequence_no, derivation_type. Not retried.
 */
export async function uploadAttachment(coreRecordId, domain, file, { tags, parentFileId, sequenceNo, derivationType } = {}) {
  if (isPreview()) return { preview: true, name: file?.name };
  const form = new FormData();
  form.append('file', file, file.name);
  if (tags) form.append('tags', JSON.stringify(tags));
  if (parentFileId) form.append('parent_file_id', parentFileId);
  if (sequenceNo != null) form.append('sequence_no', String(sequenceNo));
  if (derivationType) form.append('derivation_type', derivationType);
  const body = await post(`/v3/attachments/${seg(coreRecordId)}/${seg(domain)}/save`, form);
  return body?.data ?? null;
}

/** Same endpoint, JSON form: { filename, content_base64, content_type? }. */
export async function uploadAttachmentBase64(coreRecordId, domain, { filename, contentBase64, contentType }) {
  if (isPreview()) return { preview: true, name: filename };
  const json = { filename, content_base64: contentBase64 };
  if (contentType) json.content_type = contentType;
  const body = await post(`/v3/attachments/${seg(coreRecordId)}/${seg(domain)}/save`, json);
  return body?.data ?? null;
}

/**
 * GET /v3/attachments/{domain}/{coreRecordId}?page&pageSize&sortModel&filterModel.
 * page is 0-based (default 0); pageSize 1–100 (default 10). Returns { rows, total } from data.rows /
 * data.rowCount (this endpoint has no pagination object).
 */
export async function listAttachments(domain, coreRecordId, { page = 0, pageSize = 10, sortModel, filterModel } = {}) {
  if (isPreview()) return { rows: [], total: 0 };
  const body = await get(`/v3/attachments/${seg(domain)}/${seg(coreRecordId)}`, { page, pageSize, sortModel, filterModel });
  return { rows: body?.data?.rows ?? [], total: body?.data?.rowCount ?? 0 };
}

/** GET /v3/attachments/{attachmentId}/download → Blob. The file name comes from the list row (logicalName). */
export async function downloadAttachment(attachmentId) {
  if (isPreview()) return new Blob(['preview'], { type: 'text/plain' });
  const res = await request(`/v3/attachments/${seg(attachmentId)}/download`, { raw: true, headers: { Accept: '*/*' } });
  if (!res.ok) {
    throw await responseError(res); // a PivotlyError like every other helper's: status, body and code kept
  }
  return res.blob();
}

/** Save a Blob as a file (downloads are allowed in the frame; no popup needed). */
export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
