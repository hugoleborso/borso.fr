// @vitest-environment jsdom
import type { HandCardCounts } from '@domain/board/board.types';
import { makeCitiesMain, withCitiesSeat } from '@domain/cities/cities-fixture.test-utils';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import '@site/i18n/i18n.setup';
import { makeFixtureView } from '@site/lib/game-cache.test-utils';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type { ComponentProps } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BuildPanel } from './BuildPanel';

type BuildPanelProps = ComponentProps<typeof BuildPanel>;

const translate = i18next.getFixedT('fr', 'game');
const translateCities = i18next.getFixedT('fr', 'cities');
const TURN = { seat: 0, number: 5, hasRolled: true, buildWindow: null } as const;

function withHand(view: SeatView, hand: HandCardCounts): SeatView {
  return { ...view, ownHand: view.ownHand === null ? null : { ...view.ownHand, hand } };
}

function holding(hand: HandCardCounts, change: Partial<SeatView> = {}): SeatView {
  return withHand(
    makeFixtureView({ phase: 'main', setup: null, turn: TURN, legalActions: [], ...change }),
    hand,
  );
}

function renderPanel(change: Partial<BuildPanelProps> = {}): BuildPanelProps {
  const props: BuildPanelProps = {
    view: holding({ wood: 1, brick: 1 }, { legalActions: [{ type: 'place-road', edge: 1 }] }),
    chosenBuild: null,
    canPlan: () => false,
    ownColour: 'red',
    isWide: false,
    onChooseBuild: vi.fn(),
    onImprove: vi.fn(),
    onDismiss: vi.fn(),
    ...change,
  };
  render(<BuildPanel {...props} />);
  return props;
}

const plansRoadOnly: BuildPanelProps['canPlan'] = (choice) => choice === 'road';

function getRow(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>('button', { name });
}

function countCards(name: string): readonly [number, number] {
  const cards = [...getRow(name).querySelectorAll<HTMLElement>('[data-price]')];
  const missing = cards.filter((card) => card.dataset.held === 'false');
  for (const card of missing) expect(card.className).toContain('border-dashed');
  return [cards.length, missing.length];
}

// @FollowsBlueprint test-component-render
describe('BuildPanel', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  afterEach(cleanup);

  it('counts one empty outline per card the hand misses', () => {
    renderPanel({ view: holding({ wood: 1, brick: 1, wheat: 1, ore: 2 }) });
    expect(countCards(translate('build.road'))).toEqual([2, 0]);
    expect(countCards(translate('build.settlement'))).toEqual([4, 1]);
    expect(countCards(translate('build.city'))).toEqual([5, 2]);
    expect(countCards(translate('build.development-card'))).toEqual([3, 1]);
  });

  it('chooses a piece the seat can build, and turns off the others', () => {
    const props = renderPanel();
    expect(getRow(translate('build.city')).disabled).toBe(true);
    expect(getRow(translate('build.city')).className).toContain('bg-pale');
    const road = getRow(translate('build.road'));
    expect(road.className).toContain('border-sun');
    fireEvent.click(road);
    expect(props.onChooseBuild).toHaveBeenCalledWith(expect.objectContaining({ choice: 'road' }));
  });

  it('marks the chosen piece', () => {
    renderPanel({ chosenBuild: 'road' });
    expect(getRow(translate('build.road')).getAttribute('aria-pressed')).toBe('true');
    expect(getRow(translate('build.road')).className).toContain('bg-highlight');
    expect(getRow(translate('build.city')).getAttribute('aria-pressed')).toBe('false');
  });

  it('writes what is left of each piece beside its name', () => {
    const view = holding({});
    renderPanel({ view });
    expect(getRow(translate('build.road')).querySelector('[data-left]')?.textContent).toBe(
      String(view.seats[0]?.supply.roads),
    );
  });

  it.each([
    { chosenBuild: null, edge: 'border-hairline' },
    { chosenBuild: 'road', edge: 'border-ink' },
  ] as const)(
    'plans a road during another turn behind a dashed edge in $edge, never a card',
    ({ chosenBuild, edge }) => {
      const props = renderPanel({ view: holding({}), canPlan: plansRoadOnly, chosenBuild });
      const road = getRow(translate('plan.tile', { build: translate('build.road') }));
      expect(road.disabled).toBe(false);
      expect(road.dataset.planning).toBe('true');
      expect(road.className.split(' ')).toEqual(expect.arrayContaining(['border-dashed', edge]));
      const card = getRow(translate('build.development-card'));
      expect([card.disabled, card.dataset.planning]).toEqual([true, 'false']);
      fireEvent.click(road);
      expect(props.onChooseBuild).toHaveBeenCalledOnce();
    },
  );

  it('offers the improvements of a cities game over its pieces, with the next cost', () => {
    const improve = { type: 'improve-city', track: 'trade' } as const;
    const state = withCitiesSeat(makeCitiesMain(0), 0, {
      improvements: { science: 5, trade: 1, politics: 0 },
    });
    const view = buildSeatView(state, { kind: 'seat', seat: 0 });
    const props = renderPanel({ view: { ...view, legalActions: [improve] } });
    const tracks = [...document.querySelectorAll<HTMLButtonElement>('[data-track]')];
    expect(tracks.map((track) => track.querySelector('[data-track-cost]')?.textContent)).toEqual([
      undefined,
      '2',
      '1',
    ]);
    expect(tracks.map((track) => track.disabled)).toEqual([true, false, true]);
    tracks[1]?.click();
    expect(props.onImprove).toHaveBeenCalledWith(improve);
  });

  it('has no improvement outside a cities game', () => {
    renderPanel();
    expect(screen.queryByRole('group', { name: translateCities('improvement.label') })).toBeNull();
  });

  it('is a titled sheet over the dimmed board on a phone', () => {
    const props = renderPanel();
    expect(screen.getByRole('heading', { name: 'Construire' })).toBeTruthy();
    expect(document.querySelector('[data-sheet]')).not.toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(props.onDismiss).toHaveBeenCalledOnce();
  });

  it('lies over the log on a wide table, dims nothing, and closes on Escape', () => {
    const props = renderPanel({ isWide: true });
    expect(screen.getByRole('dialog', { name: 'Construire' }).style.marginTop).toMatch(/^-\d+px$/);
    expect(document.querySelector('[data-sheet]')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(props.onDismiss).toHaveBeenCalledOnce();
  });
});
