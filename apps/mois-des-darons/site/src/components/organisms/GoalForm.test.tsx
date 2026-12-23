import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { GoalForm } from './GoalForm';

function renderGoal(status: number) {
  const send = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json({ member: { id: 'm1', goalPoints: 250 } }, { status })),
  );
  vi.stubGlobal('fetch', send);
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GoalForm goalPoints={null} isLockedAtOnce={false} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return { send, onSaved };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('GoalForm', () => {
  it('sends the number once it reads as a goal', async () => {
    const { send, onSaved } = renderGoal(200);
    await userEvent.type(screen.getByLabelText('Points'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Valider' }));
    expect(screen.getByLabelText('Points').getAttribute('aria-invalid')).toBe('true');
    expect(send).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText('Points'));
    await userEvent.type(screen.getByLabelText('Points'), '250');
    await userEvent.click(screen.getByRole('button', { name: 'Valider' }));
    await vi.waitFor(() => {
      expect(onSaved).toHaveBeenCalledOnce();
    });
    expect(send.mock.calls[0]?.[1]?.body).toBe('{"goalPoints":250}');
  });

  it('keeps the form open and says so when the goal is not saved', async () => {
    const { onSaved } = renderGoal(500);
    await userEvent.type(screen.getByLabelText('Points'), '250');
    await userEvent.click(screen.getByRole('button', { name: 'Valider' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
