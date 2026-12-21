import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EntryScreen } from './components/organisms/EntryScreen';
import './i18n/i18n.setup';
import './styles/tokens.css';
import { registerServiceWorker } from './sw/service-worker.setup';

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <EntryScreen />
  </StrictMode>,
);

registerServiceWorker();
