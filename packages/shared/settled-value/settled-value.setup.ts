export interface SettledValue<Value> {
  readonly read: () => Value;
  readonly subscribe: (onSettled: () => void) => () => void;
  readonly settleLater: (value: Value) => void;
  readonly settleNow: (value: Value) => void;
}

// @FollowsBlueprint machine-singleton
export function createSettledValue<Value>(
  initialValue: Value,
  delayMs: number,
): SettledValue<Value> {
  const listeners = new Set<() => void>();
  let settledValue = initialValue;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const settleNow = (value: Value): void => {
    clearTimeout(timer);
    settledValue = value;
    for (const onSettled of listeners) onSettled();
  };

  return {
    read: () => settledValue,
    subscribe: (onSettled) => {
      listeners.add(onSettled);
      return () => {
        listeners.delete(onSettled);
        if (listeners.size === 0) clearTimeout(timer);
      };
    },
    settleLater: (value) => {
      clearTimeout(timer);
      timer = setTimeout(() => settleNow(value), delayMs);
    },
    settleNow,
  };
}
