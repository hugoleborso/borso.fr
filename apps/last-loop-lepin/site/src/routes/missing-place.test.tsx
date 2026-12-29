// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import english from '../i18n/en.json';
import french from '../i18n/fr.json';
import { i18next } from '../i18n/i18n';
import { authKeys } from '../lib/queries/auth';
import { registrationKeys } from '../lib/queries/registration.queries';
import { ConfirmationPage } from './ConfirmationPage';
import { PaymentPage } from './PaymentPage';
import { ReceiptPage } from './ReceiptPage';
import { TeamPage } from './TeamPage';

const SLUG = 'lepin-2027';
const FAR_FUTURE = '2099-05-15T04:00:00.000Z';
const CURRENT_EDITION_PATH = '/api/editions/current';
const ACCOUNT_PATH = '/api/auth/me';
const MINE_PATH = '/api/me/registration';

const answerNothing = () => Response.json({ error: 'internal' }, { status: 500 });
const answerSignedOut = () => Response.json({ error: 'unauthorized' }, { status: 401 });
const loseConnection = () => {
  throw new TypeError('Failed to fetch');
};

const ANSWERS: Readonly<Record<string, () => Response>> = {
  [CURRENT_EDITION_PATH]: () =>
    Response.json({
      edition: { slug: SLUG, displayName: 'Last Loop', startsAt: FAR_FUTURE, endsAt: FAR_FUTURE },
    }),
  [ACCOUNT_PATH]: () =>
    Response.json({
      account: { id: 'a1', email: 'dora@example.test', displayName: 'Dora', isOrganiser: false },
    }),
  [MINE_PATH]: () => Response.json({ registration: null }),
};

const PAGES = [
  { path: '/paiement', Page: PaymentPage },
  { path: '/confirmation', Page: ConfirmationPage },
  { path: '/equipe', Page: TeamPage },
  { path: '/recu', Page: ReceiptPage },
];

const LOCALES = [
  { locale: 'en', texts: english },
  { locale: 'fr', texts: french },
];

const STATES = [
  {
    state: 'no edition is left',
    path: CURRENT_EDITION_PATH,
    answer: () => Response.json({ edition: null }),
    select: (texts: typeof english) => texts.shotgun['no-edition'],
  },
  {
    state: 'the edition cannot be read',
    path: CURRENT_EDITION_PATH,
    answer: answerNothing,
    select: (texts: typeof english) => texts.registration.error.generic,
  },
  {
    state: 'the account cannot be read',
    path: ACCOUNT_PATH,
    answer: loseConnection,
    select: (texts: typeof english) => texts['self-punch']['no-connection'],
  },
  {
    state: 'the place cannot be read',
    path: MINE_PATH,
    answer: answerNothing,
    select: (texts: typeof english) => texts.registration.error.generic,
  },
  {
    state: 'the session ends before the place is read',
    path: MINE_PATH,
    answer: answerSignedOut,
    select: (texts: typeof english) => texts.admin['session-expired'],
  },
];

function stubAnswers(answers: Readonly<Record<string, () => Response>>): void {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
    return (answers[pathname] ?? (() => Response.json({})))();
  });
}

function openPage(Page: () => React.ReactNode): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  return client;
}

const CASES = PAGES.flatMap((page) =>
  STATES.flatMap((state) => LOCALES.map((locale) => ({ ...page, ...state, ...locale, page }))),
);

// @FollowsBlueprint test-component-render
describe('a runner page with no place to show', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each(CASES)(
    '$page.path says a sentence in $locale when $state',
    async ({ locale, texts, page, path, answer, select }) => {
      await i18next.changeLanguage(locale);
      stubAnswers({ ...ANSWERS, [path]: answer });
      openPage(page.Page);

      expect(await screen.findAllByText(select(texts))).toHaveLength(1);
    },
  );

  it.each(
    PAGES.flatMap((page) => [
      { page, read: 'account', path: ACCOUNT_PATH, answer: { account: null } },
      { page, read: 'place', path: MINE_PATH, answer: { registration: null } },
    ]),
  )(
    '$page.path keeps what it says when the $read cannot be read a second time',
    async ({ page, read, path, answer }) => {
      await i18next.changeLanguage('en');
      stubAnswers({ ...ANSWERS, [path]: () => Response.json(answer) });
      const client = openPage(page.Page);
      const queryKey =
        read === 'account' ? authKeys.signedInAccount() : registrationKeys.mine(SLUG);
      await waitFor(() => expect(client.getQueryState(queryKey)?.status).toBe('success'));
      await waitFor(() => expect(client.isFetching()).toBe(0));
      const said = document.body.textContent;
      expect(said).not.toBe('');

      stubAnswers({ ...ANSWERS, [path]: answerNothing });
      await act(async () => {
        await client.refetchQueries({ queryKey });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      await waitFor(() => expect(client.getQueryState(queryKey)?.status).toBe('error'));
      expect(document.body.textContent).toBe(said);
    },
  );
});
