/**
 * @DependsOnExternal browser-local-storage
 * @DependsOnExternal browser-session-storage
 */

type StorageArea = 'localStorage' | 'sessionStorage';

export interface BrowserStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => boolean;
  removeItem: (key: string) => void;
}

function didWrite(write: () => void): boolean {
  try {
    write();
    return true;
  } catch {
    return false;
  }
}

function openStorageArea(area: StorageArea): BrowserStorage {
  return {
    getItem: (key) => {
      try {
        return window[area].getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => didWrite(() => window[area].setItem(key, value)),
    removeItem: (key) => {
      didWrite(() => window[area].removeItem(key));
    },
  };
}

/**
 * @Blueprint adapter-browser-storage
 * @BlueprintName The One Browser Storage Adapter
 * @BlueprintUsage Use as the only file that names `localStorage` or `sessionStorage`. Every site imports `deviceStorage` or `tabStorage` from `@borso/shared/persistence/browser/browser-storage`, and `borso/no-browser-storage-outside-adapter` refuses the global anywhere in an app's site.
 * @BlueprintDescription Reaches the storage area on every call rather than once at import, and wraps each call in its own `try`, because private browsing, a sandboxed frame and a full quota all throw, on the property read as well as on the method, and the application has to keep working without persistence. A read that fails answers `null`, the same as a key never written. A write answers whether it happened, so a caller that must tell the person their choice was not kept can, and every other caller ignores the answer. The value goes in and comes out as text, and `stored-value.core.ts` beside it parses it one entry at a time.
 */
export const deviceStorage: BrowserStorage = openStorageArea('localStorage');

export const tabStorage: BrowserStorage = openStorageArea('sessionStorage');
