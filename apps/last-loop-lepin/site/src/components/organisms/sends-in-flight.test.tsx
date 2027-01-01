// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Dispatch, type ReactNode, type SetStateAction, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n';
import type {
  AdminRegistrationRowDto,
  RaceEditionDto,
  RankedRunnerDto,
} from '../../lib/race.types';
import { RefusalText } from './RefusalText';
import type { AdminErrorMessage } from './admin-errors.core';
import { CorrectionPanel } from './CorrectionPanel';
import { DidNotFinishPanel } from './DidNotFinishPanel';
import { PunchPanel } from './PunchPanel';
import { RegistrationsPanel } from './RegistrationsPanel';

const EDITION: RaceEditionDto = {
  slug: 'lepin-2026',
  displayName: 'Last Loop Lépin 2026',
  startsAt: '2026-06-13T04:00:00.000Z',
  endsAt: '2026-06-13T20:00:00.000Z',
  sunriseAt: '2026-06-13T03:45:00.000Z',
  sunsetAt: '2026-06-13T19:45:00.000Z',
  intervalMinutes: 60,
  status: 'live',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};
const STATIONS = [
  { id: 'col', name: 'Col de la Crusille', distanceMeters: 2_400 },
  { id: 'lac', name: 'Lac', distanceMeters: 4_000 },
];

function buildEntry(
  slug: string,
  bib: number,
  status: RankedRunnerDto['status'] = { kind: 'in-race', lastLoop: 0 },
): RankedRunnerDto {
  return {
    runner: {
      editionSlug: EDITION.slug,
      slug,
      displayName: slug,
      photoKey: null,
      photoUrl: null,
      bib,
    },
    rank: bib,
    status,
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

const IN_RACE = [buildEntry('Alice', 1), buildEntry('Bruno', 2)];
const LATE = { kind: 'dnf', outAtLoop: 1, reason: 'late' } as const;
const PUNCHES = ['first', 'second'].map((id, index) => ({
  id,
  loopIndex: index + 1,
  finishedAt: '2026-06-13T05:00:00.000Z',
  voidedAt: null,
}));

const REGISTRATIONS = ['Alice', 'Bruno'].map((displayName, index): AdminRegistrationRowDto => ({
  requestId: `request-${displayName}`,
  kind: 'solo',
  status: 'confirmed',
  rank: index + 1,
  requestedAt: '2026-05-01T10:00:00.000Z',
  deadline: null,
  displayName,
  email: `${displayName}@example.test`,
  usesPassword: false,
  teamName: null,
  teamCompleteness: null,
  paymentReference: '3L-7K2Q',
  paymentStatus: 'paid',
  transferDeclaredAt: null,
  paidAt: null,
  refundedAt: null,
  hasSignedWaiver: true,
  bibLabel: null,
}));

const ANSWER_BY_READ: Readonly<Record<string, unknown>> = {
  [`/api/editions/${EDITION.slug}/registration`]: { registration: { stations: STATIONS } },
  [`/api/editions/${EDITION.slug}/runners`]: { runners: [IN_RACE[0]?.runner] },
  [`/api/standings/${EDITION.slug}/events`]: { loopFinishes: [] },
};

interface HeldSend {
  readonly path: string;
  readonly body: string;
  readonly answer: (response: Response) => void;
}

const heldSends: HeldSend[] = [];

async function answerReadsAndHoldSends(input: string | URL, init?: RequestInit) {
  const request = new Request(new URL(String(input), 'http://test'), init);
  const path = new URL(request.url).pathname;
  if (request.method !== 'GET') {
    const body = await request.text();
    return new Promise<Response>((answer) => {
      heldSends.push({ path, body, answer });
    });
  }
  if (path.endsWith('/registrations')) return Response.json({ registrations: REGISTRATIONS });
  if (path.includes('/passages')) return Response.json({ passages: [] });
  return Response.json(ANSWER_BY_READ[path] ?? { punches: PUNCHES });
}

const listRunnersSent = () =>
  IN_RACE.map(({ runner }) => runner.slug).filter((slug) =>
    heldSends.some(({ body }) => body.includes(slug)),
  );

async function answerSend(text: string, response: Response): Promise<void> {
  const held = heldSends.find(({ path, body }) => `${path}${body}`.includes(text));
  if (held === undefined) throw new Error(`no send about ${text}`);
  await act(async () => {
    held.answer(response);
    await Promise.resolve();
  });
}

type ReportFailure = Dispatch<SetStateAction<AdminErrorMessage | null>>;

function AdminScreen({ panel }: { readonly panel: (report: ReportFailure) => ReactNode }) {
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  return (
    <>
      <RefusalText failure={failure} />
      {panel(setFailure)}
    </>
  );
}

function open(panel: (report: ReportFailure) => ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminScreen panel={panel} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const refuse = () => Response.json({ error: 'refused' }, { status: 500 });
const readAlert = () => screen.queryByRole('alert')?.textContent;
const REFUSED = 'Something went wrong. Try again.';

function openPunchPanel() {
  return open((report) => (
    <PunchPanel
      edition={EDITION}
      ranked={IN_RACE}
      now={new Date(EDITION.startsAt)}
      isFinishPrompted={false}
      isFailureShown={false}
      onFailureChange={report}
    />
  ));
}

function openDidNotFinishPanel(ranked: readonly RankedRunnerDto[]) {
  return open((report) => (
    <DidNotFinishPanel
      edition={EDITION}
      ranked={ranked}
      isFinishPrompted={false}
      onFailureChange={report}
    />
  ));
}

function openCorrections() {
  return open((report) => <CorrectionPanel edition={EDITION} onFailureChange={report} />);
}

const findTile = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name: new RegExp(`^Punch .*${name}`) });

async function punchBothOnKeypad() {
  const user = openPunchPanel();
  await user.click(screen.getByRole('button', { name: /keypad/i }));
  for (const digit of ['1', '2']) {
    await user.click(screen.getByRole('button', { name: `Digit ${digit}` }));
    await user.click(screen.getByRole('button', { name: /^punch$/i }));
  }
  await vi.waitFor(() => expect(listRunnersSent()).toEqual(['Alice', 'Bruno']));
  return user;
}

function listHeldButtons(name: string): readonly boolean[] {
  const row = screen.getByText(name).closest('li');
  if (row === null) throw new Error(`no row for ${name}`);
  return within(row)
    .getAllByRole<HTMLButtonElement>('button')
    .map((button) => button.disabled);
}

// @FollowsBlueprint test-component-render
describe('a send in flight on the race screens', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', answerReadsAndHoldSends);
    vi.stubGlobal('confirm', () => true);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    heldSends.splice(0);
  });

  it('punches a second runner tapped while the first is being punched', async () => {
    const user = openPunchPanel();
    await user.click(findTile('Alice'));
    await user.click(findTile('Bruno'));
    await vi.waitFor(() => expect(listRunnersSent()).toEqual(['Alice', 'Bruno']));
  });

  it('keeps every tile at its place, so a second tap at the same place punches nobody else', async () => {
    const user = openPunchPanel();
    const listTiles = () =>
      screen.getAllByRole('button', { name: /^Punch ./ }).map((tile) => tile.textContent);
    const before = listTiles();
    await user.dblClick(findTile('Alice'));
    await vi.waitFor(() => expect(heldSends).toHaveLength(1));
    await answerSend('Alice', Response.json({ punch: { id: 'alice-1' } }));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeDefined();
    expect(listTiles()).toEqual(before);
    expect([findTile('Alice').disabled, findTile('Bruno').disabled]).toEqual([true, false]);
    expect(listRunnersSent()).toEqual(['Alice']);
  });

  it('punches a second bib typed on the keypad while the first is being punched', async () => {
    await punchBothOnKeypad();
    expect(listRunnersSent()).toEqual(['Alice', 'Bruno']);
  });

  it('holds the first runner until his own answer, even once the second is answered', async () => {
    const user = openPunchPanel();
    await user.click(findTile('Alice'));
    await user.click(findTile('Bruno'));
    await vi.waitFor(() => expect(listRunnersSent()).toEqual(['Alice', 'Bruno']));
    await answerSend('Bruno', Response.json({ punch: { id: 'bruno-1' } }));
    await user.click(screen.getByRole('button', { name: 'Punched · 2' }));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeDefined();
    expect([findTile('Alice').disabled, findTile('Bruno').disabled]).toEqual([true, false]);
  });

  it('holds a runner whose passage is being recorded at that station alone', async () => {
    const user = openPunchPanel();
    await user.selectOptions(await screen.findByRole('combobox'), 'col');
    await user.click(findTile('Alice'));
    await user.click(screen.getByRole('button', { name: 'Punched · 1' }));
    expect(findTile('Alice').disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: /^To punch/ }));
    expect(findTile('Bruno').disabled).toBe(false);
    await user.selectOptions(screen.getByRole('combobox'), 'lac');
    expect(findTile('Alice').disabled).toBe(false);
  });

  it('leaves the other punches of a runner free while one is being cancelled', async () => {
    const user = openCorrections();
    await user.click(await screen.findByRole('button', { name: /Alice/ }));
    const [first] = await screen.findAllByRole('button', { name: 'Cancel' });
    if (first === undefined) throw new Error('no punch to cancel');
    await user.click(first);
    const left = await screen.findAllByRole<HTMLButtonElement>('button', { name: 'Cancel' });
    await vi.waitFor(() => expect(heldSends).toHaveLength(1));
    expect(left.map((button) => button.disabled)).toEqual([false]);
  });

  it('holds the registration being marked alone, and names it when it is refused', async () => {
    const user = open((report) => (
      <RegistrationsPanel edition={EDITION} locale="en" failure={null} onFailureChange={report} />
    ));
    const [first] = await screen.findAllByRole('button', { name: 'Mark refunded' });
    if (first === undefined) throw new Error('no registration to refund');
    await user.click(first);
    await vi.waitFor(() => expect(heldSends).toHaveLength(1));
    expect(new Set(listHeldButtons('Alice'))).toEqual(new Set([true]));
    expect(new Set(listHeldButtons('Bruno'))).toEqual(new Set([false]));
    await answerSend('request-Alice', refuse());
    await vi.waitFor(() => expect(readAlert()).toBe(`Alice · ${REFUSED}`));
  });

  it.each([
    { act: 'confirmed out', view: /^To confirm/, action: 'Confirm out', status: LATE },
    { act: 'let through', view: /^DNF/, action: 'Let through (1 h)', status: LATE },
    {
      act: 'withdrawn',
      view: /^In race/,
      action: 'Record withdrawal',
      status: { kind: 'in-race', lastLoop: 1 } as const,
    },
  ])(
    'holds the buttons of the runner being $act alone, and names him when it is refused',
    async ({ view, action, status }) => {
      const user = openDidNotFinishPanel([
        buildEntry('Alice', 1, status),
        buildEntry('Bruno', 2, status),
      ]);
      await user.click(screen.getByRole('button', { name: view }));
      const [first] = screen.getAllByRole('button', { name: action });
      if (first === undefined) throw new Error(`no « ${action} »`);
      await user.click(first);
      await vi.waitFor(() => expect(heldSends).toHaveLength(1));
      expect(new Set(listHeldButtons('Alice'))).toEqual(new Set([true]));
      expect(new Set(listHeldButtons('Bruno'))).toEqual(new Set([false]));
      await answerSend('Alice', refuse());
      await vi.waitFor(() => expect(readAlert()).toBe(`Alice · ${REFUSED}`));
    },
  );

  it.each([
    { place: 'grid', station: null },
    { place: 'grid at a station', station: 'col' },
  ])(
    'names the runner refused on the $place, after another one was punched',
    async ({ station }) => {
      const user = openPunchPanel();
      if (station !== null) await user.selectOptions(await screen.findByRole('combobox'), station);
      await user.click(findTile('Alice'));
      await user.click(findTile('Bruno'));
      await vi.waitFor(() => expect(listRunnersSent()).toEqual(['Alice', 'Bruno']));
      await answerSend('Bruno', Response.json({ punch: { id: 'bruno-1' } }));
      await answerSend('Alice', refuse());
      await vi.waitFor(() => expect(readAlert()).toBe(`Alice · ${REFUSED}`));
      expect(findTile('Alice').disabled).toBe(false);
    },
  );

  it('names the runner refused on the keypad, after another one was punched', async () => {
    const user = await punchBothOnKeypad();
    await answerSend('Alice', refuse());
    await vi.waitFor(() => expect(readAlert()).toBe(`Alice · ${REFUSED}`));
    await user.click(screen.getByRole('button', { name: 'Digit 1' }));
    await user.click(screen.getByRole('button', { name: /^punch$/i }));
    expect(readAlert()).toBeUndefined();
  });

  it('names both runners when both are refused, even for two reasons', async () => {
    await punchBothOnKeypad();
    await answerSend('Bruno', Response.json({ error: 'already-out' }, { status: 400 }));
    await vi.waitFor(() => expect(readAlert()).toBe('Bruno · Already out.'));
    await answerSend('Alice', refuse());
    await vi.waitFor(() => expect(readAlert()).toBe(`Bruno, Alice · ${REFUSED}`));
  });

  it('brings a cancelled punch back on its own refusal, while another is being cancelled', async () => {
    const user = openCorrections();
    await user.click(await screen.findByRole('button', { name: /Alice/ }));
    for (const left of [1, 0]) {
      const [cancel] = await screen.findAllByRole('button', { name: 'Cancel' });
      if (cancel === undefined) throw new Error('no punch to cancel');
      await user.click(cancel);
      await vi.waitFor(() =>
        expect(screen.queryAllByRole('button', { name: 'Cancel' })).toHaveLength(left),
      );
    }
    await answerSend('first', refuse());
    await vi.waitFor(() => expect(readAlert()).toBe(`Alice · ${REFUSED}`));
    await vi.waitFor(() => expect(screen.queryByText('L1')).not.toBeNull());
    expect(screen.queryByText('L2')).toBeNull();
    await answerSend('second', Response.json({ punch: { id: 'second' } }));
    expect([screen.queryByText('L1') === null, screen.queryByText('L2') === null]).toEqual([
      false,
      true,
    ]);
  });
});
