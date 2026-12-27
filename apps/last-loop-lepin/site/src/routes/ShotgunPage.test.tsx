// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import english from '../i18n/en.json';
import { i18next } from '../i18n/i18n';
import type {
  PublicRegistrationSettingsDto,
  RegistrationDto,
  RunnerProfileDto,
} from '../lib/race.types';
import { ShotgunPage } from './ShotgunPage';

const SLUG = 'lepin-2027';

const SETTINGS: PublicRegistrationSettingsDto = {
  editionSlug: SLUG,
  shotgunOpensAt: '2020-01-17T11:00:00.000Z',
  soloSeats: 50,
  relaySeats: 0,
  soloSeatsLeft: 49,
  relaySeatsLeft: 0,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: null,
  requiresLicenceOrPps: true,
  stations: [],
};

const HOLDING: RegistrationDto = {
  requestId: 'request-1',
  editionSlug: SLUG,
  kind: 'solo',
  role: 'solo',
  status: 'holding',
  rank: 1,
  waitlistPosition: null,
  deadline: null,
  requestedAt: '2020-01-17T11:00:01.000Z',
  paymentStatus: 'unpaid',
  paymentMethod: 'transfer',
  paymentReference: '3L-7K2Q',
  transferDeclaredAt: null,
  paidAt: null,
  paymentInstructions: null,
  amountDueCents: 4_000,
  waiver: { currentVersion: '1', acceptedVersion: null, acceptedAt: null },
  team: null,
  bibLabel: null,
  runnerSlug: null,
  whatsappUrl: null,
};

const WITHOUT_LICENCE: RunnerProfileDto = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '0612345678',
  phone: null,
  licenceOrPpsNumber: null,
};

const FAR_FUTURE = '2099-05-15T04:00:00.000Z';

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/api/editions/current': {
    edition: { slug: SLUG, displayName: 'Last Loop', startsAt: FAR_FUTURE, endsAt: FAR_FUTURE },
  },
  [`/api/editions/${SLUG}/registration`]: { registration: SETTINGS },
  '/api/auth/me': {
    account: { id: 'a1', email: 'dora@example.test', displayName: 'Dora', isOrganiser: false },
  },
  '/api/me/registration': { registration: HOLDING },
  '/api/waiver/current': { waiver: { version: '1' } },
  '/api/shotgun-requests/lookup': { unclaimedRequests: [] },
};

function openPageWhoseLicenceAnotherDeviceFills(): void {
  let stored = WITHOUT_LICENCE;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
    if (pathname !== '/api/me/profile') return Response.json(ANSWERS[pathname] ?? {});
    if (init?.method !== 'PUT') return Response.json({ profile: stored });
    stored = { ...WITHOUT_LICENCE, licenceOrPpsNumber: 'PPS-A' };
    return Response.json(
      { error: 'change-conflict', fields: ['licenceOrPpsNumber'] },
      { status: 409 },
    );
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ShotgunPage />
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('ShotgunPage', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('keeps the refused profile and what was typed once another device completed it', async () => {
    openPageWhoseLicenceAnotherDeviceFills();
    const licence = await screen.findByLabelText(english.profile['licence-or-pps']);
    await userEvent.type(licence, 'PPS-B');
    await userEvent.click(screen.getByRole('button', { name: english.shotgun.profile.save }));
    await waitFor(() => {
      expect(
        screen.getByText(
          'Changed meanwhile (Licence or PPS number: PPS-A). Submit again to replace.',
        ),
      ).toBeDefined();
    });
    expect(screen.getByLabelText<HTMLInputElement>(english.profile['licence-or-pps']).value).toBe(
      'PPS-B',
    );
  });
});
