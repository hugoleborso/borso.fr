import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { votingRoundTable } from '../api/src/audience/audience.schema';
import { MILLISECONDS_PER_DAY } from '../api/src/oauth/oauth.core';
import { bandLinkTable } from '../api/src/band-links/band-links.schema';
import { barTable } from '../api/src/bars/bars.schema';
import { compositionTable } from '../api/src/compositions/compositions.schema';
import { concertRegistrationTable } from '../api/src/concert-registrations/concert-registrations.schema';
import { getDatabase } from '../api/src/database/client';
import {
  improvementTable,
  improvementVoteTable,
} from '../api/src/improvements/improvements.schema';
import { inspirationTable } from '../api/src/inspirations/inspirations.schema';
import { getMembersSortedByFirstName } from '../api/src/members/members.service';
import { sessionTable } from '../api/src/sessions/sessions.schema';
import { setlistEntryTable, setlistTable } from '../api/src/setlists/setlists.schema';
import { sketchClipTable, sketchLaneTable } from '../api/src/sketches/sketches.schema';
import { songTable } from '../api/src/songs/songs.schema';
import { takeCommentTable, takeTable } from '../api/src/takes/takes.schema';
import { taskTable } from '../api/src/tasks/tasks.schema';
import { BAR_STATUSES } from '../domain/bar-profile.core';
import { SETLIST_VOTING } from '../domain/setlist-vote.core';
import { COMPOSITION_ID, VOTED_SETLIST_ID } from './screen-walk.data';

const ROWS_PAST_ONE_SCREEN = 24;
const LANE_COUNT = 3;
const CLIP_SECONDS = 20;
const PAST_SESSION_COUNT = 12;
const YOUTUBE_VIDEO_ID = 'dQw4w9WgXcQ';
const NOTE = 'Finir sur le refrain, puis reprendre le couplet plus doucement.';

function listNumbers(count: number): readonly number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

function pick<Value>(values: readonly Value[], index: number): Value {
  const value = values[index % values.length];
  if (value === undefined) throw new Error('the seed has nothing to pick from');
  return value;
}

async function seedSketch(authorMemberId: string, now: Date): Promise<void> {
  const database = getDatabase();
  const inspirations = listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
    id: randomUUID(),
    youtubeVideoId: YOUTUBE_VIDEO_ID,
    title: `Inspiration ${String(number)}`,
    artist: 'Massive Attack',
    startSeconds: CLIP_SECONDS,
    endSeconds: CLIP_SECONDS * 2,
    note: NOTE,
    authorMemberId,
    createdAt: now,
  }));
  const lanes = listNumbers(LANE_COUNT).map((number) => ({
    id: randomUUID(),
    compositionId: COMPOSITION_ID,
    name: `Piste ${String(number)}`,
    position: number,
  }));
  await database.insert(inspirationTable).values(inspirations);
  await database
    .insert(compositionTable)
    .values({ id: COMPOSITION_ID, title: 'Marée haute', createdAt: now });
  await database.insert(sketchLaneTable).values(lanes);
  await database.insert(sketchClipTable).values(
    inspirations.slice(0, LANE_COUNT * LANE_COUNT).map((inspiration, index) => ({
      id: randomUUID(),
      laneId: pick(lanes, index).id,
      inspirationId: inspiration.id,
      offsetSeconds: index * CLIP_SECONDS,
    })),
  );
}

async function seedSongs(memberId: string, practiceId: string, now: Date): Promise<void> {
  const database = getDatabase();
  const seeded = await database.select().from(songTable);
  const songs = listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
    ...pick(seeded, number),
    id: randomUUID(),
    title: `Morceau ${String(number)}`,
    deezerTrackId: null,
  }));
  await database.insert(songTable).values(songs);
  await database.insert(setlistTable).values({
    id: VOTED_SETLIST_ID,
    name: 'Set à voter',
    status: SETLIST_VOTING,
    targetSongCount: 6,
  });
  await database
    .insert(setlistEntryTable)
    .values(
      seeded.map((song, position) => ({ setlistId: VOTED_SETLIST_ID, songId: song.id, position })),
    );
  const takes = seeded.flatMap((song) =>
    listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
      id: randomUUID(),
      songId: song.id,
      sessionId: practiceId,
      memberId,
      objectKey: `takes/${randomUUID()}.webm`,
      contentType: 'audio/webm',
      durationSeconds: number,
      recordedAt: new Date(now.getTime() - number * MILLISECONDS_PER_DAY),
      createdAt: now,
    })),
  );
  await database.insert(takeTable).values(takes);
  await database.insert(takeCommentTable).values(
    takes.flatMap((take) =>
      listNumbers(LANE_COUNT * 2).map((atSeconds) => ({
        takeId: take.id,
        memberId,
        body: NOTE,
        atSeconds,
        createdAt: now,
      })),
    ),
  );
}

async function getSession(kind: string): Promise<string> {
  const [session] = await getDatabase()
    .select()
    .from(sessionTable)
    .where(eq(sessionTable.kind, kind));
  if (session === undefined) throw new Error(`the fixture has no ${kind}`);
  return session.id;
}

async function seedSessions(concertId: string, now: Date): Promise<void> {
  const database = getDatabase();
  const [song] = await database.select().from(songTable);
  await database.insert(votingRoundTable).values(
    listNumbers(PAST_SESSION_COUNT).map((number) => {
      const closesAt = new Date(now.getTime() - number * MILLISECONDS_PER_DAY);
      return {
        sessionId: concertId,
        openedAt: closesAt,
        closesAt,
        settledAt: closesAt,
        winningSongId: song?.id ?? null,
      };
    }),
  );
  await database.insert(sessionTable).values(
    listNumbers(PAST_SESSION_COUNT).map((number) => ({
      kind: 'practice',
      date: new Date(now.getTime() - number * MILLISECONDS_PER_DAY),
    })),
  );
  await database.insert(concertRegistrationTable).values(
    listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
      sessionId: concertId,
      firstName: `Invité ${String(number)}`,
      email: `guest-${String(number)}@example.com`,
      canonicalEmail: `guest-${String(number)}@example.com`,
      editTokenHash: `guest-${String(number)}`,
      registeredAt: now,
    })),
  );
}

async function seedBoards(authorMemberId: string, now: Date): Promise<void> {
  const database = getDatabase();
  await database.insert(barTable).values(
    listNumbers(ROWS_PAST_ONE_SCREEN * 2).map((number) => ({
      name: `Bar ${String(number)}`,
      status: pick(BAR_STATUSES, number),
      notes: NOTE,
      city: 'Paris',
      capacity: 100,
      contactName: 'Camille',
      contactEmail: 'camille@example.com',
      contactPhone: '01 23 45 67 89',
      ownerMemberId: authorMemberId,
    })),
  );
  const improvements = listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
    id: randomUUID(),
    title: `Amélioration ${String(number)}`,
    details: NOTE,
    status: 'idea',
    kind: 'idea',
    authorMemberId,
    createdAt: now,
  }));
  await database.insert(improvementTable).values(improvements);
  await database
    .insert(improvementVoteTable)
    .values(
      improvements.map(({ id }) => ({ improvementId: id, memberId: authorMemberId, castAt: now })),
    );
  await database.insert(bandLinkTable).values(
    listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
      id: randomUUID(),
      label: `Lien ${String(number)}`,
      url: `https://example.com/${String(number)}`,
      createdAt: now,
    })),
  );
  await database.insert(taskTable).values(
    listNumbers(ROWS_PAST_ONE_SCREEN).map((number) => ({
      title: `Tâche ${String(number)}`,
      notes: NOTE,
      status: 'todo',
      assigneeId: authorMemberId,
    })),
  );
}

export async function seedEveryScreen(now: Date): Promise<void> {
  const members = await getMembersSortedByFirstName();
  const author = members.find((member) => member.firstName === 'Hugo') ?? pick(members, 0);
  await seedSketch(author.id, now);
  await seedSongs(author.id, await getSession('practice'), now);
  await seedSessions(await getSession('concert'), now);
  await seedBoards(author.id, now);
}
