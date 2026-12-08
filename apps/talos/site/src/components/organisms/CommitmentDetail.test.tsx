import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { dismissToast } from '../../lib/toast.hook';
import { CommitmentDetail } from './CommitmentDetail';
import { ToastViewport } from './ToastViewport';

const COMMITMENT_PATH = 'engagements/devis-acme';
const PAGE = {
  path: COMMITMENT_PATH,
  title: COMMITMENT_PATH,
  type: 'page',
  frontMatter: {},
  markdown: '# Le devis Acme',
  outgoingLinks: [],
  incomingLinks: [],
};

function serveCommitment(): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === `/api/pages/${COMMITMENT_PATH}`) return jsonResponse(PAGE);
    if (path === `/api/commitments/${COMMITMENT_PATH}` && request.method === 'DELETE') {
      return jsonResponse({ ok: true });
    }
    return await Promise.resolve(jsonResponse({ error: 'Introuvable.' }, 404));
  });
}

function renderDetail(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={['/liste', `/commitments/${COMMITMENT_PATH}`]} initialIndex={1}>
        <Routes>
          <Route path="/liste" element={<p>liste</p>} />
          <Route path="/commitments/*" element={<CommitmentDetail path={COMMITMENT_PATH} />} />
        </Routes>
        <ToastViewport />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function press(name: string): void {
  act(() => {
    screen.getByRole('button', { name }).click();
  });
}

// @FollowsBlueprint test-component-render
describe('the page of a commitment', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    cleanup();
    fetchStub?.restore();
  });

  it('asks before deleting, and cancelling deletes nothing', async () => {
    fetchStub = serveCommitment();
    renderDetail();
    await screen.findByText('Le devis Acme');
    press('Supprimer');
    expect(screen.getByText('Supprimer cet engagement ?')).not.toBeNull();
    press('Annuler');
    expect(screen.queryByText('Supprimer cet engagement ?')).toBeNull();
    expect(fetchStub.calls.some((request) => request.method === 'DELETE')).toBe(false);
  });

  it('deletes the commitment once confirmed, goes back and says so', async () => {
    fetchStub = serveCommitment();
    renderDetail();
    await screen.findByText('Le devis Acme');
    press('Supprimer');
    press('Supprimer');
    await flushUntil(() => screen.queryByText('Engagement supprimé') !== null);
    expect(screen.getByText('liste')).not.toBeNull();
    const deletions = fetchStub.calls.filter((request) => request.method === 'DELETE');
    expect(deletions.map((request) => new URL(request.url).pathname)).toEqual([
      `/api/commitments/${COMMITMENT_PATH}`,
    ]);
  });
});
