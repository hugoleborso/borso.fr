import { describe, expect, it } from 'vitest';
import { isShortEnoughToShow, selectSectionLabelKey } from './refused-change.core';

// @FollowsBlueprint test-pure-unit
describe('selectSectionLabelKey', () => {
  it('names the section a refused change belongs to', () => {
    expect(selectSectionLabelKey('tasks')).toBe('nav.tasks');
    expect(selectSectionLabelKey('gear-items')).toBe('gear.title');
  });

  it('names the account for a root with no section of its own, such as notifications', () => {
    expect(selectSectionLabelKey('notifications')).toBe('account.title');
  });
});

describe('isShortEnoughToShow', () => {
  const refusal = { key: 'a', root: 'tasks', isDeletion: false, canSendAgain: false };
  it.each([
    ['nothing', [], true],
    ['a short one', [{ ...refusal, typedTexts: ['Strings', 'b'.repeat(73)] }], true],
    ['a long text', [{ ...refusal, typedTexts: ['a'.repeat(81)] }], false],
    ['three texts', [{ ...refusal, typedTexts: ['a', 'b', 'c'] }], false],
    ['two refusals', [refusal, refusal].map((one) => ({ ...one, typedTexts: [] })), false],
  ])('for %s', (_case, refused, isShort) => {
    expect(isShortEnoughToShow(refused)).toBe(isShort);
  });
});
