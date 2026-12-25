// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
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
import type { ListedTopic } from '../../lib/queries/topics.queries';
import { dismissToast } from '../../lib/toast.hook';
import { ActionSheet } from './ActionSheet';
import { ToastViewport } from './ToastViewport';
import { TodoTopics } from './TodoTopics';

const COMMITMENT_PATH = 'engagements/2026-10-07-devis-signe';
const AWAITED_ACTION = 'Renvoyer le devis signé';
const AWAITED_COMMITMENT = {
  path: COMMITMENT_PATH,
  title: 'Devis signé par Alice',
  direction: 'awaited',
  counterpartName: 'Alice Martin',
  action: AWAITED_ACTION,
};
const TODAY = '2026-12-08';

function serveAwaitedCommitment(): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/commitments') return jsonResponse({ items: [AWAITED_COMMITMENT] });
    if (path === `/api/commitments/${COMMITMENT_PATH}` && request.method === 'DELETE') {
      return jsonResponse({ ok: true });
    }
    return await Promise.resolve(jsonResponse({ error: 'Introuvable.' }, 404));
  });
}

function renderTopics(topics: readonly ListedTopic[] = []): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter>
        <TodoTopics todos={[]} topics={topics} isSorted today={TODAY} />
        <ActionSheet />
        <ToastViewport />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function pressSheetButton(name: string): void {
  act(() => {
    screen.getByRole('button', { name }).click();
  });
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

// @FollowsBlueprint test-component-render
describe('the todos grouped by topic', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      closeActionSheet();
      dismissToast();
    });
    cleanup();
    fetchStub?.restore();
  });

  it('wraps a long topic title instead of pushing the list sideways', async () => {
    fetchStub = serveAwaitedCommitment();
    const title = 'Atelier Acme avec Alexandre-Emmanuel de Montgolfier';
    renderTopics([
      { page: 'p/a', title, weather: null, reason: 'Attend un retour', commitmentPaths: [] },
    ]);
    const drawn = await screen.findByText(title);
    expect(drawn.className).toContain('wrap-anywhere');
    expect(drawn.className).not.toContain('shrink-0');
    expect(drawn.parentElement?.className).toContain('flex-wrap');
    expect(drawn.parentElement?.className).toContain('min-w-0');
  });

  it('deletes an awaited commitment from its long press sheet after a second sheet confirms it', async () => {
    fetchStub = serveAwaitedCommitment();
    renderTopics();
    const row = await screen.findByText(AWAITED_ACTION);
    fireEvent.pointerDown(row, { button: 0, clientX: 10, clientY: 10 });
    await flushUntil(() => screen.queryByRole('dialog') !== null);
    fireEvent.pointerUp(row);
    fireEvent.click(row);
    pressSheetButton('Supprimer');
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(
      'Supprimer cet engagement ?',
    );
    pressSheetButton('Supprimer');
    await flushUntil(() => screen.queryByText('Engagement supprimé') !== null);
    expect(screen.queryByText(AWAITED_ACTION)).toBeNull();
    const deletions = fetchStub.calls.filter((request) => request.method === 'DELETE');
    expect(deletions.map((request) => new URL(request.url).pathname)).toEqual([
      `/api/commitments/${COMMITMENT_PATH}`,
    ]);
  });
});
