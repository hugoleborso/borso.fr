import './observability/error-reporting.setup';
import { keepLargeTextInItsBox } from '@borso/shared/fitted-text/fitted-text';
import { followPageSlide } from '@borso/shared/page-slide/page-slide';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route } from 'react-router-dom';
import { TracedRoutes } from './observability/error-reporting.adapter';
import { RootPage } from './routes/RootPage';
import { AppErrorBoundary } from './components/organisms/AppErrorBoundary';
import './i18n/i18n.setup';
import './styles/tokens.css';
import { buildQueryClient } from '@borso/shared/query-cache/query-client';
import { registerServiceWorker } from '@borso/shared/service-worker/service-worker';

const GAME_STATE_STALE_TIME_MS = 2_000;

const queryClient = buildQueryClient({ staleTime: GAME_STATE_STALE_TIME_MS, retry: 1 });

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
        <BrowserRouter>
          <TracedRoutes>
            <Route path="*" element={<RootPage />} />
          </TracedRoutes>
        </BrowserRouter>
      </QueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
);

registerServiceWorker(import.meta.env.DEV);
