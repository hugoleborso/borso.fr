import './observability/error-reporting.setup';
import { QueryClientProvider } from '@tanstack/react-query';
import i18next from 'i18next';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from './components/organisms/AppErrorBoundary';
import './i18n/i18n.setup';
import { queryClient } from './lib/query-client.setup';
import './styles/tokens.css';

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <h1>{i18next.t('app.name')}</h1>
      </QueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
);
