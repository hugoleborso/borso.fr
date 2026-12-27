import { describe, expect, it } from 'vitest';
import { selectNameSize, shortenName } from './name-size.utils';

// @FollowsBlueprint test-pure-unit
describe('selectNameSize', () => {
  it('keeps the regular size up to forty characters', () => {
    expect(selectNameSize('a'.repeat(40))).toBe('regular');
  });

  it('takes the smaller size past forty characters', () => {
    expect(selectNameSize('a'.repeat(41))).toBe('long');
  });
});

describe('shortenName', () => {
  it('leaves a name of up to forty characters as it is', () => {
    expect(shortenName('a'.repeat(40))).toBe('a'.repeat(40));
  });

  it('cuts a longer name after forty characters', () => {
    expect(shortenName('W'.repeat(120))).toBe(`${'W'.repeat(40)}…`);
  });

  it('leaves no space before the ellipsis', () => {
    expect(shortenName(`${'a'.repeat(39)} bcd`)).toBe(`${'a'.repeat(39)}…`);
  });

  it('never cuts through an emoji', () => {
    expect(shortenName('👩‍👧'.repeat(41))).toBe(`${'👩‍👧'.repeat(40)}…`);
  });
});
