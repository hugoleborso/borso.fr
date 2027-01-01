const NORMAL_SPEED = 1;
const DOUBLE_SPEED = 2;
const QUADRUPLE_SPEED = 4;

export type PlaybackSpeed = typeof NORMAL_SPEED | typeof DOUBLE_SPEED | typeof QUADRUPLE_SPEED;

export interface Playback {
  readonly applied: number;
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
}

const NEXT_SPEED: Readonly<Record<PlaybackSpeed, PlaybackSpeed>> = {
  [NORMAL_SPEED]: DOUBLE_SPEED,
  [DOUBLE_SPEED]: QUADRUPLE_SPEED,
  [QUADRUPLE_SPEED]: NORMAL_SPEED,
};

// @FollowsBlueprint core-client-state-machine
export function openPlayback(applied: number): Playback {
  return { applied, isPlaying: false, speed: NORMAL_SPEED };
}

export function stepPlayback(playback: Playback, recordCount: number): Playback {
  const applied = Math.min(recordCount, playback.applied + 1);
  return { ...playback, applied, isPlaying: applied < recordCount };
}

export function startPlayback(playback: Playback, recordCount: number): Playback {
  const applied = playback.applied >= recordCount ? 0 : playback.applied;
  return { ...playback, applied, isPlaying: true };
}

export function seekPlayback(playback: Playback, applied: number, recordCount: number): Playback {
  return { ...playback, applied: Math.min(recordCount, Math.max(0, Math.round(applied))) };
}

export function changeSpeed(playback: Playback): Playback {
  return { ...playback, speed: NEXT_SPEED[playback.speed] };
}
