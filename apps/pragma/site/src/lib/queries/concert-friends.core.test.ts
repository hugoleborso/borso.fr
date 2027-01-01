import { describe, expect, it } from 'vitest';
import { selectFriendsSource } from './concert-friends.core';

// @FollowsBlueprint test-pure-unit
describe('selectFriendsSource', () => {
  it.each([
    ['on-the-phone', true, 'phone'],
    ['on-the-phone', false, 'phone'],
    ['unknown', false, 'phone'],
    ['on-the-server', true, 'server'],
    ['on-the-server', false, 'out-of-reach'],
  ] as const)('reads friends %s, online %s, from the %s', (place, isOnline, source) => {
    expect(selectFriendsSource(place, isOnline)).toBe(source);
  });
});
