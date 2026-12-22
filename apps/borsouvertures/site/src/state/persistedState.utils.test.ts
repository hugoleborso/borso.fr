import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PERSISTED_STATE,
  isNewCardsPerDay,
  listNewCardsPerDayChoices,
  NEW_CARDS_PER_DAY_DEFAULT,
  type PersistedState,
  parsePersistedState,
  stringifyPersistedState,
  toNewCardsPerDay,
} from './persistedState.utils';

const VALID_STATE: PersistedState = {
  side: 'black',
  boardStyle: 'nord',
  newCardsPerDay: 10,
  opponentStrength: 'skill-3',
  isEvaluationBarShown: false,
  isMoveSoundOn: true,
  playerNames: { chesscom: 'invented-reader', lichess: '' },
  pieceSet: 'toy',
  coachCharacter: 'crown',
};

const OTHER_VALID_STATE: PersistedState = {
  side: 'white',
  boardStyle: 'lichess',
  newCardsPerDay: 0,
  opponentStrength: 'elo-1900',
  isEvaluationBarShown: true,
  isMoveSoundOn: false,
  playerNames: { chesscom: '', lichess: 'InventedReader' },
  pieceSet: 'paper',
  coachCharacter: 'grenadine',
};

// @FollowsBlueprint test-pure-unit
describe('parsePersistedState', () => {
  it('answers the defaults when nothing was stored', () => {
    expect(parsePersistedState(null)).toEqual(DEFAULT_PERSISTED_STATE);
  });

  it('answers the defaults for malformed JSON', () => {
    expect(parsePersistedState('{not json')).toEqual(DEFAULT_PERSISTED_STATE);
  });

  it('answers the defaults for a non-object root', () => {
    expect(parsePersistedState(JSON.stringify(['array']))).toEqual(DEFAULT_PERSISTED_STATE);
    expect(parsePersistedState(JSON.stringify('string'))).toEqual(DEFAULT_PERSISTED_STATE);
    expect(parsePersistedState(JSON.stringify(null))).toEqual(DEFAULT_PERSISTED_STATE);
  });

  it('starts on white, the board, the pieces and the coach of La Veillée, 10 new cards, the 2000 step, the bar shown, no sound and no player name', () => {
    expect(DEFAULT_PERSISTED_STATE).toEqual({
      side: 'white',
      boardStyle: 'veillee',
      newCardsPerDay: 10,
      opponentStrength: 'elo-2000',
      isEvaluationBarShown: true,
      isMoveSoundOn: false,
      playerNames: { chesscom: '', lichess: '' },
      pieceSet: 'veillee',
      coachCharacter: 'flame',
    });
  });

  it('round-trips a valid state', () => {
    const raw = stringifyPersistedState(VALID_STATE);
    expect(parsePersistedState(raw)).toEqual(VALID_STATE);
  });

  it('round-trips the other value of every enum field', () => {
    const raw = stringifyPersistedState(OTHER_VALID_STATE);
    expect(parsePersistedState(raw)).toEqual(OTHER_VALID_STATE);
  });

  it('keeps the board and the settings of a record stored before the pieces and the coach could be chosen', () => {
    const {
      coachCharacter: _coachCharacter,
      pieceSet: _pieceSet,
      ...storedBefore
    } = {
      ...VALID_STATE,
      boardStyle: 'chesscom',
    };
    expect(parsePersistedState(JSON.stringify(storedBefore))).toEqual({
      ...VALID_STATE,
      boardStyle: 'chesscom',
      pieceSet: 'veillee',
      coachCharacter: 'flame',
    });
  });

  it.each(['arcade', 'stickers', 'grenadine', 'veillee'])(
    'keeps the board, the pieces, the coach and the settings of a device dressed in %s',
    (lookId) => {
      expect(parsePersistedState(JSON.stringify({ ...VALID_STATE, lookId }))).toEqual(VALID_STATE);
    },
  );

  it('gives a device that followed its look the board, the pieces and the coach of La Veillée', () => {
    const storedBefore = {
      ...VALID_STATE,
      lookId: 'arcade',
      boardStyle: 'look',
      pieceSet: 'look',
      coachCharacter: 'look',
    };
    expect(parsePersistedState(JSON.stringify(storedBefore))).toEqual({
      ...VALID_STATE,
      boardStyle: 'veillee',
      pieceSet: 'veillee',
      coachCharacter: 'flame',
    });
  });

  it('gives a record stored before the opponent strength existed the 2000 step', () => {
    const { opponentStrength: _opponentStrength, ...storedBefore } = VALID_STATE;
    expect(parsePersistedState(JSON.stringify(storedBefore))).toEqual({
      ...VALID_STATE,
      opponentStrength: 'elo-2000',
    });
  });

  it('shows the evaluation bar and keeps the move sound off for a record stored before either existed', () => {
    const {
      isEvaluationBarShown: _isEvaluationBarShown,
      isMoveSoundOn: _isMoveSoundOn,
      ...storedBefore
    } = VALID_STATE;
    expect(parsePersistedState(JSON.stringify(storedBefore))).toEqual({
      ...VALID_STATE,
      isEvaluationBarShown: true,
      isMoveSoundOn: false,
    });
  });

  it('falls back to the default of a setting stored as something else than a flag', () => {
    const corrupted = { ...VALID_STATE, isEvaluationBarShown: 'no', isMoveSoundOn: 1 };
    expect(parsePersistedState(JSON.stringify(corrupted))).toEqual({
      ...VALID_STATE,
      isEvaluationBarShown: true,
      isMoveSoundOn: false,
    });
  });

  it('keeps the side, the board and the settings of a record that still holds the old Explore fields', () => {
    const storedBefore = {
      ...VALID_STATE,
      mode: 'play',
      view: 'session',
      selection: { openingId: 'italian-game', variationId: 'main', lineId: null },
      playScope: { openingIds: [], variationIds: [], lineIds: [] },
      playAutoOpponent: false,
      treeVisualizationMode: 'buttons',
    };
    expect(parsePersistedState(JSON.stringify(storedBefore))).toEqual(VALID_STATE);
  });

  it.each([
    ['a side that is not a colour', { side: 'middle' }, { side: 'white' }],
    ['a board that is not a string', { boardStyle: 42 }, { boardStyle: 'veillee' }],
    [
      'a board this version no longer offers',
      { boardStyle: 'classique' },
      { boardStyle: 'veillee' },
    ],
    [
      'an opponent strength that is not a step',
      { opponentStrength: 'elo-2100' },
      { opponentStrength: 'elo-2000' },
    ],
    [
      'an opponent strength stored as null',
      { opponentStrength: null },
      { opponentStrength: 'elo-2000' },
    ],
    ['pieces this version does not know', { pieceSet: 'celtic' }, { pieceSet: 'veillee' }],
    [
      'a coach this version does not know',
      { coachCharacter: 'queen' },
      { coachCharacter: 'flame' },
    ],
    ['a count of new cards out of range', { newCardsPerDay: 31 }, { newCardsPerDay: 10 }],
  ])('keeps every other setting of a record holding %s', (_label, outdated, fallback) => {
    expect(parsePersistedState(JSON.stringify({ ...VALID_STATE, ...outdated }))).toEqual({
      ...VALID_STATE,
      ...fallback,
    });
  });

  it('leaves the player names empty for a record stored before they existed', () => {
    const { playerNames: _playerNames, ...storedBefore } = VALID_STATE;
    expect(parsePersistedState(JSON.stringify(storedBefore))).toEqual({
      ...VALID_STATE,
      playerNames: { chesscom: '', lichess: '' },
    });
  });

  it('drops one unreadable player name and keeps the other', () => {
    const corrupted = { ...VALID_STATE, playerNames: { chesscom: 'invented-reader', lichess: 7 } };
    expect(parsePersistedState(JSON.stringify(corrupted)).playerNames).toEqual({
      chesscom: 'invented-reader',
      lichess: '',
    });
    const halved = { ...VALID_STATE, playerNames: { lichess: 'InventedReader' } };
    expect(parsePersistedState(JSON.stringify(halved)).playerNames).toEqual({
      chesscom: '',
      lichess: 'InventedReader',
    });
  });

  it('keeps every other setting of a record that lacks the count of new cards', () => {
    const { newCardsPerDay: _newCardsPerDay, ...withoutField } = VALID_STATE;
    expect(parsePersistedState(JSON.stringify(withoutField))).toEqual({
      ...VALID_STATE,
      newCardsPerDay: 10,
    });
  });
});

describe('stringifyPersistedState', () => {
  it('produces JSON that parses back to the same value', () => {
    expect(JSON.parse(stringifyPersistedState(VALID_STATE))).toEqual(VALID_STATE);
  });
});

describe('the new cards per day setting', () => {
  it('defaults to 10 and allows 0 to 30 whole cards', () => {
    expect(NEW_CARDS_PER_DAY_DEFAULT).toBe(10);
    expect(isNewCardsPerDay(0)).toBe(true);
    expect(isNewCardsPerDay(30)).toBe(true);
    expect(isNewCardsPerDay(31)).toBe(false);
    expect(isNewCardsPerDay(-1)).toBe(false);
    expect(isNewCardsPerDay(2.5)).toBe(false);
    expect(isNewCardsPerDay('10')).toBe(false);
  });

  it('offers every count from 0 to 30', () => {
    const choices = listNewCardsPerDayChoices();
    expect(choices).toHaveLength(31);
    expect(choices[0]).toBe(0);
    expect(choices[10]).toBe(10);
    expect(choices.at(-1)).toBe(30);
  });

  it('reads the count a select hands back, and keeps the current one on anything else', () => {
    expect(toNewCardsPerDay('0', 10)).toBe(0);
    expect(toNewCardsPerDay('30', 10)).toBe(30);
    expect(toNewCardsPerDay('31', 10)).toBe(10);
    expect(toNewCardsPerDay('', 10)).toBe(10);
    expect(toNewCardsPerDay('  ', 10)).toBe(10);
    expect(toNewCardsPerDay('many', 7)).toBe(7);
  });

  it('reads back the largest count a record may hold', () => {
    expect(parsePersistedState(JSON.stringify({ ...VALID_STATE, newCardsPerDay: 30 }))).toEqual({
      ...VALID_STATE,
      newCardsPerDay: 30,
    });
  });
});
