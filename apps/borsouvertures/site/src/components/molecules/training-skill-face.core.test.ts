import { describe, expect, it } from 'vitest';
import { SKILLS } from '@/training/session-selection.core';
import { selectSkillFace } from './training-skill-face.core';

// @FollowsBlueprint test-pure-unit
describe('selectSkillFace', () => {
  it.each(SKILLS)('gives %s its own icon, name and colour field', (skill) => {
    expect(selectSkillFace(skill)).toEqual({
      icon: skill,
      nameKey: `train.skill.${skill}`,
      fieldClass: `block bg-skill-${skill} text-on-skill-${skill}`,
    });
  });
});
