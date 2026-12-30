// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n';
import type { AdminRegistrationRowDto, RaceEditionDto } from '../../lib/race.types';
import { RefusalText } from './RefusalText';
import type { AdminErrorMessage } from './admin-errors.core';

const EDITION: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Last Loop Lépin 2027',
  startsAt: '2027-06-13T04:00:00.000Z',
  endsAt: '2027-06-13T20:00:00.000Z',
  sunriseAt: '2027-06-13T03:45:00.000Z',
  sunsetAt: '2027-06-13T19:45:00.000Z',
  intervalMinutes: 60,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

const ROW: AdminRegistrationRowDto = {
  requestId: 'request-1',
  kind: 'solo',
  status: 'confirmed',
  rank: 1,
  requestedAt: '2027-05-01T10:00:00.000Z',
  deadline: null,
  displayName: 'Alice Martin',
  email: 'alice@example.test',
  usesPassword: true,
  teamName: null,
  teamCompleteness: null,
  paymentReference: '3L-7K2Q',
  paymentStatus: 'paid',
  transferDeclaredAt: null,
  paidAt: null,
  refundedAt: null,
  hasSignedWaiver: true,
  bibLabel: '1',
};

const BOB: AdminRegistrationRowDto = {
  ...ROW,
  requestId: 'request-2',
  displayName: 'Bob Petit',
  email: 'bob@example.test',
};

const listRows = vi.fn((): readonly AdminRegistrationRowDto[] => [ROW]);
const runAction = vi.fn();

vi.mock('../../lib/queries/registration.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAdminRegistrations: () => ({ data: { registrations: listRows() }, isSuccess: true }),
  useAdminRegistrationAction: () => ({ mutateAsync: runAction, isPending: false }),
}));

const { RegistrationsPanel } = await import('./RegistrationsPanel');

function OrganiserPage() {
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  return (
    <QueryClientProvider client={new QueryClient()}>
      <RefusalText failure={failure} />
      <RegistrationsPanel
        edition={EDITION}
        locale="fr"
        failure={failure}
        onFailureChange={setFailure}
      />
    </QueryClientProvider>
  );
}

// @FollowsBlueprint test-component-render
describe('RegistrationsPanel', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    listRows.mockReset();
  });

  it('asks for the new password in a sheet, so the rows of the list keep their height', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RegistrationsPanel
          edition={EDITION}
          locale="fr"
          failure={null}
          onFailureChange={vi.fn()}
        />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau mot de passe' }));
    const sheet = screen.getByRole('dialog', { name: 'Nouveau mot de passe' });
    expect(within(sheet).getByLabelText('Mot de passe provisoire')).toBeDefined();
    expect(within(sheet).getByText('Alice Martin')).toBeDefined();
    expect(screen.getByRole('list').querySelector('input')).toBeNull();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says that a refund was not marked, until the next try', async () => {
    vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    runAction.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<OrganiserPage />);
    const refund = screen.getByRole('button', { name: 'Marquer remboursé' });
    await userEvent.click(refund);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Alice Martin · Pas de connexion. Réessaie.',
    );
    runAction.mockResolvedValueOnce(undefined);
    await userEvent.click(refund);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(runAction).toHaveBeenCalledTimes(2);
  });

  it('says inside the sheet that a new password was not set', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(<OrganiserPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau mot de passe' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Nouveau mot de passe' }));
    await userEvent.type(sheet.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(sheet.getByRole('button', { name: 'Définir' }));
    expect((await sheet.findByRole('alert')).textContent).toBe(
      'Réinitialisation impossible. Réessaie.',
    );
    await userEvent.click(sheet.getByRole('button', { name: 'Fermer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau mot de passe' }));
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/^Alice Martin · /u);
  });

  it('keeps the refused password of a runner out of the sheet of another', async () => {
    listRows.mockReturnValue([ROW, BOB]);
    const refusals: (() => void)[] = [];
    vi.stubGlobal(
      'fetch',
      async () =>
        new Promise<Response>((_resolve, reject) => {
          refusals.push(() => {
            reject(new TypeError('Failed to fetch'));
          });
        }),
    );
    render(<OrganiserPage />);
    const [openAlice, openBob] = screen.getAllByRole('button', { name: 'Nouveau mot de passe' });
    await userEvent.click(openAlice!);
    const sheet = within(screen.getByRole('dialog'));
    await userEvent.type(sheet.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(sheet.getByRole('button', { name: 'Définir' }));
    await userEvent.click(sheet.getByRole('button', { name: 'Fermer' }));
    await userEvent.click(openBob!);
    refusals.pop()?.();
    await waitFor(() => {
      expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
    });
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull();
  });

  it('names both runners when a refund, then a new password, are refused', async () => {
    listRows.mockReturnValue([ROW, BOB]);
    vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    const refusals: (() => void)[] = [];
    const refuseLater = async () =>
      new Promise<never>((_resolve, reject) => {
        refusals.push(() => {
          reject(new TypeError('Failed to fetch'));
        });
      });
    vi.stubGlobal('fetch', refuseLater);
    runAction.mockImplementationOnce(refuseLater);
    render(<OrganiserPage />);
    const open = screen.getAllByRole('button', { name: 'Nouveau mot de passe' });
    await userEvent.click(screen.getAllByRole('button', { name: 'Marquer remboursé' })[1]!);
    await userEvent.click(open[0]!);
    const sheet = within(screen.getByRole('dialog'));
    await userEvent.type(sheet.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(sheet.getByRole('button', { name: 'Définir' }));
    refusals[0]?.();
    await screen.findByText(/^Bob Petit · /u);
    refusals[1]?.();
    expect((await sheet.findByRole('alert')).textContent).toBe(
      'Réinitialisation impossible. Réessaie.',
    );
    await userEvent.click(sheet.getByRole('button', { name: 'Fermer' }));
    expect(screen.getByRole('alert').textContent).toMatch(/^Bob Petit, Alice Martin · /u);
    await userEvent.click(open[0]!);
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull();
  });

  it('names the refund beside the address when a new password is refused in its own view', async () => {
    listRows.mockReturnValue([ROW, BOB]);
    vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    runAction.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<OrganiserPage />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Marquer remboursé' })[1]!);
    await screen.findByText(/^Bob Petit · /u);
    await userEvent.click(screen.getByText('Mot de passe'));
    const email = screen.getByLabelText('Adresse e-mail du compte');
    await userEvent.type(email, 'alice@example.test');
    expect(screen.getByRole('alert').textContent).toMatch(/^Bob Petit · /u);
    await userEvent.type(screen.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(screen.getByRole('button', { name: 'Définir' }));
    await screen.findByText(/^Bob Petit, alice@example\.test · /u);
    await userEvent.type(email, 'x');
    expect(screen.getByRole('alert').textContent).toMatch(/^Bob Petit · /u);
  });

  it('keeps a lost refund of a runner while a new password of the same runner is saved', async () => {
    vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    const reset = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    reset.mockResolvedValue(Response.json({}));
    vi.stubGlobal('fetch', reset);
    runAction.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<OrganiserPage />);
    await userEvent.click(screen.getByText('Mot de passe'));
    await userEvent.type(screen.getByLabelText('Adresse e-mail du compte'), ROW.email);
    await userEvent.type(screen.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(screen.getByRole('button', { name: 'Définir' }));
    await screen.findByText(new RegExp(`^${ROW.email} · `, 'u'));
    await userEvent.click(screen.getByText('Inscrits', { selector: 'button, label, label *' }));
    await userEvent.click(screen.getByRole('button', { name: 'Marquer remboursé' }));
    await screen.findByText(new RegExp(`^${ROW.email}, Alice Martin · `, 'u'));
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau mot de passe' }));
    const sheet = within(screen.getByRole('dialog'));
    await userEvent.type(sheet.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(sheet.getByRole('button', { name: 'Définir' }));
    await sheet.findByText(/défini pour/u);
    expect(screen.getByRole('alert').textContent).toBe(
      'Alice Martin · Pas de connexion. Réessaie.',
    );
  });

  it('keeps the lost write of an entry without an account while another such entry is written', async () => {
    const unclaimed = { ...ROW, displayName: '' };
    listRows.mockReturnValue([unclaimed, { ...unclaimed, requestId: 'second' }]);
    vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    runAction.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(undefined);
    render(<OrganiserPage />);
    const [first, second] = screen.getAllByRole('button', { name: 'Marquer remboursé' });
    await userEvent.click(first!);
    const alert = await screen.findByText(/^Sans compte · /u);
    await userEvent.click(second!);
    expect(alert.isConnected).toBe(true);
    await userEvent.click(first!);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the refusal of the open sheet when the one of another arrives after it', async () => {
    listRows.mockReturnValue([ROW, BOB]);
    const refusals: (() => void)[] = [];
    vi.stubGlobal(
      'fetch',
      async () =>
        new Promise<Response>((_resolve, reject) => {
          refusals.push(() => {
            reject(new TypeError('Failed to fetch'));
          });
        }),
    );
    render(<OrganiserPage />);
    const sendFrom = async (index: number) => {
      await userEvent.click(
        screen.getAllByRole('button', { name: 'Nouveau mot de passe' })[index]!,
      );
      const sheet = within(screen.getByRole('dialog'));
      await userEvent.type(sheet.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
      await userEvent.click(sheet.getByRole('button', { name: 'Définir' }));
      return sheet;
    };
    const alice = await sendFrom(0);
    await userEvent.click(alice.getByRole('button', { name: 'Fermer' }));
    const bob = await sendFrom(1);
    refusals[1]?.();
    await bob.findByRole('alert');
    refusals[0]?.();
    await screen.findByText(/^Bob Petit, Alice Martin · /u);
    expect(bob.getByRole('alert').textContent).toBe('Réinitialisation impossible. Réessaie.');
  });

  it('keeps the refused refund of a runner out of the sheet of another', async () => {
    listRows.mockReturnValue([ROW, BOB]);
    vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    vi.stubGlobal('fetch', async () => new Promise<Response>(() => undefined));
    const refusals: (() => void)[] = [];
    runAction.mockImplementationOnce(
      async () =>
        new Promise<void>((_resolve, reject) => {
          refusals.push(() => {
            reject(new TypeError('Failed to fetch'));
          });
        }),
    );
    render(<OrganiserPage />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Marquer remboursé' })[1]!);
    await userEvent.click(screen.getAllByRole('button', { name: 'Nouveau mot de passe' })[0]!);
    const sheet = within(screen.getByRole('dialog'));
    await userEvent.type(sheet.getByLabelText('Mot de passe provisoire'), 'boucle-de-juin-2027');
    await userEvent.click(sheet.getByRole('button', { name: 'Définir' }));
    refusals.pop()?.();
    await waitFor(() => {
      expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
    });
    expect(sheet.queryByRole('alert')).toBeNull();
  });
});
