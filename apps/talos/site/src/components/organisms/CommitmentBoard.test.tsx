// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { closeActionSheet } from '../../lib/action-sheet.hook';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { todayKeys } from '../../lib/queries/today.queries';
import { dismissToast } from '../../lib/toast.hook';
import { ActionSheet } from './ActionSheet';
import { CommitmentBoard } from './CommitmentBoard';
import { ToastViewport } from './ToastViewport';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

const COMMITMENT_PATH = 'engagements/2026-10-07-devis-acme';
const COMMITMENT = {
  path: COMMITMENT_PATH,
  title: 'Envoyer le devis à Acme',
  direction: 'owed',
  action: 'Envoyer le devis',
};
const HEADLINE = 'Envoyer le devis à Acme';
const OVERVIEW = { commitmentCounts: { owed: 1, awaited: 0 } };

function serveCommitments(deletionStatus = 200): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/commitments') return jsonResponse({ items: [COMMITMENT] });
    if (path === `/api/commitments/${COMMITMENT_PATH}` && request.method === 'DELETE') {
      return deletionStatus === 200
        ? jsonResponse({ ok: true })
        : jsonResponse({ error: 'Panne.' }, deletionStatus);
    }
    return await Promise.resolve(jsonResponse({ error: 'Introuvable.' }, 404));
  });
}

function renderBoard(queryClient: QueryClient): void {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CommitmentBoard />
        <ActionSheet />
        <ToastViewport />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function openSheetOn(text: string): Promise<void> {
  const row = await screen.findByText(text);
  fireEvent.pointerDown(row, { button: 0, clientX: 10, clientY: 10 });
  await flushUntil(() => screen.queryByRole('dialog') !== null);
  fireEvent.pointerUp(row);
  fireEvent.click(row);
}

function pressSheetButton(name: string): void {
  act(() => {
    screen.getByRole('button', { name }).click();
  });
}

function cancelSheet(): void {
  act(() => {
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  });
}

// @FollowsBlueprint test-component-render
describe('the commitments screen', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      closeActionSheet();
      dismissToast();
    });
    cleanup();
    fetchStub?.restore();
  });

  it('leads back to the day', async () => {
    fetchStub = stubFetch(async () => await Promise.resolve(jsonResponse({ items: [] })));
    renderBoard(createIsolatedQueryClient());
    await screen.findByText('Aucun engagement');
    expect(screen.getByRole('link', { name: 'Retour' }).getAttribute('href')).toBe('/');
  });

  it('deletes a commitment from its long press sheet after a second sheet confirms it', async () => {
    fetchStub = serveCommitments();
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(todayKeys.overview(), OVERVIEW);
    renderBoard(queryClient);
    await openSheetOn(HEADLINE);
    pressSheetButton('Supprimer');
    const confirmation = screen.getByRole('dialog');
    expect(confirmation.getAttribute('aria-label')).toBe('Supprimer cet engagement ?');
    expect(
      [...confirmation.querySelectorAll('li a, li button')].map((control) => control.textContent),
    ).toStrictEqual(['Supprimer']);
    pressSheetButton('Supprimer');
    await flushUntil(() => screen.queryByText('Engagement supprimé') !== null);
    expect(screen.queryByText(HEADLINE)).toBeNull();
    expect(screen.getByText('Aucun engagement')).not.toBeNull();
    const deletions = fetchStub.calls.filter((request) => request.method === 'DELETE');
    expect(deletions.map((request) => new URL(request.url).pathname)).toEqual([
      `/api/commitments/${COMMITMENT_PATH}`,
    ]);
    expect(queryClient.getQueryState(todayKeys.overview())?.isInvalidated).toBe(true);
  });

  it('deletes nothing when the confirmation sheet is closed', async () => {
    fetchStub = serveCommitments();
    renderBoard(createIsolatedQueryClient());
    await openSheetOn(HEADLINE);
    pressSheetButton('Supprimer');
    pressSheetButton('Fermer');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(HEADLINE)).not.toBeNull();
    expect(fetchStub.calls.some((request) => request.method === 'DELETE')).toBe(false);
  });

  it('brings the commitment back and says the error when the deletion fails', async () => {
    fetchStub = serveCommitments(500);
    renderBoard(createIsolatedQueryClient());
    await openSheetOn(HEADLINE);
    pressSheetButton('Supprimer');
    pressSheetButton('Supprimer');
    await flushUntil(() => screen.queryByText('Panne.') !== null);
    expect(screen.getByText(HEADLINE)).not.toBeNull();
  });

  it('keeps the commitment removed and says the error when the server no longer has it', async () => {
    fetchStub = serveCommitments(404);
    renderBoard(createIsolatedQueryClient());
    await openSheetOn(HEADLINE);
    pressSheetButton('Supprimer');
    pressSheetButton('Supprimer');
    await flushUntil(() => screen.queryByText('Panne.') !== null);
    expect(screen.queryByText(HEADLINE)).toBeNull();
  });

  it('closes each sheet when its dialog is cancelled, as Escape does, and deletes nothing', async () => {
    fetchStub = serveCommitments();
    renderBoard(createIsolatedQueryClient());
    await openSheetOn(HEADLINE);
    cancelSheet();
    expect(screen.queryByRole('dialog')).toBeNull();
    await openSheetOn(HEADLINE);
    pressSheetButton('Supprimer');
    cancelSheet();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fetchStub.calls.some((request) => request.method === 'DELETE')).toBe(false);
  });
});
