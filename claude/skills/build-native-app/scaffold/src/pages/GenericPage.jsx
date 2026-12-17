import React, { useEffect, useState } from 'react';
import { Stack, Title, Text, Loader, Alert, Button, Group } from '@mantine/core';
import { resolvePage, pageActions } from '../pivotly/api/resolve';
import { coreDataRead } from '../pivotly/api/records';
import { executeView } from '../pivotly/api/views';
import PAGE_FIELDS from '../pivotly/pageFields.json';
import { DataTable } from '../components/DataTable';
import { RecordCrud } from '../components/RecordCrud';
import { buttonIcon } from '../components/ButtonIcon';
import { actionLabel } from '../pivotly/format';
import { canRead, isFormGate, NO_PERMISSION, writeErrorText } from '../pivotly/access';

// Default page. Domain source + record_* actions → full RecordCrud (paged list, search, typed
// create/edit form, delete). Otherwise a read-only table, with every action shown disabled. The typed
// field specs (name, label, type, required, picklist / options / fk) and the search field come from
// src/pivotly/pageFields.json, keyed by page_slug, in live and preview mode alike (the page resolve
// carries none); a page it does not list shows its source's read_attributes as text fields. Its entry may
// name a detail page ("detailPage": a row click opens it with { id }) and a form page ("formPage": the
// insert and edit actions open it with { mode: 'new' } or { mode: 'edit', id }), D-58. A detail page itself
// (show_in_menu false) has its own component under src/pages/: GenericPage does not read params. An entry's
// "form" names the form gate of the insert and edit dialog (D-100): route actions <page_slug>-<form>-form.create
// and .edit; RecordCrud gets it with the domain's data_access entry, which Save and Delete check.
// A declared domain source the user cannot read (data_access read false) still gets RecordCrud: New needs no
// read, while Edit and Delete need a record, so they show the permission message (F20, D-100). Only a page with
// record actions and no domain source at all shows the developer title below.
const RECORD_TYPES = new Set(['record_insert', 'record_update', 'record_delete']);
const isRecordAction = (a) => RECORD_TYPES.has(a.action_type);
const NON_RECORD_TITLE = 'Non-record action — needs its run endpoint';
const NO_DOMAIN_TITLE = 'Record action — needs a readable domain source on this page';
// A domain in surface.json multi_tenant_domains is read even when the page resolve's data_access says no: resolve
// counts no tenant role (P3, F40), so the read itself decides (canRead in access.js); it answers rows, none, or a
// refusal shown as an error.

// The page's field specs and search field: its pageFields.json entry, else text fields named by the
// source's read_attributes (its write_attributes when the user cannot read it, for the New form); the search
// field defaults to the first text field.
function pageSpec(pageSlug, src) {
  const entry = Object.hasOwn(PAGE_FIELDS, pageSlug) ? PAGE_FIELDS[pageSlug] : null;
  const listed = Array.isArray(entry?.fields) && entry.fields.length > 0;
  const named = canRead(src) ? src?.read_attributes : src?.write_attributes;
  const fields = listed ? entry.fields : (named || []).map((n) => ({ name: n, type: 'text' }));
  const searchField = entry?.searchField || fields.find((f) => (f.type || 'text').toLowerCase() === 'text')?.name;
  return { fields, searchField, detailPage: entry?.detailPage || null, formPage: entry?.formPage || null, form: entry?.form || null, actionLabels: entry?.actions || null };
}

export function GenericPage({ pageSlug, navigate }) {
  const [s, setS] = useState({ loading: true, error: null, page: null, dataAccess: [], actions: [] });
  const [grid, setGrid] = useState({ rows: [], columns: [], loading: false });

  useEffect(() => {
    let alive = true;
    // Fire-and-forget: the body catches its own errors, and `alive` drops results after unmount.
    void (async () => {
      try {
        const d = await resolvePage(pageSlug);
        if (!alive) return;
        setS({ loading: false, error: null, page: d.page || null, dataAccess: d.data_access || [], actions: pageActions(d) });
      } catch (error) { if (alive) setS((x) => ({ ...x, loading: false, error: error.message || String(error) })); }
    })();
    return () => { alive = false; };
  }, [pageSlug]);

  const da = s.dataAccess || [];
  const recordActions = (s.actions || []).filter(isRecordAction);
  // The stock table's domain source (F20, D-100): the one the record actions write to (their slug), else the
  // first the user can read, else the first declared; and the same source only when the user can read it.
  const domains = da.filter((x) => x.source_type === 'domain');
  const targets = new Set(recordActions.map((a) => a.slug));
  const domainDecl = domains.find((x) => targets.has(x.domain)) || domains.find(canRead) || domains[0] || null;
  const domainSrc = canRead(domainDecl) ? domainDecl : null;
  const unreadable = Boolean(domainDecl) && !domainSrc;
  const viewSrc = da.find((x) => x.source_type === 'view' && x.read);
  // Form gates decide whether a form opens; they are never drawn as buttons (D-100).
  const shownActions = (s.actions || []).filter((a) => !isFormGate(a));
  const useCrud = Boolean(domainDecl) && recordActions.length > 0;
  // The stock table's fallback fields come from its own domain (write_attributes when unreadable), never a view.
  const { fields, searchField, detailPage, formPage, form, actionLabels } = pageSpec(pageSlug, useCrud ? domainDecl : (domainSrc || viewSrc));

  useEffect(() => {
    if (s.loading || s.error || useCrud) return;
    const src = domainSrc || viewSrc;
    if (!src) return;
    let alive = true;
    void (async () => {
      setGrid((g) => ({ ...g, columns: fields, loading: true }));
      try {
        const { rows } = src.source_type === 'domain'
          ? await coreDataRead({ domain: src.domain, system: src.system, limit: 25, offset: 0, count_mode: 'auto' })
          : await executeView(src.source_slug, {}, { limit: 25 });
        if (alive) setGrid({ rows, columns: fields, loading: false });
      } catch (error) { if (alive) setS((x) => ({ ...x, error: writeErrorText(error, error.message || String(error)) })); }
    })();
    return () => { alive = false; };
  }, [s.loading, s.error, pageSlug, useCrud]);

  if (s.loading) return <Loader />;
  if (s.error) return <Alert color="red" title="Failed to load page">{s.error}</Alert>;

  let gridBody;
  if (grid.loading) gridBody = <Loader />;
  else if (grid.columns.length || grid.rows.length) gridBody = <DataTable columns={grid.columns} rows={grid.rows} navigate={navigate} detailPage={detailPage} />;
  else if (unreadable) gridBody = <Text c="dimmed">{NO_PERMISSION}</Text>;
  else gridBody = <Text c="dimmed">No readable data source for this page yet.</Text>;

  return (
    <Stack>
      <Title order={3}>{s.page?.identity?.name || pageSlug}</Title>
      {s.page?.identity?.description && <Text c="dimmed">{s.page.identity.description}</Text>}
      {useCrud ? (
        <RecordCrud domain={domainDecl.domain} system={domainDecl.system} fields={fields} actions={s.actions} searchField={searchField} navigate={navigate} detailPage={detailPage} formPage={formPage} access={domainDecl} pageSlug={pageSlug} form={form} actionLabels={actionLabels} />
      ) : (
        <>
          {/* As RecordCrud shows a non-record action: disabled, since nothing here can run it. */}
          {shownActions.length > 0 && (
            <Group>
              {shownActions.map((a) => (
                <Button key={a.action_key} disabled variant="default" leftSection={buttonIcon(a.action_key)} title={isRecordAction(a) ? NO_DOMAIN_TITLE : NON_RECORD_TITLE}>{actionLabel(a, actionLabels)}</Button>
              ))}
            </Group>
          )}
          {gridBody}
        </>
      )}
    </Stack>
  );
}
