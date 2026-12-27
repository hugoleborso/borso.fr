// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { PirateEditor } from '@site/components/molecules/PirateEditor';
import { HomeScreen } from '@site/components/organisms/HomeScreen';
import { InviteScreen } from '@site/components/organisms/InviteScreen';
import { ScoresScreen } from '@site/components/organisms/ScoresScreen';
import en from '@site/i18n/en.json';
import fr from '@site/i18n/fr.json';
import { suggestAvatar } from '@domain/pirate-avatar.core';
import { saveRegulars } from '@site/lib/roster.store';
import {
  makeFixtureGame,
  makeFixturePlayers,
  prepareStage,
} from '@site/lib/screen-stage.test-utils';
import { measureClassLength } from '@borso/shared/styles/class-length.test-utils';
import { describe, expect, it, vi } from 'vitest';

const NARROWEST = 320;
const NARROWEST_THAT_FITS = 375;
const STYLESHEET = readFileSync('site/src/styles/tokens.css', 'utf8');

const stage = prepareStage();

function measure(selector: string, utility: string): number {
  return measureClassLength(document.querySelector(selector)?.className ?? '', utility, true);
}

// @FollowsBlueprint test-component-render
describe('the narrowest phone', () => {
  it('keeps the code of an invitation and its share button on the narrowest phone', () => {
    const game = makeFixtureGame('bidding', 1);
    stage.show(<InviteScreen game={game} onPlay={vi.fn()} />, { game });
    const limit = Number(/narrow \(@media \(width < (\d+)px\)\)/u.exec(STYLESHEET)?.[1]);
    expect(limit).toBeGreaterThan(NARROWEST);
    expect(limit).toBeLessThanOrEqual(NARROWEST_THAT_FITS);
    const letters = game.joinCode.length;
    const widestLetter = 1;
    const spacing = 0.15;
    const line = measure('[aria-label^="Code"]', 'narrow:text');
    const share = 48;
    const gap = 12;
    const room = NARROWEST - 2 * 16;
    expect(letters * (widestLetter + spacing) * line + gap + share).toBeLessThanOrEqual(room);
  });

  it('keeps four portraits and their rings apart on the narrowest phone', () => {
    const game = makeFixtureGame('bidding', 1);
    stage.show(<InviteScreen game={game} onPlay={vi.fn()} />, { game });
    const ring = 5;
    const column = (NARROWEST - 2 * 16 - 3 * measure('ul', 'gap-x')) / 4;
    const portrait = measure('ul .porthole', 'narrow:size') + 2 * ring;
    expect(portrait).toBeLessThanOrEqual(column + measure('ul', 'gap-x'));
  });

  it('reads the name of each part of a pirate in full between its arrows', () => {
    stage.show(<PirateEditor avatar={suggestAvatar(0)} onChange={vi.fn()} />);
    const sheetPadding = 16;
    const arrow = 44;
    const widestAverageLetter = 0.6;
    const editor =
      NARROWEST - 2 * sheetPadding + 2 * measure('div:has(> [role="group"])', 'narrow:-mx');
    const part = (editor - measure('div:has(> [role="group"])', 'narrow:gap-x')) / 2;
    const room = part - 2 * arrow - 2 * measure('[role="group"]', 'narrow:gap');
    const letter = widestAverageLetter * measure('[role="group"] > span', 'narrow:text');
    const words = [fr, en].flatMap(({ pirate }) =>
      Object.values(pirate.parts).flatMap((name) => name.split(/[ -]/u)),
    );
    const longest = Math.max(...words.map((word) => word.length));
    expect(longest * letter).toBeLessThanOrEqual(room);
  });

  it('stops the players of home on a whole row', () => {
    saveRegulars(makeFixturePlayers());
    stage.show(<HomeScreen />);
    expect(document.querySelector('ul')?.classList.contains('snap-y')).toBe(true);
    const rows = [...document.querySelectorAll('ul > li')];
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((row) => row.classList.contains('snap-start'))).toBe(true);
  });

  it('keeps a score of four figures inside its tile', () => {
    const game = makeFixtureGame('finished', 10);
    stage.show(
      <ScoresScreen game={game} moveFailure={null} onContinue={vi.fn()} onRematch={vi.fn()} />,
      { game },
    );
    const total = document.querySelector('ol li > .tabular-nums');
    expect(total?.classList.contains('narrow:text-xl')).toBe(true);
  });
});
