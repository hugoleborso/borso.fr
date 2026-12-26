// @vitest-environment jsdom
import { SOURCE_TRACKS_MAX, type SourceTrackInput } from '@domain/source-track.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SongSourceTracksField } from './SongSourceTracksField';
import { NO_SOURCE_TRACKS, type SourceTracksDraft } from './source-tracks-field.core';

const PAST_THE_TYPING_PAUSE = { timeout: 4_000 };
const ROW_HEIGHT = 56;

function track(title: string, durationSeconds: number): SourceTrackInput {
  return {
    deezerTrackId: `id-${title}`,
    deezerAlbumId: null,
    title,
    artist: 'AC/DC',
    durationSeconds,
    isrcs: [],
  };
}

const HIT = {
  ...track('Thunderstruck', 292),
  album: null,
  durationLabel: '4:52',
  titleVersion: null,
};
const TWO: SourceTracksDraft = {
  sourceTracks: [track('Tout donner', 200), track('Ma direction', 100)],
  durationSeconds: 300,
  isDurationTyped: false,
};

function Harness({ initial }: { readonly initial: SourceTracksDraft }): JSX.Element {
  const [value, setValue] = useState(initial);
  return <SongSourceTracksField value={value} onChange={setValue} />;
}

function renderField(initial: SourceTracksDraft): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <Harness initial={initial} />
    </QueryClientProvider>,
  );
}

function listTitles(): string[] {
  return screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((button) => (button.getAttribute('aria-label') ?? '').replace('Remove ', ''));
}

function readDuration(): string {
  return screen.getByLabelText<HTMLInputElement>('Estimated duration').value;
}

// @FollowsBlueprint test-component-render
describe('SongSourceTracksField', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
    vi.restoreAllMocks();
  });

  it('asks no duration before a track is there', () => {
    renderField(NO_SOURCE_TRACKS);
    expect(screen.queryByLabelText('Estimated duration')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add' })).toBeDefined();
  });

  it('adds a picked track, shows it as added and keeps the search open', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [HIT] })));
    renderField(NO_SOURCE_TRACKS);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    const sheet = screen.getByRole('dialog', { name: 'Add a source track' });
    fireEvent.change(within(sheet).getByRole('searchbox'), { target: { value: 'thunder' } });
    fireEvent.click(
      await within(sheet).findByRole('button', { name: /Thunderstruck/ }, PAST_THE_TYPING_PAUSE),
    );

    const added = within(sheet).getByRole('button', { name: /Thunderstruck.*Added/ });
    expect(added).toHaveProperty('disabled', true);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(listTitles()).toEqual(['Thunderstruck']);
    expect(readDuration()).toBe('4:52');
  });

  it('closes the search on the twelfth track, and takes the add control away', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [HIT] })));
    const eleven = Array.from({ length: SOURCE_TRACKS_MAX - 1 }, (_, index) =>
      track(`Track ${String(index)}`, 60),
    );
    renderField({ ...TWO, sourceTracks: eleven });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'thunder' } });
    fireEvent.click(
      await screen.findByRole('button', { name: /Thunderstruck/ }, PAST_THE_TYPING_PAUSE),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(listTitles()).toHaveLength(SOURCE_TRACKS_MAX);
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
  });

  it('removes a track and follows the sum', () => {
    renderField(TWO);
    expect(readDuration()).toBe('5:00');
    fireEvent.click(screen.getByRole('button', { name: 'Remove Tout donner' }));
    expect(listTitles()).toEqual(['Ma direction']);
    expect(readDuration()).toBe('1:40');
  });

  it('moves a track with the keyboard', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const row = this.closest('li');
      const rank = row === null ? 0 : [...(row.parentElement?.children ?? [])].indexOf(row);
      return new DOMRect(0, rank * ROW_HEIGHT, 300, ROW_HEIGHT);
    });
    renderField(TWO);
    const handle = screen.getByRole('button', { name: 'Move Ma direction' });
    handle.focus();
    fireEvent.keyDown(handle, { code: 'Space' });
    await waitFor(() => expect(handle.getAttribute('aria-pressed')).toBe('true'));
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    fireEvent.keyDown(handle, { code: 'ArrowUp' });
    await screen.findByText(/was moved over droppable area id-Tout donner/);
    fireEvent.keyDown(handle, { code: 'Space' });
    await waitFor(() => expect(listTitles()).toEqual(['Ma direction', 'Tout donner']));
  });

  it('takes digits as minutes and seconds, and brings the sum back once emptied', async () => {
    const user = userEvent.setup();
    renderField(TWO);
    const field = screen.getByLabelText('Estimated duration');
    await user.clear(field);
    expect(readDuration()).toBe('');
    await user.type(field, '530');
    expect(readDuration()).toBe('5:30');
    await user.tab();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Tout donner' }));
    expect(readDuration()).toBe('5:30');

    await user.clear(field);
    await user.tab();
    expect(readDuration()).toBe('1:40');
  });

  it('writes seconds past the minute as the time they make', async () => {
    const user = userEvent.setup();
    renderField(TWO);
    const field = screen.getByLabelText('Estimated duration');
    await user.clear(field);
    await user.type(field, '575');
    expect(readDuration()).toBe('5:75');
    await user.tab();
    expect(readDuration()).toBe('6:15');
  });

  it('shows an empty field when no track has a duration', () => {
    renderField({ ...TWO, durationSeconds: null });
    expect(readDuration()).toBe('');
  });
});
