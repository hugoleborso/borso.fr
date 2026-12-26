// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { HomeScreen } from '@site/components/organisms/HomeScreen';
import { InviteScreen } from '@site/components/organisms/InviteScreen';
import { ScoresScreen } from '@site/components/organisms/ScoresScreen';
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
    stage.show(<ScoresScreen game={game} onContinue={vi.fn()} onRematch={vi.fn()} />, { game });
    const total = document.querySelector('ol li > .tabular-nums');
    expect(total?.classList.contains('narrow:text-xl')).toBe(true);
  });
});
