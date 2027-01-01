import type { GameErrorCode } from '@domain/game-error.core';
import { suggestAvatar } from '@domain/pirate-avatar.core';
import { type RoundPhase, selectCardCount } from '@domain/round.core';
import { NO_BONUS } from '@domain/scoring.core';
import '@site/i18n/i18n.setup';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, vi } from 'vitest';
import type { GameEntry, GamePlayer, GameView } from './game-view.core';
import type { MyGame } from './my-games.core';
import { accountKeys } from './queries/account.queries';
import { gameKeys } from './queries/game.queries';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

const NAMES = ['Anne', 'Bart', 'Cleo', 'Dora', 'Elie', 'Fred', 'Gina', 'Hugo'] as const;
const COLORS = ['gold', 'sky', 'magenta', 'ice', 'amethyst', 'sand', 'indigo', 'slate'] as const;

const FIXTURE_CODE = 'BRIG';
const FIXTURE_ACCOUNT_ID = 'account-1';

// @FollowsBlueprint test-fixtures-object-mother
export function makeFixturePlayers(): GamePlayer[] {
  return NAMES.map((name, seat) => ({
    id: `p${String(seat)}`,
    seat,
    name,
    icon: 'skull',
    color: COLORS[seat] ?? 'gold',
    avatar: suggestAvatar(seat),
  }));
}

function makeFixtureEntry(playerId: string, bid: number): GameEntry {
  return {
    playerId,
    bid,
    bidAdjustment: 0,
    rascalBet: 0,
    isMissed: false,
    tricks: null,
    bonuses: NO_BONUS,
  };
}

export function makeFixtureGame(phase: RoundPhase, playedRounds: number): GameView {
  const players = makeFixturePlayers();
  return {
    joinCode: FIXTURE_CODE,
    phase,
    currentRound: playedRounds,
    players,
    rounds: Array.from({ length: playedRounds }, (_, index) => ({
      number: index + 1,
      cardCount: selectCardCount(index + 1, NAMES.length, false),
      isKrakenPlayed: false,
      isWhiteWhaleDiscard: false,
      entries: players.map((player, seat) =>
        makeFixtureEntry(
          player.id,
          seat === 0 ? selectCardCount(index + 1, NAMES.length, false) : 0,
        ),
      ),
    })),
    revision: 1,
    hasExpansion: false,
    readAt: '2026-12-23T10:00:00.000Z',
  };
}

export function makeFixtureMyGame(joinCode: string, openedAt: string): MyGame {
  return {
    joinCode,
    phase: 'finished',
    currentRound: 10,
    openedAt,
    players: makeFixturePlayers().map((player) => ({ ...player, accountId: null })),
    myRank: 1,
    winnerSeats: [0],
  };
}

export interface StageSetup {
  readonly game?: GameView;
  readonly myGames?: readonly MyGame[];
  readonly address?: string;
}

export interface ScreenStage {
  readonly show: (screen: ReactNode, setup?: StageSetup) => void;
}

function makeSeededClient({ game, myGames }: StageSetup): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Number.POSITIVE_INFINITY },
      mutations: { retry: 0 },
    },
  });
  const account = { id: FIXTURE_ACCOUNT_ID, ...makeFixturePlayers()[0] };
  client.setQueryData(accountKeys.me(), myGames === undefined ? null : account);
  client.setQueryData(accountKeys.games(), myGames);
  if (game !== undefined) {
    client.setQueryData(gameKeys.detail(game.joinCode), { server: game, pending: [] });
  }
  return client;
}

function stubModalDialogs(): void {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
}

// @FollowsBlueprint test-jsdom-gap-stub
export function prepareStage(): ScreenStage {
  const mounted: { root: Root | null; container: HTMLElement | null } = {
    root: null,
    container: null,
  };

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    stubModalDialogs();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in this test')));
    mounted.container = document.createElement('div');
    document.body.append(mounted.container);
    mounted.root = createRoot(mounted.container);
  });

  afterEach(() => {
    act(() => {
      mounted.root?.unmount();
    });
    mounted.container?.remove();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  return {
    show: (screen, setup = {}) => {
      act(() => {
        mounted.root?.render(
          <QueryClientProvider client={makeSeededClient(setup)}>
            <MemoryRouter initialEntries={[setup.address ?? '/']}>{screen}</MemoryRouter>
          </QueryClientProvider>,
        );
      });
    },
  };
}

function readName(element: Element): string {
  return element.getAttribute('aria-label') ?? element.textContent;
}

export function listNamed(selector: string): string[] {
  return [...document.querySelectorAll(selector)].map(readName);
}

export function findNamed(selector: string, name: string): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>(selector)].find(
      (element) => readName(element) === name,
    ) ?? null
  );
}

export function getNamed(selector: string, name: string): HTMLElement {
  const found = findNamed(selector, name);
  if (found === null) throw new Error(`no ${selector} named "${name}"`);
  return found;
}

export async function press(name: string): Promise<void> {
  await act(async () => {
    getNamed('button', name).click();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

export interface SentWrite {
  readonly body: unknown;
}

export interface HeldNetwork {
  readonly writes: readonly SentWrite[];
  readonly answerWrite: (index: number, answer: Response) => Promise<void>;
  readonly countReads: () => number;
}

const SETTLING_MS = 20;

export function holdWrites(): HeldNetwork {
  const writes: SentWrite[] = [];
  const answers: ((answer: Response) => void)[] = [];
  const reads: string[] = [];
  vi.stubGlobal('fetch', async (address: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    return await new Promise<Response>((resolve) => {
      if (method === 'GET') {
        reads.push(address);
        return;
      }
      writes.push({ body: typeof init?.body === 'string' ? JSON.parse(init.body) : null });
      answers.push(resolve);
    });
  });
  return {
    writes,
    answerWrite: async (index, answer) => {
      const resolve = answers[index];
      if (resolve === undefined) throw new Error(`no write number ${String(index)}`);
      await act(async () => {
        resolve(answer);
        await new Promise((settled) => {
          setTimeout(settled, SETTLING_MS);
        });
      });
    },
    countReads: () => reads.length,
  };
}

export function refuseWrite(code: GameErrorCode): Response {
  return Response.json({ error: code }, { status: 409 });
}

export function isBefore(first: Element, second: Element): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}
