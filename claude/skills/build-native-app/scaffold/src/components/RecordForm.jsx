import React, { useState } from 'react';
import { Stack, Select, Button, Group } from '@mantine/core';
import { TypedInput } from './TypedInput';
import { useQueries } from '@tanstack/react-query';
import { validateRecord } from '../pivotly/schema';
import { loadOptions, picklistOptionsKey } from '../pivotly/options';
import { lazySource } from '../pivotly/lazyOptions';
import { LazySelect } from './LazySelect';
import { GatedButton } from './GatedButton';
import { buttonIcon } from './ButtonIcon';
import { NO_PERMISSION } from '../pivotly/access';

const FIELDSET_STYLE = { border: 0, padding: 0, margin: 0, minWidth: 0 };

// Which fields load lazily vs. preloaded:
//  - a dynamic picklist, an fk, an optionsSource of kind 'domain' → LazySelect: paged, searched on the server
//    (src/pivotly/lazyOptions.js, D-63)
//  - static picklist / static options / a data-view optionsSource → a preloaded list, searched in the browser
// Query key for a preloaded option list: a picklist's comes from picklistOptionsKey (options.js), shared with
// the table's label map (RecordCrud) and usePicklist, except for a field with an optionsSource fallback,
// which gets its own.
function optionsKey(f) {
  if (f.picklist?.slug) {
    return picklistOptionsKey(f);
  }
  return ['fieldOptions', f.name];
}

// Permissions (D-100): submitAllowed={false} disables Save with the permission message (no create or update
// right: the record action is not enabled, or the domain's data access refuses the write, canWrite in
// access.js); disabled={true} disables the whole form, its fields and Save, with the same message on both (an
// inline form whose form gate the user lacks, formGate in access.js).
// canEdit(name) false (canWriteField in access.js): that field is disabled with the same message and not validated,
// since the platform would drop its value without an error (D-325).
// busy={true} (a save running) disables Save, so a second click cannot write twice, and Cancel, since the answer
// would close the form opened next (D-333).
export function RecordForm({ fields = [], initial = {}, onSubmit, onCancel, submitLabel = 'Save', submitAllowed = true, disabled = false, busy = false, canEdit = () => true }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});

  // Preload options only for the static fields; lazy fields page in LazySelect.
  const optFields = fields.filter((f) => !lazySource(f) && (Array.isArray(f.options) || f.optionsSource || f.picklist));
  const queries = useQueries({
    queries: optFields.map((f) => ({ queryKey: optionsKey(f), queryFn: () => loadOptions(f), staleTime: 5 * 60_000 })),
  });
  const opts = {};
  optFields.forEach((f, i) => { opts[f.name] = queries[i].data || []; });

  // A number field's arrows still react to the mouse inside a disabled fieldset.
  const set = (k, v) => { if (!disabled && canEdit(k)) setValues((s) => ({ ...s, [k]: v })); };
  const submit = () => {
    const e = validateRecord(fields.filter((f) => canEdit(f.name)), values);
    setErrors(e);
    if (Object.keys(e).length === 0) onSubmit?.(values);
  };

  return (
    <Stack maw={520}>
      {/* A disabled fieldset disables every input inside it, the stock and the lazy selects alike. */}
      <fieldset disabled={disabled} style={FIELDSET_STYLE} title={disabled ? NO_PERMISSION : undefined}>
        <Stack>
          {fields.map((f) => (
            <fieldset key={f.name} disabled={!canEdit(f.name)} style={FIELDSET_STYLE} title={canEdit(f.name) ? undefined : NO_PERMISSION}>
              {lazySource(f)
                ? <LazySelect field={f} required={f.required} value={values[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)} />
                : <Field f={f} value={values[f.name]} error={errors[f.name]} options={opts[f.name]} onChange={(v) => set(f.name, v)} />}
            </fieldset>
          ))}
        </Stack>
      </fieldset>
      <Group>
        <GatedButton allowed={submitAllowed && !disabled} disabled={busy} loading={busy} leftSection={buttonIcon('save')} onClick={submit}>{submitLabel}</GatedButton>
        {onCancel && <Button variant="default" disabled={busy} leftSection={buttonIcon('cancel')} onClick={onCancel}>Cancel</Button>}
      </Group>
    </Stack>
  );
}

function Field({ f, value, error, options, onChange }) {
  const label = f.label || f.name;
  const hasOptions = options?.length || f.picklist;
  if (hasOptions) {
    const data = (options || []).filter((o) => o.value != null).map((o) => ({ value: String(o.value), label: o.label }));
    return <Select label={label} required={f.required} error={error} data={data} value={value != null ? String(value) : null} onChange={onChange} searchable clearable nothingFoundMessage="No options" />;
  }
  // Every other field: the input its type, its `input` or its `format` picks (TypedInput, D-74).
  return <TypedInput field={f} label={label} required={f.required} error={error} value={value} onChange={onChange} />;
}
