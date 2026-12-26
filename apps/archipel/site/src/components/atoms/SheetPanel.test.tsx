// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import { ScreenView } from './ScreenView';
import { SheetPanel } from './SheetPanel';

const LANGUAGES = ['fr', 'en'] as const;

function countGrips(): number {
  return document.querySelectorAll('.bg-faint').length;
}

// @FollowsBlueprint test-component-render
describe('SheetPanel', () => {
  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('fr');
  });

  it.each(LANGUAGES)(
    'names the dimmed layer once, as closing the sheet, the same for every sheet, in %s',
    async (language) => {
      await i18next.changeLanguage(language);
      const closeName = i18next.getFixedT(language, 'common')('sheet.close');
      render(
        <>
          <SheetPanel dim="light" label="Robots" onDismiss={vi.fn()}>
            robots
          </SheetPanel>
          <SheetPanel dim="light" label="Rejoindre" onDismiss={vi.fn()}>
            join
          </SheetPanel>
        </>,
      );
      expect(closeName).not.toBe('sheet.close');
      expect(screen.getAllByRole('button', { name: closeName })).toHaveLength(2);
      expect(screen.queryByRole('button', { name: 'Robots' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull();
      expect(screen.getByRole('dialog', { name: 'Robots' })).toBeTruthy();
    },
  );

  it('closes on a press of the dimmed layer', () => {
    const onDismiss = vi.fn();
    render(
      <SheetPanel dim="light" label="Robots" onDismiss={onDismiss}>
        robots
      </SheetPanel>,
    );
    fireEvent.click(screen.getByRole('button', { name: i18next.t('common:sheet.close') }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('draws its grip, but not beside a title nor on a sheet that asks for none', () => {
    const { rerender } = render(
      <SheetPanel dim="light" label="Robots">
        robots
      </SheetPanel>,
    );
    expect(countGrips()).toBe(1);
    rerender(
      <SheetPanel dim="light" label="Robots" isTitled>
        robots
      </SheetPanel>,
    );
    expect(countGrips()).toBe(0);
    rerender(
      <SheetPanel dim="light" label="Robots" hasGrip={false}>
        robots
      </SheetPanel>,
    );
    expect(countGrips()).toBe(0);
  });

  it('closes on Escape, wherever the focus is', () => {
    const onDismiss = vi.fn();
    render(
      <SheetPanel dim="light" label="Rejoindre" onDismiss={onDismiss}>
        <input aria-label="code" />
      </SheetPanel>,
    );
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'code' }), { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it('stops listening for Escape once the sheet is gone', () => {
    const onDismiss = vi.fn();
    const { unmount } = render(
      <SheetPanel dim="light" label="Rejoindre" onDismiss={onDismiss}>
        join
      </SheetPanel>,
    );
    unmount();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('offers no closing layer on a sheet that must be answered, and still dims the board', () => {
    const { container } = render(
      <SheetPanel dim="medium" label="Défausse">
        discard
      </SheetPanel>,
    );
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Défausse' })).toBeTruthy();
    expect(container.querySelector('[aria-hidden="true"]')?.className).toContain('bg-scrim-medium');
  });

  it('covers the whole screen, so the bottom bar dims and cannot be pressed under it', () => {
    render(
      <ScreenView entrance="none" surface="paper" hasNavigation>
        <SheetPanel dim="light" label="Rejoindre" onDismiss={vi.fn()}>
          join
        </SheetPanel>
      </ScreenView>,
    );
    const panel = screen.getByRole('dialog', { name: 'Rejoindre' }).parentElement;
    expect(panel?.className.split(' ')).toEqual(
      expect.arrayContaining(['fixed', 'inset-0', 'z-30']),
    );
    expect(screen.getByRole('button').className.split(' ')).toEqual(
      expect.arrayContaining(['fixed', 'inset-0']),
    );
    const main = screen.getByRole('main');
    expect(main.matches(':has([data-sheet])')).toBe(true);
    expect(main.className.split(' ')).toContain('has-[[data-sheet]]:z-30');
  });

  it('keeps the width of its page on a desktop, the column unless the page sets another', () => {
    render(
      <SheetPanel dim="light" label="Rejoindre" onDismiss={vi.fn()}>
        join
      </SheetPanel>,
    );
    expect(screen.getByRole('dialog', { name: 'Rejoindre' }).className.split(' ')).toEqual(
      expect.arrayContaining(['sm:mx-auto', 'sm:max-w-(--sheet-width,28rem)']),
    );
  });

  it('writes its title beside a button that closes it, when it is titled', () => {
    const onDismiss = vi.fn();
    render(
      <SheetPanel dim="medium" label="Construire" isTitled onDismiss={onDismiss}>
        pieces
      </SheetPanel>,
    );
    expect(screen.getByRole('heading', { name: 'Construire' })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('writes no title on the others', () => {
    render(
      <SheetPanel dim="light" label="Robots" onDismiss={vi.fn()}>
        robots
      </SheetPanel>,
    );
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('dims the board behind it at the strength its artboard draws', () => {
    render(
      <SheetPanel dim="strong" label="Réagir" onDismiss={vi.fn()}>
        reactions
      </SheetPanel>,
    );
    expect(screen.getByRole('button').className).toContain('bg-scrim-strong');
  });
});

const COMPONENTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');

const ARTBOARD_DIM_BY_SHEET: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  'organisms/GameSheets.tsx': [
    ['light', 'menu, no artboard, as J-moi'],
    ['light', 'J-moi'],
    ['strong', 'J-reactions'],
  ],
  'organisms/AbsenceSheet.tsx': [['medium', 'lagon-absence']],
  'organisms/BuildPanel.tsx': [['medium', 'lagon-construire']],
  'organisms/LogSheet.tsx': [['medium', 'J-journal']],
  'organisms/DevelopmentCardSheet.tsx': [['medium', 'J-carte-developpement']],
  'organisms/cities/ProgressCardSheet.tsx': [['medium', 'J-carte-developpement']],
  'organisms/DiscardSheet.tsx': [['medium', 'J-sept-defausse']],
  'organisms/StealSheet.tsx': [['medium', 'J-sept-vol']],
  'organisms/ResourcePickSheet.tsx': [['medium', 'no artboard, as the card sheet it follows']],
  'organisms/ChoiceSheet.tsx': [['medium', 'no artboard, as the resource pick sheet it follows']],
  'organisms/HomeScreen.tsx': [['light', 'no artboard, the token scrim']],
  'organisms/LobbyScreen.tsx': [
    ['light', 'no artboard, the token scrim'],
    ['light', 'no artboard, the token scrim'],
    ['light', 'no artboard, the token scrim'],
  ],
  'organisms/VictoryScreen.tsx': [['light', 'no artboard, the token scrim']],
  'organisms/groups/GroupScreen.tsx': [['light', 'no artboard, the token scrim']],
  'organisms/groups/GroupsScreen.tsx': [['light', 'no artboard, the token scrim']],
  'organisms/history/GameSummaryScreen.tsx': [['light', 'no artboard, the token scrim']],
};

function listSheetOwners(directory = ''): readonly string[] {
  return readdirSync(join(COMPONENTS_DIR, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listSheetOwners(path);
    if (!entry.name.endsWith('.tsx') || entry.name.includes('.test.')) return [];
    return readFileSync(join(COMPONENTS_DIR, path), 'utf8').includes('<SheetPanel') ? [path] : [];
  });
}

// @FollowsBlueprint test-source-invariant
describe('the strength each sheet dims the board with', () => {
  it('follows the artboard of every sheet, in the order the file draws them', () => {
    const found = Object.fromEntries(
      listSheetOwners().map((file) => [
        file,
        [
          ...readFileSync(join(COMPONENTS_DIR, file), 'utf8').matchAll(
            /<SheetPanel\s+dim="(\w+)"/g,
          ),
        ].map(([, dim]) => dim),
      ]),
    );
    expect(found).toStrictEqual(
      Object.fromEntries(
        Object.entries(ARTBOARD_DIM_BY_SHEET).map(([file, sheets]) => [
          file,
          sheets.map(([dim]) => dim),
        ]),
      ),
    );
  });
});
