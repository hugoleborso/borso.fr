import { createContext, runInContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import serviceWorkerSource from '../../public/sw.js?raw';

type Listener = (event: unknown) => void;

function loadServiceWorker(windows: readonly unknown[] = []) {
  const listeners = new Map<string, Listener>();
  const showNotification = vi.fn(() => Promise.resolve());
  const openWindow = vi.fn(() => Promise.resolve(null));
  const self = {
    addEventListener: (name: string, listener: Listener) => listeners.set(name, listener),
    skipWaiting: vi.fn(),
    registration: { showNotification },
    clients: { claim: vi.fn(), matchAll: () => Promise.resolve(windows), openWindow },
  };
  runInContext(serviceWorkerSource, createContext({ self }));
  const dispatch = async (name: string, event: Readonly<Record<string, unknown>>) => {
    const waited: unknown[] = [];
    listeners.get(name)?.({ ...event, waitUntil: (work: unknown) => waited.push(work) });
    await Promise.all(waited);
  };
  return { listeners, dispatch, showNotification, openWindow };
}

// @FollowsBlueprint test-node-adapter
describe('sw.js, the worker that ships', () => {
  it('listens to alerts and keeps nothing of the site', () => {
    expect([...loadServiceWorker().listeners.keys()].toSorted()).toEqual([
      'activate',
      'install',
      'notificationclick',
      'push',
    ]);
    expect(serviceWorkerSource).not.toContain('caches');
  });

  it('shows the alert it receives, and a plain one when it cannot be read', async () => {
    const worker = loadServiceWorker();
    const alert = {
      title: 'À voter',
      body: 'Nettoyer le garage',
      url: '/?ecran=taches',
      tag: 't1',
    };
    await worker.dispatch('push', { data: { json: () => alert } });
    await worker.dispatch('push', { data: null });
    expect(worker.showNotification.mock.calls).toMatchObject([
      ['À voter', { body: 'Nettoyer le garage', tag: 't1', data: { url: '/?ecran=taches' } }],
      ['Mois des darons', { body: '', data: { url: '/' } }],
    ]);
  });

  it('opens the page of the alert, in the window already open when there is one', async () => {
    const notification = { close: vi.fn(), data: { url: '/?ecran=taches' } };
    const closed = loadServiceWorker();
    await closed.dispatch('notificationclick', { notification });
    expect(closed.openWindow).toHaveBeenCalledWith('/?ecran=taches');

    const navigate = vi.fn(() => Promise.resolve());
    const opened = loadServiceWorker([{ focus: () => Promise.resolve({ navigate }) }]);
    await opened.dispatch('notificationclick', { notification });
    expect(navigate).toHaveBeenCalledWith('/?ecran=taches');
    expect(opened.openWindow).not.toHaveBeenCalled();
  });
});
