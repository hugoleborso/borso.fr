import { buildTableEntryFrame } from '@domain/table-entry.core';
import { describe, expect, it } from 'vitest';
import {
  isAdmittingRoute,
  isClosingRoute,
  isEnteringRoute,
  selectRouteStatus,
  selectSocketRoute,
  type SocketRoute,
} from './socket-route.core';

const CONNECTED = { connectionId: 'c1', routeKey: '$connect' } as const;
const FRAMED = { connectionId: 'c1', routeKey: '$default' } as const;

// @FollowsBlueprint test-pure-unit
describe('selectSocketRoute', () => {
  it('admits a handshake that names a game', () => {
    expect(
      selectSocketRoute({
        requestContext: CONNECTED,
        queryStringParameters: { code: 'ABCD', token: 't1' },
      }),
    ).toEqual({ kind: 'admit', joinCode: 'ABCD', token: 't1' });
  });

  it('admits the handshake of a watcher holding no token', () => {
    expect(
      selectSocketRoute({ requestContext: CONNECTED, queryStringParameters: { code: 'ABCD' } }),
    ).toEqual({ kind: 'admit', joinCode: 'ABCD', token: null });
  });

  it.each([
    ['names no game', {}],
    ['names an empty game code', { code: '' }],
    ['carries a null query', null],
    ['carries no query', undefined],
  ])('refuses a handshake that %s', (_reason, query) => {
    expect(
      selectSocketRoute({
        requestContext: CONNECTED,
        ...(query === undefined ? {} : { queryStringParameters: query }),
      }),
    ).toEqual({ kind: 'refuse' });
  });

  it('enters the connection whose frame names a game', () => {
    expect(
      selectSocketRoute({
        requestContext: FRAMED,
        body: buildTableEntryFrame('ABCD', 't1', 'still'),
      }),
    ).toEqual({
      kind: 'enter',
      connectionId: 'c1',
      joinCode: 'ABCD',
      token: 't1',
      sea: 'still',
    });
  });

  it.each([
    ['malformed', { body: 'hello' }],
    ['null', { body: null }],
    ['missing', {}],
  ])('ignores a %s frame', (_reason, frame) => {
    expect(selectSocketRoute({ requestContext: FRAMED, ...frame })).toEqual({ kind: 'ignore' });
  });

  it('closes a connection on disconnect', () => {
    expect(
      selectSocketRoute({ requestContext: { connectionId: 'c1', routeKey: '$disconnect' } }),
    ).toEqual({ kind: 'close', connectionId: 'c1' });
  });

  it('ignores an event with no route key', () => {
    expect(
      selectSocketRoute({
        requestContext: { connectionId: 'c1' },
        body: buildTableEntryFrame('ABCD', null, null),
      }),
    ).toEqual({ kind: 'ignore' });
  });

  it('refuses an event carrying no connection identifier', () => {
    expect(
      selectSocketRoute({
        requestContext: { routeKey: '$connect' },
        queryStringParameters: { code: 'ABCD' },
      }),
    ).toEqual({ kind: 'refuse' });
  });
});

describe('the route predicates and status', () => {
  const routes: readonly SocketRoute[] = [
    { kind: 'admit', joinCode: 'ABCD', token: null },
    { kind: 'enter', connectionId: 'c1', joinCode: 'ABCD', token: null, sea: null },
    { kind: 'close', connectionId: 'c1' },
    { kind: 'refuse' },
    { kind: 'ignore' },
  ];

  it('recognise each its own route', () => {
    expect(routes.map(isAdmittingRoute)).toEqual([true, false, false, false, false]);
    expect(routes.map(isEnteringRoute)).toEqual([false, true, false, false, false]);
    expect(routes.map(isClosingRoute)).toEqual([false, false, true, false, false]);
  });

  it('answer a refusal status for a refused route only', () => {
    expect(routes.map(selectRouteStatus)).toEqual([200, 200, 200, 400, 200]);
  });
});
