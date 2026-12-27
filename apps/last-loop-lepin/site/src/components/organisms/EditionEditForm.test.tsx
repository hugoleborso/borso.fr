// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import english from '../../i18n/en.json';
import { i18next } from '../../i18n/i18n';
import type { RaceEditionDto } from '../../lib/race.types';
import { EditionEditForm } from './EditionEditForm';

const TRACK = '<gpx/>';

const OPENED: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Last Loop Lépin 2027',
  startsAt: '2027-05-15T04:00:00.000Z',
  endsAt: '2027-05-15T20:00:00.000Z',
  sunriseAt: '2027-05-15T04:05:00.000Z',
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

const RENAMED_BY_ANOTHER: RaceEditionDto = { ...OPENED, displayName: 'Renamed by another' };

function openForm(answers: readonly Response[] = []) {
  const sent: unknown[] = [];
  const answersLeft = [...answers];
  vi.stubGlobal('fetch', async (_input: string | URL | Request, init?: RequestInit) => {
    if (typeof init?.body === 'string') sent.push(JSON.parse(init.body));
    return answersLeft.shift() ?? Response.json({ edition: RENAMED_BY_ANOTHER });
  });
  const queryClient = new QueryClient();
  const draw = (edition: RaceEditionDto) => (
    <QueryClientProvider client={queryClient}>
      <EditionEditForm edition={edition} />
    </QueryClientProvider>
  );
  const { rerender } = render(draw(OPENED));
  return {
    sent,
    readAgain: (edition: RaceEditionDto) => {
      rerender(draw(edition));
    },
  };
}

function readNameField(): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>(english.admin.setup.name);
}

async function pickTrack(): Promise<void> {
  const track = new File([TRACK], 'loop.gpx');
  track.text = async () => TRACK;
  await userEvent.upload(screen.getByLabelText(/^GPX/), track);
}

async function save(): Promise<void> {
  await userEvent.click(
    await screen.findByRole('button', { name: english.admin.setup['update-action'] }),
  );
}

// @FollowsBlueprint test-component-render
describe('EditionEditForm', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('sends the track alone from a page opened before a rename, then shows the new name', async () => {
    const { sent } = openForm();
    await pickTrack();
    await save();
    await waitFor(() => {
      expect(readNameField().value).toBe(RENAMED_BY_ANOTHER.displayName);
    });
    expect(sent).toEqual([{ gpxXml: TRACK, seen: { gpx: OPENED.gpx } }]);
  });

  it('sends no name when another organiser renamed the edition while this one typed', async () => {
    const { sent, readAgain } = openForm();
    const interval = screen.getByLabelText(english.admin.setup.interval);
    await userEvent.clear(interval);
    await userEvent.type(interval, '45');
    readAgain(RENAMED_BY_ANOTHER);
    await save();
    await waitFor(() => {
      expect(sent).toEqual([{ intervalMinutes: 45, seen: { intervalMinutes: 60 } }]);
    });
  });

  it('sends neither a saved name nor a saved track a second time', async () => {
    const saved = { ...OPENED, displayName: 'Mine' };
    const { sent } = openForm([
      Response.json({ edition: saved }),
      Response.json({ edition: { ...saved, intervalMinutes: 45 } }),
    ]);
    await userEvent.clear(readNameField());
    await userEvent.type(readNameField(), 'Mine');
    await pickTrack();
    await save();
    await screen.findByText(english.common['choose-file']);

    const interval = screen.getByLabelText(english.admin.setup.interval);
    await userEvent.clear(interval);
    await userEvent.type(interval, '45');
    await save();
    await waitFor(() => {
      expect(sent).toEqual([
        {
          displayName: 'Mine',
          gpxXml: TRACK,
          seen: { displayName: OPENED.displayName, gpx: OPENED.gpx },
        },
        { intervalMinutes: 45, seen: { intervalMinutes: 60 } },
      ]);
    });
  });

  it('shows the name another organiser saved first, keeps the typed one, and replaces on a second press', async () => {
    const { sent } = openForm([
      Response.json({ error: 'change-conflict', fields: ['displayName'] }, { status: 409 }),
      Response.json({ edition: { ...RENAMED_BY_ANOTHER, intervalMinutes: 30 } }),
      Response.json({ edition: { ...OPENED, displayName: 'Mine' } }),
    ]);
    await userEvent.clear(readNameField());
    await userEvent.type(readNameField(), 'Mine');
    await pickTrack();
    await save();
    expect(
      await screen.findByText(
        'Changed meanwhile. Name: Renamed by another. Submit again to replace it.',
      ),
    ).toBeDefined();
    expect(readNameField().value).toBe('Mine');
    expect(screen.getByLabelText<HTMLInputElement>(english.admin.setup.interval).value).toBe('30');

    await save();
    await screen.findByText(english.common['choose-file']);
    expect(sent.at(-1)).toEqual({
      displayName: 'Mine',
      gpxXml: TRACK,
      seen: { displayName: RENAMED_BY_ANOTHER.displayName, gpx: OPENED.gpx },
    });
    expect(screen.queryByText(/^Changed meanwhile/)).toBeNull();
  });

  it('says once that the end falls before the start another organiser moved', async () => {
    openForm([
      Response.json({ error: 'x', reason: 'ends-before-start' }, { status: 400 }),
      Response.json({ edition: { ...OPENED, startsAt: '2027-05-15T21:00:00.000Z' } }),
    ]);
    await pickTrack();
    await save();
    expect(await screen.findAllByText(english.admin.setup['ends-before-start'])).toHaveLength(1);
  });

  it.each([
    [
      'a name changed meanwhile',
      { status: 409, body: { error: 'change-conflict', fields: ['displayName'] } },
      'Changed meanwhile. Submit again to see the new value.',
    ],
    [
      'an end before the start',
      { status: 400, body: { error: 'x', reason: 'ends-before-start' } },
      english.admin.setup['ends-before-start'],
    ],
  ])('says %s, not the failure of the read that follows', async (_name, refused, message) => {
    const { sent } = openForm([
      Response.json(refused.body, { status: refused.status }),
      Response.json({ error: 'unavailable' }, { status: 503 }),
    ]);
    await userEvent.clear(readNameField());
    await userEvent.type(readNameField(), 'Mine');
    await save();
    expect(await screen.findByText(message)).toBeDefined();
    expect(readNameField().value).toBe('Mine');
    expect(sent).toEqual([{ displayName: 'Mine', seen: { displayName: OPENED.displayName } }]);
  });

  it('keeps what was typed when the change is refused', async () => {
    openForm([Response.json({ error: 'edition-already-started' }, { status: 409 })]);
    await userEvent.clear(readNameField());
    await userEvent.type(readNameField(), 'Mine');
    await save();
    expect(await screen.findByText(english.admin.setup['edit-locked'])).toBeDefined();
    expect(readNameField().value).toBe('Mine');
  });
});
