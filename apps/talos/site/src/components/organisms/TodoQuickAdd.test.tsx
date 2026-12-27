// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  holdAnswer,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { dismissToast } from '../../lib/toast.hook';
import { ToastViewport } from './ToastViewport';
import { TodoQuickAdd } from './TodoQuickAdd';

const FIELD = 'Nouvelle tâche';
const DUE_FIELD = /Échéance$/u;

function readField(label: string | RegExp): string {
  return screen.getByLabelText<HTMLInputElement>(label).value;
}

function type(label: string | RegExp, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

// @FollowsBlueprint test-component-render
describe('the quick form of the todos, when the network refuses the task', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(dismissToast);
    cleanup();
    fetchStub?.restore();
  });

  async function submitRefusedTask(typeSince: () => void): Promise<void> {
    const connection = holdAnswer<Response>();
    fetchStub = stubFetch(async () => await connection.promise);
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <TodoQuickAdd list="main" placeholder={FIELD} />
        <ToastViewport />
      </QueryClientProvider>,
    );
    type(FIELD, 'Appeler le notaire');
    type(DUE_FIELD, '2026-12-30');
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await flushUntil(() => readField(FIELD) === '');
    typeSince();
    connection.reject(new TypeError('Failed to fetch'));
    await flushUntil(() => screen.queryByRole('alert') !== null);
    expect(screen.getByRole('alert').textContent).toContain('Échec de l’enregistrement');
  }

  it('gives the task and its due date back', async () => {
    await submitRefusedTask(() => undefined);
    expect([readField(FIELD), readField(DUE_FIELD)]).toEqual(['Appeler le notaire', '2026-12-30']);
  });

  it('keeps what was typed since', async () => {
    await submitRefusedTask(() => {
      type(FIELD, 'Autre chose');
    });
    expect([readField(FIELD), readField(DUE_FIELD)]).toEqual(['Autre chose', '']);
  });

  it('keeps a due date picked since', async () => {
    await submitRefusedTask(() => {
      type(DUE_FIELD, '2027-01-04');
    });
    expect([readField(FIELD), readField(DUE_FIELD)]).toEqual(['', '2027-01-04']);
  });
});
