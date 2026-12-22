import './observability/error-reporting.setup';
import { registerSW } from 'virtual:pwa-register';
import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/i18n/i18n';
import { OpeningTrainerPage } from '@/routes/OpeningTrainerPage';
import '@/review/sync.setup';
import { dressDocumentInStoredLook } from '@/state/appState';
import './styles/tokens.css';

dressDocumentInStoredLook();
registerSW();

// @FollowsBlueprint site-entrypoint
const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <OpeningTrainerPage />
    </React.StrictMode>,
  );
}
