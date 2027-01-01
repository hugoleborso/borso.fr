// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../i18n/i18n';
import { navigate } from '../lib/navigation';

interface Answer {
  readonly ok: boolean;
  readonly status: number;
  readonly json: () => Promise<unknown>;
}

function answering(status: number, body: unknown): Answer {
  return { ok: status < 400, status, json: async () => await Promise.resolve(body) };
}

const server = vi.hoisted(() => ({
  me: vi.fn<() => Promise<unknown>>(),
  resetRequest: vi.fn<(input: { readonly json: unknown }) => Promise<unknown>>(),
  reset: vi.fn<(input: { readonly json: unknown }) => Promise<unknown>>(),
  logout: vi.fn<() => Promise<unknown>>(),
}));

const cachedRegistration = vi.hoisted((): { answer: object | undefined } => ({
  answer: undefined,
}));

vi.mock('../lib/api', async () => ({
  ...(await import('../lib/api-error')),
  testSeedApi: {},
  api: {
    api: {
      auth: {
        me: { $get: server.me },
        logout: { $post: server.logout },
        config: {
          $get: async () =>
            await Promise.resolve({
              ok: true,
              json: async () => await Promise.resolve({ googleClientId: null, testSignIn: false }),
            }),
        },
        password: {
          'reset-request': { $post: server.resetRequest },
          reset: { $post: server.reset },
        },
      },
    },
  },
}));

vi.mock('../lib/queries/editions', () => ({ useCurrentEdition: () => ({ data: undefined }) }));

vi.mock('../lib/queries/registration.queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/queries/registration.queries')>()),
  useMyRegistration: () => ({ data: cachedRegistration.answer }),
  useMyProfile: () => ({ data: cachedRegistration.answer }),
}));

const { AccountPage } = await import('./AccountPage');
const { SignInPanel } = await import('../components/organisms/SignInPanel');

const NO_REGISTRATION = "Tu n'as pas d'inscription pour cette édition.";
const FORGOTTEN = 'Mot de passe oublié ?';
const SIGNED_IN_ACCOUNT = {
  id: 'account-lou',
  email: 'lou@example.fr',
  displayName: 'Lou',
  isOrganiser: false,
};

function holdAnswer() {
  const release: { resolve?: (answer: Answer) => void } = {};
  const promise = new Promise<Answer>((resolve) => {
    release.resolve = resolve;
  });
  return { promise, resolve: (answer: Answer) => release.resolve?.(answer) };
}

function renderWithQueries(screenToRender: React.ReactElement): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(<QueryClientProvider client={queryClient}>{screenToRender}</QueryClientProvider>);
  return queryClient;
}

async function openForgottenPassword(email: string) {
  renderWithQueries(<AccountPage />);
  await userEvent.type(await screen.findByLabelText('Adresse e-mail'), email);
  await userEvent.click(screen.getByRole('button', { name: FORGOTTEN }));
}

async function chooseNewPassword(password: string) {
  globalThis.history.pushState({}, '', '/compte?reset=the-token');
  renderWithQueries(<AccountPage />);
  await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
}

// @FollowsBlueprint test-component-render
describe('AccountPage, a forgotten password', () => {
  beforeEach(async () => {
    await i18next.changeLanguage('fr');
    globalThis.history.replaceState({}, '', '/compte');
    server.me.mockReset().mockResolvedValue(answering(200, { account: null }));
    server.resetRequest.mockReset().mockResolvedValue(answering(200, { ok: true }));
    server.reset.mockReset().mockResolvedValue(answering(200, { ok: true }));
    server.logout.mockReset().mockResolvedValue(answering(200, { ok: true }));
    cachedRegistration.answer = undefined;
  });

  afterEach(() => {
    cleanup();
  });

  it('offers the link right under the password field of the sign-in form, and not to create an account', async () => {
    renderWithQueries(<AccountPage />);
    const link = await screen.findByRole('button', { name: FORGOTTEN });
    const password = screen.getByLabelText('Mot de passe');
    const gap = password.parentElement?.nextElementSibling;
    expect(gap?.getAttribute('aria-hidden')).toBe('true');
    expect(gap?.nextElementSibling).toBe(link);
    await userEvent.click(screen.getByText('Créer un compte'));
    expect(screen.queryByRole('button', { name: FORGOTTEN })).toBeNull();
  });

  it('offers no such link on the organiser sign-in', async () => {
    renderWithQueries(<SignInPanel place="admin" />);
    expect(await screen.findByText(/connexion Google n'est pas encore ouverte/)).toBeDefined();
    expect(screen.queryByRole('button', { name: FORGOTTEN })).toBeNull();
  });

  it('swaps the form for one email field holding the typed address, with a way back that keeps it', async () => {
    await openForgottenPassword('lou@example.fr');
    expect(screen.getByLabelText('Adresse e-mail')).toHaveProperty('value', 'lou@example.fr');
    expect(screen.queryByLabelText('Mot de passe')).toBeNull();
    expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Retour à la connexion' }));
    expect(screen.getByLabelText('Mot de passe')).toBeDefined();
    expect(screen.getByLabelText('Adresse e-mail')).toHaveProperty('value', 'lou@example.fr');
  });

  it('says the link left if an account exists, for how long it works, and to look in the spam folder', async () => {
    await openForgottenPassword('lou@example.fr');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }));
    const message = (await screen.findByRole('status')).textContent;
    expect(server.resetRequest).toHaveBeenCalledWith({ json: { email: 'lou@example.fr' } });
    expect(message).toMatch(/^Si ce compte existe/);
    expect(message).toContain('une heure');
    expect(message).toContain('indésirables');
  });

  it.each([
    ['email-uses-google', 409, 'Cette adresse se connecte avec Google.'],
    ['too-many-attempts', 429, "Trop d'essais. Réessaie dans 60 minutes."],
  ])('says why no link leaves when the server answers %s', async (reason, status, sentence) => {
    server.resetRequest.mockResolvedValue(answering(status, { reason }));
    await openForgottenPassword('lou@example.fr');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }));
    expect(await screen.findByText(sentence)).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows only the new password form behind the link, even to a signed-in account', async () => {
    server.me.mockResolvedValue(answering(200, { account: SIGNED_IN_ACCOUNT }));
    globalThis.history.pushState({}, '', '/compte?reset=the-token');
    renderWithQueries(<AccountPage />);
    const title = screen.getByRole('heading', { name: 'Nouveau mot de passe' });
    expect(title.className).toBe('sr-only');
    const field = screen.getByLabelText('Nouveau mot de passe');
    expect(field.getAttribute('minlength')).toBe('8');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(server.me).not.toHaveBeenCalled();
  });

  it('sends the token with the new password, says it is saved, then opens the sign-in form without the token', async () => {
    await chooseNewPassword('one more loop');
    expect((await screen.findByRole('status')).textContent).toBe(
      'Ton nouveau mot de passe est enregistré.',
    );
    expect(server.reset).toHaveBeenCalledWith({
      json: { token: 'the-token', password: 'one more loop' },
    });
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(globalThis.location.pathname + globalThis.location.search).toBe('/compte');
    expect(await screen.findByLabelText('Mot de passe')).toBeDefined();
  });

  it('opens the sign-in form once the password is chosen, even when another account was signed in', async () => {
    server.me.mockResolvedValue(answering(200, { account: SIGNED_IN_ACCOUNT }));
    renderWithQueries(<AccountPage />);
    expect(await screen.findByText('Lou')).toBeDefined();
    act(() => {
      navigate('/compte?reset=the-token');
    });
    server.me.mockReturnValue(new Promise(() => undefined));
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'one more loop');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Se connecter' }));
    expect(screen.getByLabelText('Mot de passe')).toBeDefined();
    expect(screen.queryByText('Lou')).toBeNull();
  });

  it('shows the sign-in form alone after a sign-out, without the registration of the account that left', async () => {
    cachedRegistration.answer = { registration: null, profile: null };
    server.me.mockResolvedValue(answering(200, { account: SIGNED_IN_ACCOUNT }));
    renderWithQueries(<AccountPage />);
    expect(await screen.findByText(NO_REGISTRATION)).toBeDefined();
    server.me.mockResolvedValue(answering(200, { account: null }));
    await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));
    expect(await screen.findByLabelText('Mot de passe')).toBeDefined();
    expect(screen.queryByText(NO_REGISTRATION)).toBeNull();
  });

  it('keeps the sign-in form when an account read before the sign-out answers after it', async () => {
    server.me.mockResolvedValue(answering(200, { account: SIGNED_IN_ACCOUNT }));
    const queryClient = renderWithQueries(<AccountPage />);
    expect(await screen.findByText('Lou')).toBeDefined();
    const lateAnswer = holdAnswer();
    server.me.mockReturnValue(lateAnswer.promise);
    void queryClient.invalidateQueries();
    await vi.waitFor(() => {
      expect(server.me).toHaveBeenCalledTimes(2);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));
    expect(await screen.findByLabelText('Mot de passe')).toBeDefined();
    await act(async () => {
      lateAnswer.resolve(answering(200, { account: SIGNED_IN_ACCOUNT }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByText('Lou')).toBeNull();
    expect(screen.getByLabelText('Mot de passe')).toBeDefined();
  });

  it('asks for a new link when this one no longer works, and leads back to the account page', async () => {
    server.reset.mockResolvedValue(answering(410, { reason: 'reset-link-expired' }));
    await chooseNewPassword('one more loop');
    expect(
      await screen.findByText('Ce lien ne marche plus. Demande un nouveau lien.'),
    ).toBeDefined();
    expect(screen.queryByLabelText('Nouveau mot de passe')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retour à la connexion' }));
    expect(globalThis.location.pathname + globalThis.location.search).toBe('/compte');
    expect(await screen.findByRole('button', { name: FORGOTTEN })).toBeDefined();
  });

  it('keeps the form after a failure that is not the link, so the runner can try again', async () => {
    server.reset.mockRejectedValue(new Error('offline'));
    await chooseNewPassword('one more loop');
    expect(await screen.findByText("Ça n'a pas marché. Réessaie.")).toBeDefined();
    expect(screen.getByLabelText('Nouveau mot de passe')).toBeDefined();
  });

  it('speaks English to an English reader', async () => {
    await i18next.changeLanguage('en');
    renderWithQueries(<AccountPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Forgot your password?' }));
    expect(screen.getByRole('button', { name: 'Send the link' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Back to sign-in' })).toBeDefined();
  });
});
