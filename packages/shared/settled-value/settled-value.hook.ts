import { useState, useSyncExternalStore } from 'react';
import { createSettledValue, type SettledValue } from './settled-value.setup';

interface SettledValueInReact<Value> extends SettledValue<Value> {
  readonly settledValue: Value;
}

// @FollowsBlueprint hook-external-store
export function useSettledValue<Value>(
  initialValue: Value,
  delayMs: number,
): SettledValueInReact<Value> {
  const [store] = useState(() => createSettledValue(initialValue, delayMs));
  return { ...store, settledValue: useSyncExternalStore(store.subscribe, store.read) };
}
