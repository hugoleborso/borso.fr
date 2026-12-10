import { describe, expect, it } from 'vitest';
import { buildGraphHref, readGraphAddress } from './graph-views.core';

// @FollowsBlueprint test-pure-unit
describe('readGraphAddress', () => {
  it('reads the view and the centred page from the address', () => {
    expect(
      readGraphAddress(new URLSearchParams('view=week&focus=second-brain/personnes/alice')),
    ).toEqual({ view: 'week', focus: 'second-brain/personnes/alice' });
  });

  it('falls back to « Autour de » without a known view, and to no page without a focus', () => {
    expect(readGraphAddress(new URLSearchParams(''))).toEqual({ view: 'around', focus: null });
    expect(readGraphAddress(new URLSearchParams('view=carte&focus='))).toEqual({
      view: 'around',
      focus: null,
    });
    expect(readGraphAddress(new URLSearchParams('view=neglected')).view).toBe('around');
  });
});

describe('buildGraphHref', () => {
  it('writes the view, and the centred page when there is one', () => {
    expect(buildGraphHref('topics', null)).toBe('/brain/graph?view=topics');
    expect(buildGraphHref('around', 'second-brain/projets/atlas')).toBe(
      '/brain/graph?view=around&focus=second-brain%2Fprojets%2Fatlas',
    );
  });
});
