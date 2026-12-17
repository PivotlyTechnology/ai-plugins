// Permission gating for buttons and forms (D-100). Every check here reads what the app and page resolves
// answered when they loaded; the server checks only the domain's data access when a record is written. A
// control the user may not use is disabled, never hidden, and shows the one message below, which never says
// which check failed.
import surface from './surface.json';

export const NO_PERMISSION = "You don't have permission to perform this action.";
// An update sent without the record's current version_token (core-data.md §10.1, first-write-wins): the record was not saved.
export const RECORD_CHANGED_CODE = 'FWW_LOCK_REQUIRED';
export const RECORD_CHANGED = 'Someone else changed this record. Reload it and try again.';
// A bundle, or a record with child records, is saved whole or not at all, and these codes don't say why (core-data.md §10.1).
const GROUP_FAILED_CODES = new Set(['BUNDLE_FAILED', 'COMPOUND_FAILED']);
const GROUP_FAILED = 'Nothing was saved, because one of the records was refused. Check the values, or reload if someone else may have changed them.';

// A create whose answer was lost, or a repeat of one, found stored by wasSaved (records.js, D-327).
export const ALREADY_SAVED = 'An earlier try was already saved, although the connection was lost. Anything changed after that try was not saved: open the record again to check it.';

/** What a save shows when coreDataWrite names fields as notWritten (D-325); labels: their shown names. */
export const notSavedText = (labels) => `Saved, except: ${labels.join(', ')}. You may not have permission to change this, or the value was already stored.`;

const MULTI_TENANT_DOMAINS = new Set(surface.multi_tenant_domains || []);
const WRITE_FLAG = { create: 'create', update: 'update', delete: 'delete' };
const FORM_GATE_CLAIM = /-form\.(?:create|edit)$/;
// A write refused by the domain's data access or its row rules: native-apps reference §10.3 and core-data.md §10.1
// answer 403 DATA_ACCESS_DENIED (and 403 ROW_SCOPE_DENIED); neither doc lists the other five codes. All are matched
// by code, or by the err_msg the message embeds, whatever the status.
const ACCESS_DENIED = ['DATA_ACCESS_DENIED', 'insert_access denied', 'update_access denied', 'delete_access denied', 'purge_access denied', 'upsert requires insert and update access', 'ROW_SCOPE_DENIED'];
const ACCESS_DENIED_CODES = new Set(ACCESS_DENIED);
const ACCESS_DENIED_TEXT = new RegExp(String.raw`err_msg: (?:${ACCESS_DENIED.join('|')})\b`);
// A 403 that is not about the user's rights: the domain itself is disabled, which an administrator fixes. Told
// by its code, or by its text: a message that is `domain disabled` (the read shape, native-apps reference §10.4)
// or embeds `err_msg: domain disabled` (the write shape, §10.3).
const NOT_A_PERMISSION = new Set(['domain disabled']);
const NOT_A_PERMISSION_TEXT = /(?:^|err_msg: )domain disabled\b/;
// A read refused by the domain's data access: 400 with the message READ_ACCESS_DENIED (its error_code is a generic
// P0001, native-apps reference §10.4). It reaches a list whose read the page resolve could not rule out (a
// multi-tenant domain, where the read itself decides).
const READ_ACCESS_DENIED_TEXT = /^READ_ACCESS_DENIED\b/;

/**
 * Whether the page resolve's data_access entry for a domain allows a write: operation is 'create', 'update' or
 * 'delete'. No entry given (undefined or null): not checked here, the write decides. A domain in surface.json
 * multi_tenant_domains: resolve counts no tenant role, so the write decides too (F20, F40).
 */
export function canWrite(access, operation) {
  if (access == null) return true;
  if (access.source_type === 'domain' && MULTI_TENANT_DOMAINS.has(access.domain)) return true;
  const flag = WRITE_FLAG[operation];
  return Boolean(flag) && access[flag] === true;
}

/**
 * Whether the user may read a domain source, so that a record can be listed and selected (Edit and Delete need
 * one; New does not, F20). A multi-tenant domain counts as readable: the read itself decides.
 */
export function canRead(access) {
  if (access == null) return false;
  if (access.source_type === 'domain' && MULTI_TENANT_DOMAINS.has(access.domain)) return true;
  return access.read === true;
}

/**
 * Whether the user may change one field, from the data_access entry's write_attributes (app-page.md §10.1). No entry,
 * no list or an empty one, or a multi-tenant domain: not checked here, the write decides (D-325).
 */
export function canWriteField(access, name) {
  const names = access?.write_attributes;
  if (!names?.length || MULTI_TENANT_DOMAINS.has(access.domain)) return true;
  return names.includes(name);
}

/** The code a gated modal or inline form needs for one mode ('create' or 'edit'): <page_slug>-<form>-form.<mode>. */
export const formClaim = (pageSlug, form, mode) => `${pageSlug}-${form}-form.${mode}`;

/** A page action that gates a form: a `route` action whose required_claim ends in -form.create or -form.edit. */
export const isFormGate = (action) => action?.action_type === 'route' && FORM_GATE_CLAIM.test(action?.required_claim || '');

/**
 * Whether a modal or inline form may open in a mode ('create' or 'edit'), from the page's actions as
 * pageActions(resolved) joins them: { gated, allowed }. A form with no gate for that mode is open to everyone
 * who can see the page (gated: false, allowed: true).
 */
export function formGate(actions, pageSlug, form, mode) {
  if (!form) return { gated: false, allowed: true };
  const claim = formClaim(pageSlug, form, mode);
  const gate = (actions || []).find((a) => a.action_type === 'route' && a.required_claim === claim);
  if (!gate) return { gated: false, allowed: true };
  return { gated: true, allowed: gate.enabled === true };
}

/** Whether a page is visible to the user in the app resolve (a form page's opener, F31). */
export const pageVisible = (app, pageSlug) => Boolean(pageSlug) && (app?.pages || []).some((p) => p.page_slug === pageSlug && p.visible === true);

// The texts a failure carries: its error and message, and its response body's (coreDataWrite's result, or a
// PivotlyError and its body).
function textsOf(errorOrResult) {
  const body = errorOrResult?.body;
  const all = [errorOrResult?.error, errorOrResult?.message, body?.error, body?.message];
  return all.filter((t) => typeof t === 'string' && t);
}

/**
 * A call refused for permission or data access (a PivotlyError, or coreDataWrite's { ok: false, status, code,
 * error }): one of the data-access or row-rule codes, at any status, a read refused by data access
 * (READ_ACCESS_DENIED, at any status), or a 403 that is not 'domain disabled' (by code or by text).
 */
export function isForbidden(errorOrResult) {
  const code = errorOrResult?.code;
  if (ACCESS_DENIED_CODES.has(code)) return true;
  const texts = textsOf(errorOrResult);
  if (texts.some((t) => ACCESS_DENIED_TEXT.test(t) || READ_ACCESS_DENIED_TEXT.test(t))) return true;
  if (NOT_A_PERMISSION.has(code) || texts.some((t) => NOT_A_PERMISSION_TEXT.test(t))) return false;
  return errorOrResult?.status === 403;
}

/** The text a failed write or list read shows: the one permission message for a refusal (isForbidden), RECORD_CHANGED for an outdated edit, GROUP_FAILED for records saved together, else the error's own text. */
export function writeErrorText(errorOrResult, fallback) {
  if (isForbidden(errorOrResult)) return NO_PERMISSION;
  const says = (re) => textsOf(errorOrResult).some((t) => re.test(t));
  if (errorOrResult?.code === RECORD_CHANGED_CODE || says(/Record changed \(subversion mismatch\)/)) return RECORD_CHANGED;
  if (GROUP_FAILED_CODES.has(errorOrResult?.code)) return GROUP_FAILED;
  // A taken unique value answers the database's own text, as a code or inside the message (core-data.md §10.1, D-327, D-335).
  if (errorOrResult?.code === '23505' || says(/err_code: 23505\b/)) return 'Another record already has one of these values, and it must be unique.';
  return errorOrResult?.error || errorOrResult?.message || fallback;
}
