import React from 'react';
import ReactDOM from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
// The app's own styles, after Mantine's (D-62): src/styles/fonts.css imports the design's font from npm;
// src/styles/app.css holds @font-face rules, Mantine CSS variables per colour scheme and body basics; a page's
// or the layout's own look is a CSS module beside it.
import './styles/fonts.css';
import './styles/app.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PivotlyProvider } from './pivotly/PivotlyProvider';
import { appTheme } from './pivotly/theme';
// Shipped as is, so it is there whatever theme.js the app keeps (D-102).
import { appCssVariables } from './pivotly/palette';
import design from './pivotly/design.json';
import App from './App';

// The colour scheme comes from the design (src/pivotly/design.json): "light" or "dark" when the design has
// only that one, "auto" (the user's system setting) otherwise.
const COLOR_SCHEME = ['light', 'dark'].includes(design.colorScheme) ? design.colorScheme : 'auto';

// Caching layer: on-demand fetches, cached across navigation (return to a page is instant, then
// revalidated). Options/FK labels are long-lived; record lists are short-lived.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,        // treat data fresh for 30s (no refetch on remount within window)
      gcTime: 5 * 60_000,       // keep cache 5min after last use (fast back-navigation)
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => (error?.status >= 400 && error?.status < 500 ? false : failureCount < 1), // K-09: don't retry 4xx (validation/permission); retry once on 5xx/network
    },
    mutations: { networkMode: 'always' }, // offline: a write fails now, and is never sent later (D-331)
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={appTheme} cssVariablesResolver={appCssVariables} defaultColorScheme={COLOR_SCHEME} forceColorScheme={COLOR_SCHEME === 'auto' ? undefined : COLOR_SCHEME}>
      <QueryClientProvider client={queryClient}>
        <PivotlyProvider>
          <App />
        </PivotlyProvider>
      </QueryClientProvider>
    </MantineProvider>
  </React.StrictMode>,
);
