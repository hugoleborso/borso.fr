import { useState, useSyncExternalStore } from 'react';
import { createPlaybackStore, type Playback, type PlaybackStore } from './replay-playback.store';

export interface PlaybackControls extends Playback {
  readonly play: PlaybackStore['play'];
  readonly pause: PlaybackStore['pause'];
  readonly seek: PlaybackStore['seek'];
  readonly cycleSpeed: PlaybackStore['cycleSpeed'];
}

// @FollowsBlueprint hook-clock-through-an-external-store
export function useReplayPlayback(recordCount: number): PlaybackControls {
  const [store] = useState(() => createPlaybackStore(recordCount, recordCount));
  const playback = useSyncExternalStore(store.subscribe, store.read, store.read);
  return {
    ...playback,
    play: store.play,
    pause: store.pause,
    seek: store.seek,
    cycleSpeed: store.cycleSpeed,
  };
}
