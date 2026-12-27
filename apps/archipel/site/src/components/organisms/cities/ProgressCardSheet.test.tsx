// @vitest-environment jsdom
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import { DIE_FACES } from '@domain/rules/dice.core';
import '@site/i18n/i18n.setup';
import type { ProgressCardState } from '@site/lib/cities-screen.core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProgressCardSheet } from './ProgressCardSheet';

const translate = i18next.getFixedT(null, 'cities');
const translateGame = i18next.getFixedT(null, 'game');

const LEVY: ProgressCardState = {
  kind: 'resource-levy',
  track: 'trade',
  count: 1,
  plays: [
    { kind: 'resource-levy', resource: 'wood' },
    { kind: 'resource-levy', resource: 'ore' },
  ],
  refusal: null,
};
const DICE: ProgressCardState = {
  kind: 'choose-dice',
  track: 'science',
  count: 1,
  plays: [{ kind: 'choose-dice', dice: [3, 3] }],
  refusal: null,
};
const SPY: ProgressCardState = {
  kind: 'spy',
  track: 'politics',
  count: 1,
  plays: [{ kind: 'spy', victim: 1 }],
  refusal: null,
};
const IMPROVE: ProgressCardState = {
  kind: 'cheaper-improvement',
  track: 'science',
  count: 1,
  plays: [{ kind: 'cheaper-improvement', track: 'trade' }],
  refusal: null,
};
const SWEEP: ProgressCardState = {
  kind: 'blocker-sweep',
  track: 'politics',
  count: 1,
  plays: [{ kind: 'blocker-sweep', tile: 4 }],
  refusal: null,
};
const REFUSED: ProgressCardState = {
  kind: 'double-ore',
  track: 'science',
  count: 1,
  plays: [],
  refusal: 'bank-short',
};

function mountSheet(cards: readonly ProgressCardState[]) {
  const onPlay = vi.fn<(play: ProgressCardPlay) => void>();
  const onAim = vi.fn();
  const showing = (shown: readonly ProgressCardState[]) => (
    <ProgressCardSheet
      cards={shown}
      seatOf={() => ({ name: 'Hugo', colour: 'blue', isBot: false })}
      onPlay={onPlay}
      onAim={onAim}
      onDismiss={vi.fn()}
    />
  );
  const { rerender } = render(showing(cards));
  const receive = (shown: readonly ProgressCardState[]) => rerender(showing(shown));
  return { onPlay, onAim, receive };
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

function listPickers() {
  return [...document.querySelectorAll<HTMLElement>('[data-picker]')].map((picker) => [
    picker.dataset.picker,
    picker.hasAttribute('inert'),
    picker.classList.contains('invisible'),
  ]);
}

function canPlay(): boolean {
  return screen
    .getAllByRole<HTMLButtonElement>('button', { name: translate('progress.play') })
    .every((button) => !button.disabled);
}

// @FollowsBlueprint test-component-render
describe('ProgressCardSheet', () => {
  afterEach(cleanup);

  it('explains a tapped card in its live region, which is there before the first tap', () => {
    mountSheet([LEVY, SWEEP]);
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('');
    press(translate('progress.blocker-sweep'));
    expect(region.textContent).toBe(
      `${translate('progress.blocker-sweep')}${translate('progress.help.blocker-sweep')}`,
    );
    press(translate('progress.resource-levy'));
    expect(region.textContent).toBe(
      `${translate('progress.resource-levy')}${translate('progress.help.resource-levy')}`,
    );
  });

  it('says why a card is refused and keeps Play disabled', () => {
    const { onPlay } = mountSheet([REFUSED]);
    press(translate('progress.double-ore'));
    expect(screen.getByRole('status').textContent).toBe(
      [
        translate('progress.double-ore'),
        translate('progress.help.double-ore'),
        translateGame('cardRefusal.bank-short'),
      ].join(''),
    );
    expect(canPlay()).toBe(false);
    press(translate('progress.play'));
    expect(onPlay).not.toHaveBeenCalled();
  });

  it.each([
    [LEVY, translateGame('resource.ore'), { kind: 'resource-levy', resource: 'ore' }],
    [DICE, translate('progress.die', { index: 1, value: 3 }), DICE.plays[0]],
    [SPY, 'Hugo', SPY.plays[0]],
    [IMPROVE, translate('track.trade'), IMPROVE.plays[0]],
  ])('still picks and plays the choice of $kind', (card, choice, play) => {
    const { onPlay } = mountSheet([card, SWEEP]);
    press(translate(`progress.${card.kind}`));
    expect(canPlay()).toBe(false);
    press(choice);
    press(translate('progress.play'));
    expect(onPlay).toHaveBeenCalledWith(play);
  });

  it('lets two players share a row at 375, so five long names fit above Play', () => {
    mountSheet([SPY]);
    press(translate('progress.spy'));
    const player = screen.getByRole('button', { name: 'Hugo' });
    expect(player.className.split(' ')).toContain('max-w-[min(11rem,calc(50%-0.25rem))]');
    expect(player.parentElement?.className.split(' ')).toEqual(
      expect.arrayContaining(['flex-wrap', 'gap-2']),
    );
  });

  it('keeps the choice lit when another seat plays, and drops it once the rules refuse it', () => {
    const { receive } = mountSheet([LEVY]);
    const ore = translateGame('resource.ore');
    press(translate('progress.resource-levy'));
    press(ore);
    const lit = screen.getByRole('button', { name: ore }).outerHTML;
    receive(structuredClone([LEVY]));
    expect(screen.getByRole('button', { name: ore }).outerHTML).toBe(lit);
    expect(canPlay()).toBe(true);
    receive([{ ...LEVY, plays: LEVY.plays.slice(0, 1) }]);
    expect(canPlay()).toBe(false);
  });

  it('turns off the dice values no pair left holds, and plays a pair with no double left', () => {
    const { onPlay } = mountSheet([
      {
        ...DICE,
        plays: [
          { kind: 'choose-dice', dice: [2, 5] },
          { kind: 'choose-dice', dice: [3, 4] },
        ],
      },
    ]);
    press(translate('progress.choose-dice'));
    const listOff = (index: number) =>
      DIE_FACES.filter(
        (value) =>
          screen.getByRole<HTMLButtonElement>('button', {
            name: translate('progress.die', { index, value }),
          }).disabled,
      );
    expect([listOff(1), listOff(2)]).toStrictEqual([
      [1, 4, 5, 6],
      [1, 2, 3, 6],
    ]);
    press(translate('progress.die', { index: 2, value: 4 }));
    press(translate('progress.play'));
    expect(onPlay).toHaveBeenCalledWith({ kind: 'choose-dice', dice: [3, 4] });
  });

  it('reserves the pickers of every held card, and lets only the chosen one be reached', () => {
    mountSheet([LEVY, SPY, SWEEP, REFUSED]);
    expect(listPickers()).toStrictEqual([
      ['resource-levy', true, true],
      ['spy', true, true],
    ]);
    press(translate('progress.spy'));
    expect(listPickers()).toStrictEqual([
      ['resource-levy', true, true],
      ['spy', false, false],
    ]);
  });

  it('keeps no room for a picker when no held card needs one', () => {
    mountSheet([SWEEP, REFUSED]);
    expect(document.querySelector('[data-picker]')).toBeNull();
    expect(document.querySelector('[role=dialog] .grid')).toBeNull();
  });

  it('sends a card aimed at the board to the board', () => {
    const { onAim } = mountSheet([SWEEP]);
    press(translate('progress.blocker-sweep'));
    press(translate('progress.play'));
    expect(onAim).toHaveBeenCalledWith('blocker-sweep');
  });
});
