import { describe, expect, it } from 'vitest';
import { stockfishEvaluationKeys } from './stockfish-evaluation.queries';

const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const AFTER_E4_LATER_COUNTERS = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 4 9';
const AFTER_D4 = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1';

// @FollowsBlueprint test-pure-unit
describe('stockfishEvaluationKeys', () => {
  it('keys an evaluation by its position, whatever the move counters say', () => {
    expect(stockfishEvaluationKeys.position(AFTER_E4_LATER_COUNTERS)).toEqual(
      stockfishEvaluationKeys.position(AFTER_E4),
    );
    expect(stockfishEvaluationKeys.position(AFTER_D4)).not.toEqual(
      stockfishEvaluationKeys.position(AFTER_E4),
    );
  });
});
