async function unsubscribeFromPush() {
  if (!self.registration.pushManager) return;
  const subscription = await self.registration.pushManager.getSubscription();
  if (subscription) await subscription.unsubscribe();
}

async function deleteCaches() {
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
}

async function retire() {
  await Promise.allSettled([unsubscribeFromPush(), deleteCaches()]);
  await self.registration.unregister();
  const windows = await self.clients.matchAll({ type: 'window' });
  await Promise.allSettled(windows.map((client) => client.navigate(client.url)));
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(retire());
});
