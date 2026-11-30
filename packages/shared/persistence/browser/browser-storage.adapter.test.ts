import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceStorage, tabStorage } from './browser-storage.adapter';

function refuse(): never {
  throw new Error('blocked');
}

describe('the storage this device keeps', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads back what was written', () => {
    expect(deviceStorage.setItem('key', 'value')).toBe(true);
    expect(deviceStorage.getItem('key')).toBe('value');
  });

  it('forgets what was removed', () => {
    deviceStorage.setItem('key', 'value');
    deviceStorage.removeItem('key');
    expect(deviceStorage.getItem('key')).toBeNull();
  });

  it('reads nothing and keeps nothing when every call refuses', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(refuse);
    expect(deviceStorage.getItem('key')).toBeNull();
    expect(deviceStorage.setItem('key', 'value')).toBe(false);
    expect(() => deviceStorage.removeItem('key')).not.toThrow();
  });

  it('reads nothing and keeps nothing when the browser refuses the storage itself', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(refuse);
    expect(deviceStorage.getItem('key')).toBeNull();
    expect(deviceStorage.setItem('key', 'value')).toBe(false);
    expect(() => deviceStorage.removeItem('key')).not.toThrow();
  });
});

describe('the storage this tab keeps', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads back what was written, apart from the device storage', () => {
    expect(tabStorage.setItem('key', 'value')).toBe(true);
    expect(tabStorage.getItem('key')).toBe('value');
    expect(deviceStorage.getItem('key')).toBeNull();
  });

  it('reads nothing and keeps nothing when the browser refuses the storage itself', () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(refuse);
    expect(tabStorage.getItem('key')).toBeNull();
    expect(tabStorage.setItem('key', 'value')).toBe(false);
  });
});
