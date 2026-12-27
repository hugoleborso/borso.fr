import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { stubModalDialogs } from '../../lib/modal-dialog.test-utils';
import { AlertsToggle } from './AlertsToggle';

const DEVICE = {
  endpoint: 'https://web.push.apple.com/device-1',
  keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
};

interface Browser {
  readonly userAgent?: string;
  readonly permission?: 'default' | 'denied';
}

function renderToggle({ userAgent = 'Android', permission = 'default' }: Browser = {}) {
  const calls: string[] = [];
  const held: { subscription: unknown } = { subscription: null };
  const subscription = {
    toJSON: () => DEVICE,
    unsubscribe: () => {
      held.subscription = null;
      return Promise.resolve(true);
    },
  };
  const registration = {
    pushManager: {
      getSubscription: () => Promise.resolve(held.subscription),
      subscribe: () => {
        held.subscription = subscription;
        return Promise.resolve(subscription);
      },
    },
  };
  vi.stubGlobal('PushManager', {});
  vi.stubGlobal('Notification', {
    permission,
    requestPermission: () => Promise.resolve('granted'),
  });
  vi.stubGlobal('navigator', {
    userAgent,
    maxTouchPoints: 5,
    serviceWorker: {
      register: () => Promise.resolve(registration),
      ready: Promise.resolve(registration),
      getRegistration: () => Promise.resolve(registration),
    },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      calls.push(
        `${init?.method ?? 'GET'} ${input instanceof Request ? input.url : String(input)}`,
      );
      return Promise.resolve(Response.json({ publicKey: 'BPublicKey' }));
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ul>
        <AlertsToggle />
      </ul>
    </QueryClientProvider>,
  );
  return calls;
}

beforeAll(stubModalDialogs);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('AlertsToggle', () => {
  it('subscribes this device, then removes it', async () => {
    const calls = renderToggle();
    const toggle = screen.getByRole('switch', { name: 'Alertes de vote' });
    expect(toggle).toHaveProperty('disabled', true);
    await vi.waitFor(() => {
      expect(toggle).toHaveProperty('disabled', false);
    });
    await userEvent.click(toggle);
    await vi.waitFor(() => {
      expect(toggle.getAttribute('aria-checked')).toBe('true');
    });
    expect(calls).toEqual([
      'GET /api/notifications/public-key',
      'PUT /api/notifications/subscription',
    ]);
    await userEvent.click(toggle);
    await vi.waitFor(() => {
      expect(toggle.getAttribute('aria-checked')).toBe('false');
    });
    expect(calls.at(-1)).toBe('DELETE /api/notifications/subscription');
  });

  it('says the browser blocks them and stops offering the switch', () => {
    renderToggle({ permission: 'denied' });
    expect(screen.getByText(/^Bloquées\./u)).toBeTruthy();
    expect(screen.getByRole('switch').hasAttribute('disabled')).toBe(true);
  });

  it('invites an iPhone to install the app in place of asking', async () => {
    const calls = renderToggle({ userAgent: 'iPhone' });
    await userEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('dialog', { name: "Installe l'app" })).toBeTruthy();
    expect(calls).toEqual([]);
  });
});
