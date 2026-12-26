import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import { songTable } from './songs.schema';
import type { ExternalFetcher, SpotifyLookupOptions } from './spotify.adapter';
import { runSpotifyLookupPass } from './spotify-lookup-pass.service';

const NOW = new Date('2026-12-26T10:00:00.000Z');
const CATALOGUE_SIZE = 7;
const TOO_MANY_REQUESTS = 429;

function isrcOf(position: number): string {
  return `USQX9130010${String(position)}`;
}

function trackOf(position: number): string {
  return `track-${String(position)}`;
}

function positionAsked(url: string): number {
  return Number(new URL(url).searchParams.get('q')?.at(-1));
}

function foundAnswer(position: number): Response {
  return Response.json({ tracks: { items: [{ id: trackOf(position) }] } });
}

function absentAnswer(): Response {
  return Response.json({ tracks: { items: [] } });
}

function fakeSpotify(answer: (position: number) => Response | Promise<Response>) {
  const asked: number[] = [];
  const fetcher: ExternalFetcher = async (url) => {
    if (url.startsWith('https://accounts.spotify.com')) {
      return Response.json({ access_token: 'token', expires_in: 3_600 });
    }
    const position = positionAsked(url);
    asked.push(position);
    return await answer(position);
  };
  const options: SpotifyLookupOptions = {
    fetcher,
    state: { token: null, credentials: { clientId: 'client', clientSecret: 'secret' } },
  };
  return { asked, options };
}

async function insertCatalogue(): Promise<string[]> {
  const rows = await testDatabase()
    .insert(songTable)
    .values(
      Array.from({ length: CATALOGUE_SIZE }, (_, position) => ({
        title: `Song ${String(position)}`,
        status: 'idea',
        deezerTrackId: `deezer-${String(position)}`,
        isrcs: JSON.stringify([isrcOf(position)]),
        createdAt: new Date(NOW.getTime() - position),
      })),
    )
    .returning({ id: songTable.id });
  return rows.map((row) => row.id);
}

async function readStoredAnswers() {
  return await testDatabase()
    .select({ track: songTable.spotifyTrackId, checkedAt: songTable.spotifyCheckedAt })
    .from(songTable)
    .orderBy(songTable.title);
}

beforeEach(async () => {
  await truncateAllTables(testDatabase());
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-back-e2e
describe('the bounded Spotify lookup pass (back-e2e)', () => {
  it('stores a track or a dated absence for each song, and asks none of them again', async () => {
    const ids = await insertCatalogue();
    const spotify = fakeSpotify((position) =>
      position === 2 ? absentAnswer() : foundAnswer(position),
    );

    const pass = await runSpotifyLookupPass({
      firstSongIds: [],
      now: NOW,
      options: spotify.options,
    });

    expect(pass).toMatchObject({ asked: 7, found: 6, absent: 1, unanswered: 0 });
    expect(pass.songs).toHaveLength(CATALOGUE_SIZE);
    expect(pass.songs).toContainEqual({
      id: ids[2],
      spotifyTrackId: null,
      spotifyCheckedAt: NOW,
    });
    expect(await readStoredAnswers()).toStrictEqual(
      ids.map((_, position) => ({
        track: position === 2 ? null : trackOf(position),
        checkedAt: NOW,
      })),
    );

    const second = await runSpotifyLookupPass({
      firstSongIds: [],
      now: NOW,
      options: spotify.options,
    });
    expect(second).toStrictEqual({ asked: 0, found: 0, absent: 0, unanswered: 0, songs: [] });
    expect(spotify.asked).toHaveLength(CATALOGUE_SIZE);
  });

  it('asks the named songs first, and never more than four at once', async () => {
    const ids = await insertCatalogue();
    let inFlight = 0;
    let mostInFlight = 0;
    const spotify = fakeSpotify(async (position) => {
      inFlight += 1;
      mostInFlight = Math.max(mostInFlight, inFlight);
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      inFlight -= 1;
      return foundAnswer(position);
    });

    await runSpotifyLookupPass({
      firstSongIds: [ids[6] ?? '', ids[5] ?? ''],
      now: NOW,
      options: spotify.options,
    });

    expect(spotify.asked.slice(0, 2)).toStrictEqual([5, 6]);
    expect(mostInFlight).toBe(4);
  });

  it('leaves the songs after a 429 undated, and a second pass asks only those', async () => {
    await insertCatalogue();
    const throttled = fakeSpotify((position) =>
      position < 2
        ? foundAnswer(position)
        : new Response('Too many requests', { status: TOO_MANY_REQUESTS }),
    );

    const pass = await runSpotifyLookupPass({
      firstSongIds: [],
      now: NOW,
      options: throttled.options,
    });

    expect(pass).toMatchObject({ asked: 4, found: 2, absent: 0, unanswered: 2 });
    expect((await readStoredAnswers()).map((row) => row.checkedAt)).toStrictEqual([
      NOW,
      NOW,
      ...Array.from({ length: 5 }, () => null),
    ]);

    const recovered = fakeSpotify(foundAnswer);
    await runSpotifyLookupPass({ firstSongIds: [], now: NOW, options: recovered.options });
    expect(recovered.asked.toSorted((first, second) => first - second)).toStrictEqual([
      2, 3, 4, 5, 6,
    ]);
  });

  it('stops asking once its time budget is spent', async () => {
    await insertCatalogue();
    let clock = 0;
    const spotify = fakeSpotify((position) => {
      clock += 2_500;
      return foundAnswer(position);
    });

    const pass = await runSpotifyLookupPass({
      firstSongIds: [],
      now: NOW,
      options: { ...spotify.options, now: () => clock },
    });

    expect(pass.asked).toBe(4);
  });

  it('drops an answer about a Deezer track the song left meanwhile', async () => {
    const ids = await insertCatalogue();
    const spotify = fakeSpotify(async (position) => {
      if (position === 0) {
        await testDatabase()
          .update(songTable)
          .set({ deezerTrackId: 'another-track' })
          .where(eq(songTable.id, ids[0] ?? ''));
      }
      return foundAnswer(position);
    });

    const pass = await runSpotifyLookupPass({
      firstSongIds: [],
      now: NOW,
      options: spotify.options,
    });

    expect((await readStoredAnswers())[0]).toStrictEqual({ track: null, checkedAt: null });
    expect(pass.songs.map((song) => song.id)).not.toContain(ids[0]);
  });

  it('keeps a track a member named while Spotify was answering', async () => {
    const ids = await insertCatalogue();
    const spotify = fakeSpotify(async (position) => {
      if (position === 0) {
        await testDatabase()
          .update(songTable)
          .set({ spotifyTrackId: 'named-by-a-member' })
          .where(eq(songTable.id, ids[0] ?? ''));
      }
      return foundAnswer(position);
    });

    await runSpotifyLookupPass({ firstSongIds: [], now: NOW, options: spotify.options });

    expect((await readStoredAnswers())[0]?.track).toBe('named-by-a-member');
  });

  it('asks a song with no Deezer track, and writes the counts on the wide event', async () => {
    await testDatabase()
      .insert(songTable)
      .values({ title: 'By ISRC alone', status: 'idea', isrcs: JSON.stringify([isrcOf(1)]) });
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await runInWideEvent({}, async () => {
      await runSpotifyLookupPass({
        firstSongIds: [],
        now: NOW,
        options: fakeSpotify(foundAnswer).options,
      });
    });

    const writtenEvent: unknown = JSON.parse(String(write.mock.calls[0]?.[0]));
    expect(writtenEvent).toMatchObject({
      'spotify_lookup.asked': 1,
      'spotify_lookup.found': 1,
      'spotify_lookup.absent': 0,
      'spotify_lookup.unanswered': 0,
    });
    expect(await readStoredAnswers()).toStrictEqual([{ track: trackOf(1), checkedAt: NOW }]);
  });
});
