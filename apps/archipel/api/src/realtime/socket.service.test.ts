import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  countRecords,
  finishGame,
  holdSeatRows,
  listAbsences,
  listConnections,
  listSeatDepartures,
  openStaleAbsence,
  readKeptGame,
  rewriteFirstRecord,
  runSecondWhileFirstWaitsOnHold,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  advance,
  CLASSIC_SETTINGS,
  collectHands,
  firstLegalAction,
  hostAGame,
  joinTheGame,
  play,
  readAnswer,
  readGameView,
  readSeatToken,
  request,
  startTheGame,
} from '../../../test/game-utils';
import { Browser } from '../../../test/account-utils';
import { disconnect, enterTable, sendFrame, shakeHands } from '../../../test/socket-utils';
import { finishTwoSeatGame, readGroupAnswer } from '../../../test/history-utils';
import { TAKEOVER_GRACE_MILLISECONDS } from '@domain/rules/deadline.core';
import { BOT_REST_MILLISECONDS } from '../play/bot-pace.core';
import { usePickIndex } from '../play/random-outcome.setup';
import { pickIndexAtRandom } from '../play/random-outcome.adapter';
import { runInWideEvent } from '../helpers/observability/wide-event.setup';
import { useConnectionPoster } from '@borso/shared/realtime/connection-poster';
import { GONE_STATUS_CODE } from '@borso/shared/realtime/broadcast';

const messageSchema = z.looseObject({
  kind: z.enum(['view', 'table', 'presence', 'reaction', 'rematch', 'group']),
});
const viewMessageSchema = z.object({
  kind: z.literal('view'),
  view: z.looseObject({ viewer: z.unknown(), revision: z.number() }),
  records: z.array(z.looseObject({ revision: z.number() })),
  absence: z.object({ reason: z.string() }).nullable(),
});
const presenceMessageSchema = z.object({
  kind: z.literal('presence'),
  connectedSeats: z.array(z.number()),
  absences: z.array(z.object({ seat: z.number(), since: z.string() })),
  hostSeat: z.number(),
  spectatorCount: z.number(),
});
const reactionMessageSchema = z.object({
  kind: z.literal('reaction'),
  from: z.number().nullable(),
  reaction: z.string(),
  target: z.number().nullable(),
});
const START_MOMENT = new Date('2026-12-20T10:00:00.000Z');

interface Posted {
  readonly connectionId: string;
  readonly message: unknown;
}

const posted: Posted[] = [];
const writableConnections = new Set<string>();

async function connect(connectionId: string, code: string, token: string | null) {
  const handshake = await shakeHands(connectionId, code, token);
  if (handshake.statusCode !== 200) return handshake;
  writableConnections.add(connectionId);
  return await enterTable(connectionId, code, token);
}

function messagesTo(connectionId: string, kind: string): unknown[] {
  return posted
    .filter((entry) => entry.connectionId === connectionId)
    .map((entry) => entry.message)
    .filter((message) => messageSchema.parse(message).kind === kind);
}

function readPushedAbsence(connectionId: string) {
  return viewMessageSchema.parse(messagesTo(connectionId, 'view').at(-1)).absence;
}

// @FollowsBlueprint test-back-e2e
describe('the push-only socket (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    posted.length = 0;
    writableConnections.clear();
    usePickIndex(() => 0);
    useConnectionPoster({
      postToConnection: async (input) => {
        const isGone = !writableConnections.has(input.ConnectionId);
        if (isGone) {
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
    vi.useRealTimers();
  });

  it('refuses a connection to a game that does not exist', async () => {
    expect(await connect('ghost', 'ZZZZZ', null)).toStrictEqual({ statusCode: 400 });
    expect(await listConnections('ZZZZZ')).toStrictEqual([]);
  });

  it('accepts a handshake without writing or pushing anything, because the connection is not writable yet', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await connect('host', hosted.code, readSeatToken(hosted));
    posted.length = 0;
    expect(await shakeHands('guest', hosted.code, readSeatToken(joined))).toStrictEqual({
      statusCode: 200,
    });
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: false },
    ]);
    expect(posted).toStrictEqual([]);
  });

  it('registers a connection when its phone enters, and tells the whole table, the phone included', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await connect('host', hosted.code, readSeatToken(hosted));
    posted.length = 0;
    await connect('guest', hosted.code, readSeatToken(joined));
    for (const connectionId of ['host', 'guest']) {
      const [presence] = messagesTo(connectionId, 'presence');
      expect(presenceMessageSchema.parse(presence).connectedSeats).toStrictEqual([0, 1]);
    }
  });

  it.each([
    ['live', '"sea":"live"'],
    [undefined, '"sea":"frozen"'],
  ])('says %s for the sea in the wide event of an entry carrying %s', async (mode, sea) => {
    const { code } = await hostAGame();
    await shakeHands('ana-phone', code, null);
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const reply = await runInWideEvent({}, () =>
      sendFrame('ana-phone', `{"kind":"enter","code":"${code}","token":null,${sea}}`),
    );
    const line = String(write.mock.calls.at(-1)?.[0]);
    write.mockRestore();
    expect(reply.statusCode).toBe(200);
    expect(z.looseObject({}).parse(JSON.parse(line))['sea.mode']).toBe(mode);
  });

  it('enters once when the phone sends its entry twice', async () => {
    const hosted = await hostAGame();
    const token = readSeatToken(hosted);
    await connect('host', hosted.code, token);
    posted.length = 0;
    expect(await enterTable('host', hosted.code, token)).toStrictEqual({ statusCode: 200 });
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: false },
    ]);
    expect(posted).toStrictEqual([]);
  });

  it('enters once when the same entry arrives several times at once', async () => {
    const hosted = await hostAGame();
    const token = readSeatToken(hosted);
    await shakeHands('host', hosted.code, token);
    writableConnections.add('host');
    const responses = await Promise.all(
      Array.from({ length: 4 }, async () => await enterTable('host', hosted.code, token)),
    );
    expect(responses.map((response) => response.statusCode)).toStrictEqual([200, 200, 200, 200]);
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: false },
    ]);
    expect(messagesTo('host', 'presence')).toHaveLength(1);
  });

  it('writes nothing for a malformed frame or an entry to a game that does not exist', async () => {
    const hosted = await hostAGame();
    expect(await sendFrame('host', 'not an entry')).toStrictEqual({ statusCode: 200 });
    expect(await enterTable('host', 'ZZZZZ', null)).toStrictEqual({ statusCode: 400 });
    expect(await listConnections(hosted.code)).toStrictEqual([]);
    expect(await listConnections('ZZZZZ')).toStrictEqual([]);
  });

  it('writes and pushes nothing when a connection that never entered closes', async () => {
    const hosted = await hostAGame();
    await connect('host', hosted.code, readSeatToken(hosted));
    await startTheGame(hosted.code, readSeatToken(hosted));
    posted.length = 0;
    await shakeHands('watcher', hosted.code, readSeatToken(hosted));
    expect(await disconnect('watcher')).toStrictEqual({ statusCode: 200 });
    expect(await listAbsences(hosted.code)).toStrictEqual([]);
    expect(posted).toStrictEqual([]);
  });

  it('marks a seat absent for the table when its entry lands after its socket closed', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await startTheGame(hosted.code, readSeatToken(hosted));
    await connect('host', hosted.code, readSeatToken(hosted));
    await disconnect('guest');
    await enterTable('guest', hosted.code, readSeatToken(joined));
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'guest', seatIndex: 1, isClosed: true },
      { connectionId: 'host', seatIndex: 0, isClosed: false },
    ]);
    expect(presenceMessageSchema.parse(messagesTo('host', 'presence').at(-1))).toMatchObject({
      connectedSeats: [0],
      absences: [{ seat: 1 }],
    });
  });

  it('pushes each connected viewer its own view and the record it adds after an action, with no hidden card', async () => {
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
    const messages = ['host', 'guest', 'watcher'].map((connectionId) =>
      viewMessageSchema.parse(messagesTo(connectionId, 'view')[0]),
    );
    const viewers = messages.map((message) => message.view);
    expect(
      messages.map((message) => message.records.map((record) => record.revision)),
    ).toStrictEqual([[2], [2], [2]]);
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

  it('keeps the connections of a lobby its seats leave pointing at a kept seat and a kept game', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await connect('host', hosted.code, readSeatToken(hosted));
    await connect('guest', hosted.code, readSeatToken(joined));
    for (const seated of [joined, hosted]) {
      await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
        token: readSeatToken(seated),
      });
    }
    await disconnect('guest');
    await disconnect('host');
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'guest', seatIndex: 1, isClosed: true },
      { connectionId: 'host', seatIndex: 0, isClosed: true },
    ]);
    expect(await listSeatDepartures(hosted.code)).toStrictEqual([
      { seatIndex: 1, nickname: 'Bob', hasLeftAt: true },
    ]);
    expect(await readKeptGame(hosted.code)).toStrictEqual({
      isClosed: true,
      seats: 1,
      records: 0,
    });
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
      spectatorCount: 0,
    });
    await connect('phone-again', hosted.code, guestToken);
    expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 1, isEnded: true }]);
  });

  it('closes a connection the gateway reports gone instead of pushing to it again', async () => {
    const hosted = await hostAGame();
    await connect('host', hosted.code, readSeatToken(hosted));
    writableConnections.delete('host');
    await joinTheGame(hosted.code, 'Bob');
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'host', seatIndex: 0, isClosed: true },
    ]);
  });

  it('closes a connection the gateway reports gone and opens the absence of its seat', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const hostToken = readSeatToken(hosted);
    await startTheGame(hosted.code, hostToken);
    await connect('host', hosted.code, hostToken);
    await connect('guest', hosted.code, readSeatToken(joined));
    writableConnections.delete('guest');
    posted.length = 0;
    const acting = await readGameView(hosted.code, hostToken);
    await play(hosted.code, hostToken, firstLegalAction(acting.view), acting.view.revision);
    expect(presenceMessageSchema.parse(messagesTo('host', 'presence').at(-1))).toMatchObject({
      connectedSeats: [0],
      absences: [{ seat: 1 }],
    });
    expect(await listConnections(hosted.code)).toStrictEqual([
      { connectionId: 'guest', seatIndex: 1, isClosed: true },
      { connectionId: 'host', seatIndex: 0, isClosed: false },
    ]);
    expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 1, isEnded: false }]);
  });

  it('lets an Amateur play an absent seat after the grace delay and gives it back on the tap after return', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const tokens = [readSeatToken(hosted), readSeatToken(joined)];
    await connect('seat-0', hosted.code, tokens[0] ?? null);
    await connect('seat-1', hosted.code, tokens[1] ?? null);
    await startTheGame(hosted.code, tokens[0] ?? '');
    const views = await Promise.all(
      tokens.map(async (token) => await readGameView(hosted.code, token)),
    );
    const absentSeat = views.findIndex((answer) => answer.view.legalActions.length > 0);
    const absentToken = tokens[absentSeat] ?? '';
    await disconnect(`seat-${absentSeat}`);
    const revision = views[0]?.view.revision ?? 0;
    const early = await advance(hosted.code, revision);
    expect(early.view.revision).toBe(revision);
    expect(early.view.deadlines).toContainEqual({
      kind: 'takeover',
      seat: absentSeat,
      at: new Date(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS).toISOString(),
    });
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    const taken = await advance(hosted.code, revision);
    expect(taken.log.at(-1)?.action).toStrictEqual({
      type: 'seat-taken-over',
      seat: absentSeat,
      reason: 'absent',
    });
    expect(taken.view.deadlines.map((deadline) => deadline.kind)).toContain('bot-due');
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS + BOT_REST_MILLISECONDS);
    const played = await advance(hosted.code, taken.view.revision);
    expect(played.log.at(-1)?.actor).toStrictEqual({ kind: 'bot', seat: absentSeat });
    expect(played.absence).toBeNull();
    await connect('back', hosted.code, absentToken);
    const back = await readGameView(hosted.code, absentToken);
    expect(back.view.seats[absentSeat]).toMatchObject({ controller: { kind: 'taken-over' } });
    expect(back.absence).toMatchObject({ reason: 'absent', turns: 0 });
    const other = await readGameView(hosted.code, tokens[1 - absentSeat] ?? '');
    expect(other.absence).toBeNull();
    const stillAway = await advance(hosted.code, back.view.revision, absentToken);
    expect(stillAway.view.seats[absentSeat]).toMatchObject({ controller: { kind: 'taken-over' } });
    const resumed = await readAnswer(
      await request('POST', `/api/games/${hosted.code}/resume`, { token: absentToken }),
    );
    expect(resumed.log.at(-1)?.action).toStrictEqual({ type: 'seat-resumed', seat: absentSeat });
    expect(resumed.view.seats[absentSeat]).toMatchObject({ controller: { kind: 'human' } });
    expect(resumed.absence).toBeNull();
  });

  it('pushes the summary of an absence to the seat a bot holds alone, and none once its game no longer folds', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const tokens = [readSeatToken(hosted), readSeatToken(joined)];
    await connect('seat-0', hosted.code, tokens[0] ?? null);
    await connect('seat-1', hosted.code, tokens[1] ?? null);
    await startTheGame(hosted.code, tokens[0] ?? '');
    const first = await readGameView(hosted.code, tokens[0] ?? '');
    const absentSeat = first.view.legalActions.length > 0 ? 0 : 1;
    await disconnect(`seat-${absentSeat}`);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    const taken = await advance(hosted.code, first.view.revision);
    await connect('back', hosted.code, tokens[absentSeat] ?? null);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS + BOT_REST_MILLISECONDS);
    await advance(hosted.code, taken.view.revision);
    expect(readPushedAbsence('back')).toStrictEqual({ reason: 'absent' });
    expect(readPushedAbsence(`seat-${1 - absentSeat}`)).toBeNull();
    await rewriteFirstRecord(hosted.code, { type: 'end-turn' });
    const unreadable = await readGameView(hosted.code, tokens[absentSeat] ?? '');
    expect(unreadable.view.seats[absentSeat]).toMatchObject({ controller: { kind: 'taken-over' } });
    expect(unreadable.absence).toBeNull();
  });

  it('keeps a seat present when its old socket closes while its new one opens', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const [hostToken, guestToken] = [readSeatToken(hosted), readSeatToken(joined)];
    await startTheGame(hosted.code, hostToken);
    await connect('host', hosted.code, hostToken);
    await connect('old-phone', hosted.code, guestToken);
    await runSecondWhileFirstWaitsOnHold(
      holdSeatRows,
      async () => await disconnect('old-phone'),
      async () => await connect('new-phone', hosted.code, guestToken),
    );
    expect((await listAbsences(hosted.code)).filter((absence) => !absence.isEnded)).toStrictEqual(
      [],
    );
    const revision = await countRecords(hosted.code);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    expect((await advance(hosted.code, revision, hostToken)).view.revision).toBe(revision);
  });

  it('never takes over a connected seat, whatever absence is still open for it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const [hostToken, guestToken] = [readSeatToken(hosted), readSeatToken(joined)];
    await startTheGame(hosted.code, hostToken);
    await connect('host', hosted.code, hostToken);
    await connect('guest', hosted.code, guestToken);
    await openStaleAbsence(hosted.code, 1, START_MOMENT);
    const revision = await countRecords(hosted.code);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    const woken = await advance(hosted.code, revision, hostToken);
    expect(woken.view.revision).toBe(revision);
    expect(woken.view.deadlines.map((deadline) => deadline.kind)).not.toContain('takeover');
  });

  it('ends the absence of a seat resumed over HTTP with no socket, so the next wake keeps it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const [hostToken, guestToken] = [readSeatToken(hosted), readSeatToken(joined)];
    await startTheGame(hosted.code, hostToken);
    await connect('host', hosted.code, hostToken);
    await connect('guest', hosted.code, guestToken);
    await disconnect('guest');
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    const taken = await advance(hosted.code, 1, hostToken);
    expect(taken.log.map((record) => record.action)).toContainEqual({
      type: 'seat-taken-over',
      seat: 1,
      reason: 'absent',
    });
    const resumed = await readAnswer(
      await request('POST', `/api/games/${hosted.code}/resume`, { token: guestToken }),
    );
    expect(resumed.view.seats[1]).toMatchObject({ controller: { kind: 'human' } });
    expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 1, isEnded: true }]);
    const woken = await advance(hosted.code, resumed.view.revision, hostToken);
    expect(
      woken.log.slice(resumed.view.revision).map((record) => record.action.type),
    ).not.toContain('seat-taken-over');
  });

  it('ends the absence of a seat whose human plays over HTTP before the takeover, so the next wake keeps it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const [hostToken, guestToken] = [readSeatToken(hosted), readSeatToken(joined)];
    await startTheGame(hosted.code, hostToken);
    await connect('host', hosted.code, hostToken);
    await connect('guest', hosted.code, guestToken);
    await disconnect('host');
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS / 3);
    const acting = await readGameView(hosted.code, hostToken);
    const played = await play(
      hosted.code,
      hostToken,
      firstLegalAction(acting.view),
      acting.view.revision,
    );
    expect(played.status).toBe(200);
    expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 0, isEnded: true }]);
    const revision = await countRecords(hosted.code);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    const woken = await advance(hosted.code, revision, guestToken);
    expect(woken.log.map((record) => record.action.type)).not.toContain('seat-taken-over');
  });

  it('keeps the host through a short drop and hands it to the oldest connected human once its seat is taken over', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
    const bob = await joinTheGame(hosted.code, 'Bob');
    const cleo = await joinTheGame(hosted.code, 'Cleo');
    await connect('host', hosted.code, readSeatToken(hosted));
    await connect('cleo', hosted.code, readSeatToken(cleo));
    await connect('bob', hosted.code, readSeatToken(bob));
    await disconnect('host');
    expect((await readGameView(hosted.code)).hostSeat).toBe(0);
    await connect('host-again', hosted.code, readSeatToken(hosted));
    await startTheGame(hosted.code, readSeatToken(hosted));
    await disconnect('host-again');
    const revision = await countRecords(hosted.code);
    const early = await advance(hosted.code, revision);
    expect(early.hostSeat).toBe(0);
    posted.length = 0;
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    await advance(hosted.code, revision);
    const presence = messagesTo('cleo', 'presence').at(-1);
    expect(presenceMessageSchema.parse(presence).hostSeat).toBe(1);
    expect((await readGameView(hosted.code)).hostSeat).toBe(1);
    await disconnect('cleo');
    expect((await readGameView(hosted.code)).hostSeat).toBe(1);
  });

  it('gives the host back to the creator when it resumes its taken-over seat, so it can open the rematch', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
    const bob = await joinTheGame(hosted.code, 'Bob');
    await joinTheGame(hosted.code, 'Cleo');
    await startTheGame(hosted.code, readSeatToken(hosted));
    await connect('host', hosted.code, readSeatToken(hosted));
    await connect('bob', hosted.code, readSeatToken(bob));
    await disconnect('host');
    const revision = await countRecords(hosted.code);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    await advance(hosted.code, revision, readSeatToken(bob));
    expect((await readGameView(hosted.code)).hostSeat).toBe(1);
    posted.length = 0;
    await connect('host-again', hosted.code, readSeatToken(hosted));
    expect(
      (await request('POST', `/api/games/${hosted.code}/resume`, { token: readSeatToken(hosted) }))
        .status,
    ).toBe(200);
    expect((await readGameView(hosted.code)).hostSeat).toBe(0);
    expect(presenceMessageSchema.parse(messagesTo('bob', 'presence').at(-1)).hostSeat).toBe(0);
    await finishGame(hosted.code);
    const refused = await request('POST', `/api/games/${hosted.code}/rematch`, {
      token: readSeatToken(bob),
    });
    expect(refused.status).toBe(403);
    const rematch = await request('POST', `/api/games/${hosted.code}/rematch`, {
      token: readSeatToken(hosted),
    });
    expect(rematch.status).toBe(201);
  });

  it('hands the host of a taken-over seat to a human still connected, never to a seat that has left', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
    const bob = await joinTheGame(hosted.code, 'Bob');
    const cleo = await joinTheGame(hosted.code, 'Cleo');
    await startTheGame(hosted.code, readSeatToken(hosted));
    await connect('host', hosted.code, readSeatToken(hosted));
    await connect('bob', hosted.code, readSeatToken(bob));
    await connect('cleo', hosted.code, readSeatToken(cleo));
    await disconnect('host');
    await disconnect('bob');
    const revision = await countRecords(hosted.code);
    vi.setSystemTime(START_MOMENT.getTime() + TAKEOVER_GRACE_MILLISECONDS);
    await advance(hosted.code, revision, readSeatToken(cleo));
    expect((await readGameView(hosted.code)).hostSeat).toBe(2);
  });

  it('pushes a quick reaction from a seat or a spectator to the table, and drops a flood', async () => {
    const hosted = await hostAGame();
    const hostToken = readSeatToken(hosted);
    await connect('host', hosted.code, hostToken);
    await connect('watcher', hosted.code, null);
    posted.length = 0;
    const sent = await request('POST', `/api/games/${hosted.code}/reactions`, {
      token: hostToken,
      body: { reaction: 'cheer', target: 1 },
    });
    expect(sent.status).toBe(204);
    await request('POST', `/api/games/${hosted.code}/reactions`, {
      body: { reaction: 'wow', target: null },
    });
    expect(
      messagesTo('watcher', 'reaction').map((message) => reactionMessageSchema.parse(message)),
    ).toStrictEqual([
      { kind: 'reaction', from: 0, reaction: 'cheer', target: 1 },
      { kind: 'reaction', from: null, reaction: 'wow', target: null },
    ]);
    for (let flood = 0; flood < 4; flood += 1) {
      await request('POST', `/api/games/${hosted.code}/reactions`, {
        token: hostToken,
        body: { reaction: 'laugh', target: null },
      });
    }
    expect(messagesTo('host', 'reaction')).toHaveLength(4);
    const offTable = await request('POST', `/api/games/${hosted.code}/reactions`, {
      token: hostToken,
      body: { reaction: 'laugh', target: 2 },
    });
    expect(offTable.status).toBe(400);
  });

  it('tells every phone of a finished game the code of its rematch', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await finishGame(hosted.code);
    await connect('guest', hosted.code, readSeatToken(joined));
    posted.length = 0;
    const response = await request('POST', `/api/games/${hosted.code}/rematch`, {
      token: readSeatToken(hosted),
    });
    const rematch = z.object({ code: z.string() }).parse(await response.json());
    expect(messagesTo('guest', 'rematch')).toStrictEqual([{ kind: 'rematch', code: rematch.code }]);
  });

  it('tells every phone of a finished game that its rematch lobby closed, so the end screen offers the rematch again', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await finishGame(hosted.code);
    const opened = await request('POST', `/api/games/${hosted.code}/rematch`, {
      token: readSeatToken(hosted),
    });
    const rematch = z.object({ code: z.string() }).parse(await opened.json());
    await connect('guest', hosted.code, readSeatToken(joined));
    posted.length = 0;
    await request('DELETE', `/api/games/${rematch.code}/seats/me`, {
      token: readSeatToken(joined),
    });
    expect(messagesTo('guest', 'rematch')).toStrictEqual([]);
    await request('DELETE', `/api/games/${rematch.code}/seats/me`, {
      token: readSeatToken(hosted),
    });
    expect(messagesTo('guest', 'rematch')).toStrictEqual([{ kind: 'rematch', code: null }]);
  });

  it('tells every phone of a finished game the group kept from its table, once', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    await connect('guest', finished.code, finished.tokens[1]);
    posted.length = 0;
    const kept = await ada.request('POST', '/api/groups', {
      name: 'Les Bâtisseurs',
      fromGame: finished.code,
    });
    const group = await readGroupAnswer(kept);
    await bob.request('POST', '/api/groups', { name: 'Deuxième table', fromGame: finished.code });
    expect(messagesTo('guest', 'group')).toStrictEqual([{ kind: 'group', groupId: group.id }]);
  });
});
