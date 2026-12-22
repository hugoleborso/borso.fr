import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { withBuilding } from '../rules/game-fixture.test-utils';
import { makeCitiesMain } from './cities-fixture.test-utils';
import {
  listRicherSeats,
  listSeatsAsRich,
  raiseDecisions,
  resumeAfterDecisions,
} from './progress-effect.core';

function makeTable(): GameState {
  const built = withBuilding(withBuilding(makeCitiesMain(0), 0, 1), 1, 30, 'city');
  return withBuilding(built, 2, 15);
}

// @FollowsBlueprint test-pure-unit
describe('the progress card effects', () => {
  it('waits on the decisions a card raises, and resumes the turn once the last is answered', () => {
    const raised = raiseDecisions(makeTable(), [{ kind: 'take-progress-card', seat: 0, from: 1 }]);
    expect([raised.phase, raised.pending.length]).toEqual(['awaiting-decisions', 1]);
    expect(resumeAfterDecisions(raised)).toBe(raised);
    expect(resumeAfterDecisions({ ...raised, pending: [] }).phase).toBe('main');
  });

  it('ranks the other seats by public points against the player', () => {
    const table = makeTable();
    expect([listRicherSeats(table, 0), listSeatsAsRich(table, 0)]).toEqual([[1], [1, 2]]);
    expect([listRicherSeats(table, 1), listSeatsAsRich(table, 3)]).toEqual([[], [0, 1, 2]]);
  });
});
