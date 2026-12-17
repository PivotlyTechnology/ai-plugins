// Preview / sample data, used in dev mode and whenever the app runs outside Pivotly (no injected runtime
// config). Nothing here reaches the network. Fill every part for the app before showing the preview; a part
// left at its stock value shows stock content, not the design:
//   app.identity.name             the app name in the header
//   app.pages[]                   the navigation: one entry per page, as in surface.json
//                                 { page_slug, path, label, show_in_menu, display_order, visible: true };
//                                 a detail page has show_in_menu: false
//   params[<page_slug>]           for each detail page, the sample params it opens with ({ id } of a
//                                 sample row, { mode: 'new' }, …): verify's render walk opens it with them
//   pages[<page_slug>]            what that page's resolve returns, and only that: { page: { identity,
//                                 actions[] as authored }, data_access[], actions[] as evaluated ({ enabled,
//                                 action_key }) }; a page without an entry shows a stock sample page. A
//                                 domain's data_access entry carries create / update / delete, and a gated
//                                 form its route actions (D-100): set one false, or an action's enabled
//                                 false, to preview a disabled button and its permission message; a field
//                                 left out of a non-empty write_attributes previews as disabled (D-325)
//   rows[<domain or view slug>]   sample rows for every domain the pages read and every data view they run;
//                                 rows.default is the fallback for a slug without its own rows. Build a
//                                 domain's rows from its page's specs, rowsFor('<page_slug>'), so they
//                                 carry the types the form and table use
//   columns.default               the fields the stock sample page shows
//   picklists[<picklist slug>]    (PICKLISTS) [{ value, label }] for every picklist a page uses (static or
//                                 dynamic; a dynamic one is searched and paged here as resolve does it)
//   me (optional)                 { id, email, displayName, username } when the design shows the user
//   userGroupMembers[<group_code>]
//                                 only when the design gate chose reading a user group's members in the app: for
//                                 every user group a page lists, [{ userId, displayName, email, username,
//                                 validFrom, validTo }] (listUserGroupMembers in api/roles.js returns it)
//   variables[<slug>]             for every Pivotly environment variable a page reads, its sample value, a
//                                 string (getVariable in api/variables.js returns it)
//   scripts[<script slug>]        for every script whose result a page shows: that result, as the script prints it
//                                 (scriptOutput in api/scripts.js returns it)
//   reports[<report slug>]        for every report a page runs: { htmlContent } for an html-output report
//                                 (an HTML fragment: never <html>, <head> or <!doctype>, which verify refuses in
//                                 src/), { pdf: true } for a pdf-output report (the download is a sample PDF)
//   shell                         what the app resolve answers for the layout's own data (surface.json
//                                 shell.reads): { claims: { <claim>: true }, data_access: [one entry per
//                                 shell source, read: true] }, and rows[<slug>] for each; empty when the
//                                 layout shows no data
// The typed field specs and search field of a page GenericPage renders are not set here: GenericPage reads
// them from src/pivotly/pageFields.json in preview and live mode alike, so the preview shows the live form.
// Use realistic sample values, never real people's data; in handoff mode, the design's own content (the same
// names, rows and counts as its screenshots), so the preview compares like with like (D-61).
import { makeSampleRows } from './schema';
import PAGE_FIELDS from './pageFields.json';

// The stock sample columns (columns.default), and the rows of a domain whose page pageFields.json omits.
const SAMPLE_COLUMNS = [
  { name: 'reference_no', label: 'Reference', type: 'text' },
  { name: 'status', label: 'Status', type: 'text', options: ['new', 'open', 'closed'] },
  { name: 'amount', label: 'Amount', type: 'numeric' },
  { name: 'created_at', label: 'Created', type: 'timestamptz' },
];

// Static and dynamic picklists both render from here in preview, keyed by slug (examples; replace them).
const PICKLISTS = {
  'pkl-sample-status': [
    { value: 'new', label: 'New' }, { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' },
  ],
  'pkl-sample-owner': [
    { value: '00000000-0000-0000-0000-000000000001', label: 'Sample Owner A' },
    { value: '00000000-0000-0000-0000-000000000002', label: 'Sample Owner B' },
  ],
};

const withIds = (rows) => rows.map((r, i) => ({ id: `00000000-0000-0000-0000-0000000000${String(i).padStart(2, '0')}`, ...r }));
// A picklist field samples its picklist's values in PICKLISTS; any other field samples by its spec.
const withPicklistValues = (f) => (f.picklist?.slug && Object.hasOwn(PICKLISTS, f.picklist.slug) ? { ...f, options: PICKLISTS[f.picklist.slug] } : f);
// n sample rows typed by the page's field specs in pageFields.json (the stock columns when it has none).
const rowsFor = (pageSlug, n = 30) => {
  const specs = Object.hasOwn(PAGE_FIELDS, pageSlug) ? PAGE_FIELDS[pageSlug]?.fields : null;
  return withIds(makeSampleRows(specs?.length ? specs.map(withPicklistValues) : SAMPLE_COLUMNS, n));
};

export const PREVIEW = {
  app: {
    identity: { name: 'Pivotly App (preview)' },
    pages: [{ page_slug: 'preview-home', path: '/', label: 'Home', show_in_menu: true, display_order: 10, visible: true }],
  },
  pages: {
    'preview-home': {
      page: {
        identity: { name: 'Home', description: 'Preview with sample data — not connected to Pivotly.' },
        // As authored (the page manifest's actions[]); the evaluated list below carries `enabled`.
        actions: [
          { slug: 'sample_domain', action_key: 'add_record', action_type: 'record_insert', required_claim: 'sample_domain.create' },
          { slug: 'sample_domain', action_key: 'edit_record', action_type: 'record_update', required_claim: 'sample_domain.update' },
          { slug: 'sample_domain', action_key: 'delete_record', action_type: 'record_delete', required_claim: 'sample_domain.delete' },
        ],
      },
      data_access: [{ source_type: 'domain', domain: 'sample_domain', system: 'core', read: true, create: true, update: true, delete: true, read_attributes: SAMPLE_COLUMNS.map((f) => f.name), write_attributes: SAMPLE_COLUMNS.map((f) => f.name) }],
      actions: [
        { enabled: true, action_key: 'add_record' },
        { enabled: true, action_key: 'edit_record' },
        { enabled: true, action_key: 'delete_record' },
      ],
    },
  },
  // The app resolve's answer for the layout's own data sources (surface.json shell.reads), e.g.
  // { claims: { 'app-sample.shell-totals': true }, data_access: [{ source_type: 'view', system: 'core',
  //   source_slug: 'dvw-sample-totals', read: true }] }.
  shell: { claims: {}, data_access: [] },
  // Sample report runs (examples; replace them): an html-output report and its pdf-output twin.
  reports: {
    'rpt-sample-summary': { htmlContent: '<h2 style="font-family:sans-serif">Sample summary</h2><p style="font-family:sans-serif">Preview with sample data — not connected to Pivotly.</p>' },
    'rpt-sample-summary-pdf': { pdf: true },
  },
  // Sample params for each detail page (show_in_menu: false), e.g. { 'apg-task-detail': { id: '<a sample row id>' } }.
  params: {},
  // Sample members of each user group a page lists through listUserGroupMembers, e.g.
  // { 'app-order-desk-approver': [{ userId: 'u1', displayName: 'Dana Lee', email: 'dana@example.com', … }] }.
  userGroupMembers: {},
  // Sample values of the environment variables the pages read, e.g. { 'var-support-phone': '555-0100' }.
  variables: {},
  scripts: {},
  picklists: PICKLISTS,
  columns: { default: SAMPLE_COLUMNS },
  rows: { default: withIds(makeSampleRows(SAMPLE_COLUMNS, 30)), sample_domain: rowsFor('preview-home') },
};
