export interface MountedRoute {
  readonly method: string;
  readonly path: string;
}

export interface RouteToolCoverage {
  readonly routesWithoutTool: readonly string[];
  readonly toolsWithoutRoute: readonly string[];
  readonly staleExclusions: readonly string[];
}

const ANY_METHOD = '*';
const MIDDLEWARE_METHOD = 'ALL';
const SUBTREE_SUFFIX = '/*';
const ROUTE_SEPARATOR = ' ';
const NOT_FOR_ASSISTANTS = 'operator 2026-10-29: not for assistants';
const SKETCHING_HAS_NO_TOOL_YET =
  'Compositions, inspirations and sketches have no assistant tool yet; a later feature can add them.';

const READS_THE_WHOLE_BAND =
  'A list of the whole band, for the phone that keeps it; an assistant reads one setlist, song, take or concert at a time.';

export const TOOL_EXCLUSIONS: Readonly<Record<string, string>> = Object.freeze({
  'GET /api/health': 'A liveness probe for the platform; it carries no band data.',
  '* /api/auth/*':
    'Signing in with a password or a passkey is done in the browser; an assistant acts through its grant.',
  '* /api/admin/*': 'Setting and rotating the credentials of the operator stays with the operator.',
  '* /api/__test/*': 'The test seed, mounted only outside production.',
  '* /api/audience/*': 'The ballot of the concert audience, used by the public and not by members.',
  '* /api/concert-registrations/*':
    'The public concert sign-up page and its member view; no assistant tool yet, and a tool would spend the shared tool list budget.',
  '* /api/band-links/*':
    'Band links have no assistant tool yet; members keep them on the band tab, and a tool would spend the shared tool list budget.',
  '* /api/uploads/*':
    'Presigned addresses the upload flow of the app uses; takes have request_take_upload.',
  '* /api/oauth/*':
    'The consent page, which the member answers in the browser, never an assistant.',
  '* /api/assistant-grants/*':
    'The member manages assistant connections on the Account page; a tool would let an assistant extend or end its own access.',
  'PUT /api/me/password':
    'A credential; changing it would also end the grant of the assistant itself.',
  '* /api/me/passkeys/*': 'Passkeys are credentials bound to one device.',
  '* /api/me/calendar-feeds/*':
    'The secret address of the calendar of the member is a credential to a third-party service.',
  '* /api/spotify/*':
    'The Spotify connection of the band is a credential to a third-party service, approved in the browser.',
  '* /api/notifications/subscriptions': 'A push subscription belongs to one browser.',
  'GET /api/notifications/vapid-public-key': 'Read by a browser to subscribe to push.',
  'POST /api/read-batch':
    'The transport a browser tab folds its reads into; an assistant calls each tool.',
  'GET /api/realtime/ticket':
    'A pass for the live socket of one browser tab; an assistant hears nothing on it.',
  '* /mcp': 'The transport the tools are served through.',
  '* /oauth/*': 'The authorization server an assistant connects with.',
  '* /.well-known/*': 'The discovery documents an assistant reads before connecting.',
  'GET /api/setlists/entries': READS_THE_WHOLE_BAND,
  'GET /api/setlists/breaks': READS_THE_WHOLE_BAND,
  'GET /api/setlists/votes': NOT_FOR_ASSISTANTS,
  'GET /api/gear-items': READS_THE_WHOLE_BAND,
  'GET /api/takes/comments': READS_THE_WHOLE_BAND,
  'GET /api/mastery/overrides': READS_THE_WHOLE_BAND,
  'GET /api/mastery/history': READS_THE_WHOLE_BAND,
  'GET /api/members/instruments': READS_THE_WHOLE_BAND,
  '* /api/improvements/:id/vote': NOT_FOR_ASSISTANTS,
  'GET /api/setlists/:id/votes': NOT_FOR_ASSISTANTS,
  '* /api/setlists/:id/votes/*': NOT_FOR_ASSISTANTS,
  'PUT /api/setlists/:id/vote-status': NOT_FOR_ASSISTANTS,
  'GET /api/setlists/:id/closing-proposal': NOT_FOR_ASSISTANTS,
  'POST /api/setlists/:id/close': NOT_FOR_ASSISTANTS,
  'PUT /api/setlists/:id/spotify-playlist':
    'Nothing goes to Spotify unless a member taps the export of the setlist.',
  '* /api/notifications/preferences': NOT_FOR_ASSISTANTS,
  'POST /api/takes/:id/comments': NOT_FOR_ASSISTANTS,
  '* /api/takes/:id/comments/:commentId': NOT_FOR_ASSISTANTS,
  '* /api/transition-comments/*': NOT_FOR_ASSISTANTS,
  '* /api/compositions/*': SKETCHING_HAS_NO_TOOL_YET,
  '* /api/inspirations/*': SKETCHING_HAS_NO_TOOL_YET,
  '* /api/sketches/*': SKETCHING_HAS_NO_TOOL_YET,
  'POST /api/instruments': NOT_FOR_ASSISTANTS,
  'PUT /api/instruments/order': NOT_FOR_ASSISTANTS,
  'PUT /api/instruments/:id': NOT_FOR_ASSISTANTS,
  'DELETE /api/instruments/:id': NOT_FOR_ASSISTANTS,
  '* /api/mastery/defaults/*': NOT_FOR_ASSISTANTS,
  'GET /api/songs/:id/preview':
    'A signed audio address that expires within minutes, for the player of the song page; get_song names the Deezer track.',
  '* /api/outreach/*': NOT_FOR_ASSISTANTS,
  'POST /api/members': NOT_FOR_ASSISTANTS,
  'POST /api/gear-items/:sessionId/copy':
    "Reprendre is the gear page's one-tap shortcut; an assistant adds items with save_gear_item.",
  'PUT /api/members/:id': NOT_FOR_ASSISTANTS,
  'DELETE /api/members/:id': NOT_FOR_ASSISTANTS,
});

function describeRoute(route: MountedRoute): string {
  return `${route.method}${ROUTE_SEPARATOR}${route.path}`;
}

function isPathCovered(pattern: string, path: string): boolean {
  if (!pattern.endsWith(SUBTREE_SUFFIX)) return pattern === path;
  const prefix = pattern.slice(0, -SUBTREE_SUFFIX.length);
  return path === prefix || path.startsWith(`${prefix}/`);
}

function isRouteCoveredBy(exclusion: string, route: MountedRoute): boolean {
  const separatorIndex = exclusion.indexOf(ROUTE_SEPARATOR);
  const method = exclusion.slice(0, separatorIndex);
  const pattern = exclusion.slice(separatorIndex + ROUTE_SEPARATOR.length);
  const isMethodCovered = method === ANY_METHOD || method === route.method;
  return isMethodCovered && isPathCovered(pattern, route.path);
}

function listEndpoints(routes: readonly MountedRoute[]): readonly MountedRoute[] {
  const seen = new Map<string, MountedRoute>();
  for (const route of routes) {
    if (route.method !== MIDDLEWARE_METHOD) seen.set(describeRoute(route), route);
  }
  return [...seen.values()];
}

// @FollowsBlueprint core-decision
export function compareRoutesWithTools(
  routes: readonly MountedRoute[],
  toolRoutes: readonly string[],
  exclusions: Readonly<Record<string, string>>,
): RouteToolCoverage {
  const endpoints = listEndpoints(routes);
  const endpointNames = new Set(endpoints.map(describeRoute));
  const servedRoutes = new Set(toolRoutes);
  const exclusionKeys = Object.keys(exclusions);
  const isExcluded = (route: MountedRoute) =>
    exclusionKeys.some((exclusion) => isRouteCoveredBy(exclusion, route));
  return {
    routesWithoutTool: endpoints
      .filter((route) => !servedRoutes.has(describeRoute(route)) && !isExcluded(route))
      .map(describeRoute),
    toolsWithoutRoute: [...servedRoutes].filter((toolRoute) => !endpointNames.has(toolRoute)),
    staleExclusions: exclusionKeys.filter(
      (exclusion) => !endpoints.some((route) => isRouteCoveredBy(exclusion, route)),
    ),
  };
}
