// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import english from '../../i18n/en.json';
import french from '../../i18n/fr.json';
import { i18next } from '../../i18n/i18n';
import { SignInPanel } from './SignInPanel';

const REASON_BY_PATH: Readonly<Record<string, string>> = {
  '/api/auth/password/sign-in': 'invalid-credentials',
  '/api/auth/password/reset-request': 'email-uses-google',
};

// @FollowsBlueprint test-component-render
describe('SignInPanel', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    { locale: 'en', texts: english.account },
    { locale: 'fr', texts: french.account },
  ] as const)(
    'shows in $locale the refusal of the last way to sign in alone',
    async ({ locale, texts }) => {
      await i18next.changeLanguage(locale);
      vi.stubGlobal('fetch', async (input: string | URL | Request) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
        if (pathname === '/api/auth/config') {
          return Response.json({ googleClientId: null, testSignIn: true });
        }
        const reason = REASON_BY_PATH[pathname] ?? 'email-uses-password';
        return Response.json({ reason }, { status: 401 });
      });
      render(
        <QueryClientProvider client={new QueryClient()}>
          <SignInPanel place="account" />
        </QueryClientProvider>,
      );
      const findForm = async (field: string) => {
        const form = (await screen.findByLabelText(field)).closest('form');
        return within(form ?? document.body);
      };
      const expectAlone = async (sentence: string) => {
        await waitFor(() => {
          expect(screen.queryAllByRole('alert').map((alert) => alert.textContent)).toEqual([
            sentence,
          ]);
        });
      };
      const testForm = await findForm(texts['test-sign-in']['display-name']);
      const password = await findForm(texts.password.password);
      const submitTest = testForm.getByRole('button', { name: texts['test-sign-in'].submit });
      const submitPassword = password
        .getAllByRole('button', { name: texts.password['submit-sign-in'] })
        .filter((button) => button.getAttribute('type') === 'submit');

      await userEvent.type(testForm.getByLabelText(texts['test-sign-in'].email), 'a@b.fr');
      await userEvent.type(testForm.getByLabelText(texts['test-sign-in']['display-name']), 'A');
      await userEvent.type(password.getByLabelText(texts.password.email), 'a@b.fr');
      await userEvent.type(password.getByLabelText(texts.password.password), 'one more loop');
      await userEvent.click(submitTest);
      await expectAlone(texts.error['email-uses-password']);
      for (const button of submitPassword) await userEvent.click(button);
      await expectAlone(texts.error['invalid-credentials']);
      await userEvent.click(submitTest);
      await expectAlone(texts.error['email-uses-password']);
      await userEvent.click(screen.getByRole('button', { name: texts['forgotten-password'].link }));
      await userEvent.click(screen.getByRole('button', { name: texts['forgotten-password'].send }));
      await expectAlone(texts.error['email-uses-google']);
    },
  );
});
