import { describe, expect, it } from 'vitest';
import { readPortPaint, selectPortResourceKey } from './board-port.utils';

// @FollowsBlueprint test-pure-unit
describe('readPortPaint', () => {
  it('paints a resource port in its tile colour with the resource glyph', () => {
    expect(readPortPaint({ kind: 'resource', resource: 'wool' })).toEqual({
      coin: 'var(--color-tile-wool)',
      ink: 'color-mix(in srgb, var(--color-tile-wool-side), black 50%)',
      dot: 'var(--color-tile-wool)',
      glyph: 'resource.wool',
    });
  });

  it('paints a generic port in card stock with no glyph', () => {
    expect(readPortPaint({ kind: 'generic' })).toMatchObject({
      coin: 'var(--color-card-stock)',
      glyph: null,
    });
  });
});

describe('selectPortResourceKey', () => {
  it('names the resource of a port, and nothing for a generic one', () => {
    expect(selectPortResourceKey({ kind: 'resource', resource: 'ore' })).toBe('resource.ore');
    expect(selectPortResourceKey({ kind: 'generic' })).toBeNull();
  });
});
