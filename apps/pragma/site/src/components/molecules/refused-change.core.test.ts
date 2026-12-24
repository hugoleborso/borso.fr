import { describe, expect, it } from 'vitest';
import {
  isShortEnoughToShow,
  selectNumberLabelKey,
  selectSectionLabelKey,
} from './refused-change.core';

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

describe('selectNumberLabelKey', () => {
  it('names a number as its own form does', () => {
    expect(selectNumberLabelKey('bars', 'capacity')).toBe('bars.capacity');
    expect(selectNumberLabelKey('sessions', 'capacity')).toBe('sessions.capacity');
    expect(selectNumberLabelKey('setlists', 'capo')).toBe('setlist.capo');
    expect(selectNumberLabelKey('bars', 'capo')).toBe('setlist.capo');
  });
});

describe('isShortEnoughToShow', () => {
  const refusal = {
    key: 'a',
    root: 'tasks',
    isDeletion: false,
    canSendAgain: false,
    typedNumbers: [],
  };
  const capacity = { name: 'capacity', values: [80] } as const;
  it.each([
    ['nothing', [], true],
    ['a short one', [{ ...refusal, typedTexts: ['b'.repeat(24)] }], true],
    ['a long text', [{ ...refusal, typedTexts: ['a'.repeat(25)] }], false],
    ['two texts', [{ ...refusal, typedTexts: ['a', 'b'] }], false],
    ['a number', [{ ...refusal, typedTexts: [], typedNumbers: [capacity] }], true],
    ['two short lines', [{ ...refusal, typedTexts: ['a\nb'] }], false],
    [
      'two texts and a number',
      [{ ...refusal, typedTexts: ['a', 'b'], typedNumbers: [capacity] }],
      false,
    ],
    ['a text and a number', [{ ...refusal, typedTexts: ['a'], typedNumbers: [capacity] }], false],
    ['two refusals', [refusal, refusal].map((one) => ({ ...one, typedTexts: [] })), false],
  ])('for %s', (_case, refused, isShort) => {
    expect(isShortEnoughToShow(refused)).toBe(isShort);
  });
});
