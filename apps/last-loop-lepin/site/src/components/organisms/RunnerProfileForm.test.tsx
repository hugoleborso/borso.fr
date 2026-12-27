// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import english from '../../i18n/en.json';
import { i18next } from '../../i18n/i18n';
import type { RunnerProfileDto } from '../../lib/race.types';
import { RunnerProfileForm } from './RunnerProfileForm';

const SAVED: RunnerProfileDto = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '0612345678',
  phone: null,
  licenceOrPpsNumber: null,
};

// @FollowsBlueprint test-component-render
describe('RunnerProfileForm', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('sends only the detail its runner filled in', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal('fetch', async (_input: string | URL | Request, init?: RequestInit) => {
      if (typeof init?.body === 'string') sent.push(JSON.parse(init.body));
      return Response.json({ profile: SAVED });
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RunnerProfileForm
          profile={SAVED}
          requiresLicenceOrPps
          nextPath="/confirmation"
          isLatestAction
          onAttempt={() => null}
        />
      </QueryClientProvider>,
    );
    await userEvent.type(screen.getByLabelText(english.profile['licence-or-pps']), 'PPS-1');
    await userEvent.click(screen.getByRole('button', { name: english.shotgun.profile.save }));
    await waitFor(() => {
      expect(sent).toEqual([{ licenceOrPpsNumber: 'PPS-1', seen: { licenceOrPpsNumber: null } }]);
    });
  });
});
