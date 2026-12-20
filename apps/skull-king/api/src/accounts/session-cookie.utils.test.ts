import { describe, expect, it } from 'vitest';
import { dropCookie, hasCookie, SESSION_COOKIE_NAME } from './session-cookie.utils';

const SESSION = `${SESSION_COOKIE_NAME}=token.signature%3D`;
const CHALLENGE = 'better-auth.better-auth-passkey=verification.signature';

// @FollowsBlueprint test-pure-unit
describe('hasCookie', () => {
  it('finds the session cookie wherever the browser put it', () => {
    expect(hasCookie(SESSION, SESSION_COOKIE_NAME)).toBe(true);
    expect(hasCookie(`${CHALLENGE};${SESSION}`, SESSION_COOKIE_NAME)).toBe(true);
    expect(hasCookie(`${CHALLENGE}; ${SESSION}`, SESSION_COOKIE_NAME)).toBe(true);
  });

  it('finds no session cookie on a guest, nor in a cookie whose name only starts the same', () => {
    expect(hasCookie(null, SESSION_COOKIE_NAME)).toBe(false);
    expect(hasCookie(CHALLENGE, SESSION_COOKIE_NAME)).toBe(false);
    expect(hasCookie(`${SESSION_COOKIE_NAME}_old=1`, SESSION_COOKIE_NAME)).toBe(false);
  });
});

describe('dropCookie', () => {
  it('drops the session cookie and keeps every other cookie as the browser sent it', () => {
    expect(dropCookie(`${SESSION}; ${CHALLENGE};; theme=dark`, SESSION_COOKIE_NAME)).toBe(
      `${CHALLENGE}; theme=dark`,
    );
  });

  it('leaves nothing when no cookie came', () => {
    expect(dropCookie(null, SESSION_COOKIE_NAME)).toBe('');
  });
});
