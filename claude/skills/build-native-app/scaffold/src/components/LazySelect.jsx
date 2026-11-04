import React, { useRef, useState } from 'react';
import { Loader, MultiSelect, Select } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { lazySource, useLazyOptions, useOptionLabels } from '../pivotly/lazyOptions';

// A select (or, with `multiple`, a multi-select) over a lazy source (D-63, src/pivotly/lazyOptions.js):
// nothing loads until it opens; then the options come a page at a time, the next page loading when the list
// scrolls near its end; typing searches on the server (debounced) and restarts the paging. Give it a field
// spec (`field`: a dynamic picklist, an fk, an optionsSource of kind 'domain') or a `source` from lazySource.
// A selected value that is not among the loaded options shows the label its source can look up, else the
// value itself.
const NEAR_END = 48;

export function LazySelect({ field, source: given, label, value, onChange, error, required, multiple = false, placeholder, ...rest }) {
  const source = given || lazySource(field);
  const [search, setSearch] = useState('');
  const [opened, setOpened] = useState(false);
  const viewport = useRef(null);
  const known = useRef(new Map()); // value → label, kept across renders
  const chosen = known.current;
  const selected = multiple ? (value || []) : [value].filter((v) => v != null);

  // Mantine writes the chosen label into the search box (the value itself when no label is known, such as a
  // data_view picklist's saved value): that is not a search.
  const labelOfValue = (v) => chosen.get(String(v)) ?? String(v);
  const typed = !multiple && value != null && search === labelOfValue(value) ? '' : search;
  const [debounced] = useDebouncedValue(typed, 250);
  const list = useLazyOptions(source, debounced, { enabled: opened || Boolean(debounced) });
  for (const o of list.options) chosen.set(String(o.value), o.label);
  const loaded = new Set(list.options.map((o) => String(o.value)));
  const missing = selected.filter((v) => !loaded.has(String(v)));
  const labels = useOptionLabels(source, missing);
  for (const v of missing) {
    const found = labels.data?.[String(v)];
    if (found != null) chosen.set(String(v), found);
  }

  const data = list.options.map((o) => ({ value: String(o.value), label: o.label }));
  for (const v of missing) data.unshift({ value: String(v), label: chosen.get(String(v)) ?? String(v) });

  const onScroll = ({ y }) => {
    const el = viewport.current;
    if (el && list.hasNextPage && !list.isFetchingNextPage && y + el.clientHeight >= el.scrollHeight - NEAR_END) list.fetchNextPage();
  };
  let nothingFound = 'No matches';
  if (!opened && !debounced) nothingFound = 'Type to search…';
  else if (list.isFetching) nothingFound = 'Loading…';
  else if (list.error) nothingFound = 'The options could not be loaded';

  const common = {
    label: label ?? field?.label ?? field?.name,
    required,
    error,
    placeholder,
    data,
    searchable: true,
    searchValue: search,
    onSearchChange: setSearch,
    onDropdownOpen: () => setOpened(true),
    filter: ({ options }) => options, // the server searches; no filtering in the browser
    maxDropdownHeight: 280,
    scrollAreaProps: { viewportRef: viewport, onScrollPositionChange: onScroll },
    rightSection: list.isFetching ? <Loader size="xs" /> : undefined,
    nothingFoundMessage: nothingFound,
    ...rest,
  };
  if (multiple) {
    return <MultiSelect {...common} clearable value={selected.map(String)} onChange={onChange} />;
  }
  return <Select {...common} clearable value={value != null ? String(value) : null} onChange={onChange} />;
}
