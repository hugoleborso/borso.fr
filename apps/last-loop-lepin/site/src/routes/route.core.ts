import { PAYMENT_REFERENCE_PREFIX } from '@domain/payment-reference.core';

export type RouteName =
  | 'spectator'
  | 'admin'
  | 'archives'
  | 'archived-race'
  | 'account'
  | 'shotgun'
  | 'payment'
  | 'confirmation'
  | 'receipt'
  | 'team'
  | 'team-join'
  | 'waiver'
  | 'privacy'
  | 'runner'
  | 'not-found';

export interface Route {
  readonly name: RouteName;
  readonly runnerSlug: string;
  readonly editionSlug: string;
  readonly teamCode: string;
}

const RUNNER_PATH_PREFIX = '/r/';
const ARCHIVED_RACE_PATH_PREFIX = '/archives/';
const RUNNER_SLUG_PATTERN = /^[a-z0-9-]+$/;
const TEAM_JOIN_PATH_PREFIX = '/e/';
const TEAM_JOIN_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{4}$/;

export const ROUTE_BY_PATH: Readonly<Record<string, RouteName>> = {
  '/': 'spectator',
  '/spectator': 'spectator',
  '/admin': 'admin',
  '/archives': 'archives',
  '/compte': 'account',
  '/shotgun': 'shotgun',
  '/paiement': 'payment',
  '/confirmation': 'confirmation',
  '/recu': 'receipt',
  '/equipe': 'team',
  '/reglement': 'waiver',
  '/confidentialite': 'privacy',
};

const NOT_FOUND: Route = { name: 'not-found', runnerSlug: '', editionSlug: '', teamCode: '' };

const RUNNER_PATH_SEPARATOR = '/';

function parseTeamJoinRoute(pathname: string): Route {
  const code = decodeURIComponent(pathname.slice(TEAM_JOIN_PATH_PREFIX.length)).toUpperCase();
  if (!TEAM_JOIN_CODE_PATTERN.test(code)) return NOT_FOUND;
  return {
    name: 'team-join',
    runnerSlug: '',
    editionSlug: '',
    teamCode: `${PAYMENT_REFERENCE_PREFIX}${code}`,
  };
}

function parseArchivedRaceRoute(pathname: string): Route {
  const editionSlug = pathname.slice(ARCHIVED_RACE_PATH_PREFIX.length);
  if (!RUNNER_SLUG_PATTERN.test(editionSlug)) return NOT_FOUND;
  return { name: 'archived-race', runnerSlug: '', editionSlug, teamCode: '' };
}

function parseRunnerRoute(pathname: string): Route {
  const path = pathname.slice(RUNNER_PATH_PREFIX.length);
  const separatorIndex = path.indexOf(RUNNER_PATH_SEPARATOR);
  const hasEdition = separatorIndex !== -1;
  const editionSlug = hasEdition ? path.slice(0, separatorIndex) : '';
  const runnerSlug = path.slice(separatorIndex + 1);
  if (!RUNNER_SLUG_PATTERN.test(runnerSlug)) return NOT_FOUND;
  if (hasEdition && !RUNNER_SLUG_PATTERN.test(editionSlug)) return NOT_FOUND;
  return { name: 'runner', runnerSlug, editionSlug, teamCode: '' };
}

/**
 * @Blueprint route-table
 * @BlueprintName Routing As A Table And A Parser
 * @BlueprintUsage Use for routing an application small enough not to want a router library.
 * @BlueprintDescription Holds the fixed paths in `ROUTE_BY_PATH`, a frozen record of path to route name, and reads anything parameterised with one prefix check and one pattern. The result is a `RouteName` from a closed union plus the parameters it carries, so the shell indexes a record of pages instead of testing the path, and an unknown path resolves to `'not-found'` rather than to nothing. Pure, so every path in the table has a test.
 */
export function parseRoute(pathname: string): Route {
  const named = ROUTE_BY_PATH[pathname];
  if (named !== undefined) return { name: named, runnerSlug: '', editionSlug: '', teamCode: '' };
  if (pathname.startsWith(TEAM_JOIN_PATH_PREFIX)) return parseTeamJoinRoute(pathname);
  if (pathname.startsWith(ARCHIVED_RACE_PATH_PREFIX)) return parseArchivedRaceRoute(pathname);
  if (!pathname.startsWith(RUNNER_PATH_PREFIX)) return NOT_FOUND;
  return parseRunnerRoute(pathname);
}

export type NavigationItemState = 'active' | 'inactive';

export function composeRunnerPath(runnerSlug: string): string {
  return `${RUNNER_PATH_PREFIX}${encodeURIComponent(runnerSlug)}`;
}

export function composeEditionRunnerPath(editionSlug: string, runnerSlug: string): string {
  return `${RUNNER_PATH_PREFIX}${encodeURIComponent(editionSlug)}/${encodeURIComponent(runnerSlug)}`;
}

export function composeTeamJoinPath(teamCode: string): string {
  return `${TEAM_JOIN_PATH_PREFIX}${encodeURIComponent(teamCode.replace(PAYMENT_REFERENCE_PREFIX, ''))}`;
}
