import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18next from 'i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import frenchAccount from '@site/i18n/fr/account.json';
import { AccountScreen } from './AccountScreen';

vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(async () => await Promise.resolve({ id: 'credential' })),
  startRegistration: vi.fn(),
}));

interface Reply {
  readonly status: number;
  readonly body: unknown;
}

type Routes = Record<string, Reply | readonly Reply[]>;

interface SentRequest {
  readonly route: string;
  readonly body: unknown;
}

const PAGE_ORIGIN = 'http://localhost';

const STRANGER: Routes = {
  'GET /api/me': { status: 200, body: { player: null } },
  'GET /api/accounts/config': { status: 200, body: { googleClientId: null } },
};

const KEPT_PLAYER = {
  id: 'p-1',
  nickname: 'Ada',
  colour: null,
  isGuest: false,
  email: 'ada@example.org',
  isEmailVerified: false,
  signInMethods: ['password'],
};

const GUEST_PLAYER = {
  ...KEPT_PLAYER,
  nickname: 'Théo',
  isGuest: true,
  email: null,
  signInMethods: [],
};

const translate = i18next.getFixedT('fr', 'account');

function serve(routes: Routes): SentRequest[] {
  const sent: SentRequest[] = [];
  const served = new Map<string, number>();
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const address = new URL(input instanceof Request ? input.url : String(input), PAGE_ORIGIN);
    const route = `${init?.method ?? 'GET'} ${address.pathname}`;
    const text = typeof init?.body === 'string' ? init.body : '';
    sent.push({ route, body: text === '' ? null : JSON.parse(text) });
    const planned = routes[route];
    const count = served.get(route) ?? 0;
    served.set(route, count + 1);
    const replies = Array.isArray(planned) ? planned : [planned];
    const reply = replies[Math.min(count, replies.length - 1)] ?? {
      status: 404,
      body: { error: 'not-found' },
    };
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'content-type': 'application/json' },
    });
  });
  return sent;
}

function showAccount(search = '') {
  const onBack = vi.fn();
  const onLeaveLink = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AccountScreen search={search} onBack={onBack} onLeaveLink={onLeaveLink} />
    </QueryClientProvider>,
  );
  return { onBack, onLeaveLink, user: userEvent.setup() };
}

function findRequest(sent: readonly SentRequest[], route: string): SentRequest | undefined {
  return sent.find((request) => request.route === route);
}

// @FollowsBlueprint test-component-render
describe('AccountScreen', () => {
  beforeAll(async () => {
    i18next.addResourceBundle('fr', 'account', frenchAccount);
    await i18next.changeLanguage('fr');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    delete window.google;
  });

  it('signs a stranger in with e-mail and password, then shows the profile', async () => {
    const sent = serve({
      ...STRANGER,
      'POST /api/accounts/sign-in/password': { status: 200, body: { player: KEPT_PLAYER } },
    });
    const { user } = showAccount();
    await user.type(await screen.findByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'correct horse');
    await user.click(screen.getByRole('button', { name: translate('signIn.submit') }));
    expect(await screen.findByRole('button', { name: translate('profile.signOut') })).toBeDefined();
    expect(findRequest(sent, 'POST /api/accounts/sign-in/password')?.body).toEqual({
      email: 'ada@example.org',
      password: 'correct horse',
    });
    expect(screen.queryByRole('button', { name: translate('signIn.passkey') })).toBeNull();
  });

  it('says why a wrong password was refused', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/sign-in/password': { status: 401, body: { error: 'sign-in-refused' } },
    });
    const { user } = showAccount();
    await user.type(await screen.findByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'wrong');
    await user.click(screen.getByRole('button', { name: translate('signIn.submit') }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      translate('refusal.sign-in-refused'),
    );
  });

  it('shows and hides the password', async () => {
    serve(STRANGER);
    const { user } = showAccount();
    const field = await screen.findByLabelText(translate('signIn.password'));
    expect(field.getAttribute('type')).toBe('password');
    await user.click(screen.getByRole('button', { name: translate('signIn.showPassword') }));
    expect(field.getAttribute('type')).toBe('text');
  });

  it('keeps a guest a guest when the confirmation cannot leave, and says the account was not made', async () => {
    const sent = serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } },
      'POST /api/accounts/sign-up': {
        status: 201,
        body: { player: GUEST_PLAYER, emailDelivery: 'refused' },
      },
    });
    const { user } = showAccount();
    expect(await screen.findByText(translate('guest.label'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('signIn.toSignUp') }));
    expect(screen.getByLabelText<HTMLInputElement>(translate('signIn.nickname')).value).toBe(
      'Théo',
    );
    await user.type(screen.getByLabelText(translate('signIn.email')), 'theo@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'long enough password');
    await user.click(screen.getByRole('button', { name: translate('signUp.submit') }));
    expect(await screen.findByText(translate('signUp.notSent'))).toBeDefined();
    expect(translate('signUp.notSent')).toContain('invité');
    expect(screen.getByText(translate('guest.label'))).toBeDefined();
    expect(screen.queryByRole('button', { name: translate('profile.signOut') })).toBeNull();
    expect(findRequest(sent, 'POST /api/accounts/sign-up')?.body).toEqual({
      email: 'theo@example.org',
      password: 'long enough password',
      nickname: 'Théo',
    });
  });

  it('says an account was made after a sign-up, and a sign-in after a passkey sign-in that follows a sign-out', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } },
      'POST /api/accounts/sign-up': {
        status: 201,
        body: { player: KEPT_PLAYER, emailDelivery: 'sent' },
      },
      'POST /api/accounts/sign-out': { status: 200, body: { player: null } },
      'POST /api/accounts/sign-in/passkey/options': {
        status: 200,
        body: { options: { challenge: 'challenge' } },
      },
      'POST /api/accounts/sign-in/passkey': { status: 200, body: { player: KEPT_PLAYER } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.toSignUp') }));
    await user.type(screen.getByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'long enough password');
    await user.click(screen.getByRole('button', { name: translate('signUp.submit') }));
    expect(await screen.findByText(translate('signUp.sent'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('profile.signOut') }));
    await user.click(await screen.findByRole('button', { name: translate('signIn.passkey') }));
    expect(await screen.findByText(translate('signIn.done'))).toBeDefined();
    expect(screen.queryByText(translate('signUp.sent'))).toBeNull();
  });

  it('sends a reset link from the forgotten password panel and comes back', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/password-reset/request': { status: 200, body: { emailDelivery: 'none' } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.forgot') }));
    await user.type(screen.getByLabelText(translate('signIn.email')), 'nobody@example.org');
    await user.click(screen.getByRole('button', { name: translate('forgot.submit') }));
    expect(await screen.findByText(translate('forgot.sent'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('forgot.backToSignIn') }));
    expect(screen.getByRole('button', { name: translate('signIn.submit') })).toBeDefined();
  });

  it('shows the forgotten password as its own screen titled as its artboard, and its back arrow returns to the sign-in', async () => {
    serve({ ...STRANGER, 'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } } });
    const { user, onBack } = showAccount();
    expect(await screen.findByText(translate('guest.explanation'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('signIn.forgot') }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(translate('forgot.title'));
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
    expect(screen.queryByText(translate('guest.explanation'))).toBeNull();
    await user.click(screen.getByRole('button', { name: translate('forgot.backToSignIn') }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(translate('title'));
    expect(screen.getByText(translate('guest.explanation'))).toBeDefined();
    expect(onBack).not.toHaveBeenCalled();
  });

  it('draws the primary action as the raised green button and the links in the artboard ink', async () => {
    serve(STRANGER);
    showAccount();
    const submit = await screen.findByRole('button', { name: translate('signIn.submit') });
    expect(submit.className).toContain('bg-go-raised');
    expect(submit.className).toContain('min-h-14');
    expect(submit.className).not.toContain('bg-sea');
    const forgot = screen.getByRole('button', { name: translate('signIn.forgot') });
    expect(forgot.className).toContain('text-link');
    const toSignUp = screen.getByRole('button', { name: translate('signIn.toSignUp') });
    expect(toSignUp.className).toContain('text-link');
  });

  it('chooses a new password from a reset link, then leaves the link', async () => {
    const sent = serve({
      ...STRANGER,
      'POST /api/accounts/password-reset': { status: 200, body: { isReset: true } },
    });
    const { user, onLeaveLink } = showAccount('?reset=reset-token');
    await user.type(
      await screen.findByLabelText(translate('signIn.password')),
      'a brand new password',
    );
    await user.click(screen.getByRole('button', { name: translate('newPassword.submit') }));
    await user.click(
      await screen.findByRole('button', { name: translate('newPassword.toSignIn') }),
    );
    expect(onLeaveLink).toHaveBeenCalledOnce();
    expect(findRequest(sent, 'POST /api/accounts/password-reset')?.body).toEqual({
      token: 'reset-token',
      password: 'a brand new password',
    });
  });

  it('says a reset link has expired', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/password-reset': { status: 400, body: { error: 'link-expired' } },
    });
    const { user } = showAccount('?reset=old');
    await user.type(
      await screen.findByLabelText(translate('signIn.password')),
      'a brand new password',
    );
    await user.click(screen.getByRole('button', { name: translate('newPassword.submit') }));
    expect((await screen.findByRole('alert')).textContent).toBe(translate('refusal.link-expired'));
  });

  it('confirms an address from the e-mail link', async () => {
    const sent = serve({
      ...STRANGER,
      'POST /api/accounts/email-verification': { status: 200, body: { isVerified: true } },
    });
    const { user, onLeaveLink } = showAccount('?verify=verify-token');
    await user.click(await screen.findByRole('button', { name: translate('confirmEmail.submit') }));
    await user.click(
      await screen.findByRole('button', { name: translate('confirmEmail.toAccount') }),
    );
    expect(onLeaveLink).toHaveBeenCalledOnce();
    expect(findRequest(sent, 'POST /api/accounts/email-verification')?.body).toEqual({
      token: 'verify-token',
    });
  });

  it('says a confirmation link has expired', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/email-verification': { status: 400, body: { error: 'link-expired' } },
    });
    const { user } = showAccount('?verify=old');
    await user.click(await screen.findByRole('button', { name: translate('confirmEmail.submit') }));
    expect((await screen.findByRole('alert')).textContent).toBe(translate('refusal.link-expired'));
  });

  it('saves a nickname and a colour, resends the confirmation and signs out', async () => {
    const sent = serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: KEPT_PLAYER } },
      'PATCH /api/me': { status: 200, body: { player: { ...KEPT_PLAYER, colour: 'blue' } } },
      'POST /api/accounts/email-verification/resend': {
        status: 200,
        body: { emailDelivery: 'sent' },
      },
      'POST /api/accounts/sign-out': { status: 200, body: { player: null } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByLabelText(translate('colours.blue')));
    await user.click(screen.getByRole('button', { name: translate('profile.save') }));
    expect(await screen.findByText(translate('profile.saved'))).toBeDefined();
    expect(findRequest(sent, 'PATCH /api/me')?.body).toEqual({ nickname: 'Ada', colour: 'blue' });
    expect(
      screen.getByText(`ada@example.org · ${translate('profile.emailUnverified')}`),
    ).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('profile.resend') }));
    expect(await screen.findByText(translate('profile.resent'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('profile.signOut') }));
    expect(await screen.findByRole('button', { name: translate('signIn.submit') })).toBeDefined();
  });

  it('offers to add a passkey when the browser can make one', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: { ...KEPT_PLAYER, isEmailVerified: true } } },
      'POST /api/accounts/passkeys/options': { status: 200, body: { options: {} } },
    });
    const { user } = showAccount();
    expect(
      await screen.findByText(`ada@example.org · ${translate('profile.emailVerified')}`),
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: translate('profile.resend') })).toBeNull();
    await user.click(screen.getByRole('button', { name: translate('profile.addPasskey') }));
    expect((await screen.findByRole('alert')).textContent).toBe(translate('refusal.unexpected'));
  });

  it('says when the account cannot be read and reads it again', async () => {
    serve({
      ...STRANGER,
      'GET /api/me': [
        { status: 500, body: { error: 'unexpected-failure' } },
        { status: 200, body: { player: null } },
      ],
    });
    const { user } = showAccount();
    expect(await screen.findByText(translate('unreachable'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('retry') }));
    expect(await screen.findByRole('button', { name: translate('signIn.submit') })).toBeDefined();
  });

  it('renders the Google button when a client is configured and hands its credential on', async () => {
    const renderButton = vi.fn();
    const initialize = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton } } };
    const sent = serve({
      ...STRANGER,
      'GET /api/accounts/config': { status: 200, body: { googleClientId: 'archipel-client' } },
      'POST /api/accounts/sign-in/google': { status: 200, body: { player: KEPT_PLAYER } },
    });
    showAccount();
    await waitFor(() => {
      expect(renderButton).toHaveBeenCalledOnce();
    });
    expect(renderButton.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ theme: 'filled_black' }),
    );
    initialize.mock.calls[0]?.[0].callback({ credential: 'google-id-token' });
    expect(await screen.findByRole('button', { name: translate('profile.signOut') })).toBeDefined();
    expect(findRequest(sent, 'POST /api/accounts/sign-in/google')?.body).toEqual({
      idToken: 'google-id-token',
    });
  });

  it('goes back when the back arrow is tapped', async () => {
    serve(STRANGER);
    const { user, onBack } = showAccount();
    await user.click(screen.getByRole('button', { name: translate('back') }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
