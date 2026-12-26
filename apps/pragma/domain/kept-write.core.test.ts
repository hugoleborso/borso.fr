import { describe, expect, it } from 'vitest';
import { findUnkeptWrite, isKeptWrite } from './kept-write.core';

const SESSION_ID = '0b7c1f52-7a53-4a4e-9f0e-0d6a1b1c2d3e';

// @FollowsBlueprint test-pure-unit
describe('isKeptWrite', () => {
  it.each([
    ['POST', '/api/tasks'],
    ['put', `/api/songs/${SESSION_ID}`],
    ['DELETE', '/api/assistant-grants/grant'],
    ['PUT', '/api/notifications/preferences'],
    ['PUT', '/api/me/contact'],
    ['DELETE', `/api/me/calendar-feeds/${SESSION_ID}`],
    ['POST', `/api/takes/${SESSION_ID}/comments`],
    ['PATCH', `/api/concert-registrations/registrations/${SESSION_ID}`],
    ['POST', `/api/audience/rounds/${SESSION_ID}/votes`],
  ])('keeps %s %s', (method, path) => {
    expect(isKeptWrite(method, path)).toBe(true);
  });

  it.each([
    ['POST', '/api/auth/login'],
    ['POST', '/api/admin/set-password'],
    ['PUT', '/api/me/password'],
    ['put', '/api/me/password'],
    ['POST', '/api/me/passkeys'],
    ['POST', '/api/me/passkeys/options'],
    ['PATCH', `/api/me/passkeys/${SESSION_ID}`],
    ['DELETE', `/api/me/passkeys/${SESSION_ID}`],
    ['POST', '/api/me/calendar-feeds'],
    ['POST', '/api/notifications/subscriptions'],
    ['DELETE', '/api/notifications/subscriptions'],
    ['POST', '/api/oauth/consent'],
    ['POST', `/api/concert-registrations/concerts/${SESSION_ID}/registrations`],
    ['POST', `/api/audience/concerts/${SESSION_ID}/ballot`],
    ['POST', `/api/audience/concerts/${SESSION_ID}/rounds`],
    ['POST', `/api/concert-registrations/concerts/${SESSION_ID}/poster-upload`],
    ['POST', '/api/uploads/sign'],
    ['POST', '/api/takes/sign'],
    ['POST', '/api/takes'],
    ['PUT', `/api/setlists/${SESSION_ID}/spotify-playlist`],
    ['POST', '/api/read-batch'],
  ])('leaves %s %s to the network', (method, path) => {
    expect(isKeptWrite(method, path)).toBe(false);
  });

  it.each(['GET', 'head', 'OPTIONS'])('never keeps the read %s', (method) => {
    expect(isKeptWrite(method, '/api/tasks')).toBe(false);
  });

  it.each(['/tasks', '/mcp', '/', '/api', '/api/unknown', '/other/tasks'])(
    'never keeps a write to %s, which no kept root serves',
    (path) => {
      expect(isKeptWrite('POST', path)).toBe(false);
    },
  );
});

describe('findUnkeptWrite', () => {
  it('names why the path is not kept', () => {
    expect(findUnkeptWrite('PUT', '/api/me/password')).toStrictEqual({
      method: 'PUT',
      path: '/api/me/password',
      reason: 'holds-a-secret',
    });
    expect(findUnkeptWrite('POST', '/oauth/token')?.reason).toBe('holds-a-secret');
    expect(findUnkeptWrite('POST', '/api/__test/seed')?.reason).toBe('needs-the-network-now');
    expect(findUnkeptWrite('POST', '/api/spotify/authorization')?.reason).toBe(
      'needs-the-network-now',
    );
    expect(findUnkeptWrite('PUT', '/api/setlists/:id/spotify-playlist')?.reason).toBe(
      'needs-the-network-now',
    );
  });

  it('matches the pattern of a mounted route as well as a real path', () => {
    expect(findUnkeptWrite('POST', '/api/audience/concerts/:sessionId/ballot')?.reason).toBe(
      'holds-a-secret',
    );
  });

  it('finds nothing for another method, a longer path or a shorter one', () => {
    expect(findUnkeptWrite('DELETE', '/api/me/password')).toBeNull();
    expect(findUnkeptWrite('PUT', '/api/me/password/hint')).toBeNull();
    expect(findUnkeptWrite('PUT', '/api/me')).toBeNull();
  });
});
