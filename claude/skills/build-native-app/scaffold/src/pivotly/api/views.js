// Published data views (native-apps reference §10.21). Claim: data_view.execute.
// The view returns ALL its rows in one response: there is no paging, limit or column metadata, and every
// query parameter is ignored. Page a long result through the view's own parameters, or page it in the UI.
// Rows are not filtered by X-App-Slug / X-Tenant-Id.
import { post, seg, isPreview } from '../bridge';
import { PREVIEW } from '../preview';

/** POST /v3/data-views/{slug}/execute, body { parameters: { p_name: value } } → { rows, total }. */
export async function executeView(slug, parameters = {}) {
  if (isPreview()) {
    const rows = PREVIEW.rows[slug] || PREVIEW.rows.default || [];
    return { rows, total: rows.length };
  }
  const body = await post(`/v3/data-views/${seg(slug)}/execute`, { parameters });
  const rows = Array.isArray(body?.data) ? body.data : [];
  return { rows, total: rows.length };
}
