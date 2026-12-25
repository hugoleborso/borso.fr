import { useState } from 'react';
import type { GameCache } from './game-cache.core';
import { holdRoll, isRollTumbling, settleGame } from './held-roll.core';

export interface HeldRoll {
  readonly shown: GameCache;
  readonly tumbling: number | null;
  readonly settle: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useHeldRoll(cache: GameCache): HeldRoll {
  const [settled, setSettled] = useState(() => settleGame(cache));
  const now = settleGame(cache);
  const settle = () => setSettled(now);
  if (isRollTumbling(now, settled)) {
    return { shown: holdRoll(cache, settled.game), tumbling: now.roll, settle };
  }
  const isBehind = settled.game !== cache;
  if (isBehind) settle();
  return { shown: cache, tumbling: null, settle };
}
