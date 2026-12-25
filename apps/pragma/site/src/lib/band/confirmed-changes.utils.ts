export interface ConfirmedChanges {
  readonly count: () => number;
  readonly add: () => void;
}

// @FollowsBlueprint utils-pure-module
export function countConfirmedChanges(): ConfirmedChanges {
  let count = 0;
  return {
    count: () => count,
    add: () => {
      count += 1;
    },
  };
}

export async function readWithEveryConfirmedChange<Kept>(
  confirmed: ConfirmedChanges,
  read: () => Promise<Kept>,
): Promise<Kept> {
  for (;;) {
    const countBefore = confirmed.count();
    const kept = await read();
    const isCurrent = confirmed.count() === countBefore;
    if (isCurrent) return kept;
  }
}
