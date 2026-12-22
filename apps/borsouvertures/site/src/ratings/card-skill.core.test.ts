import { describe, expect, it } from 'vitest';
import { findCardKind, findCardSkill, findSessionSkill, SKILLS } from './card-skill.core';

const POSITION_KEY = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -';

// @FollowsBlueprint test-exhaustive-domain
describe('findCardSkill', () => {
  it.each([
    [`move:albin-countergambit:${POSITION_KEY}`, 'move', 'openings', null],
    [`name:${POSITION_KEY}`, 'name', 'openings', 'openings'],
    ['trap:abc', 'trap', 'openings', null],
    ['tactic:abc', 'tactic', 'tactics', 'tactics'],
    ['endgame:abc', 'endgame', 'endgames', 'endgames'],
    ['pattern:abc', 'pattern', 'patterns', 'patterns'],
    ['strategy:abc', 'strategy', 'strategy', 'strategy'],
    ['word:abc', 'word', 'words', 'words'],
    ['vision:abc', 'vision', 'vision', 'vision'],
    ['reflex:abc', 'reflex', 'reflex', 'reflex'],
    ['blunder:abc', 'blunder', 'blunders', 'blunders'],
    ['game:abc', 'game', null, null],
    ['puzzle:abc', null, null, null],
  ])('reads %s', (cardId, kind, skill, sessionSkill) => {
    expect(findCardKind(cardId)).toBe(kind);
    expect(findCardSkill(cardId)).toBe(skill);
    expect(findSessionSkill(cardId)).toBe(sessionSkill);
  });

  it('lists each skill once', () => {
    expect(SKILLS).toEqual([
      'blunders',
      'tactics',
      'endgames',
      'openings',
      'patterns',
      'strategy',
      'words',
      'vision',
      'reflex',
    ]);
  });
});
