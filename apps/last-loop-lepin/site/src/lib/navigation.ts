import { listWhen } from './optional.utils';

type Listener = () => void;

const listeners = new Set<Listener>();

function notifyListeners(): void {
  for (const listener of listeners) listener();
}

// @FollowsBlueprint external-store-module
export function subscribeLocation(listener: Listener): () => void {
  listeners.add(listener);
  globalThis.addEventListener('popstate', notifyListeners);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener('popstate', notifyListeners);
  };
}

export function readPathname(): string {
  return globalThis.location.pathname;
}

export function readServerPathname(): string {
  return '/';
}

export function readSearch(): string {
  return globalThis.location.search;
}

export function readServerSearch(): string {
  return '';
}

export function replaceLocation(path: string): void {
  globalThis.history.replaceState({}, '', path);
  notifyListeners();
}

export function navigate(path: string): void {
  const { pathname, search } = globalThis.location;
  for (const target of listWhen(`${pathname}${search}` !== path, path)) {
    globalThis.history.pushState({}, '', target);
    notifyListeners();
  }
}
