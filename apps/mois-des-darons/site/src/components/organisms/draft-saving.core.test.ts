import { describe, expect, it } from 'vitest';
import type { SettingsPatch } from './component-wishes.core';
import { selectSaveDelay } from './draft-saving.core';

const TYPED: readonly SettingsPatch[] = [
  { title: 'Il dort' },
  { text: 'Bravo' },
  { onText: 'Oui' },
  { offText: 'Non' },
  { threshold: 5 },
  { title: 'Il dort', cells: 2 },
];

// @FollowsBlueprint test-pure-unit
describe('selectSaveDelay', () => {
  it('waits for the end of a word', () => {
    expect(selectSaveDelay({ type: 'rename', name: 'Il' })).toBe(600);
    expect(TYPED.map((patch) => selectSaveDelay({ type: 'change', id: 'one', patch }))).toEqual(
      TYPED.map(() => 600),
    );
  });

  it('saves a choice at once', () => {
    expect(selectSaveDelay({ type: 'change', id: 'one', patch: { cells: 2 } })).toBeNull();
    expect(selectSaveDelay({ type: 'remove', id: 'one' })).toBeNull();
    expect(selectSaveDelay({ type: 'add', id: 'one', kind: 'text' })).toBeNull();
  });
});
