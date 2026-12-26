import { describe, expect, it } from 'vitest';
import { asSearchableIsrc, selectResolvableIsrc } from './isrc.core';

// @FollowsBlueprint test-pure-unit
describe('asSearchableIsrc', () => {
  it('accepts the shape the standard defines, upper-cased', () => {
    expect(asSearchableIsrc('usqx91300108')).toBe('USQX91300108');
  });

  it('trims the surrounding space a stored value may carry', () => {
    expect(asSearchableIsrc('  USQX91300108  ')).toBe('USQX91300108');
  });

  it('refuses anything that could change what the query asks', () => {
    expect(asSearchableIsrc('USQX9130010"')).toBeNull();
    expect(asSearchableIsrc('USQX91300108 OR x')).toBeNull();
  });

  it('refuses a value of the wrong length', () => {
    expect(asSearchableIsrc('USQX9130010')).toBeNull();
    expect(asSearchableIsrc('USQX913001080')).toBeNull();
  });

  it('refuses a country prefix that is not two letters', () => {
    expect(asSearchableIsrc('1SQX91300108')).toBeNull();
  });

  it('refuses a year and serial that are not seven digits', () => {
    expect(asSearchableIsrc('USQX9130010A')).toBeNull();
  });
});

describe('selectResolvableIsrc', () => {
  it('names the first value Spotify could be asked about', () => {
    expect(selectResolvableIsrc(['not-an-isrc', 'USQX91300108'])).toBe('USQX91300108');
  });

  it('names nothing when the song carries no usable identifier', () => {
    expect(selectResolvableIsrc(['not-an-isrc'])).toBeNull();
    expect(selectResolvableIsrc([])).toBeNull();
  });
});
