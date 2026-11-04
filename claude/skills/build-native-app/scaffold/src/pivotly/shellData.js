// Shell data (D-54): what the layout around the pages (src/shell/) may read. A shell read is declared in
// src/pivotly/surface.json "shell.reads" and in the app manifest's runtime_services.data (check_surface.py
// diffs the two). The app resolve answers, for the signed-in user, one data_access entry per shell source
// and every claim in the app's security.claims (app.md §6.4, §10.1); usePivotly() holds both. A shell read
// runs only when its source is declared, its data_access entry allows reading, and the claim it declares,
// if any, is held. A view's entry always reads true, so a view declares a claim. A domain in surface.json
// multi_tenant_domains skips the data_access test: resolve counts no tenant role (P3, F40), so the read itself
// decides (rows, none, or a refusal). Anything else stays unread: `allowed` is false and the layout hides what it
// would have shown.
import { usePivotly } from './PivotlyProvider';
import { useDomainList, useView } from './hooks';
import surface from './surface.json';

const sameSource = (kind, slug) => (r) => (r?.kind || 'domain') === kind && (r?.slug || r?.domain) === slug;
const MULTI_TENANT_DOMAINS = new Set(surface.multi_tenant_domains || []);

/** Whether the shell may read the source: { allowed, reason, access }. */
export function useShellAccess(kind, slug) {
  const { dataAccess, claims } = usePivotly();
  const declared = (surface?.shell?.reads || []).find(sameSource(kind, slug));
  if (!declared) return { allowed: false, reason: 'not declared in surface.json shell.reads', access: null };
  const access = (dataAccess || []).find((a) => a.source_type === kind && (kind === 'domain' ? a.domain : a.source_slug) === slug) || null;
  const tenantRead = kind === 'domain' && MULTI_TENANT_DOMAINS.has(slug);
  if (access?.read !== true && !tenantRead) return { allowed: false, reason: 'no read access', access };
  if (kind === 'view' && !declared.claim) return { allowed: false, reason: 'a view read declares a claim', access };
  if (declared.claim && claims?.[declared.claim] !== true) return { allowed: false, reason: `claim ${declared.claim} not held`, access };
  return { allowed: true, reason: '', access };
}

/** useDomainList for a declared shell domain; runs only when allowed. Returns the query plus `allowed`. */
export function useShellDomainList(domain, params = {}, opts = {}) {
  const { allowed } = useShellAccess('domain', domain);
  const query = useDomainList(domain, params, { ...opts, enabled: allowed && opts.enabled !== false });
  return { ...query, allowed };
}

/** useView for a declared shell view; runs only when allowed. Returns the query plus `allowed`. */
export function useShellView(slug, parameters = {}, options = {}, opts = {}) {
  const { allowed } = useShellAccess('view', slug);
  const query = useView(slug, parameters, options, { ...opts, enabled: allowed && opts.enabled !== false });
  return { ...query, allowed };
}
