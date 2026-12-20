import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { listAbsences, listConnections, truncateAllTables } from '../../../test/database-utils';
import {
  collectHands,
  firstLegalAction,
  hostAGame,
  joinTheGame,
  play,
  readGameView,
  readSeatToken,
  startTheGame,
} from '../../../test/game-utils';
import { usePickIndex } from '../play/random-outcome.setup';
import { pickIndexAtRandom } from '../play/random-outcome.adapter';
import { GONE_STATUS_CODE } from './broadcast.adapter';
import { useConnectionPoster } from './connection-poster.setup';
import { buildSocketReply } from './socket.service';

const messageSchema = z.looseObject({ kind: z.enum(['view', 'table', 'presence', 'reaction']) });
const viewMessageSchema = z.object({
  kind: z.literal('view'),
  view: z.looseObject({ viewer: z.unknown(), revision: z.number() }),
});
const presenceMessageSchema = z.object({
  kind: z.literal('presence'),
  connectedSeats: z.array(z.number()),
  absences: z.array(z.object({ seat: z.number(), since: z.string() })),
});

interface Posted {
  readonly connectionId: string;
  readonly message: unknown;
}

const posted: Posted[] = [];
const goneConnections = new Set<string>();

async function connect(connectionId: string, code: string, token: string | null) {
  return await buildSocketReply({
    requestContext: { connectionId, routeKey: '$connect' },
    queryStringParameters: { code, ...(token === null ? {} : { token }) },
  });
}

async function disconnect(connectionId: string) {
  return await buildSocketReply({ requestContext: { connectionId, routeKey: '$disconnect' } });
}

function messagesTo(connectionId: string, kind: string): unknown[] {
  return posted
    .filter((entry) => entry.connectionId === connectionId)
    .map((entry) => entry.message)
    .filter((message) => messageSchema.parse(message).kind === kind);
}

// @FollowsBlueprint test-back-e2e
describe('the push-only socket (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    posted.length = 0;
    goneConnections.clear();
    usePickIndex(() => 0);
    useConnectionPoster({
      postToConnection: async (input) => {
        if (goneConnections.has(input.ConnectionId)) {
          throw Object.assign(new Error('gone'), {
            $metadata: { httpStatusCode: GONE_STATUS_CODE },
          });
        }
        const message: unknown = JSON.parse(input.Data);
        posted.push({ connectionId: input.ConnectionId, message });
        return await Promise.resolve({});
      },
    });
  });

  afterEach(() => {
    usePickIndex(pickIndexAtRandom);
  });

  it('refuses a connection to a game that does not exist', async () => {
    expect(await connect('ghost', 'ZZZZZ', null)).toStrictEqual({ statusCode: 400 });
    expect(await listConnections('ZZZZZ')).toStrictEqual([]);
  });

  it('pushes each connected viewer its own view after an action, with no hidden card', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const [hostToken, guestToken] = [readSeatToken(hosted), readSeatToken(joined)];
    await connect('host', hosted.code, hostToken);
    await connect('guest', hosted.code, guestToken);
    await connect('watcher', hosted.code, null);
    await startTheGame(hosted.code, hostToken);
    const acting = await readGameView(hosted.code, hostToken);
    posted.length = 0;
    const response = await play(
      hosted.code,
      hostToken,
      firstLegalAction(acting.view),
      acting.view.revision,
    );
    expect(response.status).toBe(200);
    const viewers = ['host', 'guest', 'watcher'].map((connectionId) => {
      const [message] = messagesTo(connectionId, 'view');
      return viewMessageSchema.parse(message).view;
    });
    expect(viewers.map((view) => view.viewer)).toStrictEqual([
      { kind: 'seat', seat: 0 },
      { kind: 'seat', seat: 1 },
      { kind: 'spectator' },
    ]);
    expect(viewers.map((view) => view.revision)).toStrictEqual([2, 2, 2]);
    expect(viewers.map((view) => collectHands(view).length)).toStrictEqual([1, 1, 0]);
  });

  it('pushes the table to every connection when a player joins the lobby', async () => {
    const hosted = await hostAGame();
    await connect('host', hosted.code, readSeatToken(hosted));
    await joinTheGame(hosted.code, 'Bob');
    expect(messagesTo('host', 'table')).toHaveLength(1);
  });

  it('closes a connection with a date and keeps its row', async () => {
    const hosted = await hostAGame();
    await connect('host', hosted.code, readSeatToken(hosted));
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: false },
    ]);
    expect(await disconnect('host')).toStrictEqual({ statusCode: 200 });
    expect(await disconnect('host')).toStrictEqual({ statusCode: 200 });
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: true },
    ]);
    expect(await listAbsences(hosted.code)).toStrictEqual([]);
  });

  it('opens an absence when the last connection of a seat in a live game closes, and ends it on return', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const guestToken = readSeatToken(joined);
    await startTheGame(hosted.code, readSeatToken(hosted));
    await connect('host', hosted.code, readSeatToken(hosted));
    await connect('phone', hosted.code, guestToken);
    await connect('laptop', hosted.code, guestToken);
    await disconnect('phone');
    expect(await listAbsences(hosted.code)).toStrictEqual([]);
    posted.length = 0;
    await disconnect('laptop');
    expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 1, isEnded: false }]);
    const [presence] = messagesTo('host', 'presence');
    expect(presenceMessageSchema.parse(presence)).toMatchObject({
      connectedSeats: [0],
      absences: [{ seat: 1 }],
    });
    await connect('phone-again', hosted.code, guestToken);
    expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 1, isEnded: true }]);
  });

  it('closes a connection the gateway reports gone instead of pushing to it again', async () => {
    const hosted = await hostAGame();
    await connect('host', hosted.code, readSeatToken(hosted));
    goneConnections.add('host');
    await joinTheGame(hosted.code, 'Bob');
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: true },
    ]);
  });
});
