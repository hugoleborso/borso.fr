import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abortCommitsWritingTable,
  countRecords,
  lowerPointTarget,
  moveSnapshotOffRevision,
  rewriteSnapshot,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  advance,
  CLASSIC_SETTINGS,
  collectHands,
  firstLegalAction,
  type GameSnapshot,
  hostAGame,
  joinTheGame,
  play,
  readAnswer,
  readError,
  readGameView,
  readReplayAnswer,
  readSeatToken,
  request,
  startTheGame,
} from '../../../test/game-utils';
import * as Sentry from '@sentry/aws-serverless';
import { z } from 'zod';
import type { Action } from '@domain/action.types';
import type { GameState, TradeOffer } from '@domain/game-state.types';
import { CONFLICTED_WRITE_MAX_ATTEMPTS } from '@borso/shared/persistence/database/conflict-abort';
import { MAXIMUM_SEATS } from '../games/games.service';
import { pickIndexAtRandom } from './random-outcome.adapter';
import { usePickIndex } from './random-outcome.setup';
import { reportGameFailure } from '../helpers/observability/error-reporting.adapter';
import { enterTable } from '../../../test/socket-utils';
import { BOT_REST_MILLISECONDS } from './bot-pace.core';
import { StalledGameError, STALL_THRESHOLD_MILLISECONDS } from './due-work.core';

vi.mock(import('../helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportGameFailure: vi.fn(),
}));

const SETUP_ACTIONS_FOR_TWO_SEATS = 8;
const START_MOMENT = new Date('2026-12-20T10:00:00.000Z');
const UNTAGGED_SCOPE = { game_code: 'none', revision: 'none' };
const TURN_TIMER_SECONDS = 30;
const MILLISECONDS_PER_SECOND = 1000;
const CONCURRENT_WAKES = 3;
const BOT_GAME_STEPS = 200;
const BOT_SEAT = 1;
const BOT_SETUP_MOVES = 8;
const LATE_WAKE_MILLISECONDS = 20_000;
const handSchema = z.record(z.string(), z.number());
const conflictFieldsSchema = z.looseObject({
  'http.route': z.literal('/api/games/:code/actions'),
  conflict_retries: z.number().optional(),
  conflict_retries_exhausted: z.boolean().optional(),
});
const refusedMoveSchema = z.looseObject({
  'play.bot_moves_too_soon': z.number(),
  'play.records': z.array(z.string()),
});
const productEventSchema = z.object({
  event: z.string(),
  mode: z.string(),
  expansions: z.array(z.string()),
});

interface StartedGame {
  readonly code: string;
  readonly tokens: readonly [string, string];
  readonly started: GameSnapshot;
}

async function startTwoSeatGame(settings: Record<string, unknown> = {}): Promise<StartedGame> {
  const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, ...settings } });
  const joined = await joinTheGame(hosted.code, 'Bob');
  const tokens = [readSeatToken(hosted), readSeatToken(joined)] as const;
  const started = await startTheGame(hosted.code, tokens[0]);
  return { code: hosted.code, tokens, started };
}

async function playWhileCommitsAbort(
  abortedCommits: number,
): Promise<{ readonly status: number; readonly fields: z.infer<typeof conflictFieldsSchema> }> {
  const game = await startTwoSeatGame();
  const { token, view } = await readActingSeat(game);
  const write = vi.spyOn(process.stdout, 'write');
  const removeSimulatedConflict = await abortCommitsWritingTable('game_action', abortedCommits);
  try {
    const response = await play(game.code, token, firstLegalAction(view.view), view.view.revision);
    const fields = write.mock.calls.flatMap(([line]) => {
      const actionEvent = conflictFieldsSchema.safeParse(JSON.parse(String(line)));
      return actionEvent.success ? [actionEvent.data] : [];
    });
    if (fields[0] === undefined) throw new Error('no wide event for the action');
    return { status: response.status, fields: fields[0] };
  } finally {
    write.mockRestore();
    await removeSimulatedConflict();
  }
}

async function openTableOnBotTurn(
  change: Partial<GameState>,
): Promise<{ readonly code: string; readonly token: string; readonly started: GameSnapshot }> {
  const hosted = await hostAGame({
    settings: CLASSIC_SETTINGS,
    bots: [{ seat: BOT_SEAT, level: 'solid', style: 'merchant' }],
  });
  const token = readSeatToken(hosted);
  const started = await startTheGame(hosted.code, token);
  await rewriteSnapshot(hosted.code, (state) => ({
    ...state,
    phase: 'main',
    setup: null,
    turn: { seat: BOT_SEAT, number: 1, hasRolled: true, buildWindow: null },
    seats: state.seats.map((seat) => ({
      ...seat,
      hand: { wood: 1, wheat: 3, wool: 3, ore: 3 },
    })),
    ...change,
  }));
  return { code: hosted.code, token, started };
}

async function readActingSeat(game: StartedGame): Promise<{ token: string; view: GameSnapshot }> {
  const views = await Promise.all(
    game.tokens.map(async (token) => ({
      token,
      view: await readGameView(game.code, token),
    })),
  );
  const acting = views.find((candidate) => candidate.view.view.legalActions.length > 0);
  if (acting === undefined) throw new Error('no seat may act');
  return acting;
}

async function playSetup(game: StartedGame): Promise<void> {
  for (let step = 0; step < SETUP_ACTIONS_FOR_TWO_SEATS; step += 1) {
    const { token, view } = await readActingSeat(game);
    const response = await play(game.code, token, firstLegalAction(view.view), view.view.revision);
    expect(response.status).toBe(200);
  }
}

function pickHostMove(view: GameSnapshot['view']): Action {
  const types = new Set(view.legalActions.map((action) => action.type));
  if (types.has('roll')) return { type: 'roll' };
  if (types.has('end-turn')) return { type: 'end-turn' };
  return firstLegalAction(view);
}

function buildOffer(view: GameSnapshot['view']): Action | null {
  if (!view.legalActions.some((action) => action.type === 'end-turn')) return null;
  const hand = handSchema.parse(view.ownHand?.hand ?? {});
  const given = Object.entries(hand).find(([, count]) => count > 0)?.[0];
  if (given === undefined) return null;
  const wanted = given === 'ore' ? 'wood' : 'ore';
  return {
    type: 'offer-trade',
    give: { [given]: 1 },
    receive: { [wanted]: 1 },
    recipients: [BOT_SEAT],
  };
}

// @FollowsBlueprint test-back-e2e
describe('play controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    usePickIndex(() => 0);
  });

  afterEach(() => {
    usePickIndex(pickIndexAtRandom);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts the game for the host only, with the first seat drawn by the server', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const refused = await request('POST', `/api/games/${hosted.code}/start`, {
      token: readSeatToken(joined),
    });
    expect(refused.status).toBe(403);
    expect(await readError(refused)).toBe('not-host');
    const started = await startTheGame(hosted.code, readSeatToken(hosted));
    expect(started.status).toBe('live');
    expect(started.view.phase).toBe('setup');
    expect(started.log).toHaveLength(1);
    expect(started.log[0]?.outcome).toStrictEqual({ firstSeat: 0 });
  });

  it('refuses a start before every seat is filled, as a typed answer', async () => {
    const hosted = await hostAGame();
    const response = await request('POST', `/api/games/${hosted.code}/start`, {
      token: readSeatToken(hosted),
    });
    expect(response.status).toBe(409);
    const answer = await readAnswer(response);
    expect(answer.refused).toBe('not-enough-seats');
    expect(answer.status).toBe('lobby');
  });

  it('plays two seats to the end of setup, and seat A never sees the hand of seat B', async () => {
    const game = await startTwoSeatGame();
    await playSetup(game);
    const [seatA, seatB] = await Promise.all(
      game.tokens.map(async (token) => await readGameView(game.code, token)),
    );
    if (seatA === undefined || seatB === undefined) throw new Error('two views expected');
    expect(seatA.view.phase).not.toBe('setup');
    expect(seatA.view.revision).toBe(1 + SETUP_ACTIONS_FOR_TWO_SEATS);
    expect(collectHands(seatA)).toStrictEqual([seatA.view.ownHand?.hand]);
    expect(collectHands(seatB)).toStrictEqual([seatB.view.ownHand?.hand]);
    const seatBCount = seatA.view.seats.find((seat) => seat.seat === 1)?.handCount;
    const seatBHand = Object.values(seatB.view.ownHand?.hand ?? {}).reduce(
      (total, count) => total + count,
      0,
    );
    expect(seatBCount).toBe(seatBHand);
  });

  it('answers a refused action with its typed refusal and the current view, never a 500', async () => {
    const game = await startTwoSeatGame();
    const response = await play(game.code, game.tokens[1], { type: 'roll' }, 1);
    expect(response.status).toBe(409);
    const answer = await readAnswer(response);
    expect(typeof answer.refused).toBe('string');
    expect(answer.view.revision).toBe(1);
    expect(await countRecords(game.code)).toBe(1);
  });

  it('tags a refused game request with its game code and revision, so a report replays from the log', async () => {
    const game = await startTwoSeatGame();
    Sentry.getIsolationScope().setTags(UNTAGGED_SCOPE);
    const response = await play(game.code, game.tokens[1], { type: 'roll' }, 1);
    expect(response.status).toBe(409);
    expect(Sentry.getIsolationScope().getScopeData().tags).toMatchObject({
      game_code: game.code,
      revision: '1',
    });
  });

  it('refuses an action without a seat token', async () => {
    const game = await startTwoSeatGame();
    const response = await request('POST', `/api/games/${game.code}/actions`, {
      body: { action: { type: 'roll' }, revisionSeen: 1 },
    });
    expect(response.status).toBe(401);
  });

  it('applies one of two actions sent at the same revision and refuses the other', async () => {
    const game = await startTwoSeatGame();
    const { token, view } = await readActingSeat(game);
    const [first, second] = view.view.legalActions;
    if (first === undefined || second === undefined) throw new Error('two choices expected');
    const responses = await runWithWritesToTableHeld(
      'game',
      2,
      async () =>
        await Promise.all([
          play(game.code, token, first, view.view.revision),
          play(game.code, token, second, view.view.revision),
        ]),
    );
    expect(
      responses.map((response) => response.status).toSorted((left, right) => left - right),
    ).toStrictEqual([200, 409]);
    const refusedResponse = responses.find((response) => response.status === 409);
    if (refusedResponse === undefined) throw new Error('one refusal expected');
    const refused = await readAnswer(refusedResponse);
    expect(typeof refused.refused).toBe('string');
    expect(refused.view.revision).toBe(view.view.revision + 1);
    expect(await countRecords(game.code)).toBe(view.view.revision + 1);
  });

  it('fires a due turn timer as a clock record once, however often clients wake it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const game = await startTwoSeatGame({ turnTimerSeconds: TURN_TIMER_SECONDS });
    const early = await advance(game.code, 1);
    expect(early.view.revision).toBe(1);
    vi.setSystemTime(START_MOMENT.getTime() + (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND);
    const woken = await advance(game.code, 1, game.tokens[0]);
    expect(woken.view.viewer).toStrictEqual({ kind: 'seat', seat: 0 });
    expect(woken.log.at(-1)?.actor).toStrictEqual({ kind: 'clock' });
    expect(woken.log.at(-1)?.action).toStrictEqual({
      type: 'seat-taken-over',
      seat: 0,
      reason: 'turn-timer',
    });
    const again = await advance(game.code, woken.view.revision);
    expect(again.view.revision).toBe(woken.view.revision);
  });

  it('replays a finished game at any revision it asks for', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await lowerPointTarget(hosted.code, 2);
    const game: StartedGame = {
      code: hosted.code,
      tokens: [readSeatToken(hosted), readSeatToken(joined)],
      started: await startTheGame(hosted.code, readSeatToken(hosted)),
    };
    await playSetup(game);
    const finished = await readGameView(game.code);
    expect(finished.status).toBe('finished');
    const whole = await readReplayAnswer(await request('GET', `/api/games/${game.code}/replay`));
    expect(whole.replay.revision).toBe(1 + SETUP_ACTIONS_FOR_TWO_SEATS);
    expect(whole.replay.records).toHaveLength(1 + SETUP_ACTIONS_FOR_TWO_SEATS);
    const early = await readReplayAnswer(
      await request('GET', `/api/games/${game.code}/replay?revision=1`),
    );
    expect(early.replay.revision).toBe(1);
    const past = await readReplayAnswer(
      await request('GET', `/api/games/${game.code}/replay?revision=99`),
    );
    expect(past.replay.revision).toBe(1 + SETUP_ACTIONS_FOR_TWO_SEATS);
  });

  it('applies a due deadline once when three clients wake the server at the same moment', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const game = await startTwoSeatGame({ turnTimerSeconds: TURN_TIMER_SECONDS });
    vi.setSystemTime(START_MOMENT.getTime() + (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND);
    const woken = await Promise.all(
      Array.from(
        { length: CONCURRENT_WAKES },
        async () => await advance(game.code, 1, game.tokens[0]),
      ),
    );
    expect(woken.map((answer) => answer.view.revision)).toStrictEqual([2, 2, 2]);
    expect(await countRecords(game.code)).toBe(2);
  });

  it('freezes a game nobody seated wakes, and lets the bot play a timed-out turn then hand it back', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const game = await startTwoSeatGame({ turnTimerSeconds: TURN_TIMER_SECONDS });
    const acting = await readActingSeat(game);
    const seat = game.tokens.indexOf(acting.token);
    vi.setSystemTime(START_MOMENT.getTime() + (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND);
    const watched = await advance(game.code, 1);
    expect(watched.view.revision).toBe(1);
    const taken = await advance(game.code, 1, acting.token);
    expect(taken.log.at(-1)?.action).toMatchObject({ type: 'seat-taken-over', seat });
    vi.setSystemTime(
      START_MOMENT.getTime() +
        (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND +
        BOT_REST_MILLISECONDS,
    );
    const settled = await advance(game.code, taken.view.revision, acting.token);
    expect(settled.view.revision).toBe(taken.view.revision + 1);
    vi.setSystemTime(Date.now() + BOT_REST_MILLISECONDS);
    const played = await advance(game.code, settled.view.revision, acting.token);
    const after = played.log.slice(taken.log.length);
    expect(after.filter((record) => record.actor.kind === 'bot').length).toBeGreaterThan(0);
    expect(after.at(-1)?.action).toStrictEqual({ type: 'seat-resumed', seat });
  });

  it('gives a taken-over seat back on the resume route or on its next action', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const game = await startTwoSeatGame({ turnTimerSeconds: TURN_TIMER_SECONDS });
    const acting = await readActingSeat(game);
    const untouched = await request('POST', `/api/games/${game.code}/resume`, {
      token: acting.token,
    });
    expect(untouched.status).toBe(200);
    expect((await readAnswer(untouched)).view.revision).toBe(1);
    expect((await request('POST', `/api/games/${game.code}/resume`)).status).toBe(401);
    vi.setSystemTime(START_MOMENT.getTime() + (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND);
    await advance(game.code, 1, acting.token);
    const resumed = await readAnswer(
      await request('POST', `/api/games/${game.code}/resume`, { token: acting.token }),
    );
    expect(resumed.log.at(-1)?.action).toMatchObject({ type: 'seat-resumed' });
    vi.setSystemTime(
      START_MOMENT.getTime() + 2 * (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND,
    );
    const takenAgain = await advance(game.code, resumed.view.revision, acting.token);
    expect(takenAgain.log.at(-1)?.action).toMatchObject({ type: 'seat-taken-over' });
    const response = await play(
      game.code,
      acting.token,
      firstLegalAction(acting.view.view),
      takenAgain.view.revision,
    );
    const answered = await readAnswer(response);
    expect(answered.log.slice(-2).map((record) => record.actor.kind)).toStrictEqual([
      'clock',
      'seat',
    ]);
    expect(answered.log.at(-2)?.action).toMatchObject({ type: 'seat-resumed' });
  });

  it('records the six analytics events of a game, each with its mode and expansions', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const write = vi.spyOn(process.stdout, 'write');
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, turnTimerSeconds: TURN_TIMER_SECONDS },
    });
    const joined = await joinTheGame(hosted.code, 'Bob');
    await lowerPointTarget(hosted.code, 2);
    const game: StartedGame = {
      code: hosted.code,
      tokens: [readSeatToken(hosted), readSeatToken(joined)],
      started: await startTheGame(hosted.code, readSeatToken(hosted)),
    };
    const acting = await readActingSeat(game);
    vi.setSystemTime(START_MOMENT.getTime() + (TURN_TIMER_SECONDS + 1) * MILLISECONDS_PER_SECOND);
    await advance(game.code, 1, acting.token);
    await request('POST', `/api/games/${game.code}/resume`, { token: acting.token });
    await playSetup(game);
    const events = write.mock.calls.flatMap(([line]) => {
      const productEvent = productEventSchema.safeParse(JSON.parse(String(line)));
      return productEvent.success ? [productEvent.data] : [];
    });
    expect(events.map((event) => event.event)).toStrictEqual([
      'game_created',
      'seat_claimed',
      'game_started',
      'seat_taken_over_by_bot',
      'seat_resumed',
      'game_finished',
    ]);
    expect(
      new Set(events.map((event) => `${event.mode} ${event.expansions.join()}`)),
    ).toStrictEqual(new Set(['classic ']));
  });

  it('reports a StalledGameError once a wake comes more than 60 s after a due deadline while a human is connected', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    vi.mocked(reportGameFailure).mockClear();
    const game = await startTwoSeatGame({ turnTimerSeconds: TURN_TIMER_SECONDS });
    await enterTable('host', game.code, game.tokens[0]);
    const dueAt = START_MOMENT.getTime() + TURN_TIMER_SECONDS * MILLISECONDS_PER_SECOND;
    vi.setSystemTime(dueAt + STALL_THRESHOLD_MILLISECONDS);
    await readGameView(game.code);
    expect(reportGameFailure).not.toHaveBeenCalled();
    vi.setSystemTime(dueAt + STALL_THRESHOLD_MILLISECONDS + MILLISECONDS_PER_SECOND);
    await readGameView(game.code);
    await advance(game.code, 1, game.tokens[0]);
    expect(
      vi
        .mocked(reportGameFailure)
        .mock.calls.map(([failure, scope]) => [failure instanceof StalledGameError, scope]),
    ).toStrictEqual([
      [true, { gameCode: game.code, revision: 1 }],
      [true, { gameCode: game.code, revision: 1 }],
    ]);
  });

  it('counts the conflict retries of a write in its wide event', async () => {
    const retried = await playWhileCommitsAbort(CONFLICTED_WRITE_MAX_ATTEMPTS + 1);
    expect(retried.status).toBe(200);
    expect(retried.fields.conflict_retries).toBe(1);
    expect(retried.fields.conflict_retries_exhausted).toBeUndefined();
  });

  it('marks a write whose conflicts ran past the retry budget, so an alert can read it', async () => {
    const exhausted = await playWhileCommitsAbort(
      CONFLICTED_WRITE_MAX_ATTEMPTS * (MAXIMUM_SEATS - 1 + 1),
    );
    expect(exhausted.status).toBe(500);
    expect(exhausted.fields.conflict_retries).toBe(MAXIMUM_SEATS - 1);
    expect(exhausted.fields.conflict_retries_exhausted).toBe(true);
  });

  it('answers the same from the stored snapshot as from the log it was reduced from', async () => {
    const game = await startTwoSeatGame();
    await playSetup(game);
    const fromSnapshot = await readGameView(game.code, game.tokens[0]);
    await moveSnapshotOffRevision(game.code);
    expect(await readGameView(game.code, game.tokens[0])).toStrictEqual(fromSnapshot);
  });

  it('plays one bot move per wake, however late the wake, and dates the next one a rest later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 3 },
      bots: [
        { seat: 1, level: 'casual', style: 'merchant' },
        { seat: 2, level: 'casual', style: 'builder' },
      ],
    });
    const token = readSeatToken(hosted);
    let answer = await startTheGame(hosted.code, token);
    while (answer.view.legalActions.length > 0) {
      const placement = firstLegalAction(answer.view);
      answer = await readAnswer(await play(hosted.code, token, placement, answer.view.revision));
    }
    for (let wake = 0; wake < BOT_SETUP_MOVES; wake += 1) {
      vi.setSystemTime(Date.now() + LATE_WAKE_MILLISECONDS);
      const woken = await advance(hosted.code, answer.view.revision, token);
      expect(woken.log.slice(answer.log.length).map((record) => record.actor.kind)).toStrictEqual([
        'bot',
      ]);
      const again = await advance(hosted.code, woken.view.revision, token);
      expect(again.view.revision).toBe(woken.view.revision);
      answer = woken;
    }
    expect(answer.view.legalActions.length).toBeGreaterThan(0);
  });

  it('writes one bot move when three clients wake the server at the same moment', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const { code, token, started } = await openTableOnBotTurn({});
    vi.setSystemTime(START_MOMENT.getTime() + LATE_WAKE_MILLISECONDS);
    await Promise.all(
      Array.from(
        { length: CONCURRENT_WAKES },
        async () => await advance(code, started.view.revision, token),
      ),
    );
    const woken = await readGameView(code, token);
    expect(woken.log.slice(started.log.length)).toMatchObject([{ actor: { kind: 'bot' } }]);
  });

  it('writes one move of a bot whose offer ran out on a silent player, then rests', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const { code, token, started } = await openTableOnBotTurn({
      trades: [
        {
          id: 1,
          from: BOT_SEAT,
          give: { wood: 1 },
          receive: { brick: 1 },
          recipients: [0],
          answers: [],
          expiresAt: new Date(START_MOMENT.getTime() + LATE_WAKE_MILLISECONDS).toISOString(),
        },
      ],
    });
    vi.setSystemTime(START_MOMENT.getTime() + LATE_WAKE_MILLISECONDS);
    const write = vi.spyOn(process.stdout, 'write');
    const woken = await advance(code, started.view.revision, token);
    const refusals = write.mock.calls.flatMap(([line]) => {
      const wake = refusedMoveSchema.safeParse(JSON.parse(String(line)));
      return wake.success
        ? [{ refused: wake.data['play.bot_moves_too_soon'], records: wake.data['play.records'] }]
        : [];
    });
    write.mockRestore();
    const wakeMoment = new Date().toISOString();
    expect(refusals).toStrictEqual([
      {
        refused: 1,
        records: [`${wakeMoment} bot buy-development-card`, `${wakeMoment} clock offer-expired`],
      },
    ]);
    expect(woken.log.slice(started.log.length)).toMatchObject([
      { actor: { kind: 'bot', seat: BOT_SEAT }, action: { type: 'buy-development-card' } },
      { actor: { kind: 'clock' }, action: { type: 'offer-expired' } },
    ]);
    vi.setSystemTime(Date.now() + BOT_REST_MILLISECONDS);
    const rested = await advance(code, woken.view.revision, token);
    expect(rested.log.slice(woken.log.length)).toMatchObject([{ actor: { kind: 'bot' } }]);
  });

  it('has two bots answer one offer in the same wake', async () => {
    const offer: TradeOffer = {
      id: 1,
      from: 0,
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [1, 2],
      answers: [],
      expiresAt: null,
    };
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 3 },
      bots: [
        { seat: 1, level: 'casual', style: 'merchant' },
        { seat: 2, level: 'casual', style: 'builder' },
      ],
    });
    const token = readSeatToken(hosted);
    const started = await startTheGame(hosted.code, token);
    await rewriteSnapshot(hosted.code, (state) => ({
      ...state,
      phase: 'main',
      setup: null,
      turn: { seat: 0, number: 1, hasRolled: true, buildWindow: null },
      trades: [offer],
    }));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + LATE_WAKE_MILLISECONDS);
    const answered = await advance(hosted.code, started.view.revision, token);
    expect(answered.log.slice(started.log.length)).toMatchObject([
      { actor: { kind: 'bot', seat: 1 }, action: { type: 'answer-trade' } },
      { actor: { kind: 'bot', seat: 2 }, action: { type: 'answer-trade' } },
    ]);
  });

  it('has a bot answer a trade offered to it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START_MOMENT);
    const hosted = await hostAGame({
      settings: CLASSIC_SETTINGS,
      bots: [{ seat: BOT_SEAT, level: 'casual', style: 'merchant' }],
    });
    const token = readSeatToken(hosted);
    let answer = await startTheGame(hosted.code, token);
    let hasOffered = false;
    for (let step = 0; step < BOT_GAME_STEPS && !hasOffered; step += 1) {
      const offer = buildOffer(answer.view);
      if (answer.view.legalActions.length === 0) {
        vi.setSystemTime(Date.now() + BOT_REST_MILLISECONDS);
        answer = await advance(hosted.code, answer.view.revision, token);
      } else if (offer === null) {
        answer = await readAnswer(
          await play(hosted.code, token, pickHostMove(answer.view), answer.view.revision),
        );
      } else {
        answer = await readAnswer(await play(hosted.code, token, offer, answer.view.revision));
        hasOffered = true;
      }
    }
    expect(answer.log.at(-1)?.action).toMatchObject({ type: 'offer-trade' });
    vi.setSystemTime(Date.now() + BOT_REST_MILLISECONDS);
    const answered = await advance(hosted.code, answer.view.revision, token);
    expect(answered.log.at(-1)).toMatchObject({
      actor: { kind: 'bot', seat: BOT_SEAT },
      action: { type: 'answer-trade' },
    });
  });
});
