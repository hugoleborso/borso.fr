// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { memberKeys } from '../../lib/queries/members.queries';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { transitionKeys } from '../../lib/queries/transitions.queries';
import {
  type SceneTransitionPreviewInput,
  useSceneTransitionPreview,
} from './scene-transition.hook';

const SONG = {
  id: 'one',
  title: 'One',
  artist: '',
  tonalityStart: null,
  tonalityEnd: null,
  baseEnergy: null,
  defaultLineup: { anna: ['bass'] },
};
const NEXT = { ...SONG, id: 'two', title: 'Two' };
const NEXT_ENTRY = { id: 'entry-2', songId: 'two', energy: null, keyOverride: null, capo: null };
const INPUT: SceneTransitionPreviewInput = {
  song: SONG,
  nextEntry: NEXT_ENTRY,
  songsById: { one: SONG, two: NEXT },
  currentLineup: SONG.defaultLineup,
  instruments: [{ id: 'bass', name: 'Bass', icon: 'bass', family: 'harmonic' }],
};
const ANNA = { id: 'anna', firstName: 'Anna', color: '#111111' };

function preview(over: Partial<SceneTransitionPreviewInput> = {}, isRead = true) {
  const queryClient = createIsolatedQueryClient();
  if (isRead) {
    queryClient.setQueryData(memberKeys.list(), { members: [ANNA] });
    queryClient.setQueryData(transitionKeys.byPair('one', 'two'), {
      comment: { songAId: 'one', songBId: 'two', comment: 'Tune down' },
    });
  }
  const Around = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSceneTransitionPreview({ ...INPUT, ...over }), { wrapper: Around })
    .result.current;
}

// @FollowsBlueprint test-query-hook
describe('useSceneTransitionPreview', () => {
  let stub: FetchStub | null = null;

  const listPairsAsked = (): string[] =>
    (stub?.calls ?? []).flatMap(({ url }) => (url.includes('transition-comments') ? [url] : []));

  beforeEach(() => {
    stub = stubFetch(() => deferred<Response>().promise);
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('names the next song, who moves, and the note of the pair', () => {
    const content = preview();
    expect(content).toMatchObject({ nextTitle: 'Two', note: 'Tune down' });
    expect(content?.transition?.members.map(({ firstName }) => firstName)).toEqual(['Anna']);
  });

  it('plays the lineup of the evening when the next entry has its own', () => {
    const content = preview({ nextEntry: { ...NEXT_ENTRY, lineupOverride: { anna: [] } } });
    expect(content?.transition?.members).toEqual([]);
  });

  it('keeps the next title while the instruments are unread', () => {
    expect(preview({ instruments: undefined })).toMatchObject({
      nextTitle: 'Two',
      transition: null,
    });
  });

  it('keeps the next title while the members and the note are unread, and asks for the note', async () => {
    const content = preview({}, false);
    expect(content).toMatchObject({ nextTitle: 'Two', note: '' });
    expect(content?.transition?.members).toEqual([]);
    await expect.poll(listPairsAsked).toEqual([expect.stringMatching(/\/one\/two$/)]);
  });

  it.each([
    ['the last song', { nextEntry: undefined }],
    ['a next song it cannot read', { songsById: undefined }],
  ])('has nothing to show for %s, and asks for no note', async (_case, over) => {
    expect(preview(over, false)).toBeNull();
    await expect.poll(() => stub?.calls.length).toBeGreaterThan(0);
    expect(listPairsAsked()).toEqual([]);
  });

  it('asks for no note without a song on stage', async () => {
    expect(preview({ song: undefined }, false)?.nextTitle).toBe('Two');
    await expect.poll(() => stub?.calls.length).toBeGreaterThan(0);
    expect(listPairsAsked()).toEqual([]);
  });
});
