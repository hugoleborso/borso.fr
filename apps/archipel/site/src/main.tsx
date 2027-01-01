import './observability/error-reporting.setup';
import { QueryClientProvider } from '@tanstack/react-query';
import { keepLargeTextInItsBox } from '@borso/shared/fitted-text/fitted-text';
import { followPageSlide } from '@borso/shared/page-slide/page-slide';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RootPage } from './routes/RootPage';
import './i18n/i18n.setup';
import { queryClient } from './lib/query-client.setup';
import { prepareBoardImages } from './lib/board/figure-images.store';
import { unlockTableSoundOnGestures } from './lib/table-sound.adapter';
import './styles/tokens.css';
import { registerServiceWorker } from '@borso/shared/service-worker/service-worker';

keepLargeTextInItsBox();
followPageSlide();

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

void prepareBoardImages();

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RootPage />
    </QueryClientProvider>
  </StrictMode>,
);

registerServiceWorker(import.meta.env.DEV);
unlockTableSoundOnGestures();
