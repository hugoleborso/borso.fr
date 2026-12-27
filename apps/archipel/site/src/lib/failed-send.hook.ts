import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { REFUSAL_SHOWN_MILLISECONDS } from './log-order.core';

export interface FailedSend {
  readonly isShown: boolean;
  readonly show: () => void;
  readonly clear: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useFailedSend(): FailedSend {
  const { settledValue, settleNow, settleLater } = useSettledValue(
    false,
    REFUSAL_SHOWN_MILLISECONDS,
  );
  return {
    isShown: settledValue,
    show: () => {
      settleNow(true);
      settleLater(false);
    },
    clear: () => settleNow(false),
  };
}
