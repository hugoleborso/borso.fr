import { ZodError } from 'zod';
import { describe, expect, it } from 'vitest';
import { readReplaySource } from './replay-answer.core';

const SETTINGS = { mode: 'classic', seatCount: 2 };
const RECORD = { revision: 1, actor: { kind: 'clock' }, action: { type: 'game-started' } };

// @FollowsBlueprint test-pure-unit
describe('the replay answer the site reads', () => {
  it('keeps the settings and the records of the game', () => {
    expect(
      readReplaySource({
        code: 'ABCDE',
        replay: { revision: 0, state: { settings: SETTINGS }, records: [RECORD] },
      }),
    ).toStrictEqual({ code: 'ABCDE', settings: SETTINGS, records: [RECORD] });
  });

  it.each([
    { name: 'settings without a seat count', settings: { mode: 'classic' }, records: [] },
    { name: 'settings without a mode', settings: { seatCount: 2 }, records: [] },
    { name: 'settings that are null', settings: null, records: [] },
    { name: 'settings that are text', settings: 'classic', records: [] },
    {
      name: 'a record without an action',
      settings: SETTINGS,
      records: [{ revision: 1, actor: {} }],
    },
    {
      name: 'a record without an actor',
      settings: SETTINGS,
      records: [{ revision: 1, action: {} }],
    },
    {
      name: 'a record without a revision',
      settings: SETTINGS,
      records: [{ actor: {}, action: {} }],
    },
    { name: 'a record that is null', settings: SETTINGS, records: [null] },
    { name: 'a record that is text', settings: SETTINGS, records: ['roll'] },
  ])('refuses an answer holding $name', ({ settings, records }) => {
    expect(() =>
      readReplaySource({ code: 'ABCDE', replay: { state: { settings }, records } }),
    ).toThrow(ZodError);
  });
});
