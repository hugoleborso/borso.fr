import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';

export interface TimedOffer<TValue> {
  readonly offered: TValue | null;
  readonly present: (value: TValue) => void;
  readonly withdraw: (value: TValue) => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useTimedOffer<TValue>(durationMs: number): TimedOffer<TValue> {
  const { settledValue, read, settleNow, settleLater } = useSettledValue<TValue | null>(
    null,
    durationMs,
  );
  return {
    offered: settledValue,
    present: (value) => {
      settleNow(value);
      settleLater(null);
    },
    withdraw: (value) => {
      const isStillOffered = read() === value;
      if (isStillOffered) settleNow(null);
    },
  };
}
