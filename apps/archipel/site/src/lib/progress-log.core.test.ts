import { describe, expect, it } from 'vitest';
import { describeProgressRecord, NAMED_PROGRESS_PLAYS } from './progress-log.core';

// @FollowsBlueprint test-pure-unit
describe('describeProgressRecord', () => {
  it('names each new progress card play by its own sentence, and an older one by the shared one', () => {
    expect(
      describeProgressRecord({ type: 'play-progress-card', card: { kind: 'collect-gifts' } })
        .sentence,
    ).toBe('progress.collect-gifts');
    expect(NAMED_PROGRESS_PLAYS).toContain('collect-gifts');
    expect(
      describeProgressRecord({ type: 'play-progress-card', card: { kind: 'free-roads' } }).sentence,
    ).toBe('play-progress-card');
  });
});
