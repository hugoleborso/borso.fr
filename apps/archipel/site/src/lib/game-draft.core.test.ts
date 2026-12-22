import {
  type GameSettings,
  POINT_TARGET_BOUNDS,
  RUSH_CLOCK_BOUNDS,
  SEAT_COUNT_BOUNDS,
} from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import { FIXTURE_TABLE } from './game-cache.test-utils';
import type { LobbySettings } from './api.client';
import {
  addSeat,
  canAddSeat,
  canOpenLobby,
  canRemoveLobbySeat,
  canRemoveSeat,
  changeBotStyle,
  changeSettings,
  chooseBotLevel,
  CITIES_POINT_TARGET,
  CLASSIC_POINT_TARGET,
  composeCreateBody,
  composeLobbyChange,
  composeSoloBody,
  cycleBotStyle,
  DEFAULT_DRAFT,
  RUSH_CLOCK_STEP_SECONDS,
  draftFromLobby,
  type GameDraft,
  hasBotSeat,
  listBotSeats,
  listHumanGuestIndexes,
  readBotLevel,
  readBotStyle,
  readLobbySettings,
  removeSeat,
  shuffleGuestSeats,
  type SeatDraft,
  stepPointTarget,
  stepRushClock,
  stepTurnTimer,
  toggleBot,
  toggleExpansion,
  TURN_TIMER_CHOICES,
} from './game-draft.core';

const SETTINGS = DEFAULT_DRAFT.settings;
const BOT: SeatDraft = { kind: 'bot', level: 'expert', style: 'builder' };
const OPEN: SeatDraft = { kind: 'open' };

function withSeats(guestSeats: readonly SeatDraft[]): GameDraft {
  return { ...DEFAULT_DRAFT, guestSeats };
}

// @FollowsBlueprint test-pure-unit
describe('changeSettings', () => {
  it('changes only the given settings', () => {
    expect(changeSettings(DEFAULT_DRAFT, { dice: 'balanced' }).settings).toEqual({
      ...SETTINGS,
      dice: 'balanced',
    });
  });
});

describe('toggleExpansion', () => {
  it('moves a default point target with the cities expansion', () => {
    const cities = toggleExpansion(SETTINGS, 'cities');
    expect(cities).toMatchObject({ expansions: ['cities'], pointTarget: CITIES_POINT_TARGET });
    expect(toggleExpansion(cities, 'cities')).toMatchObject({
      expansions: [],
      pointTarget: CLASSIC_POINT_TARGET,
    });
  });

  it('keeps a point target the host chose', () => {
    expect(toggleExpansion({ ...SETTINGS, pointTarget: 7 }, 'cities').pointTarget).toBe(7);
  });
});

describe('steppers', () => {
  it('holds the point target inside its bounds', () => {
    expect(stepPointTarget(SETTINGS, 1).pointTarget).toBe(CLASSIC_POINT_TARGET + 1);
    expect(
      stepPointTarget({ ...SETTINGS, pointTarget: POINT_TARGET_BOUNDS.maximum }, 1).pointTarget,
    ).toBe(POINT_TARGET_BOUNDS.maximum);
    expect(
      stepPointTarget({ ...SETTINGS, pointTarget: POINT_TARGET_BOUNDS.minimum }, -1).pointTarget,
    ).toBe(POINT_TARGET_BOUNDS.minimum);
  });

  it('steps the rush clock by its step inside its bounds', () => {
    expect(stepRushClock(SETTINGS, 1).rushClockSeconds).toBe(
      SETTINGS.rushClockSeconds + RUSH_CLOCK_STEP_SECONDS,
    );
    expect(
      stepRushClock({ ...SETTINGS, rushClockSeconds: RUSH_CLOCK_BOUNDS.minimum }, -1)
        .rushClockSeconds,
    ).toBe(RUSH_CLOCK_BOUNDS.minimum);
  });

  it('walks the turn timer choices and stops at their ends', () => {
    expect(stepTurnTimer(SETTINGS, 1).turnTimerSeconds).toBe(TURN_TIMER_CHOICES[1]);
    expect(stepTurnTimer(SETTINGS, -1).turnTimerSeconds).toBeNull();
    expect(
      stepTurnTimer({ ...SETTINGS, turnTimerSeconds: TURN_TIMER_CHOICES.at(-1) ?? null }, 1)
        .turnTimerSeconds,
    ).toBe(TURN_TIMER_CHOICES.at(-1));
  });
});

describe('seats', () => {
  it('adds an open seat up to the largest table and counts the host', () => {
    const added = addSeat(DEFAULT_DRAFT);
    expect(added.guestSeats).toHaveLength(4);
    expect(added.settings.seatCount).toBe(5);
    const full = withSeats([OPEN, OPEN, OPEN, OPEN, OPEN]);
    expect(canAddSeat(full)).toBe(false);
    expect(addSeat(full)).toBe(full);
  });

  it('removes a seat down to the smallest table', () => {
    expect(removeSeat(DEFAULT_DRAFT, 0).settings.seatCount).toBe(3);
    const smallest = withSeats([OPEN]);
    expect(canRemoveSeat(smallest)).toBe(false);
    expect(removeSeat(smallest, 0)).toBe(smallest);
  });

  it('shuffles the guest seats with the picks it is handed, keeping every seat once', () => {
    const casual: SeatDraft = { kind: 'bot', level: 'casual', style: 'merchant' };
    const draft = withSeats([BOT, OPEN, casual]);
    const lastEachTime = shuffleGuestSeats(draft, (count) => count - 1);
    expect(lastEachTime.guestSeats).toStrictEqual([casual, OPEN, BOT]);
    expect(lastEachTime.settings.seatCount).toBe(4);
    expect(shuffleGuestSeats(draft, () => 0).guestSeats).toStrictEqual([BOT, OPEN, casual]);
  });

  it('falls back to four seats for a seat list no table has', () => {
    expect(
      toggleBot(withSeats(Array.from({ length: SEAT_COUNT_BOUNDS.maximum + 1 }, () => OPEN)), 0)
        .settings.seatCount,
    ).toBe(4);
  });
});

describe('bots', () => {
  it('turns an open seat into a default bot and back', () => {
    const bot = toggleBot(DEFAULT_DRAFT, 1);
    expect(bot.guestSeats[1]).toEqual({ kind: 'bot', level: 'casual', style: 'merchant' });
    expect(toggleBot(bot, 1).guestSeats[1]).toEqual(OPEN);
    expect(toggleBot(DEFAULT_DRAFT, 9)).toBe(DEFAULT_DRAFT);
  });

  it('chooses a level and keeps the style of a bot', () => {
    expect(chooseBotLevel(withSeats([BOT]), 0, 'beginner').guestSeats[0]).toEqual({
      ...BOT,
      level: 'beginner',
    });
    expect(chooseBotLevel(withSeats([OPEN]), 0, 'solid').guestSeats[0]).toEqual({
      kind: 'bot',
      level: 'solid',
      style: 'merchant',
    });
    expect(chooseBotLevel(DEFAULT_DRAFT, 9, 'solid')).toBe(DEFAULT_DRAFT);
  });

  it('cycles the style of a bot only', () => {
    expect(cycleBotStyle('merchant')).toBe('builder');
    expect(cycleBotStyle('cautious')).toBe('merchant');
    expect(changeBotStyle(withSeats([BOT]), 0).guestSeats[0]).toEqual({
      ...BOT,
      style: 'cautious',
    });
    expect(changeBotStyle(DEFAULT_DRAFT, 0)).toBe(DEFAULT_DRAFT);
  });

  it('tells whether a bot sits at the table', () => {
    expect(hasBotSeat(withSeats([OPEN, BOT]))).toBe(true);
    expect(hasBotSeat(DEFAULT_DRAFT)).toBe(false);
  });

  it('lists each bot at its table seat', () => {
    expect(listBotSeats([OPEN, BOT])).toEqual([{ seat: 2, level: 'expert', style: 'builder' }]);
    expect([readBotLevel(BOT), readBotStyle(BOT), readBotLevel(OPEN), readBotStyle(OPEN)]).toEqual([
      'expert',
      'builder',
      null,
      null,
    ]);
  });
});

describe('request bodies', () => {
  it('trims the nickname and lists the bots', () => {
    expect(composeCreateBody(withSeats([BOT, OPEN]), '  Camille ')).toEqual({
      nickname: 'Camille',
      settings: SETTINGS,
      bots: [{ seat: 1, level: 'expert', style: 'builder' }],
    });
    expect(composeLobbyChange(withSeats([BOT]))).toEqual({
      settings: SETTINGS,
      bots: [{ seat: 1, level: 'expert', style: 'builder' }],
    });
  });

  it('opens a lobby only with a nickname', () => {
    expect(canOpenLobby(' ')).toBe(false);
    expect(canOpenLobby('Camille')).toBe(true);
  });

  it('seats three casual bots for a solo game', () => {
    const solo = composeSoloBody('Camille');
    expect(solo.settings.seatCount).toBe(4);
    expect((solo.bots ?? []).map((bot) => bot.seat)).toEqual([1, 2, 3]);
  });
});

describe('lobby', () => {
  const settings: GameSettings = { ...SETTINGS, mapSeed: 'seed' };

  it('drops the map seed from the settings a lobby edits', () => {
    expect(readLobbySettings(settings)).toEqual(SETTINGS);
  });

  it('keeps the expansions a lobby edits', () => {
    expect(readLobbySettings({ ...settings, expansions: ['sea'] }).expansions).toEqual(['sea']);
  });

  it('rebuilds the draft from the table', () => {
    expect(draftFromLobby(settings, FIXTURE_TABLE).guestSeats).toEqual([
      OPEN,
      { kind: 'bot', level: 'casual', style: 'merchant' },
      OPEN,
    ]);
  });

  it('lists the guests that are people, by guest index', () => {
    expect(listHumanGuestIndexes(FIXTURE_TABLE)).toEqual([0, 2]);
  });

  it('removes only the last guest seat, and never a person', () => {
    expect(canRemoveLobbySeat(DEFAULT_DRAFT, 2, [])).toBe(true);
    expect(canRemoveLobbySeat(DEFAULT_DRAFT, 1, [])).toBe(false);
    expect(canRemoveLobbySeat(DEFAULT_DRAFT, 2, [2])).toBe(false);
    expect(canRemoveLobbySeat(withSeats([OPEN]), 0, [])).toBe(false);
  });
});

describe('seat and expansion edits keep the rest', () => {
  it('counts the seats after each edit', () => {
    const removed = removeSeat(DEFAULT_DRAFT, 0);
    expect(removed.settings.seatCount).toBe(3);
    expect(removeSeat(removed, 0).settings.seatCount).toBe(2);
    expect(addSeat(addSeat(DEFAULT_DRAFT)).settings.seatCount).toBe(6);
  });

  it('turns off one expansion and keeps the other', () => {
    const both: LobbySettings = { ...DEFAULT_DRAFT.settings, expansions: ['sea', 'cities'] };
    expect(toggleExpansion(both, 'sea').expansions).toEqual(['cities']);
  });

  it('changes only the edited seat', () => {
    expect(toggleBot(DEFAULT_DRAFT, 1).guestSeats.map((seat) => seat.kind)).toEqual([
      'open',
      'bot',
      'open',
    ]);
  });

  it('leaves the draft alone for a seat that does not exist', () => {
    expect(changeBotStyle(DEFAULT_DRAFT, 9)).toBe(DEFAULT_DRAFT);
  });

  it('opens the seats nobody sits at yet', () => {
    const draft = draftFromLobby(
      { ...DEFAULT_DRAFT.settings, mapSeed: 'seed' },
      FIXTURE_TABLE.slice(0, 1),
    );
    expect(draft.guestSeats).toEqual([{ kind: 'open' }, { kind: 'open' }, { kind: 'open' }]);
  });
});
