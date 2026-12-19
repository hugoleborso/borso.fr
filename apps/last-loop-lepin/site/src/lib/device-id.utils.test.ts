import { describe, expect, it } from 'vitest';
import {
  DEVICE_ID_STORAGE_KEY,
  type DeviceIdStorage,
  readOrCreateDeviceId,
  readStoredDeviceId,
} from './device-id.utils';

const KEPT_ID = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d';
const NEW_ID = '0b7e2a1c-9d3f-4e5a-8b6c-1d2e3f4a5b6c';

function buildStorage(initial: string | null) {
  const written = new Map<string, string>();
  const storage: DeviceIdStorage = {
    getItem: (key) => written.get(key) ?? (key === DEVICE_ID_STORAGE_KEY ? initial : null),
    setItem: (key, value) => {
      written.set(key, value);
      return true;
    },
  };
  return { storage, written };
}

// @FollowsBlueprint test-pure-unit
describe('readOrCreateDeviceId', () => {
  it('keeps the id this browser already holds', () => {
    const { storage, written } = buildStorage(KEPT_ID);
    expect(readOrCreateDeviceId(storage, () => NEW_ID)).toBe(KEPT_ID);
    expect(written.size).toBe(0);
  });

  it('creates and stores an id on the first visit', () => {
    const { storage, written } = buildStorage(null);
    expect(readOrCreateDeviceId(storage, () => NEW_ID)).toBe(NEW_ID);
    expect(written.get(DEVICE_ID_STORAGE_KEY)).toBe(NEW_ID);
    expect(readOrCreateDeviceId(storage, () => KEPT_ID)).toBe(NEW_ID);
  });

  it('replaces a stored value that is not an id the server accepts', () => {
    const { storage } = buildStorage('device-1');
    expect(readOrCreateDeviceId(storage, () => NEW_ID)).toBe(NEW_ID);
  });
});

describe('readStoredDeviceId', () => {
  it('answers the id this browser already holds', () => {
    expect(readStoredDeviceId(buildStorage(KEPT_ID).storage)).toBe(KEPT_ID);
  });

  it('answers nothing and writes nothing on a browser that never followed or subscribed', () => {
    const { storage, written } = buildStorage(null);
    expect(readStoredDeviceId(storage)).toBeNull();
    expect(written.size).toBe(0);
  });

  it('answers nothing for a stored value that is not an id', () => {
    expect(readStoredDeviceId(buildStorage('device-1').storage)).toBeNull();
  });
});
