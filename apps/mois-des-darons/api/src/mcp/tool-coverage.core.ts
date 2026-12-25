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
const ADMIN_RIGHTS_AND_PASSWORDS =
  'Naming admins and giving passwords are rights and credentials, kept to the application.';
const COMPOSED_BY_EYE = 'A board is composed and judged by eye, on the screen.';
const NO_IMAGE = 'No tool takes or returns a photo or its address.';

export const TOOL_EXCLUSIONS: Readonly<Record<string, string>> = {
  'GET /api/health': 'A probe for the platform, with no competition data.',
  '* /api/__test/*': 'The test routes, mounted only outside production.',
  '* /api/accounts/*': 'Signing up, in and out happens in the browser.',
  'PUT /api/me/photo': NO_IMAGE,
  '* /api/photos/*': NO_IMAGE,
  'GET /api/members/:id/photo': NO_IMAGE,
  'GET /api/successes/:id/proof': NO_IMAGE,
  'GET /api/members': ADMIN_RIGHTS_AND_PASSWORDS,
  'PUT /api/members/:id/admin': ADMIN_RIGHTS_AND_PASSWORDS,
  'POST /api/members/:id/password': ADMIN_RIGHTS_AND_PASSWORDS,
  '* /api/boards/*': COMPOSED_BY_EYE,
  '* /api/board-versions/*': COMPOSED_BY_EYE,
  '* /api/notifications/*': 'A push subscription belongs to one device.',
  '* /api/oauth/*': 'The consent page, which the member answers and never an assistant.',
  '* /api/assistant-grants/*': 'An assistant neither extends nor ends its own access.',
  '* /oauth/*': 'The authorization server an assistant connects with.',
  '* /.well-known/*': 'What an assistant reads before it connects.',
  '* /mcp': 'The address the tools are served at.',
};

function describeRoute(route: MountedRoute): string {
  return `${route.method} ${route.path}`;
}

function isCoveredBy(exclusion: string, route: string): boolean {
  if (!exclusion.endsWith(SUBTREE_SUFFIX)) return exclusion === route;
  const root = exclusion.slice(0, -SUBTREE_SUFFIX.length);
  return route === root || route.startsWith(`${root}/`);
}

function isExcludedBy(exclusion: string, { method, path }: MountedRoute): boolean {
  return [method, ANY_METHOD].some((candidate) =>
    isCoveredBy(exclusion, describeRoute({ method: candidate, path })),
  );
}

// @FollowsBlueprint core-decision
export function compareRoutesWithTools(
  routes: readonly MountedRoute[],
  toolRoutes: readonly string[],
  exclusions: readonly string[],
): RouteToolCoverage {
  const endpoints = routes.filter((route) => route.method !== MIDDLEWARE_METHOD);
  const endpointNames = new Set(endpoints.map(describeRoute));
  const isExcluded = (route: MountedRoute) =>
    exclusions.some((exclusion) => isExcludedBy(exclusion, route));
  return {
    routesWithoutTool: endpoints
      .filter((route) => !toolRoutes.includes(describeRoute(route)) && !isExcluded(route))
      .map(describeRoute),
    toolsWithoutRoute: toolRoutes.filter((toolRoute) => !endpointNames.has(toolRoute)),
    staleExclusions: exclusions.filter(
      (exclusion) => !endpoints.some((route) => isExcludedBy(exclusion, route)),
    ),
  };
}
