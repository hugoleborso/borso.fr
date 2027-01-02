import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '@api/app';
import { Browser, FIRST_ADMIN_PSEUDO, readRefusal, signUpAs } from './account-utils';
import { buildBoardContent } from './board-content-utils';
import { truncateAllTables } from './database-utils';
import { buildSubscription } from './push-utils';

const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const SOME_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const BOARD_CONTENT = buildBoardContent();
const MIDDLEWARE_METHOD = 'ALL';

type Audience = 'anyone' | 'member' | 'admin' | 'assistant';

interface FrozenWrite {
  readonly body: unknown;
}

interface RouteGate {
  readonly audience: Audience;
  readonly frozenWrite?: FrozenWrite;
}

const GATES: Readonly<Record<string, RouteGate>> = {
  'GET /api/health': { audience: 'anyone' },
  'PUT /api/__test/clock': { audience: 'anyone' },
  'DELETE /api/__test/clock': { audience: 'anyone' },
  'POST /api/__test/seed': { audience: 'anyone' },
  'POST /api/accounts/sign-up': { audience: 'anyone' },
  'POST /api/accounts/sign-in': { audience: 'anyone' },
  'POST /api/accounts/sign-out': { audience: 'anyone' },
  'GET /api/me': { audience: 'anyone' },
  'PUT /api/me/goal': { audience: 'member', frozenWrite: { body: { goalPoints: 10 } } },
  'PUT /api/me/photo': {
    audience: 'member',
    frozenWrite: { body: { objectKey: 'portraits/a/b.jpg' } },
  },
  'POST /api/photos/sign': {
    audience: 'member',
    frozenWrite: { body: { purpose: 'proof', contentLength: 4 } },
  },
  'GET /api/members/:id/photo': { audience: 'member' },
  'GET /api/members': { audience: 'admin' },
  'PUT /api/members/:id/admin': { audience: 'admin', frozenWrite: { body: { isAdmin: true } } },
  'POST /api/members/:id/password': { audience: 'admin', frozenWrite: { body: {} } },
  'GET /api/notifications/public-key': { audience: 'admin' },
  'PUT /api/notifications/subscription': {
    audience: 'admin',
    frozenWrite: { body: buildSubscription('phone') },
  },
  'DELETE /api/notifications/subscription': { audience: 'member' },
  'GET /api/tasks': { audience: 'member' },
  'POST /api/tasks': {
    audience: 'member',
    frozenWrite: { body: { title: 'Trier le garage', limit: 'once' } },
  },
  'DELETE /api/tasks/:id': { audience: 'member', frozenWrite: { body: undefined } },
  'PUT /api/tasks/:id/vote': { audience: 'admin', frozenWrite: { body: { kind: 'refusal' } } },
  'PATCH /api/tasks/:id/limit': {
    audience: 'admin',
    frozenWrite: { body: { limit: 'daily', seen: { limit: 'once' } } },
  },
  'GET /api/successes': { audience: 'member' },
  'POST /api/successes': {
    audience: 'member',
    frozenWrite: { body: { taskId: SOME_ID, isProofAdminsOnly: false } },
  },
  'GET /api/successes/:id/proof': { audience: 'member' },
  'POST /api/successes/:id/refusal': {
    audience: 'admin',
    frozenWrite: { body: { reason: 'Photo floue' } },
  },
  'GET /api/standings': { audience: 'member' },
  'GET /api/boards': { audience: 'member' },
  'POST /api/boards': { audience: 'member', frozenWrite: { body: BOARD_CONTENT } },
  'PUT /api/boards/:id': { audience: 'member', frozenWrite: { body: BOARD_CONTENT } },
  'DELETE /api/boards/:id': { audience: 'member', frozenWrite: { body: undefined } },
  'POST /api/boards/:id/versions': { audience: 'member', frozenWrite: { body: BOARD_CONTENT } },
  'POST /api/board-versions/:id/decision': {
    audience: 'admin',
    frozenWrite: { body: { isAccepted: true } },
  },
  'GET /api/oauth/consent': { audience: 'member' },
  'POST /api/oauth/consent': { audience: 'member' },
  'GET /api/assistant-grants': { audience: 'member' },
  'DELETE /api/assistant-grants/:id': { audience: 'member' },
  'GET /oauth/authorize': { audience: 'anyone' },
  'POST /oauth/register': { audience: 'anyone' },
  'POST /oauth/token': { audience: 'anyone' },
  'POST /oauth/revoke': { audience: 'anyone' },
  'POST /mcp': { audience: 'assistant' },
  'GET /mcp': { audience: 'anyone' },
  'DELETE /mcp': { audience: 'anyone' },
  'GET /.well-known/oauth-authorization-server': { audience: 'anyone' },
  'GET /.well-known/oauth-protected-resource': { audience: 'anyone' },
  'GET /.well-known/oauth-protected-resource/mcp': { audience: 'anyone' },
};

async function askEachRoute(
  buildBrowser: () => Browser,
  routes: readonly string[],
): Promise<Readonly<Record<string, string>>> {
  const answers: Record<string, string> = {};
  for (const route of routes) {
    const [method = '', path = ''] = route.split(' ');
    const response = await buildBrowser().request(
      method,
      path.replace(':id', SOME_ID),
      GATES[route]?.frozenWrite?.body,
    );
    answers[route] = `${response.status} ${await readRefusal(response)}`;
  }
  return answers;
}

function expectOnEach(routes: readonly string[], answer: string): Readonly<Record<string, string>> {
  return Object.fromEntries(routes.map((route) => [route, answer]));
}

function listRoutesFor(audience: Audience): string[] {
  return Object.keys(GATES).filter((route) => GATES[route]?.audience === audience);
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('the gate of every route', () => {
  it('is written here for each route the application serves', () => {
    const served = createApp()
      .routes.filter((route) => route.method !== MIDDLEWARE_METHOD)
      .map((route) => `${route.method} ${route.path}`);
    expect([...new Set(served)].toSorted()).toEqual(Object.keys(GATES).toSorted());
  });

  it('answers 401 to a visitor on each route that needs an account', async () => {
    const routes = [...listRoutesFor('member'), ...listRoutesFor('admin')];
    const answers = await askEachRoute(() => new Browser(), routes);
    expect(answers).toEqual(expectOnEach(routes, '401 session-required'));
  });

  it('answers 403 to a member on each admin route', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const routes = listRoutesFor('admin');
    const answers = await askEachRoute(() => browser, routes);
    expect(answers).toEqual(expectOnEach(routes, '403 admin-required'));
  });

  it('refuses each write after the end, even to the first admin', async () => {
    const { browser } = await signUpAs(FIRST_ADMIN_PSEUDO);
    await browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const routes = Object.keys(GATES).filter((route) => GATES[route]?.frozenWrite !== undefined);
    const answers = await askEachRoute(() => browser, routes);
    expect(answers).toEqual(expectOnEach(routes, '409 competition-over'));
  });
});
