// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import english from '../i18n/en.json';
import french from '../i18n/fr.json';
import { i18next } from '../i18n/i18n';
import type { RegistrationDto } from '../lib/race.types';
import { queryClient } from '../lib/query-client.setup';
import { PaymentPage } from './PaymentPage';

const SLUG = 'lepin-2027';
const FAR_FUTURE = '2099-05-15T04:00:00.000Z';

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

const IBAN = 'FR76 3000 6000 0112 3456 7890 189';
const TO_PAY: RegistrationDto = {
  ...HOLDING,
  deadline: FAR_FUTURE,
  paymentInstructions: {
    amountCents: 4_000,
    deadline: FAR_FUTURE,
    iban: IBAN,
    reference: '3L-7K2Q',
    weroHandle: null,
  },
};
const WAITING: RegistrationDto = { ...HOLDING, status: 'waitlisted', waitlistPosition: 1 };

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/api/editions/current': {
    edition: { slug: SLUG, displayName: 'Last Loop', startsAt: FAR_FUTURE, endsAt: FAR_FUTURE },
  },
  '/api/auth/me': {
    account: { id: 'a1', email: 'dora@example.test', displayName: 'Dora', isOrganiser: false },
  },
  '/api/me/registration': { registration: HOLDING },
  '/api/waiver/current': { waiver: { version: '1' } },
};

// @FollowsBlueprint test-component-render
describe('PaymentPage', () => {
  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.unstubAllGlobals();
  });

  it.each([
    ['en', english.payment.withdraw, 'This edition no longer exists.'],
    ['fr', french.payment.withdraw, "Cette édition n'existe plus."],
  ])(
    'says in %s that the edition is gone when the runner withdraws too late',
    async (locale, withdraw, message) => {
      await i18next.changeLanguage(locale);
      vi.stubGlobal('confirm', () => true);
      vi.stubGlobal('fetch', async (input: string | URL | Request) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
        if (pathname === '/api/me/registration/withdraw') {
          return Response.json({ error: 'edition-not-found', opensAt: null }, { status: 404 });
        }
        return Response.json(ANSWERS[pathname] ?? {});
      });
      render(
        <QueryClientProvider client={new QueryClient()}>
          <PaymentPage />
        </QueryClientProvider>,
      );
      await userEvent.click(await screen.findByRole('button', { name: withdraw }));
      expect(await screen.findByText(message)).toBeDefined();
    },
  );

  it.each([
    { locale: 'en', texts: english, act: 'declares a transfer', button: 'declare' },
    { locale: 'fr', texts: french, act: 'declares a transfer', button: 'declare' },
    { locale: 'en', texts: english, act: 'withdraws', button: 'withdraw' },
    { locale: 'fr', texts: french, act: 'withdraws', button: 'withdraw' },
  ] as const)(
    'shows in $locale a place waiting, with no payment to make, once the runner $act on a deleted edition',
    async ({ locale, texts, button }) => {
      await i18next.changeLanguage(locale);
      vi.stubGlobal('confirm', () => true);
      const refusals: string[] = [];
      vi.stubGlobal('fetch', async (input: string | URL | Request) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
        if (pathname.startsWith('/api/me/registration/')) {
          refusals.push(pathname);
          return Response.json({ error: 'edition-not-found', opensAt: null }, { status: 404 });
        }
        if (pathname === '/api/me/registration') {
          return Response.json({ registration: refusals.length === 0 ? TO_PAY : WAITING });
        }
        return Response.json(ANSWERS[pathname] ?? {});
      });
      render(
        <QueryClientProvider client={queryClient}>
          <PaymentPage />
        </QueryClientProvider>,
      );
      await userEvent.click(await screen.findByRole('button', { name: texts.payment[button] }));

      expect(
        await screen.findByRole('heading', { name: texts.registration.status.waitlisted }),
      ).toBeDefined();
      expect(screen.queryByText(IBAN)).toBeNull();
      expect(screen.queryByRole('button', { name: texts.payment.declare })).toBeNull();
      expect(
        await screen.findAllByText(texts.registration.error['edition-not-found']),
      ).toHaveLength(1);
    },
  );
});
