import { describe, expect, it } from 'vitest';
import { undoOwnChange } from './undo-own-change.core';

const amp = { id: 'amp', title: 'Fix the amp', status: 'todo' };
const van = { id: 'van', title: 'Book the van', status: 'todo' };
const set = { id: 'set', title: 'Write the setlist', status: 'todo' };
const doneAmp = { ...amp, status: 'done' };

// @FollowsBlueprint test-pure-unit
describe('undoOwnChange', () => {
  it('gives back the earlier value when nothing else was written', () => {
    const before = { tasks: [amp, van] };
    const written = { tasks: [amp] };

    expect(undoOwnChange(before, written, written)).toEqual(before);
    expect(undoOwnChange(1, 2, 2)).toBe(1);
    expect(undoOwnChange(null, amp, { ...amp })).toBeNull();
    expect(undoOwnChange(amp, null, null)).toBe(amp);
  });

  it('keeps a value a later write replaced', () => {
    expect(undoOwnChange(1, 2, 3)).toBe(3);
    expect(undoOwnChange([amp], [van], null)).toBeNull();
    expect(undoOwnChange([amp], null, [van])).toEqual([van]);
    expect(undoOwnChange(null, [amp], [amp, van])).toEqual([amp, van]);
    expect(undoOwnChange(undefined, amp, doneAmp)).toBe(doneAmp);
    expect(undoOwnChange(amp, undefined, van)).toBe(van);
    expect(undoOwnChange(amp, van, undefined)).toBeUndefined();
  });

  it('takes back a refused row and keeps the row added after it', () => {
    expect(undoOwnChange([amp], [amp, van], [amp, van, set])).toEqual([amp, set]);
    expect(undoOwnChange([amp], [van, amp], [set, van, amp])).toEqual([set, amp]);
    expect(
      undoOwnChange({ tasks: [amp] }, { tasks: [amp, van] }, { tasks: [amp, van, set] }),
    ).toEqual({ tasks: [amp, set] });
  });

  it('puts back a row whose delete was refused, at its place', () => {
    expect(undoOwnChange([amp, van], [van], [van, set])).toEqual([amp, van, set]);
    expect(undoOwnChange([amp, van], [amp], [doneAmp])).toEqual([doneAmp, van]);
  });

  it('takes back a refused edit and keeps a later edit of the same row', () => {
    expect(undoOwnChange([amp], [doneAmp], [{ ...doneAmp, title: 'Sell the amp' }])).toEqual([
      { ...amp, title: 'Sell the amp' },
    ]);
  });

  it('leaves out a row a later write deleted', () => {
    expect(undoOwnChange([amp, van], [doneAmp, van], [van])).toEqual([van]);
  });

  it('takes back a refused order and keeps the row added after it', () => {
    expect(undoOwnChange([amp, van], [van, amp], [van, set, amp])).toEqual([amp, set, van]);
  });

  it('keeps an order written after the refused change', () => {
    expect(undoOwnChange([amp, van, set], [van, amp, set], [set, van, amp])).toEqual([
      set,
      van,
      amp,
    ]);
  });

  it.each([
    ['its slug', { slug: 'a' }, { slug: 'b' }],
    ['its path', { path: 'a' }, { path: 'b' }],
    ['the records it links', { songId: 'a', memberId: 'm' }, { songId: 'b', memberId: 'm' }],
  ])('knows a row without an identifier by %s', (_name, row, other) => {
    const before = [{ ...row, note: 1, level: 1 }, other];
    const written = [{ ...row, note: 2, level: 1 }, other];

    expect(undoOwnChange(before, written, [{ ...row, note: 2, level: 5 }, other])).toEqual([
      { ...row, note: 1, level: 5 },
      other,
    ]);
  });

  it('keeps a refused row a later write of the same records replaced', () => {
    const refused = { songId: 'a', points: 3 };
    const later = { songId: 'a', points: 2 };

    expect(undoOwnChange([], [refused], [later])).toEqual([later]);
    expect(undoOwnChange([], [refused], [refused])).toEqual([]);
    expect(undoOwnChange([], [amp], [doneAmp])).toEqual([]);
    expect(undoOwnChange([], ['a'], ['a'])).toEqual([]);
  });

  it('knows any other item by its content', () => {
    expect(undoOwnChange(['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd'])).toEqual([
      'a',
      'b',
      'd',
    ]);
    expect(
      undoOwnChange([{ at: 1 }], [{ at: 1 }, { at: 2 }], [{ at: 1 }, { at: 2 }, { at: 3 }]),
    ).toEqual([{ at: 1 }, { at: 3 }]);
    expect(undoOwnChange([null], [null, 1], [null, 1, 2])).toEqual([null, 2]);
  });

  it('takes back a field the refused change added and puts back one it removed', () => {
    const undone = undoOwnChange(
      { kept: 1, removed: 2 },
      { kept: 1, added: 3 },
      { kept: 4, added: 3 },
    );

    expect(undone).toStrictEqual({ kept: 4, removed: 2 });
  });

  it('keeps a list field a later write of the same row replaced whole', () => {
    const row = { id: 'bar', support: ['sound'] };
    const written = { ...row, support: ['sound', 'light'] };
    const now = { ...row, support: ['sound', 'light', 'stage'] };

    expect(undoOwnChange([row], [written], [now])).toEqual([now]);
    expect(undoOwnChange({ bar: row }, { bar: written }, { bar: now })).toEqual({ bar: now });
    expect(undoOwnChange([row], [written], [{ ...written, name: 'Alpha' }])).toEqual([
      { ...row, name: 'Alpha' },
    ]);
  });

  it('never mixes the fields of two records', () => {
    const first = { id: 'first', status: 'open' };
    const second = { id: 'second', status: 'open' };
    const doneSecond = { ...second, status: 'done' };

    expect(undoOwnChange(first, second, doneSecond)).toBe(doneSecond);
    expect(undoOwnChange(first, second, second)).toBe(first);
    expect(undoOwnChange(first, { ...first, status: 'done' }, second)).toBe(second);
    expect(undoOwnChange(first, doneSecond, { ...first, status: 'done' })).toEqual({
      ...first,
      status: 'done',
    });
  });

  it('keeps each occurrence of a repeated item', () => {
    const before = { name: 'Old', songs: ['a', 'b', 'a'] };

    expect(undoOwnChange(before, { ...before, name: 'New' }, { ...before, name: 'New' })).toEqual(
      before,
    );
    expect(undoOwnChange(['a'], ['a', 'a'], ['a', 'a', 'b'])).toEqual(['a', 'a', 'b']);
    expect(undoOwnChange(['a'], ['a', 'b'], ['a', 'b', 'b'])).toEqual(['a', 'b', 'b']);
  });
});
