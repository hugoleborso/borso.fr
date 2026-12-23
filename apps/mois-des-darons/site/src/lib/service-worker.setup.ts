/** @DependsOnExternal browser-service-worker */

import { SERVICE_WORKER_ADDRESS } from './push-subscription.adapter';

function registerServiceWorker(): void {
  navigator.serviceWorker.register(SERVICE_WORKER_ADDRESS).catch((error: unknown) => {
    console.warn('service worker registration failed', error);
  });
}

const canRegister = import.meta.env.PROD && 'serviceWorker' in navigator;

if (canRegister) {
  window.addEventListener('load', registerServiceWorker, { once: true });
}
