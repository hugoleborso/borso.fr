import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RootPage } from './routes/RootPage';
import './i18n/i18n.setup';
import { queryClient } from './lib/query-client.setup';
import { prepareFigureImages } from './lib/board/figure-images.store';
import { unlockTableSoundOnGestures } from './lib/table-sound.adapter';
import './styles/tokens.css';
import { registerServiceWorker } from './sw/service-worker.setup';

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

void prepareFigureImages();

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RootPage />
    </QueryClientProvider>
  </StrictMode>,
);

registerServiceWorker();
unlockTableSoundOnGestures();
