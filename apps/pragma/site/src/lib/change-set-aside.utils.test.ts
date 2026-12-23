import { describe, expect, it } from 'vitest';
import { ChangeSetAsideError } from './change-set-aside.utils';

// @FollowsBlueprint test-pure-unit
describe('ChangeSetAsideError', () => {
  it('carries a name of its own in a report', () => {
    expect(String(new ChangeSetAsideError())).toBe('ChangeSetAsideError');
  });
});
