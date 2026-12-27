import { describe, expect, it } from 'vitest';
import { hasAnyField } from './partial-update.utils';

// @FollowsBlueprint test-pure-unit
describe('a partial update', () => {
  it('changes something once one field has a value, null included', () => {
    expect(hasAnyField({ note: null })).toBe(true);
    expect(hasAnyField({ note: undefined, offsetSeconds: 0 })).toBe(true);
  });

  it('changes nothing with no field, or with fields left undefined', () => {
    expect(hasAnyField({})).toBe(false);
    expect(hasAnyField({ note: undefined })).toBe(false);
  });

  it('changes nothing when it only names what its author saw', () => {
    expect(hasAnyField({ seen: { note: 'Intro' } })).toBe(false);
    expect(hasAnyField({ seen: { note: 'Intro' }, note: 'Outro' })).toBe(true);
  });
});
