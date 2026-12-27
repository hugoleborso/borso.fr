// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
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

  it.each([
    { locale: 'en', texts: english },
    { locale: 'fr', texts: french },
  ] as const)(
    'shows in $locale the refusal of the last action tried alone, gone as soon as another is pressed',
    async ({ locale, texts }) => {
      await i18next.changeLanguage(locale);
      const isConfirmed = vi.fn<() => boolean>().mockReturnValue(true);
      vi.stubGlobal('confirm', isConfirmed);
      const answers: ((answer: Response) => void)[] = [];
      vi.stubGlobal('fetch', async (input: string | URL | Request) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
        if (pathname.startsWith('/api/me/registration/') || pathname === '/api/me/waiver') {
          return new Promise<Response>((resolve) => {
            answers.push(resolve);
          });
        }
        if (pathname === '/api/me/registration') return Response.json({ registration: TO_PAY });
        return Response.json(ANSWERS[pathname] ?? {});
      });
      render(
        <QueryClientProvider client={new QueryClient()}>
          <PaymentPage />
        </QueryClientProvider>,
      );
      const press = async (name: string) => {
        await userEvent.click(await screen.findByRole('button', { name }));
      };
      const openTab = async (name: string) => {
        await userEvent.click(await screen.findByRole('tab', { name: new RegExp(name) }));
      };
      const listAlerts = () => screen.queryAllByRole('alert').map((alert) => alert.textContent);
      const refuse = async (code: 'not-holding' | 'waiver-version-unknown' | 'seat-expired') => {
        await waitFor(() => {
          expect(answers).toHaveLength(1);
        });
        expect(listAlerts()).toEqual([]);
        answers.pop()?.(Response.json({ error: code, opensAt: null }, { status: 409 }));
        await waitFor(() => {
          expect(listAlerts()).toEqual([texts.registration.error[code]]);
        });
      };

      await press(texts.payment.declare);
      await refuse('not-holding');
      await openTab(texts.payment['waiver-tab']);
      expect(listAlerts()).toEqual([texts.registration.error['not-holding']]);
      await userEvent.click(screen.getByRole('checkbox'));
      await press(texts.payment.sign);
      await refuse('waiver-version-unknown');
      await press(texts.payment.withdraw);
      await refuse('seat-expired');
      await openTab(texts.payment.transfer);
      await press(texts.payment.declare);
      await refuse('not-holding');
      isConfirmed.mockReturnValue(false);
      await press(texts.payment.withdraw);
      expect(listAlerts()).toEqual([texts.registration.error['not-holding']]);
      await press(texts.payment.declare);
      await press(texts.payment.withdraw);
      await refuse('seat-expired');
    },
  );

  it('still says that the transfer was refused when the runner cancels a withdrawal meanwhile', async () => {
    await i18next.changeLanguage('en');
    vi.stubGlobal('confirm', () => false);
    const answers: ((answer: Response) => void)[] = [];
    vi.stubGlobal('fetch', async (input: string | URL | Request) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
      if (pathname.startsWith('/api/me/registration/')) {
        return new Promise<Response>((resolve) => {
          answers.push(resolve);
        });
      }
      if (pathname === '/api/me/registration') return Response.json({ registration: TO_PAY });
      return Response.json(ANSWERS[pathname] ?? {});
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaymentPage />
      </QueryClientProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: english.payment.declare }));
    await userEvent.click(screen.getByRole('button', { name: english.payment.withdraw }));
    await waitFor(() => {
      expect(answers).toHaveLength(1);
    });
    answers.pop()?.(Response.json({ error: 'not-holding', opensAt: null }, { status: 409 }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      english.registration.error['not-holding'],
    );
  });
});
