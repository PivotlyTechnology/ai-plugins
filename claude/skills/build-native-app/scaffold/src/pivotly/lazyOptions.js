// Lazy option lists (D-63): a select whose options come from a domain or a data view loads nothing until it
// opens, then OPTION_PAGE options at a time, the next page when the list scrolls near its end, until a page
// comes back short. Typing searches on the server ("contains") and restarts the paging.
//  - a dynamic picklist (dynamic / searchable, parameters, or a source that is not static) pages through
//    resolve (native-apps reference §13 row 15, picklist reference §10.1): with a search, every source type
//    pages; without one, only a data_view source does, so a domain_query (or unknown) source browses with
//    the search '*', which matches every option;
//  - an fk field, or an optionsSource of kind 'domain', pages through a Core Data read (limit / offset,
//    hasMore), searched with a `like` on its label field.
// Static picklists, static options and data-view optionsSources are not lazy: they load whole (options.js).
// A saved value outside the loaded pages gets its label from one lookup: the target record for an fk or a
// domain source, and for a domain_query picklist the record its spec names (picklist.source: { type,
// domain, value_attribute, label_attribute, system }, written from Phase 0); any other value shows as is.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { resolvePicklist } from './api/picklists';
import { coreDataRead } from './api/records';
import { fkTargetDomain } from './options';

export const OPTION_PAGE = 50;
const RID = (r) => r.id ?? r.core_record_id;
const hasParameters = (pk) => pk.parameters != null && Object.keys(pk.parameters).length > 0;
const isDynamicPicklist = (pk) => Boolean(pk.dynamic || pk.searchable || hasParameters(pk) || (pk.source?.type && pk.source.type !== 'static'));

/** The lazy source of a field spec, or null when its options load whole. */
export function lazySource(field) {
  if (!field) return null;
  if (field.fk) {
    const fk = field.fk;
    return { kind: 'domain', domain: fkTargetDomain(fk), system: fk.system || 'core', valueField: fk.valueField || 'id', labelField: fk.labelField || null };
  }
  const pk = field.picklist;
  if (pk?.slug && isDynamicPicklist(pk)) {
    return { kind: 'picklist', slug: pk.slug, parameters: pk.parameters || {}, source: pk.source || null };
  }
  const src = field.optionsSource;
  if (!pk?.slug && src?.kind === 'domain') {
    const vf = src.valueField || 'id';
    return { kind: 'domain', domain: src.domain, system: src.system || 'core', valueField: vf, labelField: src.labelField || null };
  }
  return null;
}

// Everything that shapes a source's options, for query keys.
const sourceKey = (s) => (s.kind === 'picklist'
  ? ['picklist', s.slug, s.parameters, s.source?.type ?? null]
  : ['domain', s.domain, s.system, s.valueField, s.labelField]);

const domainOption = (s) => (r) => {
  const value = r[s.valueField] ?? RID(r);
  return { value, label: String(r[s.labelField ?? s.valueField] ?? value) };
};

/** One page of options: { options, next } where next is the next offset, or undefined at the end. */
export async function fetchOptionPage(source, search, offset) {
  const text = (search || '').trim();
  if (source.kind === 'picklist') {
    const opts = { parameters: source.parameters, limit: OPTION_PAGE, offset, throwOnError: true };
    // Resolve pages without a search only for a data_view source; '*' browses any other, a leading '*'
    // makes a typed search match anywhere in the label (picklist reference §10.1).
    if (text) opts.search = `*${text}`;
    else if (source.source?.type !== 'data_view') opts.search = '*';
    const options = await resolvePicklist(source.slug, opts);
    return { options, next: options.length === OPTION_PAGE ? offset + OPTION_PAGE : undefined };
  }
  // `like` (native-apps reference §5, §10.4): `*`, `?`, `%` and `_` are wildcards, also when the user types them (a
  // backslash makes a following `%` or `_` literal; a literal `*` or `?` can't be matched).
  const filters = text && source.labelField ? { [source.labelField]: { like: `*${text}*` } } : undefined;
  const read = { domain: source.domain, system: source.system, filters, limit: OPTION_PAGE, offset, count_mode: 'none' };
  if (source.labelField) {
    read.sort_col = source.labelField;
    read.sort_dir = 'asc';
  }
  const { rows, hasMore } = await coreDataRead(read);
  return { options: rows.map(domainOption(source)).filter((o) => o.value != null), next: hasMore ? offset + OPTION_PAGE : undefined };
}

/**
 * The paged options of a lazy source for a search text: { options, fetchNextPage, hasNextPage,
 * isFetching, isFetchingNextPage, error }. Options are deduplicated by value across pages.
 */
export function useLazyOptions(source, search = '', { enabled = true } = {}) {
  const q = useInfiniteQuery({
    queryKey: ['lazyOptions', ...(source ? sourceKey(source) : ['none']), (search || '').trim()],
    queryFn: ({ pageParam }) => fetchOptionPage(source, search, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next,
    enabled: Boolean(source) && enabled,
    staleTime: 60_000,
  });
  const seen = new Set();
  const options = [];
  for (const page of q.data?.pages || []) {
    for (const o of page.options) {
      const k = String(o.value);
      if (!seen.has(k)) {
        seen.add(k);
        options.push(o);
      }
    }
  }
  return { options, fetchNextPage: q.fetchNextPage, hasNextPage: q.hasNextPage, isFetching: q.isFetching, isFetchingNextPage: q.isFetchingNextPage, error: q.error };
}

// The record a value's label is read from: an fk / domain source's target, or a domain_query picklist's
// domain; null when there is none (a data_view or other picklist).
function lookupTarget(source) {
  if (source.kind === 'domain') return source;
  const ps = source.source;
  if (ps?.type === 'domain_query' && ps.domain) {
    const vf = ps.value_attribute || 'id';
    return { domain: ps.domain, system: ps.system || 'core', valueField: vf, labelField: ps.label_attribute || 'name' };
  }
  return null;
}

/** { value: label } for the given values, in one filtered read; {} when the source has no lookup. */
export async function loadOptionLabels(source, values) {
  const target = source ? lookupTarget(source) : null;
  const uniq = [...new Set((values || []).filter((v) => v != null && v !== ''))];
  if (!target || uniq.length === 0) return {};
  try {
    const { rows } = await coreDataRead({ domain: target.domain, system: target.system, filters: { [target.valueField]: uniq }, limit: uniq.length, offset: 0, count_mode: 'none' });
    const map = {};
    for (const r of rows) {
      const o = domainOption(target)(r);
      if (o.value != null) map[String(o.value)] = o.label;
    }
    return map;
  } catch {
    // Labels are cosmetic: when the lookup fails, the raw values show.
    return {};
  }
}

/** The labels of values not among the loaded options (a saved value, a table's cells): { value: label }. */
export function useOptionLabels(source, values = [], opts = {}) {
  const uniq = [...new Set((values || []).filter((v) => v != null && v !== ''))];
  const key = uniq.map(String).sort((a, b) => a.localeCompare(b)).join(',');
  return useQuery({
    queryKey: ['optionLabels', ...(source ? sourceKey(source) : ['none']), key],
    queryFn: () => loadOptionLabels(source, uniq),
    enabled: Boolean(source && lookupTarget(source)) && uniq.length > 0,
    staleTime: 5 * 60_000,
    ...opts,
  });
}
