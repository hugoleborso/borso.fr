// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import type { RoundPhase } from '@domain/round.core';
import { ErrorNote } from '@site/components/atoms/ErrorNote';
import { BiddingScreen } from '@site/components/organisms/BiddingScreen';
import { EntryCorrectionSheet } from '@site/components/organisms/EntryCorrectionSheet';
import { HomeScreen } from '@site/components/organisms/HomeScreen';
import { InviteScreen } from '@site/components/organisms/InviteScreen';
import { PirateSheet } from '@site/components/organisms/PirateSheet';
import { ScoresScreen } from '@site/components/organisms/ScoresScreen';
import { ScoringScreen } from '@site/components/organisms/ScoringScreen';
import { BONUS_CARD_IMAGES } from '@site/lib/card-faces.core';
import type { GameView } from '@site/lib/game-view.core';
import { saveRegulars } from '@site/lib/roster.store';
import {
  getNamed,
  holdWrites,
  makeFixtureGame,
  makeFixturePlayers,
  prepareStage,
  press,
  refuseWrite,
} from '@site/lib/screen-stage.test-utils';
import {
  measureClassLength,
  readShortWindowLimit,
} from '@borso/shared/styles/class-length.test-utils';
import { describe, expect, it, vi } from 'vitest';

const SAFARI = 540;
const PHONE = 667;
const COMPUTER = 720;
const SMALLEST_TAP_TARGET = 44;
const HAIRLINE = 1;
const LINE_ACROSS_THE_SCREEN = 16;
const CARD_RATIO = 6 / 5;
const TALL_CARD_RATIO = 7 / 5;
const WIDEST_SCREEN = 512;
const STEP = 44;
const TABS = 44;
const USUAL_BONUS_GAP = 6;
const TALLEST_SHEET = 0.9 * SAFARI;
const PANEL = 'dialog > div:not(:has(> [role="alert"]))';
const FULL_BONUSES = {
  standardFourteen: 3,
  blackFourteen: 1,
  mermaidByPirate: 2,
  pirateBySkullKing: 6,
  skullKingByMermaid: 1,
  loot: 2,
  expansionEight: 0,
  expansionSeven: 0,
  firstMateCaptured: 0,
  seaMonsterByDavyJones: 0,
};

const stage = prepareStage();
const STYLESHEET = readFileSync('site/src/styles/tokens.css', 'utf8');
const readCard = (source: string) => readFileSync(`site/public${source}`, 'utf8');
const isShort = (height: number) => height < readShortWindowLimit(STYLESHEET);

function getClassNames(selector: string): string {
  const found = document.querySelector(selector);
  if (found === null) throw new Error(`nothing matches ${selector}`);
  return found.getAttribute('class') ?? '';
}

function measure(selector: string, utility: string, from: ParentNode = document): number {
  const found = from.querySelector(selector);
  if (found === null) throw new Error(`nothing matches ${selector}`);
  return measureClassLength(found.getAttribute('class') ?? '', utility, isShort(SAFARI));
}

function makeFullGame(phase: RoundPhase): GameView {
  const game = makeFixtureGame(phase, 10);
  const rounds = game.rounds.map((round) => ({
    ...round,
    entries: round.entries.map((entry) => ({ ...entry, bonuses: FULL_BONUSES })),
  }));
  return { ...game, rounds };
}

function measureHeader(): number {
  const title = Math.max(measure('header h1', 'text'), SMALLEST_TAP_TARGET);
  const line = measure('header > div', 'gap') + HAIRLINE;
  return measure('header', 'pt') + title + line + measure('header', 'pb');
}

function measureFooter(content: number): number {
  return HAIRLINE + measure('footer', 'pt') + content + measure('footer', 'pb');
}

function measureFailure(gap: number): number {
  stage.show(<ErrorNote code="unexpected-failure" />);
  const line = measure('[role="alert"]', 'text');
  const lines = line > LINE_ACROSS_THE_SCREEN ? 2 : 1;
  return gap + 2 * measure('[role="alert"]', 'py') + lines * line;
}

function measureCard(card: Element | null): number {
  return CARD_RATIO * measureClassLength(card?.getAttribute('class') ?? '', 'w', isShort(SAFARI));
}

function measureBonusesAndAbilities(from: ParentNode): number {
  const bonus = from.querySelector('[aria-label="Bonus"] button');
  const ability = from.querySelector('button[aria-label^="Harry"]');
  const gap = measure('[aria-label="Bonus"] > div', 'gap', from);
  const column = measure('div:has(> button[aria-label^="Harry"])', 'gap', from);
  return Math.max(measureCard(bonus) + gap + STEP, 2 * measureCard(ability) + column);
}

// @FollowsBlueprint test-component-render
describe('a small phone in Safari, its bars shown', () => {
  it('shows the results of two players whole, one ability open and a failure under them', () => {
    const game = makeFullGame('scoring');
    stage.show(
      <ScoringScreen
        game={game}
        moveFailure={null}
        onMovePhase={vi.fn()}
        onScores={vi.fn()}
        onRoundClosed={vi.fn()}
      />,
      { game },
    );
    const card = document.querySelector('li section') ?? document;
    const resultCard =
      2 * HAIRLINE +
      2 * measure('li section', 'py') +
      Math.max(measure('li button[aria-pressed]', 'size'), SMALLEST_TAP_TARGET) +
      measure('li section', 'gap') +
      measureBonusesAndAbilities(card);
    const openStepper = measure('li section > div:last-child', 'gap') + STEP;
    const discard = CARD_RATIO * measure('footer button[aria-label="Kraken joué"]', 'w');
    const gap = measure('footer', 'gap');
    const around = measureHeader() + measureFooter(discard);
    const rows = 2 * resultCard + openStepper + measure('ul', 'gap');
    const abilities = card.querySelector('div:has(> button[aria-label^="Harry"])');
    expect(abilities?.classList.contains('row-span-2')).toBe(true);
    expect(around + rows + measureFailure(gap)).toBeLessThanOrEqual(SAFARI);
  });

  it.each([
    { width: 375, height: PHONE },
    { width: 412, height: COMPUTER },
    { width: WIDEST_SCREEN, height: COMPUTER },
  ])('shows a player whole over a failure at $width by $height', ({ width, height }) => {
    const game = makeFullGame('scoring');
    stage.show(
      <ScoringScreen
        game={game}
        moveFailure={null}
        onMovePhase={vi.fn()}
        onScores={vi.fn()}
        onRoundClosed={vi.fn()}
      />,
      { game },
    );
    const read = (selector: string, utility: string): number =>
      measureClassLength(getClassNames(selector), utility, isShort(height));
    const pile = read('li [aria-label="Bonus"] button', 'w');
    const pileGap = read('li [aria-label="Bonus"]', 'gap');
    const ability = read('li button[aria-label^="Harry"]', 'w');
    const strips = 'li section > div:last-child';
    const inner = width - 2 * read('ul', 'px') - 2 * HAIRLINE - 2 * read('li section', 'p');
    const room = inner - ability - read(strips, 'gap');
    const lines = Math.ceil(6 / Math.floor((room + pileGap) / (pile + pileGap)));
    const pileHeight = TALL_CARD_RATIO * pile + read('li [aria-label="Bonus"] > div', 'gap') + STEP;
    const abilities = 'li div:has(> button[aria-label^="Harry"])';
    const card =
      2 * HAIRLINE +
      2 * read('li section', 'p') +
      read('li button[aria-pressed]', 'size') +
      read('li section', 'gap') +
      Math.max(
        lines * pileHeight + (lines - 1) * pileGap,
        2 * TALL_CARD_RATIO * ability + read(abilities, 'gap'),
      );
    const title = read('header h1', 'text') + read('header > div', 'gap') + HAIRLINE;
    const header = read('header', 'pt') + title + read('header', 'pb');
    const discard = TALL_CARD_RATIO * read('footer button[aria-label="Kraken joué"]', 'w');
    const footer = HAIRLINE + read('footer', 'pt') + discard + read('footer', 'pb');
    const failureGap = read('footer', 'gap');
    expect(getClassNames(strips).split(' ')).toContain('grid');
    stage.show(<ErrorNote code="unexpected-failure" />);
    const failure = 2 * read('[role="alert"]', 'py') + 2 * read('[role="alert"]', 'text');
    expect(header + card + failureGap + failure + footer).toBeLessThanOrEqual(height);
  });

  it('sets the abilities of a missed bid beside its tricks, on one line', () => {
    const game = makeFullGame('scoring');
    const rounds = game.rounds.map((round) => ({
      ...round,
      entries: round.entries.map((entry) => ({ ...entry, isMissed: true })),
    }));
    const missed = { ...game, rounds };
    stage.show(
      <ScoringScreen
        game={missed}
        moveFailure={null}
        onMovePhase={vi.fn()}
        onScores={vi.fn()}
        onRoundClosed={vi.fn()}
      />,
      {
        game: missed,
      },
    );
    const abilities = document.querySelector('li div:has(> button[aria-label^="Harry"])');
    const line = document.querySelector('li section > div:last-child');
    expect(line?.classList.contains('short:flex-row')).toBe(true);
    expect(abilities?.classList.contains('short:-order-1')).toBe(true);
    expect(abilities?.classList.contains('short:flex-col')).toBe(false);
  });

  it('holds the ranking of eight players with a failure over the button', () => {
    const game = makeFullGame('finished');
    stage.show(
      <ScoresScreen game={game} moveFailure={null} onContinue={vi.fn()} onRematch={vi.fn()} />,
      { game },
    );
    const mark = 44;
    const caption = 16;
    const total = 32;
    const lastRound = 20;
    const tile =
      2 * HAIRLINE +
      2 * measure('ol li', 'py') +
      (mark + 4 + caption + total + lastRound) +
      2 * measure('ol li', 'gap');
    const gap = measure('footer', 'gap');
    const height =
      measureHeader() +
      TABS +
      measure('[role="tabpanel"]', 'pt') +
      2 * tile +
      measure('ol', 'gap') +
      measure('ol', 'pb') +
      measureFooter(measure('footer button', 'h'));
    expect(height + measureFailure(gap)).toBeLessThanOrEqual(SAFARI);
  });

  it('holds the ten parts of a pirate in its sheet, and a failure above it', () => {
    const [player] = makeFixturePlayers();
    if (player === undefined) throw new Error('the fixture seats nobody');
    const act = vi.fn();
    stage.show(
      <PirateSheet
        player={player}
        notice={<ErrorNote code="unexpected-failure" />}
        onChange={act}
        onRemove={act}
        onClaim={act}
        onClose={act}
      />,
    );
    const largeButton = 56;
    const height =
      HAIRLINE +
      measure(PANEL, 'pt') +
      measure('dialog .porthole', 'size') +
      TABS +
      5 * STEP +
      4 * measure('[role="tabpanel"] .grid', 'gap-y') +
      Math.max(largeButton, measure('button[aria-label="Terminé"]', 'h')) +
      3 * measure(PANEL, 'gap') +
      measure(PANEL, 'pb');
    expect(height).toBeLessThanOrEqual(TALLEST_SHEET);
    const underFailure = measure('dialog > div:has(> [role="alert"])', 'pb');
    expect(TALLEST_SHEET + measureFailure(underFailure)).toBeLessThanOrEqual(SAFARI);
  });

  it('holds the correction of a round with every bonus and a failure', () => {
    const game = makeFullGame('finished');
    const [round] = game.rounds;
    const [player] = game.players;
    if (round === undefined || player === undefined) throw new Error('the fixture played nothing');
    stage.show(
      <EntryCorrectionSheet
        joinCode="BRIG"
        round={round}
        hasExpansion={false}
        player={player}
        onClose={vi.fn()}
      />,
      { game },
    );
    const sheetGap = measure('dialog > div', 'gap');
    const button = 64;
    const height =
      HAIRLINE +
      measure('dialog > div', 'pt') +
      3 * STEP +
      measureBonusesAndAbilities(document) +
      button +
      4 * sheetGap +
      measure('dialog > div', 'pb');
    expect(height + measureFailure(sheetGap)).toBeLessThanOrEqual(TALLEST_SHEET);
  });

  it('opens an ability beside two rows of bonuses, and tells of a refusal above the sheet', async () => {
    const game = { ...makeFullGame('finished'), hasExpansion: true };
    const [round] = game.rounds;
    const [player] = game.players;
    if (round === undefined || player === undefined) throw new Error('the fixture played nothing');
    stage.show(
      <EntryCorrectionSheet
        joinCode="BRIG"
        round={round}
        hasExpansion
        player={player}
        onClose={vi.fn()}
      />,
      { game },
    );
    const network = holdWrites();
    await press('Butin, en retirer un');
    await network.answerWrite(0, refuseWrite('bonus-changed'));
    await press(
      document.querySelector('button[aria-label^="Harry"]')?.getAttribute('aria-label') ?? '',
    );
    const rows = 2 * (CARD_RATIO * STEP + measure('[aria-label="Bonus"] > div', 'gap') + STEP);
    const gaps = 4 * measure(PANEL, 'gap') + measure('[aria-label="Bonus"]', 'gap');
    const around = HAIRLINE + measure(PANEL, 'pt') + measure(PANEL, 'pb');
    const height = around + 3 * STEP + rows + 64 + gaps;
    const abilities = document.querySelector('div:has(> button[aria-label^="Harry"])');
    expect(abilities?.nextElementSibling?.querySelectorAll('button')).toHaveLength(2);
    expect(abilities?.parentElement?.className).toContain('flex-col');
    expect(height).toBeLessThanOrEqual(TALLEST_SHEET);
    expect(document.querySelector(`${PANEL} [role="alert"]`)).toBeNull();
    const underFailure = measure('dialog > div:has(> [role="alert"])', 'pb');
    expect(height + measureFailure(underFailure)).toBeLessThanOrEqual(SAFARI);
  });

  it.each(['expansionEight', 'expansionSeven'] as const)(
    'keeps the digit of a counted %s above its points on a short card',
    (kind) => {
      const full = makeFullGame('scoring');
      const rounds = full.rounds.map((round) => ({
        ...round,
        entries: round.entries.map((entry) => ({
          ...entry,
          bonuses: { ...entry.bonuses, [kind]: 1 },
        })),
      }));
      const game = { ...full, rounds, hasExpansion: true };
      stage.show(
        <ScoringScreen
          game={game}
          moveFailure={null}
          onMovePhase={vi.fn()}
          onScores={vi.fn()}
          onRoundClosed={vi.fn()}
        />,
        { game },
      );
      const source = BONUS_CARD_IMAGES[kind];
      const card = `button:has(> img[src="${source}"])`;
      const digit = /<svg x="\d+" y="(\d+)" width="\d+" height="(\d+)"/u.exec(readCard(source));
      const [, top, height] = (digit ?? []).map(Number);
      if (top === undefined || height === undefined) throw new Error(`${source} draws no digit`);
      const drawnWidth = 430;
      const badge = measure(`${card} > span`, 'text');
      const badgeOverhang = measure(`${card} > span`, '-bottom');
      const width = measure(card, 'w');
      const digitBottom = ((top + height) * width) / drawnWidth;
      expect(digitBottom).toBeLessThanOrEqual(CARD_RATIO * width + badgeOverhang - badge);
    },
  );

  it('keeps home whole on a phone held sideways in Safari, a name typed or a refusal shown', async () => {
    const pageShown = 335;
    const field = 52;
    const narrowestShipWindow = 140;
    const [, sidewaysLimit] = /sideways \(@media .*height < (\d+)px/u.exec(STYLESHEET) ?? [];
    expect(pageShown).toBeLessThan(Number(sidewaysLimit));
    const players = makeFixturePlayers().slice(0, 3);
    saveRegulars(players);
    stage.show(<HomeScreen />);
    const controls = 'div:has(> div > div > button[aria-pressed])';
    expect(getClassNames(controls)).toContain('sideways:flex-row');
    const measureHome = (title: number) =>
      measure('div:has(> h1)', 'pt') +
      title +
      narrowestShipWindow +
      2 * measure('div:has(> h1)', 'gap') +
      measure('[role="status"]', 'leading') +
      measure('button[aria-pressed] + button', 'h') +
      measure('div:has(> h1)', 'pb');
    expect(measureHome(measure('h1', 'text'))).toBeLessThanOrEqual(pageShown);
    expect(getClassNames('h1')).not.toContain('sideways:sr-only');

    await press('Ajouter un joueur');
    expect(getClassNames('h1')).toContain('sideways:sr-only');
    expect(measureHome(field)).toBeLessThanOrEqual(pageShown);

    for (const { name } of players) await press(`Ajouter ${name}`);
    const network = holdWrites();
    await press('Jouer');
    await network.answerWrite(0, refuseWrite('value-out-of-range'));
    expect(document.querySelector('input[placeholder="Nom"]')).toBeNull();
    expect(getClassNames('h1')).toContain('sideways:sr-only');
    const refusal = 2 * measure('[role="alert"]', 'py') + measure('[role="alert"]', 'text');
    const refusalGap = measure(`div:has(> [role="alert"])`, 'gap');
    expect(measureHome(0) + refusal + refusalGap).toBeLessThanOrEqual(pageShown);
  });

  it('shows two rows of players on home while a name is typed', async () => {
    saveRegulars(makeFixturePlayers());
    stage.show(<HomeScreen />);
    await press('Ajouter un joueur');
    const field = 52;
    const frame = 26;
    const mark = 64;
    const caption = 20;
    const row = mark + 6 + caption;
    const gap = measure('div:has(> h1)', 'gap');
    const actions = 'div:has(> div > div > button[aria-pressed])';
    const height =
      measure('div:has(> h1)', 'pt') +
      measure('h1', 'text') +
      frame +
      2 * row +
      measure('ul', 'gap-y') +
      field +
      measure('[role="status"]', 'leading') +
      measure('button[aria-pressed] + button', 'h') +
      measure(actions, 'gap') +
      field +
      3 * gap +
      measure('div:has(> h1)', 'pb');
    expect(height).toBeLessThanOrEqual(SAFARI);
  });

  it('holds the invitation of eight players with a failure over the button', () => {
    const game = makeFixtureGame('bidding', 1);
    stage.show(<InviteScreen game={game} onPlay={vi.fn()} />, { game });
    const code = 60;
    const row = 64 + 6 + 20;
    const actionsGap = 16;
    const screen = 'div:has(> section)';
    const height =
      measure(screen, 'pt') +
      STEP +
      code +
      2 * row +
      measure('ul', 'gap-y') +
      measure('button.w-full', 'h') +
      3 * measure(screen, 'gap') +
      measure(screen, 'pb');
    expect(getClassNames(screen).split(' ')).toContain('h-svh');
    expect(getNamed('button', 'Manche 1').closest('ul')).toBeNull();
    expect(height + measureFailure(actionsGap)).toBeLessThanOrEqual(SAFARI);
  });

  it('keeps each button as high as a thumb', () => {
    const bidding = makeFixtureGame('bidding', 10);
    const scoring = makeFullGame('scoring');
    const screens = [
      {
        game: bidding,
        screen: (
          <BiddingScreen
            game={bidding}
            moveFailure={null}
            onMovePhase={vi.fn()}
            onScores={vi.fn()}
          />
        ),
      },
      {
        game: scoring,
        screen: (
          <ScoringScreen
            game={scoring}
            moveFailure={null}
            onMovePhase={vi.fn()}
            onScores={vi.fn()}
            onRoundClosed={vi.fn()}
          />
        ),
      },
    ];
    const heights = screens.flatMap(({ game, screen }) => {
      stage.show(screen, { game });
      return [...document.querySelectorAll('button')].map((button) => {
        const names = button.className;
        if (names.includes('short:aspect-5/6'))
          return CARD_RATIO * measureClassLength(names, 'w', true);
        return measureClassLength(names, /\bsize-/u.test(names) ? 'size' : 'h', true);
      });
    });
    expect(heights.length).toBeGreaterThan(100);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);
  });

  it('keeps the six bonuses on one line in Safari', () => {
    const game = makeFullGame('scoring');
    stage.show(
      <ScoringScreen
        game={game}
        moveFailure={null}
        onMovePhase={vi.fn()}
        onScores={vi.fn()}
        onRoundClosed={vi.fn()}
      />,
      { game },
    );
    const names = document.querySelector('li section')?.className ?? '';
    const strip = getNamed('[role="group"]', 'Bonus').className;
    const card = getNamed(
      'li [aria-label="Bonus"] button',
      '14 de couleur, 3, toucher pour ajouter',
    );
    const room = 375 - 2 * 16 - 2 * HAIRLINE - 2 * measureClassLength(names, 'px', true);
    const cards = 6 * measureClassLength(card.className, 'w', true);
    expect(cards + 5 * measureClassLength(strip, 'gap', true)).toBeLessThanOrEqual(room);
    expect(strip).not.toMatch(/\b(?:sm|md|lg):/u);
  });

  it('leaves the correction of a round as it was on a taller phone', () => {
    const game = makeFullGame('finished');
    const [round] = game.rounds;
    const [player] = game.players;
    if (round === undefined || player === undefined) throw new Error('the fixture played nothing');
    stage.show(
      <EntryCorrectionSheet
        joinCode="BRIG"
        round={round}
        hasExpansion={false}
        player={player}
        onClose={vi.fn()}
      />,
      { game },
    );
    const strip = getNamed('[role="group"]', 'Bonus').className;
    const abilities = getClassNames('div:has(> button[aria-label^="Harry"])').split(' ');
    expect(measureClassLength(strip, 'gap', isShort(PHONE))).toBe(USUAL_BONUS_GAP);
    expect(abilities).toContain('short:flex-col');
    expect(abilities).not.toContain('flex-col');
  });

  it('takes nothing from a taller phone or a computer', () => {
    expect([PHONE, COMPUTER].map(isShort)).toEqual([false, false]);
  });
});
