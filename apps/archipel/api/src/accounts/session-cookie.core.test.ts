import { describe, expect, it } from 'vitest';
import { addSetCookies } from './session-cookie.core';

// @FollowsBlueprint test-pure-unit
describe('addSetCookies', () => {
  it('adds a cookie the answer set to the ones the browser sent', () => {
    expect(addSetCookies('lang=fr', ['archipel_session=t.s; Path=/; HttpOnly'])).toBe(
      'lang=fr; archipel_session=t.s',
    );
  });

  it('replaces a cookie the answer set again', () => {
    expect(addSetCookies('archipel_session=old; lang=fr', ['archipel_session=new; Path=/'])).toBe(
      'archipel_session=new; lang=fr',
    );
  });

  it('starts from nothing when the browser sent no cookie', () => {
    expect(addSetCookies(null, ['a=1; Path=/', 'b=x=y'])).toBe('a=1; b=x=y');
  });

  it('skips a fragment that is not a name and a value', () => {
    expect(addSetCookies('broken; =nameless; ok=1', [])).toBe('ok=1');
  });

  it('skips a set-cookie with nothing in it', () => {
    expect(addSetCookies(null, [''])).toBe('');
  });
});
