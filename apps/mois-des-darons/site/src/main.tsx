import './observability/error-reporting.setup';
import { keepLargeTextInItsBox } from '@borso/shared/fitted-text/fitted-text';
import { followPageSlide } from '@borso/shared/page-slide/page-slide';
import '@fontsource-variable/archivo/wght.css';
import '@fontsource/anton/latin-400.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from './components/organisms/AppErrorBoundary';
import './i18n/i18n.setup';
import { queryClient } from './lib/query-client.setup';
import './lib/service-worker.setup';
import { RootPage } from './routes/RootPage';
import './styles/tokens.css';

keepLargeTextInItsBox();
followPageSlide();

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RootPage />
      </QueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
);
