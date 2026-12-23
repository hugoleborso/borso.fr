import { describe, expect, it } from 'vitest';
import {
  changePlaybackSpeed,
  DEFAULT_REPLAY_SPEED,
  isAtReplayEnd,
  isPlaybackRunning,
  openPlayback,
  readPlaybackInstant,
  readReplaySpeed,
  REPLAY_SEEK_STEP_MS,
  type ReplayPlayback,
  replayFractionAt,
  seekPlayback,
  togglePlayback,
} from './replay-playback.core';

const START_MS = 1_000_000;
const END_MS = 1_000_000 + 5 * 60 * 60 * 1000;
const BOUNDS = { startMs: START_MS, endMs: END_MS };
const WALL_MS = 50_000;

function playing(anchorReplayMs: number, anchorWallMs: number): ReplayPlayback {
  return { isPlaying: true, anchorReplayMs, anchorWallMs, speed: 300 };
}

function seekTo(instantMs: number): number {
  return seekPlayback(openPlayback(BOUNDS), BOUNDS, instantMs, WALL_MS).anchorReplayMs;
}

// @FollowsBlueprint test-pure-unit
describe('openPlayback', () => {
  it('opens paused at the end of the race, at the default speed', () => {
    expect(openPlayback(BOUNDS)).toEqual({
      isPlaying: false,
      anchorReplayMs: END_MS,
      anchorWallMs: 0,
      speed: DEFAULT_REPLAY_SPEED,
    });
    expect(DEFAULT_REPLAY_SPEED).toBe(300);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readPlaybackInstant', () => {
  it('reads the anchor while paused, whatever the wall clock says', () => {
    const paused = { ...playing(START_MS + 10, 0), isPlaying: false };
    expect(readPlaybackInstant(paused, BOUNDS, WALL_MS)).toBe(START_MS + 10);
  });

  it('advances by speed times the real time elapsed since the anchor', () => {
    expect(readPlaybackInstant(playing(START_MS, WALL_MS), BOUNDS, WALL_MS + 1_000)).toBe(
      START_MS + 300_000,
    );
  });

  it('never runs backwards when the frame is older than the anchor', () => {
    expect(readPlaybackInstant(playing(START_MS + 5, WALL_MS), BOUNDS, WALL_MS - 1_000)).toBe(
      START_MS + 5,
    );
  });

  it('stops at the end and never goes before the start', () => {
    expect(readPlaybackInstant(playing(END_MS - 10, WALL_MS), BOUNDS, WALL_MS + 1_000)).toBe(
      END_MS,
    );
    const beforeStart = { ...playing(START_MS - 10, 0), isPlaying: false };
    expect(readPlaybackInstant(beforeStart, BOUNDS, WALL_MS)).toBe(START_MS);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isPlaybackRunning', () => {
  it('runs while playing before the end', () => {
    expect(isPlaybackRunning(playing(START_MS, WALL_MS), BOUNDS, WALL_MS)).toBe(true);
  });

  it('stops once the cursor reaches the end', () => {
    expect(isPlaybackRunning(playing(END_MS, WALL_MS), BOUNDS, WALL_MS)).toBe(false);
  });

  it('does not run while paused', () => {
    expect(isPlaybackRunning(openPlayback(BOUNDS), BOUNDS, WALL_MS)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('togglePlayback', () => {
  it('restarts from the start when play is pressed at the end', () => {
    expect(togglePlayback(openPlayback(BOUNDS), BOUNDS, WALL_MS)).toEqual({
      isPlaying: true,
      anchorReplayMs: START_MS,
      anchorWallMs: WALL_MS,
      speed: 300,
    });
  });

  it('pauses where the cursor stands', () => {
    expect(togglePlayback(playing(START_MS, 0), BOUNDS, 2_000)).toEqual({
      isPlaying: false,
      anchorReplayMs: START_MS + 600_000,
      anchorWallMs: 2_000,
      speed: 300,
    });
  });

  it('resumes from where it was paused', () => {
    const paused = { ...playing(START_MS + 42, 0), isPlaying: false };
    expect(togglePlayback(paused, BOUNDS, WALL_MS)).toEqual({
      isPlaying: true,
      anchorReplayMs: START_MS + 42,
      anchorWallMs: WALL_MS,
      speed: 300,
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('seekPlayback', () => {
  it('moves the cursor and keeps playing when it was playing', () => {
    expect(seekPlayback(playing(START_MS, WALL_MS), BOUNDS, START_MS + 99, WALL_MS + 5)).toEqual({
      isPlaying: true,
      anchorReplayMs: START_MS + 99,
      anchorWallMs: WALL_MS + 5,
      speed: 300,
    });
  });

  it('stays paused when a playback that reached the end is dragged back', () => {
    const sought = seekPlayback(playing(END_MS, 0), BOUNDS, START_MS + 1, WALL_MS);
    expect(sought.isPlaying).toBe(false);
    expect(sought.anchorReplayMs).toBe(START_MS + 1);
  });

  it('keeps the cursor inside the race', () => {
    expect(seekPlayback(openPlayback(BOUNDS), BOUNDS, END_MS + 1, WALL_MS).anchorReplayMs).toBe(
      END_MS,
    );
    expect(seekPlayback(openPlayback(BOUNDS), BOUNDS, START_MS - 1, WALL_MS).anchorReplayMs).toBe(
      START_MS,
    );
  });

  it('reaches an end that falls between two steps of the cursor', () => {
    expect(seekTo(END_MS - REPLAY_SEEK_STEP_MS + 1)).toBe(END_MS);
    expect(seekTo(END_MS - REPLAY_SEEK_STEP_MS)).toBe(END_MS - REPLAY_SEEK_STEP_MS);
  });
});

// @FollowsBlueprint test-pure-unit
describe('changePlaybackSpeed', () => {
  it('keeps the cursor where it is and changes how fast it moves next', () => {
    expect(changePlaybackSpeed(playing(START_MS, 0), BOUNDS, 900, 1_000)).toEqual({
      isPlaying: true,
      anchorReplayMs: START_MS + 300_000,
      anchorWallMs: 1_000,
      speed: 900,
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('readReplaySpeed', () => {
  it('reads a speed the bar offers', () => {
    expect(readReplaySpeed('60')).toBe(60);
    expect(readReplaySpeed('900')).toBe(900);
  });

  it('falls back to the default speed on anything else', () => {
    expect(readReplaySpeed('7')).toBe(300);
  });
});

// @FollowsBlueprint test-pure-unit
describe('replayFractionAt', () => {
  it('places an instant on the slider between zero and one', () => {
    expect(replayFractionAt(START_MS, BOUNDS)).toBe(0);
    expect(replayFractionAt(START_MS + (END_MS - START_MS) / 4, BOUNDS)).toBe(0.25);
    expect(replayFractionAt(END_MS + 10, BOUNDS)).toBe(1);
  });

  it('puts everything at the end of a race with no duration', () => {
    expect(replayFractionAt(START_MS, { startMs: START_MS, endMs: START_MS })).toBe(1);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isAtReplayEnd', () => {
  it('is true from the end on', () => {
    expect(isAtReplayEnd(END_MS - 1, BOUNDS)).toBe(false);
    expect(isAtReplayEnd(END_MS, BOUNDS)).toBe(true);
  });
});
