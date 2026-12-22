const NORMAL_SPEED = 1;
const DOUBLE_SPEED = 2;
const QUADRUPLE_SPEED = 4;

export const PLAYBACK_SPEEDS = [NORMAL_SPEED, DOUBLE_SPEED, QUADRUPLE_SPEED] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export interface Playback {
  readonly applied: number;
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
}

export interface PlaybackStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => Playback;
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (applied: number) => void;
  readonly cycleSpeed: () => void;
}

const BASE_STEP_MS = 700;

export function selectNextSpeed(speed: PlaybackSpeed): PlaybackSpeed {
  const index = PLAYBACK_SPEEDS.indexOf(speed);
  return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length] ?? NORMAL_SPEED;
}

// @FollowsBlueprint hook-clock-through-an-external-store
export function createPlaybackStore(recordCount: number, startAt: number): PlaybackStore {
  const listeners = new Set<() => void>();
  let playback: Playback = { applied: startAt, isPlaying: false, speed: NORMAL_SPEED };
  let timer: ReturnType<typeof setInterval> | null = null;

  const publish = (next: Playback) => {
    playback = next;
    for (const listener of listeners) listener();
  };
  const stopTimer = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  const advance = () => {
    const applied = Math.min(recordCount, playback.applied + 1);
    const isPlaying = applied < recordCount;
    if (!isPlaying) stopTimer();
    publish({ ...playback, applied, isPlaying });
  };
  const startTimer = () => {
    stopTimer();
    timer = setInterval(advance, BASE_STEP_MS / playback.speed);
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stopTimer();
      };
    },
    read: () => playback,
    play: () => {
      const applied = playback.applied >= recordCount ? 0 : playback.applied;
      publish({ ...playback, applied, isPlaying: true });
      startTimer();
    },
    pause: () => {
      stopTimer();
      publish({ ...playback, isPlaying: false });
    },
    seek: (applied) => {
      publish({ ...playback, applied: Math.min(recordCount, Math.max(0, Math.round(applied))) });
    },
    cycleSpeed: () => {
      publish({ ...playback, speed: selectNextSpeed(playback.speed) });
      if (playback.isPlaying) startTimer();
    },
  };
}
