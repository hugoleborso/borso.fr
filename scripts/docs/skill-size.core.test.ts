import { describe, expect, it } from 'vitest';
import {
  countCharacters,
  describeOversizedSkill,
  selectOversizedSkills,
  SKILL_CHARACTER_LIMIT,
  VENDORED_SKILL_MARKER,
} from './skill-size.core';

const PATH = '.claude/skills/route/SKILL.md';

function skill(characters: number, siblingNames: readonly string[] = ['SKILL.md']) {
  return { path: PATH, text: 'a'.repeat(characters), siblingNames };
}

// @FollowsBlueprint test-pure-unit
describe('countCharacters', () => {
  it('counts a character outside the basic plane once, as wc -m does', () => {
    expect(countCharacters('é→😀\n')).toBe(4);
  });
});

describe('selectOversizedSkills', () => {
  it('accepts a skill that holds exactly the limit', () => {
    expect(selectOversizedSkills([skill(SKILL_CHARACTER_LIMIT)])).toStrictEqual([]);
  });

  it('names a skill one character over the limit, with its count', () => {
    expect(selectOversizedSkills([skill(SKILL_CHARACTER_LIMIT + 1)])).toStrictEqual([
      { path: PATH, characters: SKILL_CHARACTER_LIMIT + 1 },
    ]);
  });

  it('counts characters, so a skill of two-unit characters at the limit passes', () => {
    const text = '😀'.repeat(SKILL_CHARACTER_LIMIT);
    expect(selectOversizedSkills([{ path: PATH, text, siblingNames: [] }])).toStrictEqual([]);
  });

  it('exempts a vendored skill, whose folder holds its provenance', () => {
    expect(
      selectOversizedSkills([
        skill(SKILL_CHARACTER_LIMIT + 1, ['SKILL.md', VENDORED_SKILL_MARKER]),
      ]),
    ).toStrictEqual([]);
  });
});

describe('describeOversizedSkill', () => {
  it('names the file, its count, the excess and the limit', () => {
    expect(describeOversizedSkill({ path: PATH, characters: SKILL_CHARACTER_LIMIT + 12 })).toBe(
      `${PATH} holds ${String(SKILL_CHARACTER_LIMIT + 12)} characters, 12 over the limit of ${String(SKILL_CHARACTER_LIMIT)}.`,
    );
  });
});
