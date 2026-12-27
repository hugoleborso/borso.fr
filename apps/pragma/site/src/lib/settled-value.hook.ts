import { createSettledValue, type SettledValue } from '@borso/shared/settled-value/settled-value';
import { useState, useSyncExternalStore } from 'react';

interface SettledValueInReact<Value> extends Pick<
  SettledValue<Value>,
  'settleLater' | 'settleNow'
> {
  readonly settledValue: Value;
}

// @FollowsBlueprint hook-external-store
export function useSettledValue<Value>(
  initialValue: Value,
  delayMs: number,
): SettledValueInReact<Value> {
  const [store] = useState(() => createSettledValue(initialValue, delayMs));
  const settledValue = useSyncExternalStore(store.subscribe, store.read);
  return { settledValue, settleLater: store.settleLater, settleNow: store.settleNow };
}
