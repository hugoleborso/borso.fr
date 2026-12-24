import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { accountKeys } from '../../lib/queries/account.queries';
import { EntranceForm } from './EntranceForm';

const MEMBER = {
  id: 'm1',
  pseudo: 'Papa Perceuse',
  goalPoints: null,
  isAdmin: false,
  photoVersion: null,
};
const COMPETITION = {
  phase: 'before',
  now: '2026-12-23T10:00:00.000Z',
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
};

function renderEntrance(status: number, body: unknown) {
  const send = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(body, { status })));
  vi.stubGlobal('fetch', send);
  const queryClient = new QueryClient();
  const onSignedUp = vi.fn();
  queryClient.setQueryData(accountKeys.me(), { member: null, competition: COMPETITION });
  render(
    <QueryClientProvider client={queryClient}>
      <EntranceForm onSignedUp={onSignedUp} />
    </QueryClientProvider>,
  );
  return { send, queryClient, onSignedUp };
}

function readRequest(send: ReturnType<typeof renderEntrance>['send']) {
  const [address, init] = send.mock.calls[0]!;
  const body = init?.body;
  if (typeof body !== 'string') throw new TypeError('The request carries no JSON body');
  return { address, body: JSON.parse(body) as unknown };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('EntranceForm', () => {
  it('creates an account with a pseudo and a password alone, and signs the new member in with no second read', async () => {
    const { send, queryClient, onSignedUp } = renderEntrance(201, { member: MEMBER });
    await userEvent.type(screen.getByLabelText('Pseudo'), 'Papa Perceuse');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'marteau-42');
    await userEvent.click(screen.getByRole('button', { name: 'Rejoindre le défi' }));

    await vi.waitFor(() => {
      expect(queryClient.getQueryData(accountKeys.me())).toEqual({
        member: MEMBER,
        competition: COMPETITION,
      });
    });
    expect(send).toHaveBeenCalledOnce();
    expect(onSignedUp).toHaveBeenCalledOnce();
    expect(readRequest(send)).toEqual({
      address: '/api/accounts/sign-up',
      body: { pseudo: 'Papa Perceuse', password: 'marteau-42' },
    });
  });

  it('shows each rule and moves to the first refused field, sending nothing', async () => {
    const { send } = renderEntrance(201, { member: MEMBER });
    await userEvent.type(screen.getByLabelText('Pseudo'), 'Papa Perceuse');
    await userEvent.click(screen.getByRole('button', { name: 'Rejoindre le défi' }));

    expect(screen.getByText('Il faut de 8 à 128 caractères')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Mot de passe'));
    expect(send).not.toHaveBeenCalled();
  });

  it('names the lengths a pseudo may have when it refuses one', async () => {
    renderEntrance(201, { member: MEMBER });
    await userEvent.type(screen.getByLabelText('Pseudo'), 'P');
    await userEvent.click(screen.getByRole('button', { name: 'Rejoindre le défi' }));

    expect(screen.getByText('De 2 à 16 lettres, chiffres, espaces, points ou tirets')).toBeTruthy();
  });

  it('signs in, and keeps what was typed when the API refuses', async () => {
    const { send } = renderEntrance(401, { error: 'sign-in-refused' });
    await userEvent.type(screen.getByLabelText('Pseudo'), 'Papa Perceuse');
    await userEvent.click(screen.getByText('Se connecter'));
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'faux');
    await userEvent.click(screen.getByRole('button', { name: 'Entrer' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Pseudo ou mot de passe incorrect.',
    );
    expect(screen.getByLabelText<HTMLInputElement>('Pseudo').value).toBe('Papa Perceuse');
    expect(readRequest(send)).toEqual({
      address: '/api/accounts/sign-in',
      body: { pseudo: 'Papa Perceuse', password: 'faux' },
    });
  });

  it.each([
    { mode: 'Créer mon compte', button: 'Rejoindre le défi' },
    { mode: 'Se connecter', button: 'Entrer' },
  ])('hides the last refusal while a field is refused: $mode', async ({ mode, button }) => {
    renderEntrance(401, { error: 'sign-in-refused' });
    await userEvent.click(screen.getByText(mode));
    await userEvent.type(screen.getByLabelText('Pseudo'), 'Papa Perceuse');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'marteau-42');
    await userEvent.click(screen.getByRole('button', { name: button }));
    await screen.findByText('Pseudo ou mot de passe incorrect.');
    await userEvent.clear(screen.getByLabelText('Mot de passe'));

    expect(screen.queryByText('Pseudo ou mot de passe incorrect.')).toBeNull();
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'marteau-43');
    expect(screen.queryByText('Pseudo ou mot de passe incorrect.')).toBeNull();
  });

  it('shows the password on demand', async () => {
    renderEntrance(201, { member: MEMBER });
    const password = screen.getByLabelText<HTMLInputElement>('Mot de passe');
    expect(password.type).toBe('password');
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
    expect(password.type).toBe('text');
  });
});
