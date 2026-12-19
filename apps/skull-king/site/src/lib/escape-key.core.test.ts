import { describe, expect, it } from 'vitest';
import { isEscapeKey } from './escape-key.core';

describe('isEscapeKey', () => {
  it('answers yes for the Escape key', () => {
    expect(isEscapeKey('Escape')).toBe(true);
  });

  it('answers no for any other key', () => {
    expect(isEscapeKey('Enter')).toBe(false);
  });
});
