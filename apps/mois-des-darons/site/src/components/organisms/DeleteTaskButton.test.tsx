import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { stubModalDialogs } from '../../lib/modal-dialog.test-utils';
import { DeleteTaskButton } from './DeleteTaskButton';

beforeAll(stubModalDialogs);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('DeleteTaskButton', () => {
  it('says that the vote is closed when it ends while the question is open', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(Response.json({ error: 'vote-closed' }, { status: 409 })),
    );
    const queryClient = new QueryClient();
    const onDeleted = vi.fn();
    const renderButton = (canDelete: boolean) => (
      <QueryClientProvider client={queryClient}>
        <DeleteTaskButton taskId="voting" canDelete={canDelete} onDeleted={onDeleted} />
      </QueryClientProvider>
    );
    const { rerender } = render(renderButton(true));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer cette tâche' }));
    rerender(renderButton(false));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Le vote est clos.');
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
