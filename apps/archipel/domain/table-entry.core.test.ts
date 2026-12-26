import { describe, expect, it } from 'vitest';
import { buildTableEntryFrame, parseTableEntryFrame } from './table-entry.core';

// @FollowsBlueprint test-pure-unit
describe('the table entry frame', () => {
  it.each(['live', 'still', 'gradient'] as const)(
    'carries the code, the seat token and a sea drawn %s',
    (sea) => {
      expect(parseTableEntryFrame(buildTableEntryFrame('KX7PQ', 'seat-token', sea))).toStrictEqual({
        kind: 'enter',
        code: 'KX7PQ',
        token: 'seat-token',
        sea,
      });
    },
  );

  it.each([
    ['an old page sends', '{"kind":"enter","code":"KX7PQ","token":null}'],
    ['names an unknown sea', '{"kind":"enter","code":"KX7PQ","token":null,"sea":"frozen"}'],
  ])('still enters with a frame that %s', (_reason, frame) => {
    expect(parseTableEntryFrame(frame)).toStrictEqual({
      kind: 'enter',
      code: 'KX7PQ',
      token: null,
      sea: null,
    });
  });

  it('carries no token for a spectator', () => {
    expect(parseTableEntryFrame(buildTableEntryFrame('KX7PQ', null, 'live'))).toStrictEqual({
      kind: 'enter',
      code: 'KX7PQ',
      token: null,
      sea: 'live',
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
    expect(parseTableEntryFrame([buildTableEntryFrame('KX7PQ', null, null)])).toBeNull();
  });
});
