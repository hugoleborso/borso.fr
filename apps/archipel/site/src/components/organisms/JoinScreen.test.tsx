// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { BotLevel, SeatIndex } from '@domain/game-settings.types';
import type { TableSeat } from '@domain/views/live-message.types';
import '@site/i18n/i18n.setup';
import { FIXTURE_TABLE, makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { JoinScreen } from './JoinScreen';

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

function findLabelled(label: string): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>('[aria-label]')].find(
      (element) => element.getAttribute('aria-label') === label,
    ) ?? null
  );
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

function withQueries(node: ReactNode): ReactNode {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } },
  });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

function typeInto(label: string, value: string): void {
  const input = findLabelled(label);
  if (!(input instanceof HTMLInputElement)) throw new TypeError(`no field "${label}"`);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function waitOneTick(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

async function settle(): Promise<void> {
  await waitOneTick();
  await waitOneTick();
  await waitOneTick();
}

function answerWith(status: number, body: unknown) {
  return vi.fn(
    async () =>
      await Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
      ),
  );
}

const translate = i18next.getFixedT(null, 'lobby');
const SPECTATOR = makeFixtureView({}, { kind: 'spectator' });

// @FollowsBlueprint test-component-render
describe('JoinScreen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('claims a seat with the typed nickname and a free colour', async () => {
    const fetchStub = answerWith(500, { code: 'internal' });
    vi.stubGlobal('fetch', fetchStub);
    const cache = makeFixtureCache({
      status: 'lobby',
      table: FIXTURE_TABLE.slice(0, 2),
      view: SPECTATOR,
    });
    mount(withQueries(<JoinScreen cache={cache} onJoined={vi.fn()} />));
    const invitation = document.querySelector('p.flex-wrap');
    const [host, verb] = invitation?.children ?? [];
    expect(host?.textContent).toBe('Camille');
    expect(host?.className.split(' ')).toContain('wrap-anywhere');
    expect(host?.className).not.toMatch(/truncate|line-clamp/);
    expect(verb?.textContent).toBe(translate('join.invites'));
    expect(verb?.className).not.toMatch(/truncate|line-clamp/);
    expect(getButton(translate('colour.red')).disabled).toBe(true);
    press(translate('join.submit'));
    await settle();
    expect(fetchStub).not.toHaveBeenCalledWith('/api/games/KX7PQ/seats', expect.anything());
    expect(findLabelled(translate('seats.nickname'))?.matches(':invalid')).toBe(true);
    expect(getButton(translate('join.submit')).className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    typeInto(translate('seats.nickname'), 'Léa');
    press(translate('colour.green'));
    press(translate('join.submit'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/seats',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(document.body.textContent).toContain(translate('failed'));
  });

  it('offers to watch a full table', () => {
    mount(
      withQueries(
        <JoinScreen
          cache={makeFixtureCache({ status: 'lobby', view: SPECTATOR })}
          onJoined={vi.fn()}
        />,
      ),
    );
    expect(document.body.textContent).toContain(translate('join.watch'));
    const faces = [...document.querySelectorAll<SVGElement>('[data-robot-face]')];
    expect(faces.map((face) => face.dataset.robotFace)).toStrictEqual(['orange']);
  });

  it('shows the level of each robot under its face, and none under a player', () => {
    const [host, guest, robot] = FIXTURE_TABLE;
    if (host === undefined || guest === undefined || robot === undefined) {
      throw new Error('the fixture table is too short');
    }
    const seatRobot = (seat: SeatIndex, level: BotLevel): TableSeat => ({
      ...robot,
      seat,
      bot: { level, style: 'merchant' },
    });
    const table = [host, guest, seatRobot(2, 'expert'), seatRobot(3, 'beginner')];
    const cache = makeFixtureCache({ status: 'lobby', table, view: SPECTATOR });
    mount(withQueries(<JoinScreen cache={cache} onJoined={vi.fn()} />));
    const seated = [...document.querySelectorAll('[data-seated]')].map((place) => ({
      isRobot: place.querySelector('[data-robot-face]') !== null,
      icons: [...place.querySelectorAll<SVGElement>('[data-icon]')].map(
        ({ dataset }) => dataset.icon,
      ),
    }));
    expect(seated).toStrictEqual([
      { isRobot: false, icons: [] },
      { isRobot: false, icons: [] },
      { isRobot: true, icons: ['bot-level.expert'] },
      { isRobot: true, icons: ['bot-level.beginner'] },
    ]);
  });
});
