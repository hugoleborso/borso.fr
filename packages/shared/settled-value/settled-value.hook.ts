import { useState, useSyncExternalStore } from 'react';
import { createSettledValue, type SettledValue } from './settled-value.setup';

// @FollowsBlueprint hook-external-store
export function useSettledValue<Value>(
  initialValue: Value,
  delayMs: number,
): SettledValue<Value> & { readonly settledValue: Value } {
  const [store] = useState(() => createSettledValue(initialValue, delayMs));
  return { ...store, settledValue: useSyncExternalStore(store.subscribe, store.read) };
}
