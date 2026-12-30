import './observability/error-reporting.setup';
import { keepLargeTextInItsBox } from '@borso/shared/fitted-text/fitted-text';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/geist/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppErrorBoundary } from './components/organisms/AppErrorBoundary';
import './i18n/i18n.setup';
import './styles/tokens.css';
import { captureInstallPrompt } from './lib/install-prompt.adapter';
import { startSessionBand } from './lib/band/band.setup';
import { startLiveInvalidation } from './lib/live-invalidation.setup';
import {
  queryCachePersistOptions,
  queryClient,
  readAgainWhenMemberReturns,
} from './lib/query-client.setup';
import { holdLayoutThroughPress } from './lib/press-while-typing.adapter';
import { startTakeQueue } from './lib/take-queue.setup';
import { keepFocusedFieldAboveKeyboard } from './lib/keyboard-reveal.adapter';
import { watchScreenPlacement } from './lib/screen-placement.adapter';
import { liftSheetsAboveKeyboard } from './lib/visual-viewport.adapter';
import { registerServiceWorker } from '@borso/shared/service-worker/service-worker';

keepLargeTextInItsBox();

registerServiceWorker(import.meta.env.DEV);
startTakeQueue();
captureInstallPrompt();
startLiveInvalidation();
readAgainWhenMemberReturns();
liftSheetsAboveKeyboard();
keepFocusedFieldAboveKeyboard();
holdLayoutThroughPress();
watchScreenPlacement();

function openBand(): void {
  startSessionBand(queryClient);
}

/**
 * @Blueprint site-entrypoint
 * @BlueprintName Site Entry Point
 * @BlueprintUsage Use for the module a browser loads first, which mounts React and nothing else.
 * @BlueprintDescription Imports the translation setup and the token stylesheet for their side effects, starts the worker, then mounts one component tree under the providers the whole application shares. The missing root element throws rather than failing silently, and every provider is created in its own module so this file holds configuration for nothing.
 */
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={queryCachePersistOptions}
        onSuccess={openBand}
        onError={openBand}
      >
        <App />
      </PersistQueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
);
