import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { stubModalDialogs } from '../lib/modal-dialog.test-utils';
import { openScreen } from '../lib/navigation.core';
import { replaceWith } from '../lib/navigation.store';
import { MePage } from './MePage';

const ADMIN = { id: 'm1', pseudo: 'Moustache', goalPoints: 500, isAdmin: true, photoVersion: null };
const MEMBER = { ...ADMIN, id: 'm2', pseudo: 'Pantoufle', isAdmin: false };
const FIRST_ADMIN = { ...ADMIN, id: 'm3', pseudo: 'Grand Daron', isFirstAdmin: true };
const OTHER_MEMBER = { ...MEMBER, id: 'm4', pseudo: 'Tondeuse', isFirstAdmin: false };
const TEAM = [
  FIRST_ADMIN,
  { ...ADMIN, isFirstAdmin: false },
  { ...MEMBER, isFirstAdmin: false },
  OTHER_MEMBER,
];
const MONTH = {
  now: '2027-01-17T11:00:00.000Z',
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
};
const GRANT = { id: 'g1', clientName: 'Claude', createdAt: '2027-01-16T23:30:00.000Z' };
const ANSWERS = {
  'GET /api/standings': {
    days: [],
    ranking: [],
    waiting: [],
    race: { days: [], lines: [] },
    records: [],
  },
  'GET /api/members': { members: TEAM },
  'PUT /api/members/m2/admin': { member: { ...TEAM[2], isAdmin: true } },
  'POST /api/members/m2/password': { password: 'k7mq2wxp9rtd' },
  'POST /api/photos/sign': { uploadUrl: 'http://bucket/portrait', objectKey: 'portraits/p1' },
  'PUT /portrait': {},
  'PUT /api/me/photo': { member: { ...ADMIN, photoVersion: 'v1' } },
  'DELETE /api/assistant-grants/g1': {},
  'DELETE /api/notifications/subscription': {},
  'POST /api/accounts/sign-out': { member: null },
} as const satisfies Readonly<Record<string, unknown>>;

interface Visit {
  readonly member?: typeof ADMIN;
  readonly phase?: 'before' | 'running' | 'over';
  readonly view?: string;
  readonly refused?: string;
  readonly grants?: readonly (typeof GRANT)[];
}

function visitMe({
  member = ADMIN,
  phase = 'running',
  view,
  refused,
  grants = [GRANT],
}: Visit = {}) {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const request = new Request(
        new URL(input instanceof Request ? input.url : String(input), 'http://site'),
        init,
      );
      const call = `${request.method} ${new URL(request.url).pathname}`;
      calls.push(call);
      const answer = new Map<string, unknown>([
        ...Object.entries(ANSWERS),
        ['GET /api/assistant-grants', { grants }],
      ]).get(call);
      const isRefused = answer === undefined || call === refused;
      return Promise.resolve(
        Response.json(isRefused ? { error: 'unexpected-failure' } : answer, {
          status: isRefused ? 500 : 200,
        }),
      );
    }),
  );
  replaceWith({ ...openScreen('me'), view: view ?? null });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MePage member={member} competition={{ ...MONTH, phase }} />
    </QueryClientProvider>,
  );
  return calls;
}

function holdSubscribedDevice() {
  const unsubscribe = vi.fn(() => Promise.resolve(true));
  const subscription = {
    toJSON: () => ({
      endpoint: 'https://web.push.apple.com/device-1',
      keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
    }),
    unsubscribe,
  };
  const registration = { pushManager: { getSubscription: () => Promise.resolve(subscription) } };
  vi.stubGlobal('PushManager', {});
  vi.stubGlobal('navigator', {
    userAgent: 'Android',
    maxTouchPoints: 5,
    serviceWorker: { getRegistration: () => Promise.resolve(registration) },
  });
  return unsubscribe;
}

beforeAll(stubModalDialogs);

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  replaceWith(openScreen('standings'));
});

// @FollowsBlueprint test-component-render
describe('the page of a member', () => {
  it('keeps the team and the alerts to the admins', () => {
    visitMe({ member: MEMBER });
    expect(screen.getByRole('heading', { name: 'Pantoufle' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Équipe' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('changes the goal until the month begins, then locks it', () => {
    visitMe({ phase: 'before' });
    expect(screen.getByRole('button', { name: /^Changer mon objectif/u })).toBeTruthy();
    cleanup();
    visitMe();
    expect(screen.queryByRole('button', { name: /^Changer mon objectif/u })).toBeNull();
    expect(screen.getByText('Objectif verrouillé')).toBeTruthy();
  });

  it('keeps the goal being typed when the answer of a closed sheet arrives', async () => {
    visitMe({ phase: 'before' });
    await userEvent.click(screen.getByRole('button', { name: /^Changer mon objectif/u }));
    await userEvent.type(screen.getByLabelText('Points'), '0');
    const answered = vi.fn();
    vi.mocked(fetch).mockImplementationOnce(async () => {
      await vi.waitFor(() => {
        expect(screen.getByLabelText<HTMLInputElement>('Points').value).toBe('5001');
      });
      answered();
      return Response.json({ member: { ...ADMIN, goalPoints: 5000 } });
    });
    await userEvent.click(screen.getByRole('button', { name: 'Valider' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    await userEvent.click(screen.getByRole('button', { name: /^Changer mon objectif/u }));
    await userEvent.type(screen.getByLabelText('Points'), '1');
    await vi.waitFor(() => {
      expect(answered).toHaveBeenCalledOnce();
      expect(fetch).toHaveBeenLastCalledWith(
        expect.stringContaining('/api/standings'),
        expect.anything(),
      );
    });
    expect(screen.getByLabelText<HTMLInputElement>('Points').value).toBe('5001');
  });

  it('freezes the portrait and the alerts once the month is over', () => {
    visitMe({ phase: 'over' });
    expect(screen.queryByLabelText('Choisir une photo')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('signs out and leaves for the standings', async () => {
    const calls = visitMe();
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    await vi.waitFor(() => {
      expect(window.location.search).toBe('?ecran=classement');
    });
    expect(calls).toContain('POST /api/accounts/sign-out');
  });

  it('removes this device from the alerts before it signs out', async () => {
    const unsubscribe = holdSubscribedDevice();
    const calls = visitMe({ member: MEMBER });
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    await vi.waitFor(() => {
      expect(calls).toContain('POST /api/accounts/sign-out');
    });
    const removal = calls.indexOf('DELETE /api/notifications/subscription');
    expect(removal).toBeGreaterThan(-1);
    expect(removal).toBeLessThan(calls.indexOf('POST /api/accounts/sign-out'));
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('stays signed in, and says so, when signing out fails', async () => {
    visitMe({ refused: 'POST /api/accounts/sign-out' });
    await userEvent.click(screen.getByRole('button', { name: /^Se déconnecter/u }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(window.location.search).toBe('?ecran=moi');
  });
});

describe('the team', () => {
  it('opens neither oneself nor the first admin', async () => {
    visitMe({ view: 'equipe' });
    const list = (await screen.findByText('Premier admin')).closest('ul')!;
    const opened = within(list).getAllByRole('button');
    expect(opened.map((row) => row.textContent)).toEqual(['PPantoufle', 'TTondeuse']);
  });

  it('names an admin', async () => {
    visitMe({ view: 'equipe' });
    await userEvent.click(await screen.findByRole('button', { name: /Pantoufle/u }));
    await userEvent.click(screen.getByRole('button', { name: 'Nommer admin' }));
    expect(await screen.findByRole('button', { name: 'Retirer des admins' })).toBeTruthy();
  });

  it('gives a new password only once confirmed, and forgets it when closed', async () => {
    const calls = visitMe({ view: 'equipe' });
    await userEvent.click(await screen.findByRole('button', { name: /Pantoufle/u }));
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau mot de passe' }));
    expect(calls).not.toContain('POST /api/members/m2/password');
    await userEvent.click(screen.getByRole('button', { name: 'Donner' }));
    expect(await screen.findByText('k7mq2wxp9rtd')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText('k7mq2wxp9rtd')).toBeNull();
  });

  it('never shows the password given to one member under the name of another', async () => {
    visitMe({ view: 'equipe' });
    const other = await screen.findByRole('button', { name: /Tondeuse/u });
    await userEvent.click(screen.getByRole('button', { name: /Pantoufle/u }));
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau mot de passe' }));
    await userEvent.click(screen.getByRole('button', { name: 'Donner' }));
    expect(await screen.findByText('k7mq2wxp9rtd')).toBeTruthy();
    await userEvent.click(other);
    expect(screen.getByRole('dialog', { name: 'Tondeuse' })).toBeTruthy();
    expect(screen.queryByText('k7mq2wxp9rtd')).toBeNull();
  });
});

describe('the assistants', () => {
  it('disconnects one after a confirmation', async () => {
    visitMe({ member: MEMBER });
    expect(await screen.findByText('Depuis le 17 janvier')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter Claude' }));
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter' }));
    expect(await screen.findByText('Aucun assistant connecté')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the question about one assistant when the answer about another arrives', async () => {
    const raycast = { ...GRANT, id: 'g2', clientName: 'Raycast' };
    visitMe({ member: MEMBER, grants: [GRANT, raycast] });
    await userEvent.click(await screen.findByRole('button', { name: 'Déconnecter Claude' }));
    vi.mocked(fetch).mockImplementationOnce(async () => {
      await screen.findByRole('dialog', { name: 'Déconnecter Raycast ?' });
      return Response.json({});
    });
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter Raycast' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Déconnecter Claude' })).toBeNull();
    });
    expect(screen.getByRole('dialog', { name: 'Déconnecter Raycast ?' })).toBeTruthy();
  });

  it('takes away an assistant that was already disconnected elsewhere', async () => {
    const grants = [GRANT];
    visitMe({ member: MEMBER, refused: 'DELETE /api/assistant-grants/g1', grants });
    await userEvent.click(await screen.findByRole('button', { name: 'Déconnecter Claude' }));
    grants.pop();
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter' }));
    expect(await screen.findByText('Aucun assistant connecté')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves the question closed when a list read before the disconnection answers after it', async () => {
    visitMe({ member: MEMBER });
    await userEvent.click(await screen.findByRole('button', { name: 'Déconnecter Claude' }));
    const answered = vi.fn();
    const answer = vi.mocked(fetch).getMockImplementation()!;
    let isFirstRead = true;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const request =
        input instanceof Request ? input : new Request(new URL(String(input), 'http://site'), init);
      if (!isFirstRead || request.method !== 'GET' || !request.url.endsWith('/assistant-grants')) {
        return await answer(input, init);
      }
      isFirstRead = false;
      await screen.findByText('Aucun assistant connecté');
      answered();
      return Response.json({ grants: [GRANT] });
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
      await Promise.resolve();
    });
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter' }));
    await vi.waitFor(() => {
      expect(answered).toHaveBeenCalledOnce();
    });
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve);
      });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the confirmation open when the assistant stays connected', async () => {
    visitMe({ member: MEMBER, refused: 'DELETE /api/assistant-grants/g1' });
    await userEvent.click(await screen.findByRole('button', { name: 'Déconnecter Claude' }));
    await userEvent.click(screen.getByRole('button', { name: 'Déconnecter' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Depuis le 17 janvier')).toBeTruthy();
  });

  it('copies the address to paste, and says when the browser refuses', async () => {
    const visitor = userEvent.setup();
    visitMe({ member: MEMBER });
    await visitor.click(screen.getByRole('button', { name: 'Copier' }));
    expect(await screen.findByRole('button', { name: 'Copié' })).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/mcp`);

    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('refused'));
    await visitor.click(screen.getByRole('button', { name: 'Copié' }));
    expect(await screen.findByText('Copie refusée. Sélectionne le texte.')).toBeTruthy();
  });
});
