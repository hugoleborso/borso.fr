// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import english from '../../i18n/en.json';
import { i18next } from '../../i18n/i18n';
import type { EditionSettingsDto } from '../../lib/race.types';
import { RegistrationSettingsForm } from './RegistrationSettingsForm';

const OPENED: EditionSettingsDto = {
  editionSlug: 'lepin-2027',
  shotgunOpensAt: null,
  soloSeats: 50,
  relaySeats: 0,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: 10_000,
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
  requiresLicenceOrPps: false,
  organiserEmails: ['orga@example.test'],
  stations: [],
};

function openForm(answers: readonly (Response | Error)[]): readonly unknown[] {
  const sent: unknown[] = [];
  const answersLeft = [...answers];
  vi.stubGlobal('fetch', async (_input: string | URL | Request, init?: RequestInit) => {
    if (typeof init?.body === 'string') sent.push(JSON.parse(init.body));
    const answer = answersLeft.shift() ?? Response.error();
    if (answer instanceof Error) throw answer;
    return answer;
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RegistrationSettingsForm settings={OPENED} locale="en" signedInEmail="orga@example.test" />
    </QueryClientProvider>,
  );
  return sent;
}

async function press(role: 'tab' | 'button', name: string): Promise<void> {
  await userEvent.click(screen.getByRole(role, { name }));
}

// @FollowsBlueprint test-component-render
describe('RegistrationSettingsForm', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('sends only what its author changed, and shows what another organiser saved meanwhile', async () => {
    const pricedByAnother = { ...OPENED, soloSeats: 51, priceCents: 5_000 };
    const sent = openForm([
      Response.json({ settings: pricedByAnother }),
      Response.json({ settings: { ...pricedByAnother, soloSeats: 52 } }),
    ]);
    const { config } = english.admin;
    const addSoloSeat = config.increase.replace('{{label}}', config['solo-seats']);

    await press('button', addSoloSeat);
    await press('button', config.save);
    await screen.findByText(config.saved);
    await press('tab', english.payment.eyebrow);
    expect(screen.getByLabelText<HTMLInputElement>(config.price).value).toBe('50');

    await press('tab', english.shotgun.title);
    await press('button', addSoloSeat);
    await press('button', config.save);
    await waitFor(() => {
      expect(sent).toEqual([
        { soloSeats: 51, seen: { soloSeats: 50 } },
        { soloSeats: 52, seen: { soloSeats: 51 } },
      ]);
    });
  });

  it('shows the seats another organiser saved first, and replaces them on a second press', async () => {
    const { config } = english.admin;
    const sent = openForm([
      Response.json({ error: 'change-conflict', fields: ['soloSeats'] }, { status: 409 }),
      Response.json({ settings: { ...OPENED, soloSeats: 70 } }),
      Response.json({ settings: { ...OPENED, soloSeats: 51 } }),
    ]);
    await press('button', config.increase.replace('{{label}}', config['solo-seats']));
    await press('button', config.save);
    const values = `${config['solo-seats']}: 70`;
    const refusal = english.common['changed-meanwhile'].replace('{{values}}', values);
    expect(await screen.findByText(refusal)).toBeDefined();
    expect(screen.queryByText(config.saved)).toBeNull();
    expect(screen.getByText('51')).toBeDefined();

    await press('button', config.save);
    await screen.findByText(config.saved);
    expect(sent.at(-1)).toEqual({ soloSeats: 51, seen: { soloSeats: 70 } });
    expect(screen.queryByText(refusal)).toBeNull();
  });

  it.each([
    [
      'a lost session',
      [Response.json({ error: 'sign-in-required' }, { status: 401 })],
      english.common['session-lost'],
    ],
    ['a lost network', [new TypeError('Failed to fetch')], english.common['no-connection']],
    [
      'an edition that is gone',
      [Response.json({ error: 'edition-not-found' }, { status: 404 })],
      english.admin.setup['edition-gone'],
    ],
    ['another failure', [new Response(null, { status: 500 })], english.common.error],
    [
      'seats changed meanwhile that cannot be read again',
      [
        Response.json({ error: 'change-conflict', fields: ['soloSeats'] }, { status: 409 }),
        new TypeError('Failed to fetch'),
      ],
      'Changed meanwhile. Submit again to see the new value.',
    ],
  ])('says %s in words, and keeps what was typed', async (_name, answers, message) => {
    const { config } = english.admin;
    openForm(answers);
    await press('button', config.increase.replace('{{label}}', config['solo-seats']));
    await press('button', config.save);
    expect(await screen.findByText(message)).toBeDefined();
    expect(screen.queryByText(config.saved)).toBeNull();
    expect(screen.getByText('51')).toBeDefined();
  });
});
