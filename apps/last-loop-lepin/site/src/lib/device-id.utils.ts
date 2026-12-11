export interface DeviceIdStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => boolean;
}

export const DEVICE_ID_STORAGE_KEY = 'last-loop-lepin.device-id';

const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function readStoredDeviceId(storage: Pick<DeviceIdStorage, 'getItem'>): string | null {
  const stored = storage.getItem(DEVICE_ID_STORAGE_KEY);
  if (stored !== null && DEVICE_ID_PATTERN.test(stored)) return stored;
  return null;
}

// @FollowsBlueprint injected-storage-slice
export function readOrCreateDeviceId(storage: DeviceIdStorage, createId: () => string): string {
  const stored = readStoredDeviceId(storage);
  if (stored !== null) return stored;
  const created = createId();
  storage.setItem(DEVICE_ID_STORAGE_KEY, created);
  return created;
}
