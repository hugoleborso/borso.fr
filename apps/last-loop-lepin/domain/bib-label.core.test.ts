import { describe, expect, it } from 'vitest';
import { buildBibLabel } from './bib-label.core';
import { RELAY_BIB_OFFSET } from './registration-limits.core';

// @FollowsBlueprint test-pure-unit
describe('buildBibLabel', () => {
  it('shows a solo bib with a hash', () => {
    expect(buildBibLabel(17, 'solo')).toBe('#17');
  });

  it('shows a relay bib with an R and its number inside the relay range', () => {
    expect(buildBibLabel(RELAY_BIB_OFFSET + 3, 'relay')).toBe('R3');
  });
});
