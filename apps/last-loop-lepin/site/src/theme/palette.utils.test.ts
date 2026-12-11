import { describe, expect, it } from 'vitest';
import {
  type NightWindow,
  parseThemeChoice,
  readSavedThemeChoice,
  selectNightEnd,
  selectOverride,
  selectPalette,
  THEME_STORAGE_KEY,
  type ThemeStorage,
  writeSavedThemeChoice,
} from './palette.utils';

const SAME_DAY_EDITION: NightWindow = {
  sunriseAt: '2026-05-16T04:05:00.000Z',
  sunsetAt: '2026-05-16T19:01:00.000Z',
};

const NEXT_MORNING_EDITION: NightWindow = {
  sunsetAt: '2027-05-01T19:00:00.000Z',
  sunriseAt: '2027-05-02T04:00:00.000Z',
};

function buildStorage(initial: Record<string, string> = {}): ThemeStorage & {
  readonly storedPairs: Map<string, string>;
} {
  const storedPairs = new Map(Object.entries(initial));
  return {
    storedPairs,
    getItem: (key) => storedPairs.get(key) ?? null,
    setItem: (key, value) => {
      storedPairs.set(key, value);
    },
    removeItem: (key) => {
      storedPairs.delete(key);
    },
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectNightEnd', () => {
  it('ends the night at the next morning when the stored sunrise is the morning of the sunset', () => {
    expect(selectNightEnd(SAME_DAY_EDITION)).toBe(Date.parse('2026-05-17T04:05:00.000Z'));
  });

  it('ends the night at the stored sunrise when it already follows the sunset', () => {
    expect(selectNightEnd(NEXT_MORNING_EDITION)).toBe(Date.parse('2027-05-02T04:00:00.000Z'));
  });

  it('ends the night a day later when sunrise and sunset are stored at the same instant', () => {
    const window = { sunsetAt: '2027-05-01T19:00:00.000Z', sunriseAt: '2027-05-01T19:00:00.000Z' };
    expect(selectNightEnd(window)).toBe(Date.parse('2027-05-02T19:00:00.000Z'));
  });

  it('keeps a sunrise stored more than a day after the sunset', () => {
    const window = { sunsetAt: '2027-05-01T19:00:00.000Z', sunriseAt: '2027-05-03T04:00:00.000Z' };
    expect(selectNightEnd(window)).toBe(Date.parse('2027-05-03T04:00:00.000Z'));
  });
});

describe('selectPalette', () => {
  it('shows the day when there is no edition', () => {
    expect(selectPalette(Date.parse('2027-05-01T23:00:00.000Z'), null, null)).toBe('day');
  });

  it('shows the day before the sunset', () => {
    expect(selectPalette(Date.parse('2026-05-16T19:00:59.999Z'), SAME_DAY_EDITION, null)).toBe(
      'day',
    );
  });

  it('switches to the night exactly at the sunset', () => {
    expect(selectPalette(Date.parse('2026-05-16T19:01:00.000Z'), SAME_DAY_EDITION, null)).toBe(
      'night',
    );
  });

  it('holds the night through midnight', () => {
    expect(selectPalette(Date.parse('2026-05-17T00:30:00.000Z'), SAME_DAY_EDITION, null)).toBe(
      'night',
    );
  });

  it('returns to the day exactly at the next sunrise', () => {
    expect(selectPalette(Date.parse('2026-05-17T04:05:00.000Z'), SAME_DAY_EDITION, null)).toBe(
      'day',
    );
  });

  it('shows the day on the morning before the race, before the stored sunrise', () => {
    expect(selectPalette(Date.parse('2026-05-16T03:00:00.000Z'), SAME_DAY_EDITION, null)).toBe(
      'day',
    );
  });

  it('lets a forced night win in daylight', () => {
    expect(selectPalette(Date.parse('2026-05-16T12:00:00.000Z'), SAME_DAY_EDITION, 'night')).toBe(
      'night',
    );
  });

  it('lets a forced day win during the night', () => {
    expect(selectPalette(Date.parse('2026-05-16T22:00:00.000Z'), SAME_DAY_EDITION, 'day')).toBe(
      'day',
    );
  });

  it('lets a forced night win with no edition', () => {
    expect(selectPalette(0, null, 'night')).toBe('night');
  });

  it('shows the day when the stored times do not parse', () => {
    const unreadable = { sunsetAt: 'not a date', sunriseAt: 'not a date' };
    expect(selectPalette(Date.parse('2026-05-16T22:00:00.000Z'), unreadable, null)).toBe('day');
  });
});

describe('parseThemeChoice', () => {
  it.each(['auto', 'day', 'night'] as const)('keeps %s', (choice) => {
    expect(parseThemeChoice(choice)).toBe(choice);
  });

  it('falls back to auto for nothing saved', () => {
    expect(parseThemeChoice(null)).toBe('auto');
  });

  it('falls back to auto for an unknown value', () => {
    expect(parseThemeChoice('dusk')).toBe('auto');
  });
});

describe('selectOverride', () => {
  it('has no override on auto', () => {
    expect(selectOverride('auto')).toBeNull();
  });

  it.each(['day', 'night'] as const)('forces %s', (choice) => {
    expect(selectOverride(choice)).toBe(choice);
  });
});

describe('readSavedThemeChoice', () => {
  it('reads auto when nothing is saved', () => {
    expect(readSavedThemeChoice(buildStorage())).toBe('auto');
  });

  it('reads the saved choice under its key', () => {
    expect(readSavedThemeChoice(buildStorage({ [THEME_STORAGE_KEY]: 'night' }))).toBe('night');
  });
});

describe('writeSavedThemeChoice', () => {
  it('saves a forced palette under its key', () => {
    const storage = buildStorage();
    writeSavedThemeChoice(storage, 'night');
    expect(storage.storedPairs.get('lastloop.theme')).toBe('night');
  });

  it('removes the key when going back to auto', () => {
    const storage = buildStorage({ [THEME_STORAGE_KEY]: 'day' });
    writeSavedThemeChoice(storage, 'auto');
    expect(storage.storedPairs.has('lastloop.theme')).toBe(false);
  });
});
