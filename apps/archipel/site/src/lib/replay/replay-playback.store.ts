import {
  changeSpeed,
  openPlayback,
  type Playback,
  seekPlayback,
  startPlayback,
  stepPlayback,
} from './replay-playback.core';

export interface PlaybackStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => Playback;
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (applied: number) => void;
  readonly cycleSpeed: () => void;
}

const BASE_STEP_MS = 700;

// @FollowsBlueprint hook-clock-through-an-external-store
export function createPlaybackStore(recordCount: number, startAt: number): PlaybackStore {
  const listeners = new Set<() => void>();
  let playback: Playback = openPlayback(startAt);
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
    const next = stepPlayback(playback, recordCount);
    if (!next.isPlaying) stopTimer();
    publish(next);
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
      publish(startPlayback(playback, recordCount));
      startTimer();
    },
    pause: () => {
      stopTimer();
      publish({ ...playback, isPlaying: false });
    },
    seek: (applied) => {
      publish(seekPlayback(playback, applied, recordCount));
    },
    cycleSpeed: () => {
      publish(changeSpeed(playback));
      if (playback.isPlaying) startTimer();
    },
  };
}
