import { describe, expect, it } from 'vitest';
import {
  changeSpeed,
  openPlayback,
  seekPlayback,
  startPlayback,
  stepPlayback,
} from './replay-playback.core';

function soughtAt(applied: number): number {
  return seekPlayback(openPlayback(0), applied, 10).applied;
}

// @FollowsBlueprint test-pure-unit
describe('the playback of a replay', () => {
  it('opens paused, at normal speed', () => {
    expect(openPlayback(1)).toStrictEqual({ applied: 1, isPlaying: false, speed: 1 });
  });

  it('steps one record and stops at the last', () => {
    const playing = startPlayback(openPlayback(1), 3);
    expect(stepPlayback(playing, 3)).toStrictEqual({ applied: 2, isPlaying: true, speed: 1 });
    expect(stepPlayback({ ...playing, applied: 2 }, 3)).toStrictEqual({
      applied: 3,
      isPlaying: false,
      speed: 1,
    });
    expect(stepPlayback({ ...playing, applied: 3 }, 3).applied).toBe(3);
  });

  it('starts from where it is, or from the first record at the end', () => {
    expect(startPlayback(openPlayback(2), 3)).toStrictEqual({
      applied: 2,
      isPlaying: true,
      speed: 1,
    });
    expect(startPlayback(openPlayback(3), 3).applied).toBe(0);
  });

  it('keeps a seek on a record of the log', () => {
    expect([14.2, -3, 4.6].map(soughtAt)).toStrictEqual([10, 0, 5]);
  });

  it('cycles through the speeds', () => {
    const doubled = changeSpeed(openPlayback(0));
    const quadrupled = changeSpeed(doubled);
    expect([doubled, quadrupled, changeSpeed(quadrupled)].map(({ speed }) => speed)).toStrictEqual([
      2, 4, 1,
    ]);
  });
});
