/** @Feature concert-registrations */

export type RegistrationsPlace = 'on-the-phone' | 'on-the-server' | 'unknown';

export type FriendsSource = 'phone' | 'server' | 'out-of-reach';

// @FollowsBlueprint core-decision
export function selectFriendsSource(place: RegistrationsPlace, isOnline: boolean): FriendsSource {
  if (place !== 'on-the-server') return 'phone';
  return isOnline ? 'server' : 'out-of-reach';
}
