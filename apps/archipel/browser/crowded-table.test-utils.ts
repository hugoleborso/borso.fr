import type { GameState, TradeOffer } from '@domain/game-state.types';
import type { SeatCount, SeatIndex } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import { startClocked } from './board-parts.test-utils';
import {
  type BrowserTable,
  dealTo,
  offer,
  startMain,
  takeOver,
  turnToRush,
  type ViewportSize,
} from './browser-table.test-utils';
import {
  LONG_NAMED_SEAT,
  startPausedRush,
  startWideDiscard,
  startWideRoll,
  WIDEST_DISCARD,
  WIDEST_ROLLS,
} from './narrow-parts.test-utils';
import { listContacts } from './contacts.test-utils';
import { enrich, startCities } from './rich-table.test-utils';
import { startCounteredOffer, startCrossedRush } from './short-table.test-utils';
import { useStage } from './table-stage.test-utils';

const WIDEST_NAMES = ['⚽'.repeat(12), 'W'.repeat(24)];
const FORTY_CARDS = { wood: 8, brick: 8, wheat: 8, wool: 8, ore: 8 };
const CITIES_WORTH_THE_HIGHEST_TARGET = 10;

interface CrowdedMoment {
  readonly start: () => GameState;
  readonly play?: (table: BrowserTable) => Promise<void>;
}

function startAbsent(seatCount: SeatCount, turn: SeatIndex): GameState {
  const dealt = dealTo(startCities(seatCount), FORTY_CARDS);
  const rich = enrich(dealt, turn, CITIES_WORTH_THE_HIGHEST_TARGET);
  return { ...rich, seats: takeOver(rich, (seat) => seat !== 0) };
}

const FOUR_KINDS = { wood: 1, brick: 1, wheat: 1, wool: 1 };
const SEVEN_KINDS = { wood: 12, brick: 12, wheat: 12, wool: 12, ore: 12, paper: 12, cloth: 12 };

function startOffersOf(terms: Pick<TradeOffer, 'give' | 'receive'>): GameState {
  const state = startCrossedRush('cities');
  return { ...state, trades: state.trades.map((trade) => ({ ...trade, ...terms })) };
}

const MOMENTS: readonly CrowdedMoment[] = [
  { start: () => startClocked('cities') },
  { start: () => startPausedRush('cities') },
  { start: () => startCrossedRush('cities') },
  { start: () => startOffersOf({ give: FOUR_KINDS, receive: { ore: 2 } }) },
  { start: () => startOffersOf({ give: SEVEN_KINDS, receive: { coin: 12 } }) },
  { start: () => startOffersOf({ give: { coin: 12 }, receive: SEVEN_KINDS }) },
  { start: () => startCounteredOffer('cities', 6) },
  { start: () => startMain('cities', 1), play: async (table) => await table.play(1, offer(1)) },
  ...([4, 5, 6] as const).flatMap((seatCount) => [
    { start: () => startAbsent(seatCount, LONG_NAMED_SEAT) },
    { start: () => turnToRush(startAbsent(seatCount, 0)) },
  ]),
  ...WIDEST_ROLLS.map((roll) => ({
    start: () => startWideRoll(roll),
    play: async (table: BrowserTable) => {
      const outcome = { dice: roll.dice, eventDie: 'trade', progressCards: [] } as const;
      await table.play(LONG_NAMED_SEAT, { type: 'roll' }, outcome);
    },
  })),
  {
    start: startWideDiscard,
    play: async (table) =>
      await table.play(LONG_NAMED_SEAT, { type: 'discard', cards: WIDEST_DISCARD }),
  },
];

// @FollowsBlueprint test-exhaustive-domain
export function describeCrowdedTableOn(viewport: ViewportSize): void {
  describe(`a crowded table on a window of ${viewport.width} by ${viewport.height} px`, () => {
    const openStage = useStage(viewport);

    it('keeps every part apart when the players have the widest names', async () => {
      const table = await openStage(startMain('cities', 0), 'reduce', (seat) => ({
        nickname: WIDEST_NAMES[seat % WIDEST_NAMES.length],
      }));
      for (const { start, play } of MOMENTS) {
        await table.show({ ...start(), revision: table.read().revision + 1 });
        await play?.(table);
      }
      expect(await listContacts(table.page)).toEqual([]);
      await table.close();
    });
  });
}
