// @vitest-environment jsdom
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { closeActionSheet } from '../../lib/action-sheet.hook';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { dismissToast } from '../../lib/toast.hook';
import { ActionSheet } from './ActionSheet';
import { FocusTopicSheet } from './FocusTopicSheet';
import { ToastViewport } from './ToastViewport';

const TOPIC_PAGE = 'second-brain/projets/revue-atlas';
const TOPIC_TITLE = 'Revue Atlas';
const TASK = 'Relire le budget';
const FAILURE = 'Échec de l’enregistrement';
const TODO = { id: 'tache-1', text: TASK, done: false, topic: TOPIC_PAGE };

async function refuseAtOnce(): Promise<Response> {
  return await Promise.reject(new TypeError('Failed to fetch'));
}

function serveReadsOnly(answerWrite: () => Promise<Response> = refuseAtOnce): FetchStub {
  return stubFetch(async (request) => {
    if (request.method !== 'GET') return await answerWrite();
    const path = new URL(request.url).pathname;
    if (path === '/api/todos') return jsonResponse({ items: [TODO] });
    if (path === '/api/work-todos') return jsonResponse({ items: [] });
    return await Promise.resolve(jsonResponse({ error: 'Introuvable.' }, 404));
  });
}

async function openEditForm(text: string): Promise<void> {
  const row = await screen.findByText(text);
  fireEvent.pointerDown(row, { button: 0, clientX: 10, clientY: 10 });
  await flushUntil(() => screen.queryByRole('dialog', { name: text }) !== null);
  fireEvent.pointerUp(row);
  fireEvent.click(row);
  fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
}

function getTextField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Texte' });
}

function typeAndSave(text: string): void {
  fireEvent.change(getTextField(), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
}

function getFocusSheet(): HTMLElement {
  return screen.getByRole('dialog', { name: TOPIC_TITLE });
}

function drawPage(queryClient: QueryClient, isSheetOpen: boolean, onClose: () => void) {
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        {isSheetOpen ? (
          <FocusTopicSheet
            matched={{
              item: { title: TOPIC_TITLE },
              isBeyondRecommended: false,
              topic: {
                page: TOPIC_PAGE,
                title: TOPIC_TITLE,
                weather: null,
                reason: null,
                commitmentPaths: [],
              },
            }}
            onClose={onClose}
          />
        ) : null}
        <ToastViewport />
        <ActionSheet />
      </MemoryRouter>
    </QueryClientProvider>
  );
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
describe('the sheet of a focus topic, when the network refuses the change of a task', () => {
  let fetchStub: FetchStub | null = null;
  const onClose = vi.fn();

  beforeEach(() => {
    fetchStub = serveReadsOnly();
  });

  afterEach(() => {
    act(() => {
      closeActionSheet();
      dismissToast();
    });
    cleanup();
    onClose.mockReset();
    fetchStub?.restore();
  });

  it('says inside the sheet that a ticked task was not saved, and closes the message without closing the sheet', async () => {
    render(drawPage(createIsolatedQueryClient(), true, onClose));
    fireEvent.click(await screen.findByRole('checkbox', { name: `Cocher « ${TASK} »` }));
    const alert = await within(getFocusSheet()).findByRole('alert');
    expect(alert.textContent).toContain(FAILURE);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    fireEvent.click(within(alert).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says inside the sheet that a task deleted from its menu was not', async () => {
    render(drawPage(createIsolatedQueryClient(), true, onClose));
    const row = await screen.findByText(TASK);
    fireEvent.pointerDown(row, { button: 0, clientX: 10, clientY: 10 });
    await flushUntil(() => screen.queryByRole('dialog', { name: TASK }) !== null);
    fireEvent.pointerUp(row);
    fireEvent.click(row);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    const alert = await within(getFocusSheet()).findByRole('alert');
    expect(alert.textContent).toContain(FAILURE);
    expect(await screen.findByText(TASK)).toBeTruthy();
  });

  it('makes the message take its own room above the sheet, so it covers no control', async () => {
    render(drawPage(createIsolatedQueryClient(), true, onClose));
    fireEvent.click(await screen.findByRole('checkbox', { name: `Cocher « ${TASK} »` }));
    const alert = await within(getFocusSheet()).findByRole('alert');
    const place = alert.closest('[aria-live]');
    expect(place?.classList.contains('order-first')).toBe(true);
    expect(place?.classList.contains('pinned')).toBe(false);
  });

  it('gives back the text and the date of a refused edit, to be sent again', async () => {
    render(drawPage(createIsolatedQueryClient(), true, onClose));
    await openEditForm(TASK);
    fireEvent.change(screen.getByLabelText('Échéance'), { target: { value: '2027-02-01' } });
    typeAndSave('Relire tout le budget');
    await within(getFocusSheet()).findByRole('alert');
    await flushUntil(() => screen.queryByRole('textbox') !== null);
    expect(getTextField().value).toBe('Relire tout le budget');
    expect(screen.getByLabelText<HTMLInputElement>('Échéance').value).toBe('2027-02-01');
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await openEditForm(TASK);
    expect(getTextField().value).toBe(TASK);
  });

  it('leaves alone what was typed in the task while the refusal was awaited', async () => {
    const refusals: (() => void)[] = [];
    fetchStub?.restore();
    fetchStub = serveReadsOnly(
      () =>
        new Promise((_resolve, reject) => {
          refusals.push(() => reject(new TypeError('Failed to fetch')));
        }),
    );
    render(drawPage(createIsolatedQueryClient(), true, onClose));
    await openEditForm(TASK);
    typeAndSave('Relire tout le budget');
    await flushUntil(() => refusals.length === 1);
    await openEditForm('Relire tout le budget');
    fireEvent.change(getTextField(), { target: { value: 'Relire les comptes' } });
    refusals[0]?.();
    await within(getFocusSheet()).findByRole('alert');
    expect(getTextField().value).toBe('Relire les comptes');
  });

  it('keeps the message on the page once the sheet is closed', async () => {
    const queryClient = createIsolatedQueryClient();
    const { rerender } = render(drawPage(queryClient, true, onClose));
    fireEvent.click(await screen.findByRole('checkbox', { name: `Cocher « ${TASK} »` }));
    await within(getFocusSheet()).findByRole('alert');
    rerender(drawPage(queryClient, false, onClose));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain(FAILURE);
  });
});
