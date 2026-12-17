// Record attachments (native-apps reference §10.10 upload, §10.11 list, §10.12 download, §10.13 remove).
// Claims: attachment.create / attachment.view / attachment.download / attachment.delete.
import { post, get, del, request, seg, isPreview, responseError } from '../bridge';
import { safeUrl } from '../safeUrl';

/**
 * One folder name from any text (a date, a project name …), for parentFolder / subFolder (D-127). The
 * platform splits those on "/" and refuses "\", control characters, "." and ".." and parts over 255
 * characters (§10.10), so a "/" in data would add a folder level: each becomes "-".
 */
export function folderName(text) {
  // eslint-disable-next-line no-control-regex
  const name = String(text ?? '').replace(/[/\\\u0000-\u001f\u007f]/g, '-').trim().slice(0, 255).trim();
  return name === '' || name === '.' || name === '..' ? '_' : name;
}

// Every file is stored as "<name>__<coreRecordId><.ext>" (D-127): the record id keeps the records of a folder
// apart, so only the same name twice on one record can clash. 217 = 255 (safe on disk and in a download) less
// "__" and the 36-character record id.
const RECORD_SUFFIX = /__[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\.[^.]*$|$)/i;
const MAX_NAME = 217;

function splitExt(name) {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
}

// eslint-disable-next-line no-control-regex
const UNSAFE_IN_NAME = /["/\\\u0000-\u001f\u007f]|[^\u0000-ÿ]/gu;

/**
 * The name a file is uploaded under (D-127). '"', "\" and characters above U+00FF are removed, since the
 * download sends the name unescaped (§10.12); "/" and control characters are removed, and a name over 217
 * characters is cut before its extension, as precautions. Nothing left but an extension gives "file".
 * When `changed`, the page warns first (`stripped`: characters removed, `cut`: shortened), shows `name` and
 * offers a rename before uploading.
 */
export function uploadName(fileName) {
  const given = String(fileName ?? '');
  const kept = given.replace(UNSAFE_IN_NAME, '');
  let clean = kept.trim();
  if (clean === '' || (kept !== given && /^\.[^.]*$/.test(clean))) clean = `file${clean}`;
  const [stem, ext] = splitExt(clean);
  const cut = clean.length > MAX_NAME;
  let name = clean;
  if (cut) name = ext.length < MAX_NAME ? stem.slice(0, MAX_NAME - ext.length) + ext : clean.slice(0, MAX_NAME);
  return { name, changed: name !== given, stripped: kept !== given, cut };
}

/** The name to show, and to save a download under: a stored name without its "__<record id>" (D-127). */
export function displayName(logicalName) {
  return String(logicalName ?? '').replace(RECORD_SUFFIX, '');
}

/** The stored name: uploadName(fileName).name with "__<coreRecordId>" before its extension (D-127). */
export function storedName(fileName, coreRecordId) {
  const [stem, ext] = splitExt(uploadName(displayName(fileName)).name);
  return `${stem}__${coreRecordId}${ext}`;
}

/** The name to offer when `fileName` is already on the record: "<name> (2)<ext>", then (3) … (D-127). */
export function nextFreeName(fileName, taken) {
  const { name } = uploadName(fileName);
  if (!taken.has(name)) return name;
  const [full, ext] = splitExt(name);
  const stem = full.replace(/ \(\d+\)$/, '');
  for (let n = 2; ; n += 1) {
    const tag = ` (${n})`;
    const candidate = stem.slice(0, Math.max(0, MAX_NAME - ext.length - tag.length)) + tag + ext;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * The shown names (displayName) of a record's attachments, each mapped to its list row, every page of §10.11
 * read: the check before an upload (D-127). A name already there gets a notice with nextFreeName() to rename,
 * never a 500; with the design gate's "rename or replace", its row is the one replaceAttachment() removes (D-129).
 */
export async function attachmentNames(domain, coreRecordId) {
  const names = new Map();
  for (let page = 0; ; page += 1) {
    const { rows, total } = await listAttachments(domain, coreRecordId, { page, pageSize: 100 });
    rows.forEach((row) => {
      const name = displayName(row.logicalName);
      if (!names.has(name)) names.set(name, row);
    });
    if (rows.length === 0 || (page + 1) * 100 >= total) return names;
  }
}

/**
 * The 500 a repeated name gets (§10.10: "Failed to save file: " and a database message naming an internal index,
 * no error_code): handled like a found name. The message is the database's own, with no details (in an English
 * locale "duplicate key value violates unique constraint …"; backend-confirmed 2026-12-12), which the reference
 * doesn't quote yet, so the match is on "duplicate key". What the losing upload gets when two uploads of one
 * name race is not documented; this check treats a duplicate-key 500 the same way.
 */
export function isDuplicateName(error) {
  return error?.status === 500 && /duplicate key/i.test(String(error?.message ?? ''));
}

/**
 * POST /v3/attachments/{coreRecordId}/{domain}/save, multipart: one file part with a non-empty name,
 * plus optional tags (array → JSON text), parent_folder, sub_folder, parent_file_id, sequence_no,
 * derivation_type. Not retried. The file is stored in <parent_folder>/<domain>/<sub_folder> (§10.10): each
 * a path, split on "/", at most 10 levels; build a name from data with folderName(). It is stored as
 * storedName() (D-127): a name must be unique among the live files of its folder, and the record id keeps
 * records apart, so only the same name twice on one record fails (the 500 isDuplicateName() matches, §10.10):
 * check attachmentNames() first and offer nextFreeName(). A failed upload can still have stored the file
 * (afterFailedUpload below): one found on the record is returned as its list row, and `recordGone: true` on the error
 * means that the record no longer exists.
 */
export async function uploadAttachment(coreRecordId, domain, file, { tags, parentFolder, subFolder, parentFileId, sequenceNo, derivationType } = {}) {
  if (isPreview()) return { preview: true, name: file?.name };
  const form = new FormData();
  // Every text part before the file (core-data.md §10.5); a folder sent after it is checked only once the content is stored (§10.10).
  if (parentFolder) form.append('parent_folder', parentFolder);
  if (subFolder) form.append('sub_folder', subFolder);
  if (tags) form.append('tags', JSON.stringify(tags));
  if (parentFileId) form.append('parent_file_id', parentFileId);
  if (sequenceNo != null) form.append('sequence_no', String(sequenceNo));
  if (derivationType) form.append('derivation_type', derivationType);
  form.append('file', file, storedName(file.name, coreRecordId));
  try {
    const body = await post(`/v3/attachments/${seg(coreRecordId)}/${seg(domain)}/save`, form);
    return body?.data ?? null;
  } catch (error) { return afterFailedUpload(error, coreRecordId, domain, file.name, file.size); }
}

// The file is stored before the record is checked, and an answer can be lost after it (core-data.md §10.5, D-328).
// "Create attachment error:": the record is missing or deleted, and the file stays stored. No answer or a server
// failure: the name was free before the upload (attachmentNames()), so a file with it on the record now is this one.
async function afterFailedUpload(error, coreRecordId, domain, fileName, size) {
  if (/^Create attachment error/i.test(String(error?.message ?? ''))) {
    error.recordGone = true;
    throw error;
  }
  if ((!error?.status || error.status >= 500) && !isDuplicateName(error)) {
    const names = await attachmentNames(domain, coreRecordId).catch(() => null);
    const row = names?.get(uploadName(displayName(fileName)).name);
    if (row && (size == null || row.size === size)) return row;
  }
  throw error;
}

/**
 * Same endpoint, JSON form: { filename, content_base64, content_type?, parent_folder?, sub_folder? }.
 * Same folders, stored name and unique-name rule (§10.10, D-127).
 */
export async function uploadAttachmentBase64(coreRecordId, domain, { filename, contentBase64, contentType, parentFolder, subFolder }) {
  if (isPreview()) return { preview: true, name: filename };
  const json = { filename: storedName(filename, coreRecordId), content_base64: contentBase64 };
  if (contentType) json.content_type = contentType;
  if (parentFolder) json.parent_folder = parentFolder;
  if (subFolder) json.sub_folder = subFolder;
  try {
    const body = await post(`/v3/attachments/${seg(coreRecordId)}/${seg(domain)}/save`, json);
    return body?.data ?? null;
  } catch (error) { return afterFailedUpload(error, coreRecordId, domain, filename); }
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

/**
 * GET /v3/attachments/{attachmentId}/download → Blob. Despite the path name it takes the FILE id: pass the list
 * row's `fileId`, not its `id` (the attachment link id answers 404 Attachment not found, §10.12). Save it under
 * displayName(row.logicalName).
 */
export async function downloadAttachment(fileId) {
  if (isPreview()) return new Blob(['preview'], { type: 'text/plain' });
  const res = await request(`/v3/attachments/${seg(fileId)}/download`, { raw: true, headers: { Accept: '*/*' } });
  if (!res.ok) {
    throw await responseError(res); // a PivotlyError like every other helper's: status, body and code kept
  }
  return res.blob();
}

/**
 * DELETE /v3/attachments/file/{fileId}/domain/{domain}/core-record/{coreRecordId} (§10.13, claim attachment.delete):
 * removes the record's link to the file and, once the record no longer links to it, the file; its name then
 * no longer counts for the unique name. Pass the list row's own `fileId` and `domain` exactly: another domain
 * (letter case included) answers 200 and removes nothing. A repeat answers 404 Attachment not found: show it
 * as already removed. A 404 also follows a removal whose file delete failed (500 Database error:): the file
 * then stays and its name still blocks an upload of that name to the folder (§10.13). The check is the claim alone, so attachment.delete stays on the app's
 * services role, and only when a page removes or replaces attachments (D-129, D-308).
 */
export async function removeAttachment(fileId, domain, coreRecordId) {
  if (isPreview()) return { preview: true };
  const body = await del(`/v3/attachments/file/${seg(fileId)}/domain/${seg(domain)}/core-record/${seg(coreRecordId)}`);
  return body?.data ?? null;
}

/**
 * Replace (D-129; offered only where the design gate records "rename or replace"): removes `row` (a §10.11 list
 * row, e.g. from attachmentNames()) first, then uploads `file` with uploadAttachment()'s options. There is no
 * replace call, and a second live file of the same name is refused (§10.10), so the old one goes first; a 404
 * (already removed) does not stop the upload. When the upload then fails, its error is thrown with
 * `removedFirst: true`: the page says the old file is already removed and keeps the picked file, so the user
 * can retry the upload (uploadAttachment, not another replace). A duplicate-name 500 there (isDuplicateName)
 * means an earlier failed removal left the file in place (§10.13): offer nextFreeName() instead of a retry.
 */
export async function replaceAttachment(row, coreRecordId, file, options) {
  if (isPreview()) return { preview: true, name: file?.name };
  try {
    await removeAttachment(row.fileId, row.domain, coreRecordId);
  } catch (error) {
    if (error?.status !== 404) throw error;
  }
  try {
    return await uploadAttachment(coreRecordId, row.domain, file, options);
  } catch (error) {
    error.removedFirst = true;
    throw error;
  }
}

/** Save a Blob as a file (downloads are allowed in the frame; no popup needed). */
export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = safeUrl(url); // a blob: URL; every link set from a value goes through safeUrl() (D-103)
  a.download = fileName || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
