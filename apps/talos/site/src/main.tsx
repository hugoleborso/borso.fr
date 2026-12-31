import './observability/error-reporting.setup';
import { keepLargeTextInItsBox } from '@borso/shared/fitted-text/fitted-text';
import { followPageSlide } from '@borso/shared/page-slide/page-slide';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/400-italic.css';
import '@fontsource/atkinson-hyperlegible-next/500.css';
import '@fontsource/atkinson-hyperlegible-next/600.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/atkinson-hyperlegible-mono/400.css';
import '@fontsource/atkinson-hyperlegible-mono/500.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { OpeningOverlay } from './components/organisms/OpeningOverlay';
import './i18n/i18n.setup';
import 'react-diff-view/style/index.css';
import './styles/tokens.css';
import { shouldOpenThisLoad, isMotionReduced } from './lib/opening.adapter';
import { queryClient } from './lib/query-client.setup';
import { preloadScreensWhenIdle } from './screen-loaders.setup';
import { registerServiceWorker } from '@borso/shared/service-worker/service-worker';

keepLargeTextInItsBox();
followPageSlide();

registerServiceWorker(import.meta.env.DEV);
preloadScreensWhenIdle();

const playsOpening = shouldOpenThisLoad(isMotionReduced());

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      {playsOpening ? <OpeningOverlay /> : null}
    </QueryClientProvider>
  </StrictMode>,
);
