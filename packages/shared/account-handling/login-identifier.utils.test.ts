import { describe, expect, it } from 'vitest';
import { buildLoginIdentifier } from './login-identifier.utils';

// @FollowsBlueprint test-pure-unit
describe('buildLoginIdentifier', () => {
  it('joins the name and the id with a dash, so two members with one name stay distinct', () => {
    expect(buildLoginIdentifier('anna', '7f3a')).toBe('anna-7f3a');
    expect(buildLoginIdentifier('anna', '9b21')).toBe('anna-9b21');
  });
});
