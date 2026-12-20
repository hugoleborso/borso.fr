import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HomeScreen } from './components/organisms/HomeScreen';
import './i18n/i18n.setup';
import './styles/tokens.css';

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <HomeScreen />
  </StrictMode>,
);
