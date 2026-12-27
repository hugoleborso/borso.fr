// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import english from '../../i18n/en.json';
import { i18next } from '../../i18n/i18n';
import type { PublicRegistrationSettingsDto, RunnerProfileDto } from '../../lib/race.types';
import { RunnerProfileForm } from './RunnerProfileForm';
import { ShotgunForm } from './ShotgunForm';
import { TeamJoinForm } from './TeamJoinForm';

const SAVED: RunnerProfileDto = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '0612345678',
  phone: null,
  licenceOrPpsNumber: null,
};

const SETTINGS: PublicRegistrationSettingsDto = {
  editionSlug: 'lepin-2027',
  shotgunOpensAt: '2027-01-17T11:00:00.000Z',
  soloSeats: 50,
  relaySeats: 0,
  soloSeatsLeft: 50,
  relaySeatsLeft: 0,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: null,
  requiresLicenceOrPps: false,
  stations: [],
};

const TEAM_FORM = (
  <TeamJoinForm
    teamCode="7K2Q"
    editionSlug="lepin-2027"
    profile={SAVED}
    requiresLicenceOrPps={false}
    waiverVersion="1"
    roster={null}
  />
);

const PROFILE_FORM = (
  <RunnerProfileForm
    profile={SAVED}
    requiresLicenceOrPps={false}
    nextPath="/confirmation"
    isLatestAction
    onAttempt={() => null}
  />
);

const SHOTGUN_FORM = (
  <ShotgunForm
    editionSlug="lepin-2027"
    settings={SETTINGS}
    profile={SAVED}
    waiverVersion="1"
    isOpen
    isSignedIn
    card={null}
    choice={{ kind: 'solo', teamName: '' }}
    onChoiceChange={() => null}
    isLatestAction
    onAttempt={() => null}
  />
);

const profileChangeSchema = z.looseObject({ phone: z.string().nullable() });

function openForm(form: ReactNode): readonly unknown[] {
  const savedProfiles: unknown[] = [];
  let stored = SAVED;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : `${input}`;
    if (!url.endsWith('/api/me/profile')) {
      return Response.json({ error: 'team-full' }, { status: 409 });
    }
    if (typeof init?.body === 'string') {
      const change = profileChangeSchema.parse(JSON.parse(init.body));
      savedProfiles.push(change);
      stored = { ...stored, ...change };
    }
    return Response.json({ profile: stored });
  });
  render(<QueryClientProvider client={new QueryClient()}>{form}</QueryClientProvider>);
  return savedProfiles;
}

async function press(role: 'tab' | 'button' | 'checkbox', name: string): Promise<void> {
  await userEvent.click(screen.getByRole(role, { name }));
}

// @FollowsBlueprint test-component-render
describe('a profile saved before a refused place', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    ['TeamJoinForm', TEAM_FORM, english.team.tab, english.team.join],
    ['ShotgunForm', SHOTGUN_FORM, english.shotgun.tabs.bib, english.shotgun.submit],
  ])(
    'is sent again by %s once its runner takes a detail back',
    async (_name, form, main, submit) => {
      const savedProfiles = openForm(form);
      await press('tab', english.shotgun.tabs.details);
      await userEvent.type(screen.getByLabelText(english.profile.phone), '0700000000');
      await press('tab', main);
      await press('checkbox', english.waiver.consent);
      await press('button', submit);
      await waitFor(() => {
        expect(screen.getByRole('button', { name: submit })).toHaveProperty('disabled', false);
        expect(savedProfiles).toEqual([{ phone: '0700000000', seen: { phone: null } }]);
      });
      await press('tab', english.shotgun.tabs.details);
      await userEvent.clear(screen.getByLabelText(english.profile.phone));
      await press('tab', main);
      await press('button', submit);
      await waitFor(() => {
        expect(savedProfiles.at(-1)).toEqual({ phone: null, seen: { phone: '0700000000' } });
      });
    },
  );
});

describe('a profile changed meanwhile on another device', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    ['TeamJoinForm', TEAM_FORM, english.team.tab, english.team.join],
    ['ShotgunForm', SHOTGUN_FORM, english.shotgun.tabs.bib, english.shotgun.submit],
    ['RunnerProfileForm', PROFILE_FORM, null, english.shotgun.profile.save],
  ])('is said by %s, which asks for no place', async (_name, form, main, submit) => {
    const sent: string[] = [];
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
      const method = init?.method ?? 'GET';
      sent.push(`${method} ${pathname}`);
      if (method === 'GET') return Response.json({ profile: { ...SAVED, phone: '0611111111' } });
      return Response.json({ error: 'change-conflict', fields: ['phone'] }, { status: 409 });
    });
    render(<QueryClientProvider client={new QueryClient()}>{form}</QueryClientProvider>);
    if (main !== null) await press('tab', english.shotgun.tabs.details);
    await userEvent.type(screen.getByLabelText(english.profile.phone), '0700000000');
    if (main !== null) {
      await press('tab', main);
      await press('checkbox', english.waiver.consent);
    }
    await press('button', submit);
    expect(
      await screen.findByText(
        'Changed meanwhile (Your phone: 0611111111). Submit again to replace.',
      ),
    ).toBeDefined();
    expect(sent).toEqual(['PUT /api/me/profile', 'GET /api/me/profile']);
    if (main !== null) await press('tab', english.shotgun.tabs.details);
    expect(screen.getByLabelText<HTMLInputElement>(english.profile.phone).value).toBe('0700000000');
  });

  it.each([
    [
      'a lost session',
      async () => Response.json({ error: 'sign-in-required' }, { status: 401 }),
      english.admin['session-expired'],
    ],
    [
      'a lost network',
      async () => Promise.reject(new TypeError('Failed to fetch')),
      english['self-punch']['no-connection'],
    ],
  ])(
    'says %s in words on the three forms, and keeps what was typed',
    async (_name, answer, message) => {
      for (const [form, main, submit] of [
        [TEAM_FORM, english.team.tab, english.team.join],
        [SHOTGUN_FORM, english.shotgun.tabs.bib, english.shotgun.submit],
        [PROFILE_FORM, null, english.shotgun.profile.save],
      ] as const) {
        vi.stubGlobal('fetch', answer);
        render(<QueryClientProvider client={new QueryClient()}>{form}</QueryClientProvider>);
        if (main !== null) await press('tab', english.shotgun.tabs.details);
        await userEvent.type(screen.getByLabelText(english.profile.phone), '0700000000');
        if (main !== null) {
          await press('tab', main);
          await press('checkbox', english.waiver.consent);
        }
        await press('button', submit);
        expect(await screen.findByText(message)).toBeDefined();
        if (main !== null) await press('tab', english.shotgun.tabs.details);
        expect(screen.getByLabelText<HTMLInputElement>(english.profile.phone).value).toBe(
          '0700000000',
        );
        cleanup();
      }
    },
  );

  it('is said when the profile cannot be read again', async () => {
    vi.stubGlobal('fetch', async (_input: string | URL | Request, init?: RequestInit) => {
      if (init?.method !== 'PUT') throw new TypeError('Failed to fetch');
      return Response.json({ error: 'change-conflict', fields: ['phone'] }, { status: 409 });
    });
    render(<QueryClientProvider client={new QueryClient()}>{PROFILE_FORM}</QueryClientProvider>);
    await userEvent.type(screen.getByLabelText(english.profile.phone), '0700000000');
    await press('button', english.shotgun.profile.save);
    expect(
      await screen.findByText('Changed meanwhile. Submit again to see the new value.'),
    ).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>(english.profile.phone).value).toBe('0700000000');
  });
});
