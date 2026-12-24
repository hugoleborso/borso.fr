// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { openTabAt } from '../../lib/router-history.test-utils';
import { dismissToast } from '../../lib/toast.hook';
import { CommitmentDetail } from './CommitmentDetail';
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

const COMMITMENT_PATH = 'engagements/devis-acme';
const PAGE = {
  path: COMMITMENT_PATH,
  title: 'Le devis Acme',
  type: 'page',
  frontMatter: {},
  markdown: '# Le devis Acme\n\nÀ envoyer lundi.',
  outgoingLinks: [],
  incomingLinks: [],
};

function serveCommitment(
  frontMatter: Record<string, string> = {},
  changes: Record<string, unknown> = {},
): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === `/api/pages/${COMMITMENT_PATH}`)
      return jsonResponse({ ...PAGE, frontMatter, ...changes });
    if (path === `/api/commitments/${COMMITMENT_PATH}` && request.method === 'DELETE') {
      return jsonResponse({ ok: true });
    }
    return await Promise.resolve(jsonResponse({ error: 'Introuvable.' }, 404));
  });
}

const COMMITMENT_HREF = `/commitments/${COMMITMENT_PATH}`;

function renderDetail(paths: readonly [string, ...string[]]): void {
  openTabAt(paths);
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <BrowserRouter>
        <Routes>
          <Route path="/liste" element={<p>liste</p>} />
          <Route path="/commitments" element={<p>engagements</p>} />
          <Route path="/commitments/*" element={<CommitmentDetail path={COMMITMENT_PATH} />} />
        </Routes>
        <ToastViewport />
      </BrowserRouter>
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
    vi.restoreAllMocks();
    fetchStub?.restore();
  });

  it('asks before deleting, and cancelling deletes nothing', async () => {
    fetchStub = serveCommitment();
    renderDetail(['/liste', COMMITMENT_HREF]);
    await screen.findByText('Le devis Acme');
    press('Supprimer');
    expect(screen.getByText('Supprimer cet engagement ?')).not.toBeNull();
    press('Annuler');
    expect(screen.queryByText('Supprimer cet engagement ?')).toBeNull();
    expect(fetchStub.calls.some((request) => request.method === 'DELETE')).toBe(false);
  });

  it('says its title once, beside the arrow, in place of its path', async () => {
    fetchStub = serveCommitment();
    renderDetail(['/liste', COMMITMENT_HREF]);
    await screen.findByRole('heading', { name: 'Le devis Acme' });
    expect(screen.getAllByText('Le devis Acme')).toHaveLength(1);
    expect(screen.queryByText(COMMITMENT_PATH)).toBeNull();
    expect(screen.getByText('À envoyer lundi.')).not.toBeNull();
  });

  it('names its sources by the title of their page, and draws no empty tab without a text', async () => {
    fetchStub = serveCommitment(
      { sources: '["sources/appel.md", "gmail/1a"]' },
      { markdown: '# Le devis Acme\n', pageTitles: { 'sources/appel': 'Appel avec Acme' } },
    );
    renderDetail(['/liste', COMMITMENT_HREF]);
    await screen.findByText('Appel avec Acme');
    expect(screen.queryByRole('button', { name: 'Engagement' })).toBeNull();
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Appel avec Acme',
      'gmail/1a',
    ]);
  });

  it('lists its sources in a second tab', async () => {
    fetchStub = serveCommitment({ sources: '["gmail 1a", "sources/appel.md"]' });
    renderDetail(['/liste', COMMITMENT_HREF]);
    await screen.findByText('Le devis Acme');
    expect(screen.queryByText('gmail 1a')).toBeNull();
    press('Sources');
    expect(screen.queryByText('À envoyer lundi.')).toBeNull();
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'gmail 1a',
      'sources/appel',
    ]);
  });

  it('opens a text longer than the screen in the viewer on a tap', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    fetchStub = serveCommitment();
    renderDetail(['/liste', COMMITMENT_HREF]);
    fireEvent.click(await screen.findByText('À envoyer lundi.'));
    expect(screen.getByRole('dialog', { name: 'Le devis Acme' }).textContent).toContain(
      'À envoyer lundi.',
    );
  });

  it('opens a title cut at two lines whole in the viewer when no text is under it', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(96);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(48);
    fetchStub = serveCommitment({}, { markdown: '# Le devis Acme\n' });
    renderDetail(['/liste', COMMITMENT_HREF]);
    fireEvent.click(await screen.findByRole('heading', { name: 'Le devis Acme' }));
    expect(screen.getByRole('dialog', { name: 'Le devis Acme' }).textContent).toBe('Le devis Acme');
  });

  it('deletes the commitment once confirmed, goes back and says so', async () => {
    fetchStub = serveCommitment();
    renderDetail(['/liste', COMMITMENT_HREF]);
    await screen.findByText('Le devis Acme');
    press('Supprimer');
    press('Supprimer');
    await flushUntil(() => screen.queryByText('Engagement supprimé') !== null);
    await flushUntil(() => screen.queryByText('liste') !== null);
    const deletions = fetchStub.calls.filter((request) => request.method === 'DELETE');
    expect(deletions.map((request) => new URL(request.url).pathname)).toEqual([
      `/api/commitments/${COMMITMENT_PATH}`,
    ]);
  });

  it('lands on the commitments list after deleting a commitment opened directly', async () => {
    fetchStub = serveCommitment();
    renderDetail([COMMITMENT_HREF]);
    const entriesBefore = window.history.length;
    await screen.findByText('Le devis Acme');
    press('Supprimer');
    press('Supprimer');
    await flushUntil(() => screen.queryByText('Engagement supprimé') !== null);
    expect(screen.getByText('engagements')).not.toBeNull();
    expect(window.location.pathname).toBe('/commitments');
    expect(window.history.length).toBe(entriesBefore);
  });

  it('goes back to where the owner came from with the back arrow', async () => {
    fetchStub = serveCommitment();
    renderDetail(['/liste', COMMITMENT_HREF]);
    await screen.findByText('Le devis Acme');
    press('Retour');
    await flushUntil(() => screen.queryByText('liste') !== null);
    expect(window.location.pathname).toBe('/liste');
  });

  it('lands on the commitments list with the back arrow when opened directly', async () => {
    fetchStub = serveCommitment();
    renderDetail([COMMITMENT_HREF]);
    await screen.findByText('Le devis Acme');
    press('Retour');
    expect(screen.getByText('engagements')).not.toBeNull();
    expect(window.location.pathname).toBe('/commitments');
  });
});
