export const TICK_MILLISECONDS = 500;

const listeners = new Set<() => void>();
const held: { moment: number; timer: ReturnType<typeof setInterval> | undefined } = {
  moment: 0,
  timer: undefined,
};

function readStartOfTick(): number {
  return Math.floor(Date.now() / TICK_MILLISECONDS) * TICK_MILLISECONDS;
}

function announceTick(): void {
  held.moment = Date.now();
  listeners.forEach((listener) => listener());
}

// @FollowsBlueprint hook-external-store
export function subscribeToTicks(onTick: () => void): () => void {
  if (listeners.size === 0) {
    held.moment = Date.now();
    held.timer = setInterval(announceTick, TICK_MILLISECONDS);
  }
  listeners.add(onTick);
  return () => {
    listeners.delete(onTick);
    if (listeners.size === 0) clearInterval(held.timer);
  };
}

export function readMomentHeldThroughRenders(): number {
  return listeners.size === 0 ? readStartOfTick() : held.moment;
}
