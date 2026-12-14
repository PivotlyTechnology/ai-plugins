// Published data views (native-apps reference §10.25, paging §5). No permission code is checked: the caller's
// Read on the view decides (D-249).
// Without limit the view returns all its rows in one response, up to the deployment's whole-view limit
// (default 100,000 rows; a larger result is refused with DATA_VIEW_TOO_MANY_ROWS: read it in pages).
// With limit (1–1000) it returns one page; offset (default 0) and countMode ('none', the default, 'exact',
// 'estimate' or 'auto') apply only then. No sorting (§10.25). filters (column → condition, as §5.1), with or
// without limit, only on a view-backed view: a function-backed one refuses them (400
// DATA_VIEW_FILTERS_NOT_SUPPORTED) and takes its declared parameters instead; an unknown operator is refused
// (DATA_VIEW_FILTERS_INVALID, §10.25).
// No tenant reaches the call; X-App-Slug picks the roles that count for the caller's Read on the view, whose
// readable columns (and, for a view-backed view, row rules) narrow the rows (§10.25).
import { post, seg, isPreview, PivotlyError } from '../bridge';
import { PREVIEW } from '../preview';

/**
 * POST /v3/data-views/{slug}/execute, body { parameters: { p_name: value }, filters?, limit?, offset?, count_mode? }.
 * Whole view (no limit) → { rows, total: rows.length, hasMore: false, meta }.
 * One page (limit) → { rows, total: meta.total_records (null with countMode 'none'), hasMore: meta.has_more, meta }.
 */
export async function executeView(slug, parameters = {}, { limit, offset, countMode, filters } = {}) {
  const paged = limit != null;
  if (paged && !(Number.isInteger(limit) && limit >= 1 && limit <= 1000)) {
    throw new PivotlyError('limit must be a whole number from 1 to 1000 (§10.25)', { kind: 'config' });
  }
  if (isPreview()) {
    // preview: filters are not applied to the sample rows
    const all = PREVIEW.rows[slug] || PREVIEW.rows.default || [];
    if (!paged) return { rows: all, total: all.length, hasMore: false, meta: {} };
    const from = offset || 0;
    const rows = all.slice(from, from + limit);
    const total = countMode && countMode !== 'none' ? all.length : null;
    const hasMore = from + rows.length < all.length;
    return { rows, total, hasMore, meta: { has_more: hasMore, page: Math.floor(from / limit) + 1, page_size: limit, total_records: total } };
  }
  const req = { parameters };
  if (filters != null) req.filters = filters;
  if (paged) {
    req.limit = limit;
    if (offset != null) req.offset = offset;
    if (countMode != null) req.count_mode = countMode;
  }
  const body = await post(`/v3/data-views/${seg(slug)}/execute`, req);
  const rows = Array.isArray(body?.data) ? body.data : [];
  const meta = body?.meta || {};
  if (!paged) return { rows, total: rows.length, hasMore: false, meta };
  return { rows, total: meta.total_records ?? null, hasMore: meta.has_more ?? false, meta };
}
