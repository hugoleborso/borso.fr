import { describe, expect, it } from 'vitest';
import { hasCookieNamed } from './session-cookie.core';

// @FollowsBlueprint test-pure-unit
describe('hasCookieNamed', () => {
  it('finds a cookie wherever it sits in the header', () => {
    expect(hasCookieNamed('session=t.s', 'session')).toBe(true);
    expect(hasCookieNamed('lang=fr; session=t.s', 'session')).toBe(true);
  });

  it('is not fooled by a cookie whose name only ends or starts the same', () => {
    expect(hasCookieNamed('old_session=t.s; session2=x', 'session')).toBe(false);
  });

  it('finds nothing when the browser sent no cookie', () => {
    expect(hasCookieNamed(null, 'session')).toBe(false);
  });
});
