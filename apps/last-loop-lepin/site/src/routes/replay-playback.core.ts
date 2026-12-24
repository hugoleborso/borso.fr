const SLOW_SPEED = 60;
const MEDIUM_SPEED = 300;
const FAST_SPEED = 900;

export const REPLAY_SPEEDS = [SLOW_SPEED, MEDIUM_SPEED, FAST_SPEED] as const;

export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];

export const DEFAULT_REPLAY_SPEED: ReplaySpeed = MEDIUM_SPEED;

export function readReplaySpeed(value: string): ReplaySpeed {
  return REPLAY_SPEEDS.find((speed) => String(speed) === value) ?? DEFAULT_REPLAY_SPEED;
}

export interface ReplayBounds {
  readonly startMs: number;
  readonly endMs: number;
}

export interface ReplayPlayback {
  readonly isPlaying: boolean;
  readonly anchorReplayMs: number;
  readonly anchorWallMs: number;
  readonly speed: ReplaySpeed;
}

export function clampToBounds(instantMs: number, bounds: ReplayBounds): number {
  return Math.min(bounds.endMs, Math.max(bounds.startMs, instantMs));
}

export const REPLAY_SEEK_STEP_MS = 1_000;

function selectSoughtInstant(instantMs: number, bounds: ReplayBounds): number {
  const isLastStopOfCursor = instantMs > bounds.endMs - REPLAY_SEEK_STEP_MS;
  return isLastStopOfCursor ? bounds.endMs : clampToBounds(instantMs, bounds);
}

const WHOLE_SPAN = 1;

export function replayFractionAt(instantMs: number, bounds: ReplayBounds): number {
  const spanMs = bounds.endMs - bounds.startMs;
  if (spanMs === 0) return WHOLE_SPAN;
  return (clampToBounds(instantMs, bounds) - bounds.startMs) / spanMs;
}

export function isAtReplayEnd(instantMs: number, bounds: ReplayBounds): boolean {
  return instantMs >= bounds.endMs;
}

export function openPlayback(bounds: ReplayBounds): ReplayPlayback {
  return {
    isPlaying: false,
    anchorReplayMs: bounds.endMs,
    anchorWallMs: 0,
    speed: DEFAULT_REPLAY_SPEED,
  };
}

// @FollowsBlueprint core-decision
export function readPlaybackInstant(
  playback: ReplayPlayback,
  bounds: ReplayBounds,
  wallMs: number,
): number {
  if (!playback.isPlaying) return clampToBounds(playback.anchorReplayMs, bounds);
  const advancedMs = Math.max(0, wallMs - playback.anchorWallMs) * playback.speed;
  return clampToBounds(playback.anchorReplayMs + advancedMs, bounds);
}

export function isPlaybackRunning(
  playback: ReplayPlayback,
  bounds: ReplayBounds,
  wallMs: number,
): boolean {
  return (
    playback.isPlaying && !isAtReplayEnd(readPlaybackInstant(playback, bounds, wallMs), bounds)
  );
}

export function togglePlayback(
  playback: ReplayPlayback,
  bounds: ReplayBounds,
  wallMs: number,
): ReplayPlayback {
  const instantMs = readPlaybackInstant(playback, bounds, wallMs);
  if (isPlaybackRunning(playback, bounds, wallMs)) {
    return { ...playback, isPlaying: false, anchorReplayMs: instantMs, anchorWallMs: wallMs };
  }
  const resumeFromMs = isAtReplayEnd(instantMs, bounds) ? bounds.startMs : instantMs;
  return { ...playback, isPlaying: true, anchorReplayMs: resumeFromMs, anchorWallMs: wallMs };
}

export function seekPlayback(
  playback: ReplayPlayback,
  bounds: ReplayBounds,
  instantMs: number,
  wallMs: number,
): ReplayPlayback {
  return {
    ...playback,
    isPlaying: isPlaybackRunning(playback, bounds, wallMs),
    anchorReplayMs: selectSoughtInstant(instantMs, bounds),
    anchorWallMs: wallMs,
  };
}

export function changePlaybackSpeed(
  playback: ReplayPlayback,
  bounds: ReplayBounds,
  speed: ReplaySpeed,
  wallMs: number,
): ReplayPlayback {
  const instantMs = readPlaybackInstant(playback, bounds, wallMs);
  return { ...playback, speed, anchorReplayMs: instantMs, anchorWallMs: wallMs };
}
