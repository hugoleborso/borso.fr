import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  countRecords,
  lowerPointTarget,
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
import { pickIndexAtRandom } from './random-outcome.adapter';
import { usePickIndex } from './random-outcome.setup';

const SETUP_ACTIONS_FOR_TWO_SEATS = 8;
const START_MOMENT = new Date('2026-12-20T10:00:00.000Z');
const TURN_TIMER_SECONDS = 30;
const MILLISECONDS_PER_SECOND = 1000;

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

// @FollowsBlueprint test-back-e2e
describe('play controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    usePickIndex(() => 0);
  });

  afterEach(() => {
    usePickIndex(pickIndexAtRandom);
    vi.useRealTimers();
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
});
