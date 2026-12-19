const FRAME_INTERVAL_MS = 250;

type Listener = () => void;

const listeners = new Set<Listener>();
let frameTime: number = Date.now();
let intervalId: ReturnType<typeof setInterval> | null = null;

function advanceFrame(): void {
  frameTime = Date.now();
  for (const listener of listeners) listener();
}

// @FollowsBlueprint external-store-module
export function subscribeReplayFrame(listener: Listener): () => void {
  listeners.add(listener);
  intervalId ??= setInterval(advanceFrame, FRAME_INTERVAL_MS);
  return () => {
    listeners.delete(listener);
    if (intervalId === null || listeners.size > 0) return;
    clearInterval(intervalId);
    intervalId = null;
  };
}

function keepNoListener(): undefined {
  return undefined;
}

export function subscribeNoReplayFrame(): () => void {
  return keepNoListener;
}

export function readReplayFrameTime(): number {
  return frameTime;
}

export function readServerReplayFrameTime(): number {
  return 0;
}
