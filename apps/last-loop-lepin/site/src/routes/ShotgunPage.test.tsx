// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import english from '../i18n/en.json';
import french from '../i18n/fr.json';
import { i18next } from '../i18n/i18n';
import type {
  PublicRegistrationSettingsDto,
  RegistrationDto,
  RunnerProfileDto,
} from '../lib/race.types';
import { UNCLAIMED_REQUESTS_STORAGE_KEY } from '../lib/unclaimed-request.utils';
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

const CLICK = {
  requestId: 'click-1',
  editionSlug: SLUG,
  kind: 'solo',
  status: 'holding',
  rank: 3,
  waitlistPosition: null,
  claimDeadline: FAR_FUTURE,
  claimToken: 'token-1',
};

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

function isRoomGiven(): boolean {
  return document.querySelector("[data-refusal^='common.changed-meanwhile']") !== null;
}

function stubRefusedAlerts() {
  const refusedPermission = {
    permission: 'default',
    requestPermission: async () => Promise.resolve('default'),
  };
  vi.stubGlobal('PushManager', vi.fn());
  vi.stubGlobal('Notification', refusedPermission);
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {} });
}

// @FollowsBlueprint test-component-render
describe('ShotgunPage', () => {
  beforeEach(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    Reflect.deleteProperty(navigator, 'serviceWorker');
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

  it.each([
    { locale: 'en', texts: english },
    { locale: 'fr', texts: french },
  ] as const)(
    'shows in $locale the refusal of the last action alone, between a click to claim and the details',
    async ({ locale, texts }) => {
      await i18next.changeLanguage(locale);
      localStorage.setItem(UNCLAIMED_REQUESTS_STORAGE_KEY, JSON.stringify([CLICK]));
      vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
        if (pathname.endsWith('/lookup')) return Response.json({ unclaimedRequests: [CLICK] });
        if (pathname.endsWith('/claim')) {
          return Response.json({ error: 'claim-token-invalid' }, { status: 403 });
        }
        if (pathname !== '/api/me/profile') return Response.json(ANSWERS[pathname] ?? {});
        if (init?.method !== 'PUT') return Response.json({ profile: WITHOUT_LICENCE });
        return Response.json({ error: 'request-withdrawn' }, { status: 409 });
      });
      render(
        <QueryClientProvider client={new QueryClient()}>
          <ShotgunPage />
        </QueryClientProvider>,
      );
      const listAlerts = () => screen.queryAllByRole('alert').map((alert) => alert.textContent);
      const licence = await screen.findByLabelText(texts.profile['licence-or-pps']);
      await userEvent.type(licence, 'PPS-B');
      const claim = await screen.findByRole('button', { name: texts.shotgun.claim.submit });
      const save = screen.getByRole('button', { name: texts.shotgun.profile.save });
      for (const [button, refusal] of [
        [save, 'request-withdrawn'],
        [claim, 'claim-token-invalid'],
        [save, 'request-withdrawn'],
      ] as const) {
        await userEvent.click(button);
        await waitFor(() => {
          expect(listAlerts()).toEqual([texts.registration.error[refusal]]);
        });
      }
    },
  );

  it.each([
    {
      form: 'the details',
      registration: HOLDING,
      claimDeadline: FAR_FUTURE,
      button: english.shotgun.profile.save,
      nextAction: english.shotgun.claim.submit,
      nextRefusal: english.registration.error['claim-token-invalid'],
    },
    {
      form: 'the bib',
      registration: null,
      claimDeadline: SETTINGS.shotgunOpensAt,
      button: english.shotgun.submit,
      nextAction: english.push.bell['off-registration'],
      nextRefusal: english.push.failed,
    },
  ])(
    'takes the room of a detail changed meanwhile in $form from the list of the clicks, and from it alone',
    async ({ registration, claimDeadline, button, nextAction, nextRefusal }) => {
      stubRefusedAlerts();
      const click = { ...CLICK, claimDeadline };
      localStorage.setItem(UNCLAIMED_REQUESTS_STORAGE_KEY, JSON.stringify([click]));
      const refusals = [
        { error: 'request-withdrawn' },
        { error: 'change-conflict', fields: ['phone'] },
      ];
      vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
        if (pathname.endsWith('/lookup')) return Response.json({ unclaimedRequests: [click] });
        if (pathname.endsWith('/claim')) {
          return Response.json({ error: 'claim-token-invalid' }, { status: 403 });
        }
        if (init?.method === 'PUT') return Response.json(refusals.shift(), { status: 409 });
        if (pathname === '/api/me/profile') return Response.json({ profile: WITHOUT_LICENCE });
        if (pathname === '/api/me/registration') return Response.json({ registration });
        return Response.json(ANSWERS[pathname] ?? {});
      });
      render(
        <QueryClientProvider client={new QueryClient()}>
          <ShotgunPage />
        </QueryClientProvider>,
      );
      await userEvent.type(
        await screen.findByLabelText(english.profile['licence-or-pps']),
        'PPS-B',
      );
      for (const tab of screen.queryAllByRole('tab', { name: english.shotgun.tabs.bib })) {
        await userEvent.click(tab);
      }
      for (const box of screen.queryAllByRole('checkbox')) await userEvent.click(box);
      const list = await screen.findByRole('list', { name: english.shotgun.claim.list });
      const given = "in-[:has([data-refusal^='common.changed-meanwhile'])]:";
      expect(list.className).toContain(`${given}min-h-[48px]`);
      expect(list.className).toContain(`${given}shrink-[999]`);
      expect(list.parentElement?.className).toContain(`${given}contents`);
      const save = screen.getByRole('button', { name: button });
      await userEvent.click(save);
      await screen.findByText(english.registration.error['request-withdrawn']);
      expect(isRoomGiven()).toBe(false);
      await userEvent.click(save);
      const refusal = await screen.findByText(/^Changed meanwhile/);
      expect(refusal.previousElementSibling?.getAttribute('aria-hidden')).toBe('true');
      expect(isRoomGiven()).toBe(true);
      await userEvent.click(screen.getByRole('button', { name: nextAction }));
      await screen.findByText(nextRefusal);
      expect(isRoomGiven()).toBe(false);
    },
  );

  it('shows the latest failure alone between the alerts and the bib', async () => {
    stubRefusedAlerts();
    vi.stubGlobal('fetch', async (input: string | URL | Request) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
      if (pathname === '/api/auth/me') return Response.json({ account: null });
      if (pathname === '/api/shotgun-requests') {
        return Response.json({ error: 'shotgun-not-open', opensAt: null }, { status: 409 });
      }
      return Response.json(ANSWERS[pathname] ?? {});
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ShotgunPage />
      </QueryClientProvider>,
    );
    const take = await screen.findByRole('button', { name: english.shotgun.submit });
    const bell = screen.getByRole('button', { name: english.push.bell['off-registration'] });
    for (const [button, refusal] of [
      [bell, english.push.failed],
      [take, english.registration.error['shotgun-not-open']],
      [bell, english.push.failed],
    ] as const) {
      await userEvent.click(button);
      await waitFor(() => {
        expect(screen.queryAllByRole('alert').map((alert) => alert.textContent)).toEqual([refusal]);
      });
    }
  });
});
