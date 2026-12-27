// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import french from '../../i18n/fr.json';
import { i18next } from '../../i18n/i18n';
import { ApiError } from '../../lib/api-error';
import type { AdminRegistrationRowDto, RaceEditionDto } from '../../lib/race.types';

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

const HOLDING_ROW: AdminRegistrationRowDto = {
  ...ROW,
  requestId: 'request-2',
  status: 'holding',
  paymentStatus: 'unpaid',
  displayName: 'Bob Roux',
  usesPassword: false,
};

const action = vi.hoisted((): { failure: unknown } => ({ failure: null }));

vi.mock('../../lib/queries/registration.queries', () => ({
  useAdminRegistrations: () => ({ data: { registrations: [ROW, HOLDING_ROW] }, isSuccess: true }),
  useAdminRegistrationAction: () => ({
    mutate: (_variables: unknown, { onError }: { onError: (error: unknown) => void }) => {
      onError(action.failure);
    },
    isPending: false,
  }),
}));

const { RegistrationsPanel } = await import('./RegistrationsPanel');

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
  });

  it('asks for the new password in a sheet, so the rows of the list keep their height', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RegistrationsPanel edition={EDITION} locale="fr" />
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

  it.each([
    ['a lost session', new ApiError(401, null), french.common['session-lost']],
    ['a lost network', new TypeError('Failed to fetch'), french.common['no-connection']],
    [
      'an edition that is gone',
      new ApiError(404, { error: 'edition-not-found' }),
      french.admin.setup['edition-gone'],
    ],
  ])('says %s in words when a payment fails', async (_name, failure, message) => {
    action.failure = failure;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RegistrationsPanel edition={EDITION} locale="fr" />
      </QueryClientProvider>,
    );
    await userEvent.click(
      screen.getByRole('button', { name: french.admin.registrations.action.paid }),
    );
    expect(await screen.findByText(message)).toBeDefined();
  });

  it('says that the edition is gone when a withdrawal is refused', async () => {
    action.failure = new ApiError(404, { error: 'edition-not-found' });
    vi.stubGlobal('confirm', () => true);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RegistrationsPanel edition={EDITION} locale="fr" />
      </QueryClientProvider>,
    );
    const [, holdingRow] = screen.getAllByRole('listitem');
    if (holdingRow === undefined) throw new Error('the list shows no second entry');
    await userEvent.click(
      within(holdingRow).getByRole('button', {
        name: french.admin.registrations.action.withdrawn,
      }),
    );
    expect(await screen.findByText("Cette édition n'existe plus.")).toBeDefined();
  });
});
