import React from 'react';
import ReactDOM from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PivotlyProvider } from './pivotly/PivotlyProvider';
import { appTheme } from './pivotly/theme';
import App from './App';

// Caching layer: on-demand fetches, cached across navigation (return to a page is instant, then
// revalidated). Options/FK labels are long-lived; record lists are short-lived.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,        // treat data fresh for 30s (no refetch on remount within window)
      gcTime: 5 * 60_000,       // keep cache 5min after last use (fast back-navigation)
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => (error?.status >= 400 && error?.status < 500 ? false : failureCount < 1), // D-35: don't retry 4xx (validation/permission); retry once on 5xx/network
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={appTheme} defaultColorScheme="auto">
      <QueryClientProvider client={queryClient}>
        <PivotlyProvider>
          <App />
        </PivotlyProvider>
      </QueryClientProvider>
    </MantineProvider>
  </React.StrictMode>,
);
