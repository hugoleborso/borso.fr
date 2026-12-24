// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import englishGroups from '@site/i18n/en/groups.json';
import frenchGroups from '@site/i18n/fr/groups.json';
import { GroupRow } from './GroupRow';

const GROUP = {
  id: 'g1',
  name: 'Les Bâtisseurs',
  createdAt: '2026-12-21T18:00:00.000Z',
  gamesPlayed: 14,
  lastPlayedAt: '2026-12-21T18:40:00.000Z',
  members: [],
  liveGame: null,
} as const;

function classesOf(text: string): readonly string[] {
  return screen.getByText(text).className.split(' ');
}

// @FollowsBlueprint test-component-render
describe('GroupRow', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws the row of C-groupes: 76 px high, the name at 17 px and its games at 12 px', () => {
    render(<GroupRow group={GROUP} moment="Aujourd’hui" onOpen={vi.fn()} />);
    expect(screen.getByRole('button').className.split(' ')).toEqual(
      expect.arrayContaining(['min-h-19', 'gap-2.5', 'px-3.5']),
    );
    expect(classesOf('Les Bâtisseurs')).toEqual(
      expect.arrayContaining(['text-[1.0625rem]', 'leading-[26px]']),
    );
    const games = i18next.t('groups:list.gamesAndMoment', { count: 14, moment: 'Aujourd’hui' });
    expect(classesOf(games)).toEqual(expect.arrayContaining(['text-xs', 'leading-5']));
  });

  it('gives the name its whole width first and counts the members the rest has no room for', () => {
    const members = Array.from({ length: 12 }, (_, index) => ({
      playerId: `p${index}`,
      nickname: `Joueur ${index}`,
      colour: null,
      isYou: false,
    }));
    render(<GroupRow group={{ ...GROUP, members }} moment="Aujourd’hui" onOpen={vi.fn()} />);
    expect(classesOf('Les Bâtisseurs')).toContain('wrap-anywhere');
    expect(screen.getByText('Les Bâtisseurs').parentElement?.className.split(' ')).not.toContain(
      'flex-1',
    );
    const stack = screen.getByTestId('seat-stack');
    expect(stack.parentElement?.className.split(' ')).toEqual(
      expect.arrayContaining(['min-w-12', 'flex-1']),
    );
    const chips = [...stack.children].filter((part) => part.textContent.startsWith('+'));
    for (const chip of chips) {
      expect(chip.className.split(' ')).toEqual(
        expect.arrayContaining(['size-7', 'text-xs', 'tracking-tight']),
      );
    }
    expect(chips.map((chip) => chip.textContent)).toStrictEqual([
      '+12',
      '+11',
      '+10',
      '+9',
      '+8',
      '+7',
    ]);
    expect(stack.children).toHaveLength(5 + chips.length);
  });

  const lettersOfTheFrenchLineMeasuredOnOneLine = frenchGroups.live.lobby.length;
  it.each([
    ['fr', frenchGroups],
    ['en', englishGroups],
  ] as const)(
    'keeps the %s third line within the letters of « Une partie attend des joueurs », measured 159 px in 12 px Figtree, in the 184 px a 375 px row leaves beside four discs',
    (_language, catalogue) => {
      for (const line of [catalogue.live.lobby, catalogue.live.live]) {
        expect(line.length).toBeLessThanOrEqual(lettersOfTheFrenchLineMeasuredOnOneLine);
      }
    },
  );
});
