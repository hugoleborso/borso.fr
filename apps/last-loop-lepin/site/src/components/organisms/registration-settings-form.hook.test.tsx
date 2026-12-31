// @vitest-environment jsdom
import { digestTrack } from '@domain/track-digest.core';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import french from '../../i18n/fr.json';
import { i18next } from '../../i18n/i18n';
import { listPresent } from '../../lib/optional.utils';
import { useCurrentEdition } from '../../lib/queries/editions';
import { queryClient } from '../../lib/query-client.setup';
import type { EditionSettingsDto, RaceEditionDto } from '../../lib/race.types';
import type { AdminErrorMessage } from './admin-errors.core';
import { RefusalText } from './RefusalText';
import { useRegistrationSettingsForm } from './registration-settings-form.hook';
import { RegistrationConfigPanel } from './RegistrationConfigPanel';
import { SetupPanel } from './SetupPanel';

const EDITION: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Lépin 2027',
  startsAt: '2027-05-15T03:00:00.000Z',
  endsAt: '2027-05-15T18:00:00.000Z',
  sunriseAt: '2027-05-15T04:00:00.000Z',
  sunsetAt: '2027-05-15T19:00:00.000Z',
  intervalMinutes: 60,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};
const OTHER_TRACK = { ...EDITION.gpx, distanceMeters: 6_600, elevationGainMeters: 300 };
const OTHER_TRACK_DIGEST = digestTrack(OTHER_TRACK);

const SETTINGS: EditionSettingsDto = {
  editionSlug: EDITION.slug,
  shotgunOpensAt: null,
  soloSeats: 20,
  relaySeats: 4,
  relayTeamSize: 4,
  priceCents: null,
  relayPriceCents: null,
  requiresLicenceOrPps: false,
  stations: [],
  organiserEmails: [],
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
};

const NOW = new Date('2027-05-01T10:00:00Z');
const COLD_FIRST_RENDER = { timeout: 10_000 };
const PART_CHANGED = 'edition-part-changed';
const setup = french.admin.setup;
const config = french.admin.config;

const changedMeanwhile = (...names: readonly string[]) =>
  `Changé entre-temps : ${names.join(', ')}.`;

interface Server {
  edition: RaceEditionDto | null;
  settings: EditionSettingsDto;
}

const server: Server = { edition: EDITION, settings: SETTINGS };
const sent: unknown[] = [];
const answers: (() => Response | Promise<Response>)[] = [];

function answerNext(body: object, status = 200): void {
  answers.push(() => Response.json(body, { status }));
}

function answerSaved(edition: RaceEditionDto): void {
  answerNext({ edition, currentEdition: edition });
}

function answerNextOnceReleased(body: object): () => void {
  let release: () => void = vi.fn();
  answers.push(
    async () =>
      new Promise((resolve) => {
        release = () => {
          resolve(Response.json(body));
        };
      }),
  );
  return () => {
    release();
  };
}

function Panels() {
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  const current = useCurrentEdition();
  return (
    <>
      <RefusalText failure={failure} />
      {listPresent(current.data?.edition).map((edition) => (
        <div key={edition.slug}>
          <SetupPanel currentEdition={edition} locale="fr" now={NOW} onFailureChange={setFailure} />
          <RegistrationConfigPanel
            edition={edition}
            locale="fr"
            signedInEmail=""
            onFailureChange={setFailure}
          />
        </div>
      ))}
    </>
  );
}

function CreationPage() {
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  const current = useCurrentEdition();
  return (
    <>
      <RefusalText failure={failure} />
      {listPresent(current.data).map(({ edition }) => (
        <SetupPanel
          key="setup"
          currentEdition={edition}
          locale="fr"
          now={NOW}
          onFailureChange={setFailure}
        />
      ))}
    </>
  );
}

async function openPanels(): Promise<void> {
  render(
    <QueryClientProvider client={queryClient}>
      <Panels />
    </QueryClientProvider>,
  );
  await waitFor(() => {
    expect(document.forms).toHaveLength(2);
  }, COLD_FIRST_RENDER);
  screen.getByRole('button', { name: config.save });
  screen.getByRole('button', { name: setup['update-action'] });
}

async function readAgain(change: Partial<Server>): Promise<void> {
  Object.assign(server, change);
  await act(async () => {
    await queryClient.refetchQueries();
  });
}

const tap = async (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function retype(label: string, text: string): Promise<void> {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, text);
}

async function untilSent(count: number): Promise<void> {
  await waitFor(() => {
    expect(sent).toHaveLength(count);
  });
}

function expectField(label: string, value: string): void {
  expect(screen.getByLabelText(label)).toHaveProperty('value', value);
}

async function untilField(label: string, value: string): Promise<void> {
  await waitFor(() => {
    expectField(label, value);
  });
}

const addSoloSeat = async () => tap(`Augmenter ${config['solo-seats']}`);

function readSoloSeats(): string | null | undefined {
  return screen.getByRole('button', { name: `Diminuer ${config['solo-seats']}` }).nextElementSibling
    ?.textContent;
}

function readRelaySeats(): string | null | undefined {
  return screen.getByRole('button', { name: `Diminuer ${config['relay-seats']}` })
    .nextElementSibling?.textContent;
}

async function pickTrack(): Promise<void> {
  const field = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (field === null) throw new Error('no file field');
  await userEvent.upload(field, new File(['<gpx/>'], 'mine.gpx'));
}

function submitTheCreation(): void {
  const form = screen.getByRole('button', { name: setup['create-action'] }).closest('form');
  if (form === null) throw new Error('no creation form');
  fireEvent.submit(form);
}

const buildStation = (index: number) => ({
  id: `s${index}`,
  name: `S${index}`,
  distanceMeters: index,
});

// @FollowsBlueprint test-component-render
describe('two organisers who change one edition', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  beforeEach(() => {
    queryClient.clear();
    Object.assign(server, { edition: EDITION, settings: SETTINGS });
    sent.length = 0;
    answers.length = 0;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      if ((init?.method ?? 'GET') !== 'GET') {
        const body = await new Request('http://localhost', init).text();
        sent.push(body === '' ? null : JSON.parse(body));
        const answer = answers.shift();
        if (answer === undefined) throw new TypeError('Failed to fetch');
        return answer();
      }
      const { pathname } = new URL(
        input instanceof Request ? input.url : input,
        'http://localhost',
      );
      return Response.json(
        pathname.endsWith('/settings')
          ? { settings: server.settings }
          : { edition: server.edition },
      );
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('names the refused part of an edition, keeps what was typed, takes the rest, and sends it again', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    const current = { ...EDITION, displayName: 'Theirs', intervalMinutes: 45, gpx: OTHER_TRACK };
    answerNext({ error: PART_CHANGED, parts: ['displayName'], current }, 409);
    await tap(setup['update-action']);

    expect((await screen.findByRole('alert')).textContent).toBe(changedMeanwhile(setup.name));
    expectField(setup.name, 'Mine');
    expectField(setup.interval, '45');
    expect(screen.getByText(/^GPX · 6,6/)).toBeDefined();

    answerSaved({ ...current, displayName: 'Mine' });
    await tap(setup['update-action']);
    await untilSent(2);
    expect(sent).toMatchObject([
      { displayName: 'Mine', intervalMinutes: 60, seen: { displayName: 'Lépin 2027' } },
      {
        displayName: 'Mine',
        intervalMinutes: 45,
        seen: { displayName: 'Theirs', intervalMinutes: 45, trackDigest: OTHER_TRACK_DIGEST },
      },
    ]);
  });

  it('names every refused part, so that pressing again replaces none in silence', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    const edition = { ...EDITION, displayName: 'Theirs', intervalMinutes: 45 };
    const parts = ['displayName', 'intervalMinutes'];
    answerNext({ error: PART_CHANGED, parts, current: edition }, 409);
    await tap(setup['update-action']);
    expect((await screen.findByRole('alert')).textContent).toBe(
      changedMeanwhile(setup.name, setup.interval),
    );

    await addSoloSeat();
    const changed = [
      { part: 'soloSeats', stationName: null },
      { part: 'stations', stationName: 'Col' },
    ];
    answerNext({ error: PART_CHANGED, changed, current: { ...SETTINGS, soloSeats: 30 } }, 409);
    await tap(config.save);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        changedMeanwhile(config['solo-seats'], 'Col'),
      );
    });
    const save = screen.getByRole('button', { name: config.save });
    expect(save.closest('form')?.dataset.tight).toBe('true');
  });

  it('names the parts that fit on one line, and counts the others', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    const parts = ['displayName', 'startsAt', 'endsAt', 'intervalMinutes', 'track'];
    answerNext({ error: PART_CHANGED, parts, current: { ...EDITION, displayName: 'T' } }, 409);
    await tap(setup['update-action']);
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^Changé entre-temps : .+ \+\d\.$/,
    );
  });

  it('keeps what was typed when the start of the race is refused, and shows the race once it is started', async () => {
    vi.stubGlobal('confirm', () => true);
    await openPanels();
    await retype(setup.name, 'Mine');
    await tap(setup['start-action']);
    expect((await screen.findByRole('alert')).textContent).toBe(
      french['self-punch']['no-connection'],
    );
    expectField(setup.name, 'Mine');

    const release = answerNextOnceReleased({ currentEdition: { ...EDITION, status: 'live' } });
    await tap(setup['start-action']);
    expect(screen.getByRole('button', { name: setup.starting })).toHaveProperty('disabled', true);
    expectField(setup.name, 'Mine');
    await untilSent(2);
    release();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: setup.starting })).toBeNull();
      expect(screen.queryByRole('button', { name: setup['start-action'] })).toBeNull();
    });
  });

  it('says that the status changed when an old page starts a finished race, and shows it finished', async () => {
    vi.stubGlobal('confirm', () => true);
    await openPanels();
    const current = { ...EDITION, status: 'finished' } as const;
    server.edition = current;
    answerNext({ error: PART_CHANGED, parts: ['status'], current }, 409);
    await tap(setup['start-action']);
    expect((await screen.findByRole('alert')).textContent).toBe(changedMeanwhile('Statut'));
    expect(await screen.findByRole('button', { name: setup.reopen })).toBeDefined();
  });

  it('keeps a refused creation typed when another organiser made the first edition', async () => {
    server.edition = null;
    render(
      <QueryClientProvider client={queryClient}>
        <CreationPage />
      </QueryClientProvider>,
    );
    await screen.findByRole('button', { name: setup['create-action'] });
    await retype(setup.name, 'Mine');
    await pickTrack();
    server.edition = EDITION;
    answerNext({ error: 'edition-already-exists' }, 409);
    submitTheCreation();
    expect((await screen.findByRole('alert')).textContent).toBe(setup['slug-taken']);
    await screen.findByRole('button', { name: setup['new-edition-title'] });
    expectField(setup.name, 'Mine');
    expect(screen.getByText(/mine\.gpx/)).toBeDefined();
  });

  it('keeps the start entered in a creation when a read brings the edition of another organiser', async () => {
    server.edition = null;
    render(
      <QueryClientProvider client={queryClient}>
        <CreationPage />
      </QueryClientProvider>,
    );
    await screen.findByRole('button', { name: setup['create-action'] });
    const [day] = screen.getAllByRole('spinbutton');
    if (day === undefined) throw new Error('no day to change');
    await userEvent.type(day, '{ArrowUp}');
    const typedDay = day.textContent;
    await readAgain({ edition: EDITION });
    expect(await screen.findByRole('button', { name: setup['new-edition-title'] })).toBeDefined();
    expect(screen.getByRole('button', { name: setup['create-action'] })).toBeDefined();
    expect(screen.getAllByRole('spinbutton')[0]?.textContent).toBe(typedDay);
    await tap(setup['current-edition-title']);
    expect(await screen.findByRole('button', { name: setup['update-action'] })).toBeDefined();
  });

  it.each([
    ['the one created', 'lepin-2026'],
    ['one another organiser made', 'lepin-2027'],
  ])(
    'opens the edition the server names after a first creation, %s, then follows it',
    async (_which, slug) => {
      server.edition = null;
      render(
        <QueryClientProvider client={queryClient}>
          <CreationPage />
        </QueryClientProvider>,
      );
      await screen.findByRole('button', { name: setup['create-action'] });
      await pickTrack();
      const named = { ...EDITION, slug, displayName: 'Named' };
      answerSaved(named);
      server.edition = named;
      submitTheCreation();
      await untilField(setup.name, 'Named');
      expect(screen.getByRole('button', { name: setup['update-action'] })).toBeDefined();

      vi.stubGlobal('confirm', () => true);
      answerNext({ currentEdition: { ...EDITION, slug: 'lepin-2028', displayName: 'Lépin 2028' } });
      await tap(setup.delete);
      await untilField(setup.name, 'Lépin 2028');
      expect(screen.getByRole('button', { name: setup['update-action'] })).toBeDefined();
    },
  );

  it('moves to the edition the server names once the race is finished', async () => {
    vi.stubGlobal('confirm', () => true);
    const next = { ...EDITION, slug: 'lepin-2028', displayName: 'Lépin 2028' };
    server.edition = { ...EDITION, status: 'live' };
    render(
      <QueryClientProvider client={queryClient}>
        <Panels />
      </QueryClientProvider>,
    );
    const finish = french.admin.setup['finish-race'];
    const release = answerNextOnceReleased({ currentEdition: next });
    await userEvent.click(await screen.findByRole('button', { name: finish }));
    await untilSent(1);
    expect(screen.getByRole('button', { name: setup.updating })).toHaveProperty('disabled', true);
    release();
    await untilField(setup.name, 'Lépin 2028');
  });

  it('shows the edition started when it started while its change was typed', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    server.edition = { ...EDITION, status: 'live' };
    answerNext({ error: 'edition-already-started' }, 409);
    await tap(setup['update-action']);
    expect((await screen.findByRole('alert')).textContent).toBe(setup['edit-locked']);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: setup['update-action'] })).toBeNull();
    });
  });

  it('says once, under the dates, that the merged schedule would end before it starts', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    const current = { ...EDITION, startsAt: '2027-05-15T19:00:00.000Z', intervalMinutes: 45 };
    answerNext({ error: 'x', reason: 'ends-before-start', current }, 400);
    await tap(setup['update-action']);
    expect((await screen.findByRole('alert')).textContent).toBe(setup['ends-before-start']);
    expectField(setup.interval, '45');
    expectField(setup.name, 'Mine');
  });

  it('keeps the picked track with the one it replaces, whatever is read or refused meanwhile', async () => {
    await openPanels();
    await pickTrack();
    const current = { ...EDITION, gpx: OTHER_TRACK };
    await readAgain({ edition: current });
    answerNext({ error: PART_CHANGED, parts: ['track'], current }, 409);
    await tap(setup['update-action']);
    expect((await screen.findByRole('alert')).textContent).toBe(changedMeanwhile(setup.gpx));
    expect(screen.getByText(/mine\.gpx/)).toBeDefined();

    answerSaved(current);
    await tap(setup['update-action']);
    await untilSent(2);
    expect(sent).toMatchObject([
      { gpxXml: '<gpx/>', seen: { trackDigest: digestTrack(EDITION.gpx) } },
      { gpxXml: '<gpx/>', seen: { trackDigest: OTHER_TRACK_DIGEST } },
    ]);
    await waitFor(() => {
      expect(screen.queryByText(/mine\.gpx/)).toBeNull();
    });
  });

  it('holds the edition that was saved, then follows a newer read, until a field is touched', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    const merged = { ...EDITION, displayName: 'Mine', intervalMinutes: 45 };
    answerSaved(merged);
    server.edition = merged;
    await tap(setup['update-action']);
    await untilField(setup.interval, '45');
    expectField(setup.name, 'Mine');

    await readAgain({ edition: { ...merged, displayName: 'Theirs' } });
    await untilField(setup.name, 'Theirs');

    await retype(setup.interval, '30');
    await readAgain({ edition: { ...merged, displayName: 'Theirs again' } });
    expectField(setup.name, 'Theirs');
    await tap(setup['update-action']);
    await untilSent(2);
    expect(sent[1]).toMatchObject({
      displayName: 'Theirs',
      intervalMinutes: 30,
      seen: { displayName: 'Theirs', intervalMinutes: 45 },
    });
  });

  it('keeps what is typed while the edition is being saved', async () => {
    await openPanels();
    await retype(setup.name, 'Mine');
    const saved = { ...EDITION, displayName: 'Mine' };
    const release = answerNextOnceReleased({ edition: saved, currentEdition: saved });
    await tap(setup['update-action']);
    await untilSent(1);
    await userEvent.type(screen.getByLabelText(setup.name), ' two');
    server.edition = { ...EDITION, displayName: 'Mine' };
    await act(async () => {
      release();
      await Promise.resolve();
    });
    await screen.findByRole('button', { name: setup['update-action'] });
    await readAgain({ edition: { ...EDITION, displayName: 'Theirs' } });
    expectField(setup.name, 'Mine two');
    await tap(setup['update-action']);
    await untilSent(2);
    expect(sent[1]).toMatchObject({ displayName: 'Mine two', seen: { displayName: 'Mine' } });
  });

  it('names the refused setting, keeps what was typed, takes the rest, and sends it again', async () => {
    await openPanels();
    await addSoloSeat();
    const current = { ...SETTINGS, soloSeats: 30, relaySeats: 8 };
    answerNext(
      { error: PART_CHANGED, changed: [{ part: 'soloSeats', stationName: null }], current },
      409,
    );
    await tap(config.save);

    expect((await screen.findByRole('alert')).textContent).toBe(
      changedMeanwhile(config['solo-seats']),
    );
    expect([readSoloSeats(), readRelaySeats()]).toEqual(['21', '8']);

    answerNext({ settings: { ...current, soloSeats: 21 } });
    await tap(config.save);
    await untilSent(2);
    expect(sent).toMatchObject([
      { soloSeats: 21, relaySeats: 4, seen: { soloSeats: 20, relaySeats: 4 } },
      { soloSeats: 21, relaySeats: 8, seen: { soloSeats: 30, relaySeats: 8 } },
    ]);
  });

  it('says how many stations fit, and saves again once one is removed', async () => {
    const seen = Array.from({ length: 29 }, (_, index) => buildStation(index));
    server.settings = { ...SETTINGS, stations: seen };
    await openPanels();
    await userEvent.click(screen.getByRole('tab', { name: config.stations }));
    await retype(config['station-name'], 'Mine');
    await retype(config['station-kilometres'], '2');
    await tap(config['add-station']);
    const current = { ...SETTINGS, stations: [...seen, buildStation(29)] };
    const changed = [{ part: 'stations', stationName: null }];
    answerNext({ error: PART_CHANGED, changed, current }, 409);
    await tap(config.save);

    const add = await screen.findByRole('button', { name: '30 postes au plus' });
    expect(add).toHaveProperty('disabled', true);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: config.save })).toHaveProperty('disabled', true);
    });
    await tap('Retirer S3');
    answerNext({ settings: current });
    await tap(config.save);
    await untilSent(2);
  });

  it('offers a 30th station or organiser, and no 31st', async () => {
    const organiserEmails = Array.from({ length: 29 }, (_, index) => `o${index}@example.test`);
    const stations = Array.from({ length: 29 }, (_, index) => buildStation(index));
    server.settings = { ...SETTINGS, stations, organiserEmails };
    await openPanels();
    await userEvent.click(screen.getByRole('tab', { name: config.stations }));
    await retype(config['station-name'], 'Last');
    await retype(config['station-kilometres'], '2');
    await tap(config['add-station']);
    expect(screen.getByRole('button', { name: '30 postes au plus' })).toHaveProperty(
      'disabled',
      true,
    );
    await userEvent.click(screen.getByRole('tab', { name: config['organisers-tab'] }));
    await retype(config['organiser-email'], 'last@example.test');
    await tap(config['add-organiser']);
    expect(screen.getByRole('button', { name: '30 organisateurs au plus' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: config.save })).toHaveProperty('disabled', false);
  });

  it('takes no text longer than the server does', async () => {
    await openPanels();
    expect(screen.getByLabelText(setup.name)).toHaveProperty('maxLength', 120);
    expect(screen.getByLabelText(setup.slug)).toHaveProperty('maxLength', 64);
    await userEvent.click(screen.getByRole('tab', { name: /^Paiement/ }));
    expect(screen.getByLabelText(config.wero)).toHaveProperty('maxLength', 80);
    expect(screen.getByLabelText(config.whatsapp)).toHaveProperty('maxLength', 500);
    await userEvent.click(screen.getByRole('tab', { name: config.stations }));
    expect(screen.getByLabelText(config['station-name'])).toHaveProperty('maxLength', 80);
  });

  it('holds the settings that were saved, then follows a newer read, until a field is touched', async () => {
    await openPanels();
    expect(screen.queryByText(config.saved)).toBeNull();
    await addSoloSeat();
    const merged = { ...SETTINGS, soloSeats: 21, relaySeats: 8 };
    answerNext({ settings: merged });
    await tap(config.save);
    expect(await screen.findByText(config.saved)).toBeDefined();
    expect([readSoloSeats(), readRelaySeats()]).toEqual(['21', '8']);

    await readAgain({ settings: { ...merged, soloSeats: 40 } });
    await waitFor(() => {
      expect(readSoloSeats()).toBe('40');
    });

    await addSoloSeat();
    await readAgain({ settings: { ...merged, soloSeats: 50 } });
    await tap(config.save);
    await untilSent(2);
    expect(sent[1]).toMatchObject({ soloSeats: 41, relaySeats: 8, seen: { soloSeats: 40 } });
  });

  it('keeps what is typed while the settings are being saved', async () => {
    await openPanels();
    await addSoloSeat();
    const saved = { ...SETTINGS, soloSeats: 21 };
    const release = answerNextOnceReleased({ settings: saved });
    await tap(config.save);
    await untilSent(1);
    await addSoloSeat();
    await act(async () => {
      release();
      await Promise.resolve();
    });
    await screen.findByText(config.saved);
    await readAgain({ settings: { ...saved, soloSeats: 40 } });
    expect(readSoloSeats()).toBe('22');
    await tap(config.save);
    await untilSent(2);
    expect(sent[1]).toMatchObject({ soloSeats: 22, seen: { soloSeats: 21 } });
  });

  it('keeps a refused setting over a newer read, and no longer says that an earlier save went through', async () => {
    await openPanels();
    await addSoloSeat();
    const saved = { ...SETTINGS, soloSeats: 21 };
    answerNext({ settings: saved });
    await tap(config.save);
    await screen.findByText(config.saved);

    await addSoloSeat();
    const current = { ...saved, soloSeats: 30 };
    answerNext(
      { error: PART_CHANGED, changed: [{ part: 'soloSeats', stationName: null }], current },
      409,
    );
    await tap(config.save);
    await screen.findByRole('alert');
    expect(screen.queryByText(config.saved)).toBeNull();
    await readAgain({ settings: { ...saved, soloSeats: 50 } });
    expect(readSoloSeats()).toBe('22');
  });

  it('says that a save runs until its answer, and that it was refused until the next is taken', async () => {
    const { result } = renderHook(() => useRegistrationSettingsForm(SETTINGS, vi.fn()), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    const save = async () => {
      await act(async () => {
        await result.current.form.handleSubmit();
      });
    };
    expect(result.current).toMatchObject({ isSaving: false, isRefused: false });

    answerNext({ error: PART_CHANGED, changed: [], current: SETTINGS }, 409);
    await save();
    await waitFor(() => {
      expect(result.current).toMatchObject({ isSaving: false, isRefused: true });
    });

    const release = answerNextOnceReleased({ settings: SETTINGS });
    const saving = save();
    await waitFor(() => {
      expect(result.current.isSaving).toBe(true);
    });
    release();
    await saving;
    await waitFor(() => {
      expect(result.current).toMatchObject({ isSaving: false, isRefused: false });
    });
  });
});
