import { describe, expect, it } from 'vitest';
import { selectStartScreen } from './coach-start.core';
import type { Mission } from './mission.core';

const DONE: Mission = { skill: 'words', targetCount: 8, doneCount: 8, isDone: true };
const OPEN: Mission = { skill: 'vision', targetCount: 10, doneCount: 0, isDone: false };
const VISION = { kind: 'training-session', skill: 'vision', gameId: null };

// @FollowsBlueprint test-pure-unit
describe('selectStartScreen', () => {
  it('opens the skill the coach talks about', () => {
    expect(selectStartScreen({ kind: 'skill', skill: 'blunders' }, [OPEN])).toEqual({
      kind: 'training-session',
      skill: 'blunders',
      gameId: null,
    });
  });

  it('opens the games the coach talks about, before the next mission', () => {
    expect(selectStartScreen({ kind: 'games' }, [DONE, OPEN])).toEqual({ kind: 'games' });
    expect(selectStartScreen({ kind: 'games' }, [DONE])).toEqual({ kind: 'games' });
  });

  it('opens the next mission when the coach talks about nothing to open', () => {
    expect(selectStartScreen({ kind: 'none' }, [DONE, OPEN])).toEqual(VISION);
  });

  it('opens the training once every mission is done', () => {
    expect(selectStartScreen({ kind: 'none' }, [DONE])).toEqual({ kind: 'train' });
  });
});
