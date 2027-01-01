/// <reference path="../../../../packages/shared/build/public-worker-globals.d.ts" />
const NOTIFICATION_ICON = '/icons/icon-192.png';
const DEFAULT_NOTIFICATION_URL = '/';

/** @type {(value: unknown, fallback: string) => string} */
function readText(value, fallback) {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/** @type {(data: PushMessageData | null) => Record<string, unknown>} */
function readPushPayload(data) {
  if (data === null || data === undefined) return {};
  try {
    const payload = data.json();
    return payload !== null && typeof payload === 'object' ? payload : {};
  } catch {
    return {};
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  const payload = readPushPayload(event.data);
  const tag = readText(payload.tag, '');
  event.waitUntil(
    self.registration.showNotification(readText(payload.title, 'Last Loop Lépin'), {
      body: readText(payload.body, ''),
      icon: NOTIFICATION_ICON,
      badge: NOTIFICATION_ICON,
      ...(tag.length > 0 ? { tag, renotify: true } : {}),
      data: { url: readText(payload.url, DEFAULT_NOTIFICATION_URL) },
    }),
  );
});

/** @type {(targetUrl: string) => Promise<WindowClient | null>} */
async function focusOrOpen(targetUrl) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const existing = windows.find((client) => 'focus' in client);
  if (existing === undefined) return self.clients.openWindow(targetUrl);
  const focused = await existing.focus();
  if ('navigate' in focused) await focused.navigate(targetUrl).catch(() => undefined);
  return focused;
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  /** @type {Record<string, unknown>} */
  const data = event.notification.data ?? {};
  event.waitUntil(focusOrOpen(readText(data.url, DEFAULT_NOTIFICATION_URL)));
});
