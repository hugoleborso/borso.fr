import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { openScreen } from '../lib/navigation.core';
import { replaceWith } from '../lib/navigation.store';
import type { Competition } from '../lib/queries/account.queries';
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
}

function visitBoards({
  boards = [PUBLISHED, WAITING],
  phase = 'before',
  listStatus = 200,
  creation = [201, { board: CREATED }],
}: Visit = {}) {
  const send = vi.fn<typeof fetch>((_input, init) =>
    Promise.resolve(
      init?.method === 'POST'
        ? Response.json(creation[1], { status: creation[0] })
        : Response.json({ boards, members: [] }, { status: listStatus }),
    ),
  );
  vi.stubGlobal('fetch', send);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
      }
    >
      <BoardsPage member={MEMBER} competition={{ ...BEFORE, phase }} />
    </QueryClientProvider>,
  );
  return {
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
  replaceWith(openScreen('boards'));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('BoardsPage', () => {
  it('lists the board that waits first, with its author and its state', async () => {
    visitBoards();
    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Créer',
      'Pantoufle dort-il ?PantoufleEn attente',
      'Le point du matinMoustache',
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

  it('shows the list for the address of a board the reader may not see', async () => {
    replaceWith({ ...openScreen('boards'), boardId: 'hidden' });
    visitBoards();
    expect(await screen.findByRole('button', { name: /Le point du matin/u })).toBeTruthy();
    expect(window.location.search).toBe('?ecran=tableaux&tableau=hidden');
  });

  it('creates a board once it has a name, then opens it', async () => {
    const { listSentBodies } = visitBoards();
    await userEvent.click(await screen.findByRole('button', { name: 'Créer' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Créer' }).at(-1)!);
    expect(screen.getByText('Il manque un nom')).toBeTruthy();
    expect(listSentBodies()).toEqual([]);

    await userEvent.type(screen.getByLabelText('Nom'), 'Lève-tôt');
    await userEvent.click(screen.getAllByRole('button', { name: 'Créer' }).at(-1)!);
    expect(await screen.findByRole('heading', { name: 'Lève-tôt' })).toBeTruthy();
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
});
