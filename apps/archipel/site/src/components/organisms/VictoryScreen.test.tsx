// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { makeMainPhase, makeRecord } from '@domain/rules/game-fixture.test-utils';
import { makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { VictoryScreen } from './VictoryScreen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

function getButton(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].findLast(
    (button) => button.getAttribute('aria-label') === label || button.textContent === label,
  );
  if (found === undefined) throw new Error(`no button "${label}"`);
  return found;
}

function press(label: string): void {
  act(() => {
    getButton(label).click();
  });
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

function listRobotFaces(within: string): readonly (string | undefined)[] {
  return [...document.querySelectorAll<SVGElement>(`${within} [data-robot-face]`)].map(
    (face) => face.dataset.robotFace,
  );
}

const translate = i18next.getFixedT(null, 'game');

// @FollowsBlueprint test-component-render
describe('VictoryScreen', () => {
  it('crowns the winner and ranks every seat', () => {
    const cache = makeFixtureCache({ status: 'finished', view: makeFixtureView({ winner: 1 }) });
    mount(
      <VictoryScreen
        cache={cache}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(document.querySelector('h1')?.textContent).toBe(
      translate('victory.wins', { name: 'Hugo' }),
    );
    expect(document.querySelector('h1')?.className.split(' ')).toContain('text-center');
    expect(document.querySelector('h1')?.className.split(' ')).toContain('wrap-anywhere');
    expect(document.querySelectorAll('ol > *')).toHaveLength(4);
    expect(document.querySelectorAll('ol .wrap-anywhere')).toHaveLength(4);
  });

  it('keeps the crown whole above the disc of a person', () => {
    mount(
      <VictoryScreen
        cache={makeFixtureCache({ status: 'finished', view: makeFixtureView({ winner: 1 }) })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    const crown = document.querySelector('[data-icon="ui.winner"]');
    const face = crown?.nextElementSibling;
    if (!(face instanceof HTMLElement) || !(face.firstElementChild instanceof HTMLElement)) {
      throw new TypeError('no face under the crown');
    }
    const middle = Number(crown?.getAttribute('width')) / 2;
    const radius = Number.parseFloat(face.firstElementChild.style.width) / 2;
    expect(middle + Number.parseFloat(face.style.top) - radius).toBeGreaterThanOrEqual(middle);
  });

  it('shows a robot by its face, crowned and ranked', () => {
    mount(
      <VictoryScreen
        cache={makeFixtureCache({ status: 'finished', view: makeFixtureView({ winner: 2 }) })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(listRobotFaces('ol')).toStrictEqual(['orange']);
    expect(listRobotFaces('body')).toStrictEqual(['orange', 'orange']);
  });

  it('says how long the game lasted beside its length, as the end artboard does', () => {
    const roll = makeRecord(makeMainPhase(0), { kind: 'seat', seat: 0 }, { type: 'roll' });
    const log = [
      { ...roll, at: '2026-12-20T21:10:00.000Z' },
      { ...roll, revision: roll.revision + 1, at: '2026-12-20T21:52:10.000Z' },
    ];
    mount(
      <VictoryScreen
        cache={makeFixtureCache({ status: 'finished', log, view: makeFixtureView({ winner: 1 }) })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(document.body.textContent).toContain(translate('victory.minutes', { count: 42 }));
  });

  it('puts the statistics and keeping the group on one row above the rematch, as P-victoire does', () => {
    mount(
      <VictoryScreen
        cache={makeFixtureCache({ view: makeFixtureView({ winner: 0 }) })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    const row = document.querySelector('[data-action-row]');
    expect(row?.contains(getButton(translate('victory.statistics')))).toBe(true);
    expect(row?.contains(getButton(translate('victory.keepGroup')))).toBe(true);
    expect(row?.nextElementSibling?.contains(getButton(translate('victory.rematch')))).toBe(true);
  });

  it('lets the host start the rematch and a guest join it once it exists', () => {
    const onRematch = vi.fn();
    const view = makeFixtureView({ winner: 0 });
    mount(
      <VictoryScreen
        cache={makeFixtureCache({ view })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={onRematch}
      />,
    );
    press(translate('victory.rematch'));
    expect(onRematch).toHaveBeenLastCalledWith('start');
    mount(
      <VictoryScreen
        cache={makeFixtureCache(
          { rematchCode: 'QW3RT', view: makeFixtureView({ winner: 0 }, { kind: 'seat', seat: 1 }) },
          1,
        )}
        isRematchPending={false}
        hasRematchFailed={true}
        onRematch={onRematch}
      />,
    );
    press(translate('victory.joinRematch'));
    expect(onRematch).toHaveBeenLastCalledWith('join');
    expect(document.body.textContent).toContain(translate('victory.rematchFailed'));
  });

  it('makes a guest wait for the host to start the rematch', () => {
    mount(
      <VictoryScreen
        cache={makeFixtureCache(
          { view: makeFixtureView({ winner: 0 }, { kind: 'seat', seat: 1 }) },
          1,
        )}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(getButton(translate('victory.rematch')).disabled).toBe(true);
    expect(getButton(translate('victory.rematch')).className).toContain(
      RAISED_BUTTON_CLASS_BY_TONE.go,
    );
  });

  it('offers a seated player to keep the group, and a spectator neither that nor a rematch the server refuses', () => {
    mount(
      <VictoryScreen
        cache={makeFixtureCache({ status: 'finished', view: makeFixtureView({ winner: 0 }) })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(getButton(translate('victory.keepGroup')).disabled).toBe(false);
    mount(
      <VictoryScreen
        cache={makeFixtureCache({
          status: 'finished',
          view: makeFixtureView({ winner: 0 }, { kind: 'spectator' }),
        })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(() => getButton(translate('victory.keepGroup'))).toThrow();
    expect(() => getButton(translate('victory.rematch'))).toThrow();
    expect(getButton(translate('victory.statistics')).disabled).toBe(false);
  });

  it('opens the group a table already kept, in place of offering to keep a second one', () => {
    mount(
      <VictoryScreen
        cache={makeFixtureCache({
          status: 'finished',
          groupId: 'g1',
          view: makeFixtureView({ winner: 0 }),
        })}
        isRematchPending={false}
        hasRematchFailed={false}
        onRematch={vi.fn()}
      />,
    );
    expect(() => getButton(translate('victory.keepGroup'))).toThrow();
    press(translate('victory.openGroup'));
    expect(window.location.pathname).toBe('/groups/g1');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
