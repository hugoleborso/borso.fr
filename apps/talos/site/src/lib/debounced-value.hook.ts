import { createSettledValue } from '@borso/shared/settled-value/settled-value';
import { useState, useSyncExternalStore } from 'react';

export interface DebouncedValue<Value> {
  readonly value: Value;
  readonly settledValue: Value;
  readonly onValueChanged: (value: Value) => void;
}

// @FollowsBlueprint hook-external-store
export function useDebouncedValue<Value>(
  initialValue: Value,
  delayMs: number,
): DebouncedValue<Value> {
  const [value, setValue] = useState(initialValue);
  const [store] = useState(() => createSettledValue(initialValue, delayMs));
  const settledValue = useSyncExternalStore(store.subscribe, store.read);

  return {
    value,
    settledValue,
    onValueChanged: (nextValue) => {
      setValue(nextValue);
      store.settleLater(nextValue);
    },
  };
}
