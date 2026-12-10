import { describe, expect, it } from 'vitest';
import { describeSkill } from './skills.core';

// @FollowsBlueprint test-pure-unit
describe('describeSkill', () => {
  it.each([
    ['a heading line', '# Préparer un rendez-vous\n\nCorps', 'Préparer un rendez-vous'],
    ['a plain line', 'Préparer un rendez-vous\nCorps', 'Préparer un rendez-vous'],
    ['leading blank lines', '\n  \n# Trier les mails\nCorps', 'Trier les mails'],
    ['a second-level heading', '## Écrire un brief  \nCorps', 'Écrire un brief'],
    ['an empty document', '', ''],
  ])('describes a skill opening with %s by its first filled line', (_label, content, expected) => {
    expect(describeSkill('talos/skills/brief', content)).toEqual({
      name: 'brief',
      description: expected,
    });
  });

  it('keeps the path of a skill nested under the prefix as its name', () => {
    expect(describeSkill('talos/skills/mails/tri', '# Tri').name).toBe('mails/tri');
  });
});
