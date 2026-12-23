import { describe, expect, it } from 'vitest';
import { buildTableEntryFrame, parseTableEntryFrame } from './table-entry.core';

// @FollowsBlueprint test-pure-unit
describe('the table entry frame', () => {
  it('carries the code and the seat token a phone enters with', () => {
    expect(parseTableEntryFrame(buildTableEntryFrame('KX7PQ', 'seat-token'))).toStrictEqual({
      kind: 'enter',
      code: 'KX7PQ',
      token: 'seat-token',
    });
  });

  it('carries no token for a spectator', () => {
    expect(parseTableEntryFrame(buildTableEntryFrame('KX7PQ', null))).toStrictEqual({
      kind: 'enter',
      code: 'KX7PQ',
      token: null,
    });
  });

  it.each([
    ['text that is not JSON', 'hello'],
    ['an empty frame', ''],
    ['another kind', '{"kind":"play","code":"KX7PQ","token":null}'],
    ['no code', '{"kind":"enter","token":null}'],
    ['an empty code', '{"kind":"enter","code":"","token":null}'],
    ['no token', '{"kind":"enter","code":"KX7PQ"}'],
  ])('reads nothing from %s', (_reason, frame) => {
    expect(parseTableEntryFrame(frame)).toBeNull();
  });

  it('reads nothing from a frame that is not text, even one holding a valid entry', () => {
    expect(parseTableEntryFrame([buildTableEntryFrame('KX7PQ', null)])).toBeNull();
  });
});
