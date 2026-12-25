export const BAND_COLLECTION_NAMES = [
  'sessions',
  'setlists',
  'setlistEntries',
  'setlistBreaks',
  'setlistVotes',
  'songs',
  'transitionNotes',
  'members',
  'memberInstruments',
  'instruments',
  'masteryDefaults',
  'masteryOverrides',
  'masteryChanges',
  'gearItems',
  'tasks',
  'compositions',
  'sketchLanes',
  'sketchClips',
  'inspirations',
  'improvements',
  'bars',
  'bandLinks',
  'takes',
  'takeComments',
  'announcements',
  'registrations',
  'fanWishes',
  'outreachTemplate',
  'me',
  'streaks',
  'studies',
  'notificationPreferences',
  'assistantGrants',
] as const;

export type BandCollectionName = (typeof BAND_COLLECTION_NAMES)[number];

export type ReadExceptionReason =
  | 'needs-the-network-now'
  | 'account'
  | 'public-page'
  | 'live-vote'
  | 'not-band-data';

export type ReadGroup =
  | { readonly kind: 'on-the-phone'; readonly collection: BandCollectionName }
  | { readonly kind: 'exception'; readonly reason: ReadExceptionReason };

function onThePhone(collection: BandCollectionName): ReadGroup {
  return { kind: 'on-the-phone', collection };
}

function exception(reason: ReadExceptionReason): ReadGroup {
  return { kind: 'exception', reason };
}

// @FollowsBlueprint core-lookup-table
export const READ_GROUPS: Readonly<Record<string, ReadGroup>> = {
  '/api/sessions': onThePhone('sessions'),
  '/api/sessions/:id': onThePhone('sessions'),
  '/api/setlists': onThePhone('setlists'),
  '/api/setlists/:id': onThePhone('setlists'),
  '/api/setlists/by-session/:sessionId': onThePhone('setlists'),
  '/api/setlists/entries': onThePhone('setlistEntries'),
  '/api/setlists/:id/entries': onThePhone('setlistEntries'),
  '/api/setlists/breaks': onThePhone('setlistBreaks'),
  '/api/setlists/:id/breaks': onThePhone('setlistBreaks'),
  '/api/setlists/votes': onThePhone('setlistVotes'),
  '/api/setlists/:id/votes': onThePhone('setlistVotes'),
  '/api/setlists/:id/closing-proposal': onThePhone('setlistVotes'),
  '/api/songs': onThePhone('songs'),
  '/api/songs/:id': onThePhone('songs'),
  '/api/transition-comments': onThePhone('transitionNotes'),
  '/api/transition-comments/:a/:b': onThePhone('transitionNotes'),
  '/api/members': onThePhone('members'),
  '/api/members/instruments': onThePhone('memberInstruments'),
  '/api/members/:id/instruments': onThePhone('memberInstruments'),
  '/api/instruments': onThePhone('instruments'),
  '/api/mastery/defaults': onThePhone('masteryDefaults'),
  '/api/mastery/overrides': onThePhone('masteryOverrides'),
  '/api/mastery/overrides/:songId': onThePhone('masteryOverrides'),
  '/api/mastery/history': onThePhone('masteryChanges'),
  '/api/mastery/history/:songId': onThePhone('masteryChanges'),
  '/api/gear-items': onThePhone('gearItems'),
  '/api/gear-items/:sessionId': onThePhone('gearItems'),
  '/api/tasks': onThePhone('tasks'),
  '/api/compositions': onThePhone('compositions'),
  '/api/sketches/lanes': onThePhone('sketchLanes'),
  '/api/sketches/clips': onThePhone('sketchClips'),
  '/api/sketches/:compositionId': onThePhone('sketchLanes'),
  '/api/inspirations': onThePhone('inspirations'),
  '/api/improvements': onThePhone('improvements'),
  '/api/bars': onThePhone('bars'),
  '/api/bars/:id': onThePhone('bars'),
  '/api/band-links': onThePhone('bandLinks'),
  '/api/takes': onThePhone('takes'),
  '/api/takes/comments': onThePhone('takeComments'),
  '/api/takes/:id/comments': onThePhone('takeComments'),
  '/api/concert-registrations/announcements': onThePhone('announcements'),
  '/api/concert-registrations/concerts/:sessionId/announcement': onThePhone('announcements'),
  '/api/concert-registrations/concerts/:sessionId/registrations': onThePhone('registrations'),
  '/api/concert-registrations/fan-wishes': onThePhone('fanWishes'),
  '/api/outreach/template': onThePhone('outreachTemplate'),
  '/api/me': onThePhone('me'),
  '/api/streaks': onThePhone('streaks'),
  '/api/studies/overview': onThePhone('studies'),
  '/api/notifications/preferences': onThePhone('notificationPreferences'),
  '/api/assistant-grants': onThePhone('assistantGrants'),
  '/api/songs/search': exception('needs-the-network-now'),
  '/api/songs/:id/preview': exception('needs-the-network-now'),
  '/api/bars/search': exception('needs-the-network-now'),
  '/api/free-slots': exception('needs-the-network-now'),
  '/api/realtime/ticket': exception('needs-the-network-now'),
  '/api/notifications/vapid-public-key': exception('needs-the-network-now'),
  '/api/me/passkeys': exception('account'),
  '/api/oauth/consent': exception('account'),
  '/api/concert-registrations/upcoming': exception('public-page'),
  '/api/concert-registrations/members': exception('public-page'),
  '/api/concert-registrations/concerts/:sessionId/calendar': exception('public-page'),
  '/api/concert-registrations/registrations/:registrationId': exception('public-page'),
  '/api/audience/live': exception('live-vote'),
  '/api/audience/search': exception('live-vote'),
  '/api/audience/concerts/:sessionId/state': exception('live-vote'),
  '/api/audience/concerts/:sessionId/rounds': exception('live-vote'),
  '/api/health': exception('not-band-data'),
  '/mcp': exception('not-band-data'),
  '/oauth/authorize': exception('not-band-data'),
  '/.well-known/oauth-authorization-server': exception('not-band-data'),
  '/.well-known/oauth-protected-resource': exception('not-band-data'),
  '/.well-known/oauth-protected-resource/mcp': exception('not-band-data'),
  '/api/__test/production-boundary': exception('not-band-data'),
  '/api/__test/calendar-feeds/:fileName': exception('not-band-data'),
};
