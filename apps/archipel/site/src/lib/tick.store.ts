export const TICK_MILLISECONDS = 500;

const listeners = new Set<() => void>();
const held: { tick: number; timer: ReturnType<typeof setInterval> | undefined } = {
  tick: 0,
  timer: undefined,
};

function readCurrentTick(): number {
  return Math.floor(Date.now() / TICK_MILLISECONDS);
}

function announceTick(): void {
  held.tick = readCurrentTick();
  listeners.forEach((listener) => listener());
}

// @FollowsBlueprint hook-external-store
export function subscribeToTicks(onTick: () => void): () => void {
  if (listeners.size === 0) {
    held.tick = readCurrentTick();
    held.timer = setInterval(announceTick, TICK_MILLISECONDS);
  }
  listeners.add(onTick);
  return () => {
    listeners.delete(onTick);
    if (listeners.size === 0) clearInterval(held.timer);
  };
}

export function readTickHeldThroughRenders(): number {
  return listeners.size === 0 ? readCurrentTick() : held.tick;
}
