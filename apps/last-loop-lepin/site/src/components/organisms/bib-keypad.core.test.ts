import { describe, expect, it } from 'vitest';
import {
  type BibKeypadState,
  EMPTY_BIB_KEYPAD,
  findByBib,
  formatTypedBib,
  pressBibKey,
  selectKeypadAriaLabelKey,
  selectTypedBib,
} from './bib-keypad.core';

function typeDigits(digits: string, start: BibKeypadState = EMPTY_BIB_KEYPAD): BibKeypadState {
  return digits
    .split('')
    .reduce((state, digit) => pressBibKey(state, { type: 'digit', digit }), start);
}

// @FollowsBlueprint test-pure-unit
describe('pressBibKey', () => {
  it('appends digits up to three', () => {
    expect(typeDigits('1724').digits).toBe('172');
  });

  it('ignores a leading zero', () => {
    expect(typeDigits('07').digits).toBe('7');
    expect(typeDigits('70').digits).toBe('70');
  });

  it('deletes the last digit, then drops the relay prefix once empty', () => {
    const relay = pressBibKey(typeDigits('3'), { type: 'relay' });
    const deleted = pressBibKey(relay, { type: 'delete' });
    expect(deleted).toEqual({ digits: '', isRelay: true });
    expect(pressBibKey(deleted, { type: 'delete' })).toEqual(EMPTY_BIB_KEYPAD);
  });

  it('toggles the relay prefix', () => {
    const relay = pressBibKey(EMPTY_BIB_KEYPAD, { type: 'relay' });
    expect(relay.isRelay).toBe(true);
    expect(pressBibKey(relay, { type: 'relay' }).isRelay).toBe(false);
  });

  it('clears everything', () => {
    const typed = pressBibKey(typeDigits('12'), { type: 'relay' });
    expect(pressBibKey(typed, { type: 'clear' })).toEqual(EMPTY_BIB_KEYPAD);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectTypedBib and formatTypedBib', () => {
  it('reads nothing before a digit is typed', () => {
    expect(selectTypedBib(EMPTY_BIB_KEYPAD)).toBeNull();
    expect(formatTypedBib(EMPTY_BIB_KEYPAD)).toBe('');
  });

  it('reads a solo bib as typed', () => {
    expect(selectTypedBib(typeDigits('17'))).toBe(17);
    expect(formatTypedBib(typeDigits('17'))).toBe('17');
  });

  it('reads a relay bib inside the relay range', () => {
    const relay = typeDigits('3', { digits: '', isRelay: true });
    expect(selectTypedBib(relay)).toBe(1003);
    expect(formatTypedBib(relay)).toBe('R3');
  });
});

// @FollowsBlueprint test-pure-unit
describe('findByBib', () => {
  const candidates = [
    { bib: 17, name: 'Camille' },
    { bib: null, name: 'Sans dossard' },
  ];

  it('finds the candidate wearing the bib', () => {
    expect(findByBib(candidates, 17)?.name).toBe('Camille');
  });

  it('finds nobody for no bib or a bib nobody wears', () => {
    expect(findByBib(candidates, null)).toBeNull();
    expect(findByBib(candidates, 18)).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectKeypadAriaLabelKey', () => {
  it('names each kind of key', () => {
    expect(selectKeypadAriaLabelKey('digit')).toBe('admin.punch.keypad.key-digit');
    expect(selectKeypadAriaLabelKey('relay')).toBe('admin.punch.keypad.key-relay');
    expect(selectKeypadAriaLabelKey('delete')).toBe('admin.punch.keypad.key-delete');
  });
});
