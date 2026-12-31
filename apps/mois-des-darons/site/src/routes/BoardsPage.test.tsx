import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { openScreen } from '../lib/navigation.core';
import { openInPlace, replaceWith } from '../lib/navigation.store';
import type { Competition } from '../lib/queries/account.queries';
import {
  buildBars,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../../../test/board-content-utils';
import { BoardsPage } from './BoardsPage';

const MEMBER = {
  id: 'me',
  pseudo: 'Pantoufle',
  goalPoints: null,
  isAdmin: false,
  photoVersion: null,
};
const BEFORE: Competition = {
  phase: 'before',
  now: '2026-12-24T11:00:00.000Z',
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
};
const NOTHING = { published: null, waiting: null, draft: null, isLastVersionRefused: false };
const PUBLISHED = {
  ...NOTHING,
  id: 'published',
  author: { memberId: 'm2', pseudo: 'Moustache' },
  published: { name: 'Le point du matin', components: [] },
};
const WAITING = {
  ...NOTHING,
  id: 'waiting',
  author: { memberId: 'me', pseudo: 'Pantoufle' },
  waiting: { versionId: 'v1', content: { name: 'Pantoufle dort-il ?', components: [] } },
  draft: { name: 'Pantoufle dort-il ?', components: [] },
};
const CREATED = {
  ...NOTHING,
  id: 'created',
  author: { memberId: 'me', pseudo: 'Pantoufle' },
  draft: { name: 'Lève-tôt', components: [] },
};

interface Visit {
  readonly boards?: readonly unknown[];
  readonly phase?: Competition['phase'];
  readonly listStatus?: number;
  readonly creation?: readonly [status: number, body: unknown];
  readonly successesStatus?: number;
  readonly now?: string;
  readonly goalPoints?: number | null;
  readonly isAdmin?: boolean;
  readonly decision?: Exchange;
  readonly proposal?: Exchange;
  readonly deletion?: Exchange;
}

interface Exchange {
  readonly status: number;
  readonly body?: unknown;
  readonly boardsAfter?: readonly unknown[];
}

const MOUSTACHE = { memberId: 'm2', pseudo: 'Moustache' };
const TASKS = [
  {
    id: 'garage',
    title: 'Trier le garage',
    detail: null,
    limit: 'daily',
    proposedBy: MOUSTACHE,
    submittedAt: '2026-12-20T11:00:00.000Z',
    status: { kind: 'adopted', points: 40 },
    votes: [],
  },
];
const SUCCESSES = [
  {
    id: 's1',
    task: { id: 'garage', title: 'Trier le garage' },
    declaredBy: { ...MOUSTACHE, photoVersion: null },
    declaredAt: '2027-01-05T08:20:00.000Z',
    points: 40,
    proof: 'none',
    isProofAdminsOnly: false,
    isRefused: false,
  },
];
const MEMBERS = [{ id: 'm2', pseudo: 'Moustache', goalPoints: 60 }];
const ONLY_NOBODY = [{ dimension: 'member', values: ['gone'] }] as const;
const CHARTS = {
  ...NOTHING,
  id: 'charts',
  author: MOUSTACHE,
  published: {
    name: 'Les courbes',
    components: [
      buildShares({ by: 'task' }),
      buildBars({ x: 'member' }),
      buildBars({ x: 'weekday', color: 'limit' }),
      buildLine(),
      buildShares({ filters: ONLY_NOBODY }),
      buildLine({ filters: ONLY_NOBODY }),
      buildBars({ y: 'goal-share', x: 'member' }),
    ].map((component, index) => ({ ...component, id: `chart-${index}` })),
  },
};
const CROSSED = {
  ...NOTHING,
  id: 'crossed',
  author: MOUSTACHE,
  published: {
    name: 'Les reliefs',
    components: [
      buildBubbles(),
      buildCrossing(),
      buildCrossing({ kind: 'bars-3d', x: 'weekday' }),
      buildBubbles({ filters: ONLY_NOBODY }),
      buildCrossing({ filters: ONLY_NOBODY }),
      buildBubbles({ y: 'goal-share' }),
      buildCrossing({ measure: 'goal-share' }),
    ].map((component, index) => ({ ...component, id: `crossed-${index}` })),
  },
};
const FULL = {
  ...NOTHING,
  id: 'full',
  author: MOUSTACHE,
  published: {
    name: 'Le point du matin',
    components: [
      buildText({ text: 'Qui bosse ?' }),
      buildNumber(),
      buildLight({ title: 'Objectifs', threshold: 50 }),
    ],
  },
  draft: { name: '', components: [buildLight({ threshold: 90 })] },
};

const MOVING = {
  ...NOTHING,
  id: 'moving',
  author: MOUSTACHE,
  published: {
    name: 'Le film du mois',
    components: [
      buildNumber({ id: 'figure', slider: { dimension: 'day', mode: 'until' } }),
      buildLine({ id: 'line', color: 'limit' }),
      buildShares({ id: 'shares', by: 'task' }),
      buildCrossing({ id: 'relief', kind: 'bars-3d', x: 'weekday' }),
      buildText({ id: 'text', text: 'Qui bosse ?' }),
    ],
  },
};
const SENT = { name: 'Qui dort ?', components: [buildNumber()] };
const PROPOSED = {
  ...NOTHING,
  id: 'proposed',
  author: MOUSTACHE,
  waiting: { versionId: 'v1', content: SENT },
};
const OWN_DRAFT = {
  ...NOTHING,
  id: 'own',
  author: { memberId: 'me', pseudo: 'Pantoufle' },
  draft: SENT,
};
const DECIDED = { status: 409, body: { error: 'board-version-decided' } };

const ON_5_JANUARY = '2027-01-05T11:00:00.000Z';

function readAloud(element: Element | null | undefined): string {
  const copy = document.createElement('div');
  copy.innerHTML = element?.outerHTML ?? '';
  for (const hidden of copy.querySelectorAll('[aria-hidden]')) hidden.remove();
  return copy.textContent;
}

function giveRoomToDraw() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(340);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(210);
}

async function enlarge(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Agrandir ${name}` }));
  return within(screen.getByRole('dialog'));
}

function visitBoards({
  boards = [PUBLISHED, WAITING],
  phase = 'before',
  listStatus = 200,
  creation = [201, { board: CREATED }],
  successesStatus = 200,
  now = BEFORE.now,
  goalPoints = 60,
  isAdmin = false,
  decision,
  proposal,
  deletion,
}: Visit = {}) {
  let listed = boards;
  const requests: { method: string; path: string; body: unknown }[] = [];
  const answers = [
    ['/api/successes', { successes: SUCCESSES }, successesStatus],
    ['/api/tasks', { tasks: TASKS }, 200],
  ] as const;
  const send = vi.fn<typeof fetch>((input, init) => {
    const address = input instanceof Request ? input.url : String(input);
    const method = init?.method ?? 'GET';
    if (method !== 'GET') {
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
      requests.push({ method, path: new URL(address, 'http://site').pathname, body });
    }
    if (method === 'PUT') return Promise.reject(new TypeError('Failed to fetch'));
    const exchange =
      (address.endsWith('/decision') ? decision : undefined) ??
      (address.endsWith('/versions') ? proposal : undefined) ??
      (method === 'DELETE' ? deletion : undefined);
    if (exchange !== undefined) {
      listed = exchange.boardsAfter ?? listed;
      const { status, body } = exchange;
      const isEmpty = body === undefined;
      return Promise.resolve(
        isEmpty ? new Response(null, { status }) : Response.json(body, { status }),
      );
    }
    if (method === 'POST') {
      return Promise.resolve(Response.json(creation[1], { status: creation[0] }));
    }
    if (address.endsWith('/api/boards')) {
      const members = MEMBERS.map((one) => ({ ...one, goalPoints }));
      return Promise.resolve(Response.json({ boards: listed, members }, { status: listStatus }));
    }
    const [, body, status] = answers.find(([path]) => address.endsWith(path))!;
    return Promise.resolve(Response.json(body, { status }));
  });
  vi.stubGlobal('fetch', send);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <BoardsPage member={{ ...MEMBER, isAdmin }} competition={{ ...BEFORE, phase, now }} />
    </QueryClientProvider>,
  );
  return {
    requests,
    readListAgain: async (boardsNow: NonNullable<Visit['boards']>) => {
      listed = boardsNow;
      await act(async () => {
        await client.invalidateQueries({ queryKey: ['boards'] });
        await new Promise((resolve) => setTimeout(resolve));
      });
    },
    listSentBodies: () =>
      send.mock.calls.flatMap(([, init]) => (init?.method === 'POST' ? [init.body] : [])),
  };
}

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  window.history.replaceState(null, '');
  replaceWith(openScreen('boards'));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-component-render
describe('BoardsPage', () => {
  it('lists the board that waits first, with its author and its state', async () => {
    visitBoards();
    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Créer',
      'Pantoufle dort-il ?PantoufleEn attente',
      'Le point du matinMoustachePublié',
    ]);
  });

  it('opens a board over the list, and the list again on the way back', async () => {
    visitBoards();
    await userEvent.click(await screen.findByRole('button', { name: /Le point du matin/u }));
    expect(window.location.search).toBe('?ecran=tableaux&tableau=published');
    expect(screen.getByRole('heading', { name: 'Le point du matin' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(await screen.findByRole('heading', { name: 'Tableaux' })).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux');
  });

  it('shows the list for the address of a board the reader may not see, and stops naming it', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'hidden' });
    visitBoards();
    expect(await screen.findByRole('button', { name: /Le point du matin/u })).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux');
  });

  it('creates a board once it has a name, then opens it', async () => {
    const { listSentBodies } = visitBoards();
    await userEvent.click(await screen.findByRole('button', { name: 'Créer' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Créer' }).at(-1)!);
    expect(screen.getByText('Il manque un nom')).toBeTruthy();
    expect(listSentBodies()).toEqual([]);

    await userEvent.type(screen.getByLabelText('Nom'), 'Lève-tôt');
    await userEvent.click(screen.getAllByRole('button', { name: 'Créer' }).at(-1)!);
    expect((await screen.findByLabelText<HTMLInputElement>('Nom')).value).toBe('Lève-tôt');
    expect(screen.getAllByRole('button', { name: 'Ajouter un composant' })).toHaveLength(8);
    expect(listSentBodies()).toEqual(['{"name":"Lève-tôt","components":[]}']);
    expect(window.location.search).toBe('?ecran=tableaux&tableau=created');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves no board behind when the sheet is closed', async () => {
    const { listSentBodies } = visitBoards();
    await userEvent.click(await screen.findByRole('button', { name: 'Créer' }));
    await userEvent.type(screen.getByLabelText('Nom'), 'Lève-tôt');
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(listSentBodies()).toEqual([]);
  });

  it('stays on the list when the creation of a closed sheet answers late', async () => {
    visitBoards();
    await userEvent.click(await screen.findByRole('button', { name: 'Créer' }));
    await userEvent.type(screen.getByLabelText('Nom'), 'Lève-tôt');
    vi.mocked(fetch).mockImplementationOnce(async () => {
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });
      return Response.json({ board: CREATED }, { status: 201 });
    });
    await userEvent.click(screen.getAllByRole('button', { name: 'Créer' }).at(-1)!);
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(await screen.findByRole('button', { name: /Lève-tôt/u })).toBeTruthy();
    expect(window.location.search).not.toContain('created');
  });

  it('keeps the name typed when the creation is refused', async () => {
    visitBoards({ creation: [409, { error: 'competition-over' }] });
    await userEvent.click(await screen.findByRole('button', { name: 'Créer' }));
    await userEvent.type(screen.getByLabelText('Nom'), 'Lève-tôt');
    await userEvent.click(screen.getAllByRole('button', { name: 'Créer' }).at(-1)!);
    expect((await screen.findByRole('alert')).textContent).toBe('Le mois est terminé.');
    expect(screen.getByLabelText<HTMLInputElement>('Nom').value).toBe('Lève-tôt');
  });

  it('invites to create the first board, and only to read once the month is over', async () => {
    visitBoards({ boards: [] });
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Créer' })).toBeTruthy();
    cleanup();

    visitBoards({ phase: 'over' });
    expect(await screen.findByRole('button', { name: /Le point du matin/u })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Créer' })).toBeNull();
    cleanup();

    visitBoards({ boards: [], phase: 'over' });
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Créer' })).toBeNull();
  });

  it('offers to try again when the boards cannot be read, even on the address of one', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'published' });
    visitBoards({ listStatus: 500 });
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
  });

  it('shows the texts, the numbers and the lights of a board', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'full' });
    visitBoards({ boards: [FULL] });
    const tiles = await screen.findAllByRole('listitem');
    expect(tiles.map((tile) => tile.textContent)).toEqual([
      'Qui bosse\u{A0}?',
      'Points du groupe40',
      'ObjectifsMi-\u{2060}chemin66\u{A0}% (≥\u{A0}50\u{A0}%)',
    ]);
  });

  it('draws the shares, the bars and the lines of a board, or says why it cannot', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(340);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(120);
    replaceWith({ ...openScreen('boards'), boardId: 'charts' });
    visitBoards({ boards: [CHARTS], now: '2027-01-05T11:00:00.000Z', goalPoints: null });
    const drawings = await screen.findAllByRole('img');
    expect(drawings.map((drawing) => drawing.getAttribute('aria-label'))).toEqual([
      'Points par tâche',
      'Points par daron',
      'Points par jour de la semaine et par limite',
      'Points par jour et par daron, cumul',
    ]);
    expect(screen.getAllByText('Aucune réussite')).toHaveLength(2);
    expect(screen.getAllByText('Sans objectif')).toHaveLength(1);
    expect(screen.getAllByText('100 %')).toHaveLength(1);
  });

  it('draws the bubbles, the heat maps and the 3D bars of a board, or says why it cannot', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(340);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(210);
    replaceWith({ ...openScreen('boards'), boardId: 'crossed' });
    visitBoards({ boards: [CROSSED], now: '2027-01-05T11:00:00.000Z', goalPoints: null });
    const drawings = await screen.findAllByRole('img');
    expect(drawings.map((drawing) => drawing.getAttribute('aria-label'))).toEqual([
      'Jours actifs et points par daron',
      'Réussites par heure et par daron',
      'Réussites par jour de la semaine et par daron',
    ]);
    const [bubbles, heat] = drawings;
    expect(bubbles?.textContent).toContain('Points, taille : réussites');
    expect(bubbles?.textContent).toContain('Moustache');
    expect(heat?.textContent).toContain('Moustache');
    expect(screen.getAllByText('Aucune réussite')).toHaveLength(2);
    expect(screen.getAllByText('Sans objectif')).toHaveLength(2);
  });

  it('turns the 3D bars from the keyboard and under a finger', async () => {
    HTMLElement.prototype.setPointerCapture = () => undefined;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(340);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(210);
    replaceWith({ ...openScreen('boards'), boardId: 'crossed' });
    visitBoards({ boards: [CROSSED], now: '2027-01-05T11:00:00.000Z' });
    const angle = await screen.findByRole<HTMLInputElement>('slider', { name: 'Angle de vue' });
    expect(angle.getAttribute('aria-valuetext')).toBe('35°');
    fireEvent.change(angle, { target: { value: '40' } });
    expect(angle.getAttribute('aria-valuetext')).toBe('40°');
    fireEvent.pointerDown(angle, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(angle, { clientX: 200, clientY: 100 });
    expect(angle.getAttribute('aria-valuetext')).toBe('340°');
  });

  it('moves the slider of a component, and opens it on its last position', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const slider = await screen.findByRole('slider', { name: 'Jour' });
    expect(slider.getAttribute('aria-valuetext')).toBe("Jusqu'au 5 janvier");
    const [tile] = screen.getAllByRole('listitem');
    expect(readAloud(tile)).toBe("Points du groupeJusqu'au 5 janvier40Jusqu'au 5 janvier");
    fireEvent.change(slider, { target: { value: '3' } });
    expect(readAloud(tile)).toBe("Points du groupeJusqu'au 4 janvier0Jusqu'au 4 janvier");
  });

  it('writes the position beside the title in a tile too low for the band of its slider', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const title = await screen.findByRole('heading', { name: 'Points du groupe' });
    const position = title.nextElementSibling;
    expect(readAloud(position)).toBe("Jusqu'au 5 janvier");
    expect(position?.className).toMatch(/(^| )hidden .*low-tile:grid/u);
    const band = screen.getByRole('slider', { name: 'Jour' }).closest('.bg-sunk');
    expect(band?.className).toContain('low-tile:hidden');
    const [, tileWithoutSlider] = screen.getAllByRole('listitem');
    expect(tileWithoutSlider?.querySelector('h2')?.nextElementSibling).toBeNull();
  });

  it('gives an enlarged slider the room of its longest position, read out once', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const sheet = await enlarge('Points du groupe');
    const name = sheet.getByText("Jusqu'au 5 janvier", { ignore: '[aria-hidden]' });
    expect(name.className).not.toContain('line-clamp');
    expect(sheet.getAllByText(/^Jusqu'au/u, { ignore: ':not([aria-hidden])' })).toHaveLength(5);
  });

  it('plays a slider from its start, until a finger takes it', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    await userEvent.click(await screen.findByRole('button', { name: 'Lecture' }));
    const slider = screen.getByRole('slider', { name: 'Jour' });
    expect(slider.getAttribute('aria-valuetext')).toMatch(/^Jusqu'au 1(er)? janvier$/u);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.pointerDown(slider);
    expect(screen.getByRole('button', { name: 'Lecture' })).toBeTruthy();
  });

  it('shows no slider that has nowhere to go', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    const slider = { dimension: 'hour', mode: 'until' } as const;
    const published = { name: 'Le film du mois', components: [buildNumber({ slider })] };
    visitBoards({ boards: [{ ...MOVING, published }] });
    expect(await screen.findByText('Points du groupe')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Lecture' })).toBeNull();
  });

  it('enlarges a component with its values, at the position its slider holds', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    fireEvent.change(await screen.findByRole('slider', { name: 'Jour' }), {
      target: { value: '3' },
    });
    const sheet = await enlarge('Points du groupe');
    expect(window.location.search).toBe('?ecran=tableaux&tableau=moving&composant=figure');
    expect(sheet.getByRole('slider').getAttribute('aria-valuetext')).toBe("Jusqu'au 4 janvier");
    expect(sheet.getAllByRole('columnheader').map((one) => one.textContent)).toEqual([
      'Jour',
      'Points',
    ]);
    expect(sheet.getAllByRole('row').at(-1)?.textContent).toBe('5 janvier40');

    await userEvent.click(sheet.getByRole('button', { name: 'Fermer' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(window.location.search).toBe('?ecran=tableaux&tableau=moving');
    expect(screen.getByRole('slider', { name: 'Jour' }).getAttribute('aria-valuetext')).toBe(
      "Jusqu'au 4 janvier",
    );
  });

  it('enlarges a text, which has no value', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const sheet = await enlarge('Qui bosse ?');
    expect(sheet.getByRole('heading', { name: 'Texte' })).toBeTruthy();
    expect(sheet.queryByRole('table')).toBeNull();
  });

  it('fades the other lines once a name is touched, and opens its values', async () => {
    giveRoomToDraw();
    replaceWith({ ...openScreen('boards'), boardId: 'moving', componentId: 'line' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const sheet = within(await screen.findByRole('dialog'));
    const listFaded = () =>
      [...sheet.getByRole('img').querySelectorAll('g')].map((line) =>
        line.classList.contains('opacity-15'),
      );
    expect(listFaded()).not.toContain(true);
    const [touched] = sheet.getAllByRole('row').slice(1);
    await userEvent.click(within(touched!).getByRole('button'));
    expect(listFaded().filter((isFaded) => !isFaded)).toHaveLength(1);
    const opened = sheet.getByRole('button', { expanded: true });
    expect(document.activeElement).toBe(opened);
    expect(sheet.getAllByRole('row').at(-1)?.textContent).toBe('5 janvier40');
    await userEvent.click(opened);
    expect(listFaded()).not.toContain(true);

    fireEvent.click(sheet.getByRole('img'), { clientX: 170, clientY: 5000 });
    expect(sheet.queryByRole('button', { expanded: true })).toBeNull();
  });

  it('marks the share touched on the ring, and lets it go at a second touch', async () => {
    giveRoomToDraw();
    replaceWith({ ...openScreen('boards'), boardId: 'moving', componentId: 'shares' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const sheet = within(await screen.findByRole('dialog'));
    const slice = sheet.getByRole('img').querySelector('path')!;
    fireEvent.click(slice);
    expect(sheet.getByRole('button', { name: 'Trier le garage', pressed: true })).toBeTruthy();
    fireEvent.click(slice);
    expect(sheet.getByRole('button', { name: 'Trier le garage', pressed: false })).toBeTruthy();
  });

  it('enlarges the 3D bars at a tap, and never at the end of a drag', async () => {
    HTMLElement.prototype.setPointerCapture = () => undefined;
    giveRoomToDraw();
    replaceWith({ ...openScreen('boards'), boardId: 'moving' });
    visitBoards({ boards: [MOVING], now: ON_5_JANUARY });
    const drawing = await screen.findByRole('img', { name: /par jour de la semaine/u });
    fireEvent.pointerDown(drawing, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(drawing, { clientX: 200, clientY: 100 });
    fireEvent.pointerUp(drawing);
    fireEvent.click(drawing);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(drawing);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('switches between the published board and the version of its author', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'full' });
    visitBoards({ boards: [FULL] });
    await userEvent.click(await screen.findByRole('radio', { name: 'Ma version' }));
    expect(window.location.search).toBe('?ecran=tableaux&tableau=full&version=brouillon');
    expect(screen.getByLabelText<HTMLInputElement>('Nom').value).toBe('');
    expect(screen.getByText('Pas encore')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: 'Publié' }));
    expect(screen.getByRole('heading', { name: 'Le point du matin' })).toBeTruthy();
  });

  it('opens the editor of a component of the draft, and the board on the way back', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'full', boardVersion: 'brouillon' });
    visitBoards({ boards: [FULL] });
    await userEvent.click(await screen.findByRole('button', { name: /^Modifier/u }));
    expect(window.location.search).toContain('&composant=');
    expect(screen.getByRole('radio', { name: 'Données' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(await screen.findByRole('button', { name: /^Modifier/u })).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux&tableau=full&version=brouillon');
  });

  it('only shows the version of its author once the month is over', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'full', boardVersion: 'brouillon' });
    visitBoards({ boards: [FULL], phase: 'over' });
    expect(await screen.findByRole('heading', { name: 'Sans nom' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: /^Agrandir/u })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ajouter un composant' })).toBeNull();
  });

  it('shows no switch over one version', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'published' });
    visitBoards();
    expect(await screen.findByRole('heading', { name: 'Le point du matin' })).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('offers to try again when the successes cannot be read', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'full' });
    visitBoards({ boards: [FULL], successesStatus: 500 });
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('publishes what an admin accepts, and shows it published', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'proposed', boardVersion: 'attente' });
    const accepted = { ...PROPOSED, waiting: null, published: SENT };
    const { requests } = visitBoards({
      boards: [PROPOSED],
      isAdmin: true,
      decision: { status: 200, body: { board: accepted } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Accepter' })).toBeNull();
    });
    expect(screen.getByRole('heading', { name: 'Qui dort ?' })).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux&tableau=proposed');
    expect(requests).toEqual([
      { method: 'POST', path: '/api/board-versions/v1/decision', body: { isAccepted: true } },
    ]);
  });

  it('goes back to the list once the board an admin refused has nothing left to show', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'proposed' });
    const { requests } = visitBoards({
      boards: [PROPOSED],
      isAdmin: true,
      decision: { status: 200, body: { board: null } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    await waitFor(() => {
      expect(window.location.search).toBe('?ecran=tableaux');
    });
    expect(requests[0]?.body).toEqual({ isAccepted: false });
  });

  it('shows the copy that replaced the one an admin was deciding on', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'proposed' });
    const replaced = {
      ...PROPOSED,
      waiting: { versionId: 'v2', content: { ...SENT, name: 'Qui dort encore ?' } },
    };
    const { requests } = visitBoards({
      boards: [PROPOSED],
      isAdmin: true,
      decision: { ...DECIDED, boardsAfter: [replaced] },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
    expect(await screen.findByRole('heading', { name: 'Qui dort encore ?' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Cette proposition a changé entre-temps.');
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    expect(requests.at(-1)?.path).toBe('/api/board-versions/v2/decision');
  });

  it.each(['a link', 'the ranking'])(
    'says why the board an admin was deciding on is gone, opened from %s, until another one opens',
    async (origin) => {
      const place = { ...openScreen('boards'), boardId: 'proposed' };
      replaceWith(origin === 'a link' ? place : openScreen('standings'));
      if (origin === 'the ranking') openInPlace(place);
      visitBoards({
        boards: [PROPOSED, PUBLISHED],
        isAdmin: true,
        decision: { ...DECIDED, boardsAfter: [PUBLISHED] },
      });
      await userEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
      const row = await screen.findByRole('button', { name: /Le point du matin/u });
      expect(screen.getByRole('alert').textContent).toBe('Cette proposition a changé entre-temps.');
      expect(window.location.search).toBe('?ecran=tableaux');
      await userEvent.click(row);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('gives a member nothing to decide', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'proposed' });
    visitBoards({ boards: [PROPOSED] });
    expect(await screen.findByRole('heading', { name: 'Qui dort ?' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accepter' })).toBeNull();
  });

  it('proposes what is on screen, then shows the copy that waits', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'own' });
    const waiting = { versionId: 'v1', content: SENT };
    const { requests } = visitBoards({
      boards: [OWN_DRAFT],
      proposal: { status: 201, body: { board: { ...OWN_DRAFT, waiting } } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Proposer' }));
    expect(await screen.findByRole('radio', { name: 'En attente', checked: true })).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux&tableau=own&version=attente');
    expect(requests).toEqual([{ method: 'POST', path: '/api/boards/own/versions', body: SENT }]);
    await userEvent.click(screen.getByRole('radio', { name: 'Ma version' }));
    expect(screen.getByLabelText('Nom')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Proposer' })).toBeNull();
  });

  it('proposes again, and not only saves, once a proposal failed', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    const { requests } = visitBoards({
      boards: [OWN_DRAFT],
      proposal: { status: 500, body: { error: 'unexpected-failure' } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Proposer' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    await waitFor(() => {
      expect(requests.map(({ path }) => path)).toEqual([
        '/api/boards/own/versions',
        '/api/boards/own/versions',
      ]);
    });
  });

  it('says on Proposer that a board has no component, and proposes nothing', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    const { requests } = visitBoards({
      boards: [{ ...OWN_DRAFT, draft: { ...SENT, components: [] } }],
    });
    const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Proposer' });
    await userEvent.click(button);
    await waitFor(() => {
      expect(button.validationMessage).toBe('Il manque un composant');
    });
    expect(requests).toEqual([]);
  });

  it('deletes a board once it is confirmed, and goes back to the list', async () => {
    openInPlace({ ...openScreen('boards'), boardId: 'own' });
    const { requests } = visitBoards({ boards: [OWN_DRAFT], deletion: { status: 204 } });
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce tableau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(requests).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce tableau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    await waitFor(() => {
      expect(window.location.search).toBe('?ecran=tableaux');
    });
    expect(requests).toEqual([{ method: 'DELETE', path: '/api/boards/own', body: null }]);
  });

  it('keeps a board an admin published in the meantime', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own', boardVersion: 'brouillon' });
    visitBoards({
      boards: [OWN_DRAFT],
      deletion: {
        status: 409,
        body: { error: 'board-published' },
        boardsAfter: [{ ...OWN_DRAFT, published: SENT }],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce tableau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Un tableau publié ne se supprime pas.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('button', { name: 'Supprimer ce tableau' })).toBeNull();
  });

  it.each(['brouillon', null])(
    'says that a board is published when that happens while the question is open, on version %s of the address',
    async (boardVersion) => {
      replaceWith({ ...openScreen('boards'), boardId: 'own', boardVersion });
      const published = [{ ...OWN_DRAFT, published: SENT }];
      const { readListAgain } = visitBoards({
        boards: [OWN_DRAFT],
        deletion: { status: 409, body: { error: 'board-published' }, boardsAfter: published },
      });
      await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce tableau' }));
      await readListAgain(published);
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Supprimer ce tableau' })).toBeNull();
      });
      await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
      expect((await screen.findByRole('alert')).textContent).toBe(
        'Un tableau publié ne se supprime pas.',
      );
    },
  );

  it('keeps the question on a component open when the draft is published meanwhile', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    const { readListAgain } = visitBoards({ boards: [OWN_DRAFT] });
    const [component] = await screen.findAllByRole('button', { name: /^Modifier/u });
    await userEvent.click(component!);
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce composant' }));
    await readListAgain([{ ...OWN_DRAFT, published: SENT }]);
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(await screen.findByLabelText('Nom')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Modifier/u })).toBeNull();
  });

  describe.each([null, 'attente'])(
    'a draft shown since its copy was refused, on version %s of the address',
    (boardVersion) => {
      const waiting = { versionId: 'v1', content: SENT };
      const visitRefused = async () => {
        replaceWith({ ...openScreen('boards'), boardId: 'own', boardVersion });
        const visit = visitBoards({
          boards: [{ ...OWN_DRAFT, waiting }],
          proposal: { status: 201, body: { board: { ...OWN_DRAFT, waiting } } },
        });
        await screen.findByRole('radio', { name: 'En attente', checked: true });
        await visit.readListAgain([{ ...OWN_DRAFT, isLastVersionRefused: true }]);
        return visit;
      };

      it.each([
        ['proposed again', { waiting }],
        ['published', { published: SENT }],
      ])(
        'keeps its question open when the board is %s from another device',
        async (_change, change) => {
          const { readListAgain } = await visitRefused();
          await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce tableau' }));
          await readListAgain([{ ...OWN_DRAFT, ...change }]);
          expect(screen.getByRole('heading', { name: 'Supprimer ce tableau ?' })).toBeTruthy();
        },
      );

      it('goes to the copy that waits once its author picks it', async () => {
        const { readListAgain } = await visitRefused();
        await readListAgain([{ ...OWN_DRAFT, waiting }]);
        await userEvent.click(screen.getByRole('radio', { name: 'En attente' }));
        expect(screen.getByRole<HTMLInputElement>('radio', { name: 'En attente' }).checked).toBe(
          true,
        );
      });
    },
  );

  it('shows a board published once an admin accepts it, though it opened on its draft', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    const waiting = { versionId: 'v1', content: SENT };
    visitBoards({
      boards: [OWN_DRAFT],
      isAdmin: true,
      proposal: { status: 201, body: { board: { ...OWN_DRAFT, waiting } } },
      decision: { status: 200, body: { board: { ...OWN_DRAFT, published: SENT } } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Proposer' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
    expect(await screen.findByRole('radio', { name: 'Publié', checked: true })).toBeTruthy();
  });

  it('sends the name still being typed before the deletion', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    const { requests } = visitBoards({ boards: [OWN_DRAFT], deletion: { status: 204 } });
    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Il dort' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer ce tableau' }));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    expect(requests.map(({ method }) => method)).toEqual(['PUT', 'DELETE']);
  });

  it('closes a board already deleted from another device, as after a deletion', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    visitBoards({
      boards: [OWN_DRAFT],
      deletion: { status: 404, body: { error: 'board-not-found' } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce tableau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux');
  });

  it('leaves the address of a board the list no longer holds once it is read again', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'own' });
    const { readListAgain } = visitBoards({ boards: [OWN_DRAFT] });
    await screen.findByRole('button', { name: 'Supprimer ce tableau' });
    await readListAgain([]);
    expect(await screen.findByText('Aucun tableau')).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux');
  });
});
