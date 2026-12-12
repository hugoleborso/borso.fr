import { describe, expect, it } from 'vitest';
import { buildBibLabel, buildBibText, buildRunnerBibLabel, selectBibKind } from './bib-label.core';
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

describe('selectBibKind', () => {
  it('reads the last solo bib as solo', () => {
    expect(selectBibKind(RELAY_BIB_OFFSET)).toBe('solo');
  });

  it('reads the first bib past the offset as relay', () => {
    expect(selectBibKind(RELAY_BIB_OFFSET + 1)).toBe('relay');
  });
});

describe('buildRunnerBibLabel', () => {
  it('labels a solo runner bib with a hash', () => {
    expect(buildRunnerBibLabel(17)).toBe('#17');
  });

  it('labels a relay team bib with an R', () => {
    expect(buildRunnerBibLabel(RELAY_BIB_OFFSET + 1)).toBe('R1');
  });
});

describe('buildBibText', () => {
  it('writes a solo bib as its bare number', () => {
    expect(buildBibText(17)).toBe('17');
  });

  it('writes a relay team bib with an R', () => {
    expect(buildBibText(RELAY_BIB_OFFSET + 2)).toBe('R2');
  });
});
