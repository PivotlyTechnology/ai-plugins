// App and app-page resolution, documented with the app and app-page references (native-apps §13 rows 16–17).
// The shell uses resolveApp for the visible pages, its claims and the data access of its own data sources
// (shellData.js); a page uses resolvePage for its own data access and actions. The app slug is the baked
// one.
import { get, seg, isPreview } from '../bridge';
import { APP_SLUG } from '../config';
import { PREVIEW } from '../preview';

/** GET /v3/native-apps/{app_slug}/resolve → { app, claims, data_access, actions }. */
export async function resolveApp() {
  if (isPreview()) return { app: PREVIEW.app, claims: PREVIEW.shell?.claims || {}, data_access: PREVIEW.shell?.data_access || [], actions: [] };
  const body = await get(`/v3/native-apps/${seg(APP_SLUG)}/resolve`);
  return body?.data ?? {};
}

/** GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve → { page, data_access, actions, … }. */
export async function resolvePage(pageSlug) {
  if (isPreview()) {
    return PREVIEW.pages[pageSlug] || {
      page: { identity: { name: pageSlug, description: 'Preview (sample data).' } },
      data_access: [{ source_type: 'view', source_slug: 'sample', read: true, read_attributes: (PREVIEW.columns.default || []).map((c) => c.name) }],
      actions: [],
    };
  }
  const body = await get(`/v3/native-apps/${seg(APP_SLUG)}/pages/${seg(pageSlug)}/resolve`);
  return body?.data ?? {};
}

/**
 * A page's actions, joined from the two lists its resolve returns (app-page.md §10.1): `page.actions`
 * holds each action as authored (action_key, action_type, slug, required_claim) and `actions` holds it as
 * evaluated ({ enabled, action_key }). Each authored entry gets `enabled` from its evaluated twin (false
 * when it has none), so `action_type` and `enabled` travel together.
 */
export function pageActions(resolved) {
  const enabledByKey = new Map((resolved?.actions || []).map((a) => [a.action_key, a.enabled === true]));
  return (resolved?.page?.actions || []).map((a) => ({ ...a, enabled: enabledByKey.get(a.action_key) === true }));
}
