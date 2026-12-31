import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LABEL_FONT } from '../components/organisms/around-label.core';
import {
  isShort,
  measureRoom,
  measureUtility,
  measureVariable,
  readTextTokens,
  type Screen,
  type ScreenState,
} from './short-screen.test-utils';

const PHONE_IN_SAFARI = { width: 375, height: 540 };
const PHONE = { width: 375, height: 667 };
const COMPUTER = { width: 1_280, height: 720 };

const DAY_WITH_TWO_TODOS = 405;
const WEEK_WITH_TWO_DAYS = 413;
const DRAFTS_WITH_TWO_CARDS = 330;
const SETTINGS = { tall: { whole: 306, failed: 394 }, short: { whole: 298, failed: 368 } };
const SETTINGS_SHARES = 9.25;
const FAILED_SETTINGS_SHARES = 11.25;
const SECOND_ACTION = 52;
const FOCUS = { tall: { whole: 400, failed: 442 }, short: { whole: 378, failed: 414 } };
const FOCUS_SHARES = 13;
const FAILED_FOCUS_SHARES = 14;

const SMALLEST_TEXT = 11;
const HIDING_PATTERN =
  /\bshort:(?:hidden|invisible|sr-only|truncate|collapse|line-clamp-|overflow-|opacity-|scale-)/u;
const TAP_SIZE_PATTERN = /\bshort:(?:min-h-|min-w-|h-(?!\[92dvh\])|w-|size-)/u;

const SOURCE_MODULES = import.meta.glob(['../components/**/*.tsx', '!../components/**/*.test.tsx']);
const SOURCES = Object.keys(SOURCE_MODULES).map(
  (file) => [file, readFileSync(path.join(import.meta.dirname, file), 'utf8')] as const,
);

function listFilesMatching(pattern: RegExp): string[] {
  return SOURCES.filter(([, source]) => pattern.test(source)).map(([file]) => file);
}

function readPixels(name: string, pattern: RegExp): number {
  const source = SOURCES.find(([file]) => file.endsWith(`/${name}`))?.[1] ?? '';
  return Number(pattern.exec(source)?.groups?.rems) * 16;
}

function measureBanner(screen: Screen): number {
  return measureVariable(
    { file: 'organisms/AppShell.tsx', name: '--offline-banner-height' },
    screen,
  );
}

function measureTabBarRoom(screen: Screen): number {
  return measureVariable({ file: 'organisms/AppShell.tsx', name: '--tab-bar-room' }, screen);
}

function measureTitleSpace(screen: Screen): number {
  const file = 'atoms/PageTitle.tsx';
  return (
    measureUtility({ file, anchor: 'pt-4 pb-5', utilities: ['pt'] }, screen) +
    measureUtility({ file, anchor: 'pt-4 pb-5', utilities: ['pb'] }, screen)
  );
}

function measureFrameGap(screen: Screen): number {
  return measureUtility(
    { file: 'organisms/TodayOverview.tsx', anchor: 'gap-3', utilities: ['gap'] },
    screen,
  );
}

function measureTop(screen: Screen): number {
  return measureBanner(screen) + measureTitleSpace(screen);
}

function measureDay(screen: Screen): number {
  return measureTop(screen) + 4 * measureFrameGap(screen) + DAY_WITH_TWO_TODOS;
}

function measureWeek(screen: Screen): number {
  const panelGap = measureUtility(
    { file: 'organisms/WeekLoadPanel.tsx', anchor: 'gap-3 min-h-0', utilities: ['gap'] },
    screen,
  );
  return measureTop(screen) + 2 * measureFrameGap(screen) + panelGap + WEEK_WITH_TWO_DAYS;
}

function measureDrafts(screen: Screen): number {
  const card = 'molecules/ReadyDraftCard.tsx';
  const cardPadding = isShort(screen)
    ? measureUtility({ file: card, anchor: 'short:py-', utilities: ['py'] }, screen)
    : 16;
  return (
    measureTop(screen) +
    measureUtility(
      { file: 'organisms/ProposalBoard.tsx', anchor: 'mt-3 pb-3', utilities: ['mt'] },
      screen,
    ) +
    measureUtility(
      { file: 'organisms/ReadyDraftList.tsx', anchor: 'gap-3 *:', utilities: ['gap'] },
      screen,
    ) +
    4 * cardPadding +
    2 * measureUtility({ file: card, anchor: 'flex gap-2 mt-3', utilities: ['mt'] }, screen) +
    DRAFTS_WITH_TWO_CARDS
  );
}

function measureShell(screen: Screen, state: ScreenState): number {
  return measureTabBarRoom(screen) + (state.isOffline === true ? measureBanner(screen) : 0);
}

function selectHeight(heights: typeof FOCUS, screen: Screen, state: ScreenState): number {
  const load = state.hasFailed === true ? 'failed' : 'whole';
  return heights[isShort(screen) ? 'short' : 'tall'][load];
}

function measureSettings(screen: Screen, state: ScreenState): number {
  const shares = state.hasFailed === true ? FAILED_SETTINGS_SHARES : SETTINGS_SHARES;
  return (
    measureShell(screen, state) +
    selectHeight(SETTINGS, screen, state) +
    (state.hasTwoActions === true ? SECOND_ACTION : 0) +
    shares * measureRoom('organisms/SettingsOverview.tsx', screen, state)
  );
}

function measureFocusChoice(screen: Screen, state: ScreenState): number {
  const shares = state.hasFailed === true ? FAILED_FOCUS_SHARES : FOCUS_SHARES;
  return (
    measureShell(screen, state) +
    selectHeight(FOCUS, screen, state) +
    shares * measureRoom('organisms/FocusChoice.tsx', screen, state)
  );
}

const LOAD_STATES: readonly ScreenState[] = [
  {},
  { isOffline: true },
  { hasFailed: true },
  { isOffline: true, hasFailed: true },
];
const STATES_BY_PHONE = [PHONE_IN_SAFARI, PHONE].flatMap((phone) =>
  LOAD_STATES.map((state) => ({ ...phone, phone, state, name: JSON.stringify(state) })),
);

// @FollowsBlueprint test-pure-unit
describe('the smallest phone in Safari', () => {
  it.each(STATES_BY_PHONE)(
    'keeps the settings above the tab bar at $height pixels in the state $name',
    ({ phone, state }) => {
      expect(measureSettings(phone, state)).toBeLessThanOrEqual(phone.height);
      expect(measureSettings(phone, { ...state, hasTwoActions: true })).toBeLessThanOrEqual(
        phone.height,
      );
    },
  );

  it.each(STATES_BY_PHONE)(
    'shows two whole subjects of the focus choice at $height pixels in the state $name',
    ({ phone, state }) => {
      expect(measureFocusChoice(phone, state)).toBeLessThanOrEqual(phone.height);
    },
  );

  it('gives the settings their full spacing as soon as the screen has the room', () => {
    expect(measureRoom('organisms/SettingsOverview.tsx', PHONE_IN_SAFARI)).toBe(16);
    expect(
      measureRoom('organisms/SettingsOverview.tsx', PHONE_IN_SAFARI, { isOffline: true }),
    ).toBeGreaterThan(12);
  });

  it('leaves a margin above the offline strip', () => {
    const margin = measureUtility(
      { file: 'molecules/OfflineBanner.tsx', anchor: 'px-4 pt-3', utilities: ['pt'] },
      PHONE_IN_SAFARI,
    );
    expect(margin).toBeGreaterThanOrEqual(6);
  });

  it('gives each full-height screen exactly what the tab bar and the banner leave', () => {
    const shell = SOURCES.find(([file]) => file.endsWith('/AppShell.tsx'))?.[1];
    expect(shell).toContain('100svh-var(--tab-bar-room)-var(--offline-banner-height,0px)');
    expect(shell).toContain('pb-[calc(var(--tab-bar-room)+env(safe-area-inset-bottom))]');
  });

  it.each([
    ['the todos of the day', measureDay],
    ['the days of the week', measureWeek],
    ['the drafts', measureDrafts],
  ])('shows two whole rows of %s, offline too', (_list, measure) => {
    expect(measure(PHONE_IN_SAFARI) + measureTabBarRoom(PHONE_IN_SAFARI)).toBeLessThanOrEqual(
      PHONE_IN_SAFARI.height,
    );
  });

  it('hides and shortens nothing', () => {
    expect(listFilesMatching(HIDING_PATTERN)).toStrictEqual([]);
  });

  it('sets no smaller size on a tap target', () => {
    expect(listFilesMatching(TAP_SIZE_PATTERN)).toStrictEqual([]);
  });

  it('writes no text under eleven pixels', () => {
    const sizes = SOURCES.flatMap(([, source]) =>
      [...source.matchAll(/\btext-\[(?<pixels>[\d.]+)px\]/gu)].map(({ groups }) =>
        Number(groups?.pixels),
      ),
    );
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_TEXT);
    expect(Math.min(...Object.values(LABEL_FONT).map(({ size }) => size))).toBeGreaterThanOrEqual(
      SMALLEST_TEXT,
    );
    expect(readTextTokens().length).toBeGreaterThan(0);
    expect(Math.min(...readTextTokens())).toBeGreaterThanOrEqual(SMALLEST_TEXT);
  });
});

describe('a screen lower than the phone in Safari', () => {
  const FLOOR_PATTERN = /--screen-frame-height:max\((?<rems>[\d.]+)rem,calc\(100svh/u;
  const CHAINING_PATTERN = /max-height:(?<rems>[\d.]+)rem\)\]:overscroll-auto/u;

  it('keeps a floor under each full-height screen, which the phone in Safari never reaches', () => {
    const floor = readPixels('AppShell.tsx', FLOOR_PATTERN);
    const room =
      PHONE_IN_SAFARI.height - measureTabBarRoom(PHONE_IN_SAFARI) - measureBanner(PHONE_IN_SAFARI);
    expect(floor).toBeGreaterThanOrEqual(DAY_WITH_TWO_TODOS);
    expect(floor).toBeLessThanOrEqual(room);
  });

  it('lets a drag on a list go on to the page once the page itself scrolls', () => {
    const lowest = readPixels('ScrollingList.tsx', CHAINING_PATTERN);
    const floor = readPixels('AppShell.tsx', FLOOR_PATTERN);
    expect(lowest).toBeLessThan(PHONE_IN_SAFARI.height);
    expect(lowest).toBeGreaterThanOrEqual(
      floor + measureTabBarRoom(PHONE_IN_SAFARI) + measureBanner(PHONE_IN_SAFARI),
    );
  });

  it('scrolls the menu of a long press instead of cutting its first rows', () => {
    const menu = SOURCES.find(([file]) => file.endsWith('/ActionSheet.tsx'))?.[1] ?? '';
    expect(menu).toMatch(/'pinned inset-0 [^']*\boverflow-y-auto\b/u);
    expect(menu).toMatch(/'relative shrink-0 mt-auto /u);
  });
});

describe('the other screens', () => {
  it.each([PHONE, COMPUTER])('keep their spacing at $width by $height pixels', (screen) => {
    expect(isShort(screen)).toBe(false);
    expect(measureTitleSpace(screen)).toBe(36);
    expect(measureTabBarRoom(screen)).toBe(80);
    expect(measureBanner(screen)).toBe(52);
    expect(measureFrameGap(screen)).toBe(12);
    expect(measureRoom('organisms/SettingsOverview.tsx', screen)).toBe(16);
    expect(measureRoom('organisms/FocusChoice.tsx', screen)).toBe(12);
  });
});
