// Reusable TanStack Query hooks — the PAVED DATA PATH for generated pages (K-09).
//
// Every generated page/list/report MUST fetch through these hooks (or an equivalent inline
// useQuery/useMutation over the runtime helpers). A bespoke global store that eagerly loads whole
// domains into memory is NOT permitted (the "carry every book home" anti-pattern): it defeats
// caching/dedupe, breaks on-demand loading, and pulls unbounded reads. Cross-screen "live" updates
// come from query INVALIDATION, not a shared mutable store.
//
// Picklist keys + staleTimes match the stock RecordCrud/RecordForm and FK-label keys match RecordCrud, so
// those entries are SHARED (e.g. a picklist is fetched once for the whole app). A record list is
// keyed per component (RecordCrud adds its search text, 15s; useDomainList 30s), so it is not shared;
// every write refreshes both through the same ['records', domain, system] invalidation. Retry-skips-4xx
// is inherited from the global QueryClient in main.jsx — not restated per hook.
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { coreDataRead, coreDataWrite } from './api/records';
import { PivotlyError } from './bridge';
import { executeView } from './api/views';
import { loadOptions, loadFkLabelMap, fkTargetDomain, picklistKey } from './options';

const RECORD_STALE = 30_000;        // record lists ~30s (matches the global default)
const VIEW_STALE = 30_000;          // non-aggregation views ~30s
const AGG_STALE = 60_000;           // aggregation / stats ~60s
const PICKLIST_STALE = 5 * 60_000;  // option maps 5min (long-lived reference data)
const FKLABEL_STALE = 2 * 60_000;   // fk id→label maps 2min

// Record list — PAGINATED by default. Never pass all:true on a page-load path (data-layer rule):
// lists page, aggregations come from a data_view. params: { system='core', page=1, pageSize=100,
// filters, count_mode, ...rest }. Returns the standard useQuery result; data = { rows, total, hasMore }.
export function useDomainList(domain, params = {}, opts = {}) {
  const { system = 'core', page = 1, pageSize = 100, filters, ...rest } = params;
  return useQuery({
    queryKey: ['records', domain, system, page, pageSize, filters ?? null, rest],
    queryFn: () =>
      coreDataRead({ domain, system, limit: pageSize, offset: (page - 1) * pageSize, filters, ...rest }),
    placeholderData: keepPreviousData,
    staleTime: RECORD_STALE,
    ...opts,
  });
}

// Data view — the source for aggregations/rollups/charts (never a client-side reduce over raw rows).
// Without options.limit a view returns all its rows in one response, refused above the deployment's
// whole-view limit (DATA_VIEW_TOO_MANY_ROWS); a view that backs a list pages: options.limit (1–1000),
// options.offset and options.countMode, then page on hasMore. options.filters (a view-backed view only,
// §10.25) is sent with or without limit. options.aggregation: true gives the longer stats staleTime.
// data = { rows, total, hasMore, meta }.
export function useView(slug, parameters = {}, options = {}, opts = {}) {
  const { aggregation, limit, offset, countMode, filters } = options;
  const paged = limit != null;
  return useQuery({
    queryKey: paged
      ? ['view', slug, parameters, { limit, offset: offset ?? 0, countMode: countMode ?? 'none', filters }]
      : filters != null ? ['view', slug, parameters, { filters }] : ['view', slug, parameters],
    queryFn: () => executeView(slug, parameters, paged ? { limit, offset, countMode, filters } : { filters }),
    ...(paged ? { placeholderData: keepPreviousData } : {}),
    staleTime: aggregation === true ? AGG_STALE : VIEW_STALE,
    ...opts,
  });
}

// Picklist options, routed static→dynamic by the shared loadOptions loader. The key is picklistKey's
// (options.js): with no parameters, no search and no dynamic flag it is the slug alone, so the table, the form
// and every page share one fetch (K-09). A dynamic flag, parameters or a search term become part of the key, so
// a resolve-only load never shares an entry with a /values load, and a parameterized list or a server-side
// search (dynamic picklists) fetches again when they change; the previous options stay shown meanwhile.
// Debounce the search text before passing it. usePicklist loads a list WHOLE: use it for a static picklist.
// A dynamic picklist (a domain_query or data_view source) pages instead: useLazyOptions below, or the
// LazySelect component (D-63).
export function usePicklist(slug, picklistSpec = {}, opts = {}) {
  const pk = { slug, ...picklistSpec };
  const queryKey = picklistKey(pk);
  return useQuery({
    queryKey,
    queryFn: () => loadOptions({ picklist: pk }),
    staleTime: PICKLIST_STALE,
    placeholderData: queryKey.length > 2 ? keepPreviousData : undefined, // a scoped or resolve-only key
    ...opts,
  });
}

// FK id→label map for a set of ids (one filtered read of the target domain, not per-row).
// fkField: { fk: { targetDomain | target_domain | domain, valueField, labelField, system } }.
export function useFkLabels(fkField, ids = [], opts = {}) {
  // Sorted only to keep the query key stable; ids may be numbers or strings.
  const uniq = [...new Set((ids || []).filter((v) => v != null && v !== ''))].sort((a, b) => String(a).localeCompare(String(b)));
  // The same key parts as RecordCrud's fk labels, so a table and a page share one cache entry.
  const fk = fkField?.fk || {};
  return useQuery({
    queryKey: ['fkLabels', fkTargetDomain(fk), fk.system || 'core', fk.valueField || 'id', fk.labelField ?? null, uniq.join(',')],
    queryFn: () => loadFkLabelMap(fkField, uniq),
    enabled: uniq.length > 0,
    staleTime: FKLABEL_STALE,
    ...opts,
  });
}

// Record write — targeted invalidation of the affected list family (prefix match), never blanket.
// Usage: const write = useRecordWrite(domain); write.mutate({ parameters, data });
// parameters carries operation/core_record_id/etc; system+latency are guaranteed by coreDataWrite.
// coreDataWrite answers { ok: false, … } instead of throwing; the mutation turns that into a PivotlyError
// (status, code and body kept), so onError and the mutation's error state see a failed write and the
// record lists are refreshed after every write, a failed one included (D-322, D-334).
async function writeOrThrow(domain, system, { parameters = {}, data }) {
  const res = await coreDataWrite({ domain, system, ...parameters }, data);
  if (!res.ok) {
    throw new PivotlyError(res.error || `Write failed (HTTP ${res.status})`, { status: res.status, body: res.body, code: res.code });
  }
  return res;
}

export function useRecordWrite(domain, { system = 'core', onSuccess, onError, ...opts } = {}) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['records', domain, system] }); // K-09: targeted family, not a blanket refetch
  return useMutation({
    mutationFn: (vars) => writeOrThrow(domain, system, vars),
    onSuccess: (res, vars, ctx) => {
      refresh();
      if (onSuccess) onSuccess(res, vars, ctx);
    },
    onError: (error, vars, ctx) => {
      refresh(); // the write may be done although its answer was lost, or the rows read are out of date
      return onError?.(error, vars, ctx); // returned, so the mutation stays pending while an async onError checks (wasSaved, D-329)
    },
    ...opts,
  });
}

// Lazy option lists (D-63, src/pivotly/lazyOptions.js): useLazyOptions(source, search) pages a dynamic
// picklist, an fk or a domain optionsSource OPTION_PAGE options at a time ({ options, fetchNextPage,
// hasNextPage, … }); useOptionLabels(source, values) looks up the labels of values not loaded. Take the source
// from a field spec with lazySource(field). LazySelect (src/components/LazySelect.jsx) wraps both.
export { lazySource, useLazyOptions, useOptionLabels, OPTION_PAGE } from './lazyOptions';
