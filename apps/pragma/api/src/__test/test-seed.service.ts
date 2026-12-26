import type { Lineup } from '@domain/lineup.core';
import { bootstrapAuth, resetAllRateLimits, rotatePassword } from '../auth/auth.service';
import { createCredentialForMember } from '../auth/credentials.service';
import { saveCalendarFeed } from '../calendar-feeds/calendar-feeds.service';
import { patchAnnouncement } from '../concert-registrations/concert-registrations.service';
import { createInstrument } from '../instruments/instruments.service';
import { assignInstrumentsToMember, createMember } from '../members/members.service';
import type { WriteActor } from '../notifications/notifications.service';
import { createSession } from '../sessions/sessions.service';
import { appendEntry } from '../setlists/setlist-entry.service';
import { createSetlist } from '../setlists/setlists.service';
import { insertSongWithoutNotice } from '../songs/songs.service';
import { MILLISECONDS_PER_DAY } from '../oauth/oauth.core';
import { createTask } from '../tasks/tasks.service';
import { saveTransitionComment } from '../transitions/transitions.service';
import {
  BLANK_ENTRY_DETAIL,
  SEED_INSTRUMENTS,
  SEED_MEMBERS,
  SEED_SONGS,
  SEED_TRANSITION_COMMENT,
  type SeedSong,
} from './test-seed-fixture.core';
import { countSavedFeeds, listFixtureFeedAttachments } from './calendar-feed-fixtures.core';
import { seedAssistantGrant } from './test-seed-assistant-grant.service';

export { answerFixtureFeedRequest } from './calendar-feed-fixtures.core';
export { isPracticeTodayRequested } from './test-seed.core';
import { seedPresences } from './test-seed-presences.service';
import { seedFormerMemberInspiration } from './test-seed-edge-cases.service';
import { SEED_TASKS } from './test-seed-task-board.core';
import { readSeedRecording } from './test-seed-spotify.core';
import { seedConcertGear } from './test-seed-gear.service';
import {
  buildSeedCharts,
  buildSeedLineup,
  selectAdminCredentialsState,
  selectInstrumentIds,
} from './test-seed.core';
import { classifySchemaBoundary, type SchemaBoundary } from './schema-boundary.core';
import { deleteAllDomainRows, tryReadingProductionMembers } from './test-seed.repository';

const CONCERT_DAYS_FROM_NOW = 7;
const CONCERT_CAPACITY = 120;
const CONCERT_VENUE = 'Le Petit Bain';
const CONCERT_PUBLIC_MESSAGE = 'Portes à 20 h, premier morceau à 20 h 30.';
const SEED_ADMIN_PASSWORD = 'pragma-preview';
const SEED_SETLIST_NAME = 'Set principal';

const SPOTIFY_ANSWERS_NOTHING = {
  fetcher: async () => await Promise.resolve(new Response(null, { status: 503 })),
};

type SongCreateInput = Parameters<typeof insertSongWithoutNotice>[0];

function buildSongInput(
  song: SeedSong,
  defaultLineup: Lineup,
  instrumentIdByName: ReadonlyMap<string, string>,
): SongCreateInput {
  return {
    ...readSeedRecording(song.title),
    title: song.title,
    artist: song.artist,
    status: song.status,
    origin: song.origin,
    charts: buildSeedCharts(song, instrumentIdByName),
    tonalityStart: song.tonalityStart,
    tonalityEnd: null,
    defaultLineup,
    baseEnergy: song.baseEnergy,
    deezerTrackId: null,
    deezerAlbumId: null,
    spotifyTrackId: null,
    album: null,
    durationSeconds: null,
    tags: [],
    sourceTracks: [],
    structureNotes: song.structureNotes,
    gimmickNotes: song.gimmickNotes,
    notes: song.notes,
  };
}

export interface SeedSummary {
  readonly instruments: number;
  readonly members: number;
  readonly songs: number;
  readonly tasks: number;
  readonly setlistEntries: number;
  readonly adminPassword: string;
  readonly adminCredentials: 'created' | 'already-set';
  readonly calendarFeeds: number;
  readonly assistantClientId: string;
}

async function seedCalendarFeeds(
  memberIdByName: ReadonlyMap<string, string>,
  feedOrigin: string,
  now: Date,
): Promise<number> {
  const seededMembers = SEED_MEMBERS.map((seed) => ({
    memberId: memberIdByName.get(seed.firstName) ?? '',
    username: seed.username,
  }));
  const outcomes = [];
  for (const attachment of listFixtureFeedAttachments(seededMembers, feedOrigin)) {
    outcomes.push(
      await saveCalendarFeed(
        attachment.memberId,
        attachment.address,
        now,
        async () => await Promise.resolve(attachment.name),
      ),
    );
  }
  return countSavedFeeds(outcomes);
}

async function seedInstruments(): Promise<Map<string, string>> {
  const instrumentIdByName = new Map<string, string>();
  for (const seed of SEED_INSTRUMENTS) {
    const instrument = await createInstrument(seed);
    instrumentIdByName.set(seed.name, instrument.id);
  }
  return instrumentIdByName;
}

async function seedMembers(
  instrumentIdByName: ReadonlyMap<string, string>,
): Promise<Map<string, string>> {
  const memberIdByName = new Map<string, string>();
  for (const seed of SEED_MEMBERS) {
    const member = await createMember({ firstName: seed.firstName, color: seed.color });
    memberIdByName.set(seed.firstName, member.id);
    await createCredentialForMember({
      memberId: member.id,
      username: seed.username,
      password: SEED_ADMIN_PASSWORD,
      now: new Date(),
    });
    await assignInstrumentsToMember(member.id, {
      instrumentIds: selectInstrumentIds(seed.instrumentNames, instrumentIdByName),
    });
  }
  return memberIdByName;
}

async function seedSongs(
  memberIdByName: ReadonlyMap<string, string>,
  instrumentIdByName: ReadonlyMap<string, string>,
): Promise<string[]> {
  const songIds: string[] = [];
  for (const seed of SEED_SONGS) {
    const lineup = buildSeedLineup(seed.lineup, memberIdByName, instrumentIdByName);
    const created = await insertSongWithoutNotice(
      buildSongInput(seed, lineup, instrumentIdByName),
      SPOTIFY_ANSWERS_NOTHING,
    );
    if (created.kind !== 'ok') throw new Error(`seed song ${seed.title} names a taken track`);
    songIds.push(created.song.id);
  }
  return songIds;
}

async function seedTasks(
  memberIdByName: ReadonlyMap<string, string>,
  songIdByTitle: ReadonlyMap<string, string>,
  now: Date,
): Promise<void> {
  for (const seed of SEED_TASKS) {
    await createTask({
      title: seed.title,
      notes: seed.notes,
      status: seed.status,
      assigneeId:
        seed.assigneeFirstName === null
          ? null
          : (memberIdByName.get(seed.assigneeFirstName) ?? null),
      songId: seed.songTitle === null ? null : (songIdByTitle.get(seed.songTitle) ?? null),
      sessionId: null,
      dueDate:
        seed.dueInDays === null
          ? null
          : new Date(now.getTime() + seed.dueInDays * MILLISECONDS_PER_DAY).toISOString(),
    });
  }
}

function selectSeedActor(memberIdByName: ReadonlyMap<string, string>, now: Date): WriteActor {
  const [memberId] = memberIdByName.values();
  if (memberId === undefined) throw new Error('the seed wrote no member to act as');
  return { memberId, now };
}

async function seedConcertSetlist(songIds: readonly string[], actor: WriteActor): Promise<string> {
  const now = actor.now;
  const concertDate = new Date(now.getTime() + CONCERT_DAYS_FROM_NOW * MILLISECONDS_PER_DAY);
  const written = await createSession(
    {
      kind: 'concert',
      date: concertDate.toISOString(),
      venue: CONCERT_VENUE,
      capacity: CONCERT_CAPACITY,
      friendsCountPerMember: {},
    },
    actor,
  );
  if (written.kind !== 'ok') throw new Error('the seeded concert was refused');
  const concert = written.session;
  const created = await createSetlist({ name: SEED_SETLIST_NAME, sessionId: concert.id }, actor);
  if (created.kind === 'session-not-found')
    throw new Error('seeded concert vanished before its setlist was written');
  await patchAnnouncement({ sessionId: concert.id, message: CONCERT_PUBLIC_MESSAGE, now });
  for (const [index, songId] of songIds.entries()) {
    const detail = SEED_SONGS[index]?.entry ?? BLANK_ENTRY_DETAIL;
    await appendEntry(
      created.setlist.id,
      {
        songId,
        energy: null,
        lineupOverride: null,
        keyOverride: detail.keyOverride,
        capo: detail.capo,
        notes: detail.notes,
      },
      actor,
    );
  }
  return concert.id;
}

async function seedTransitionComment(songIds: readonly string[], actor: WriteActor): Promise<void> {
  const [, songB, songC] = songIds;
  if (songB === undefined || songC === undefined) return;
  await saveTransitionComment(songB, songC, { comment: SEED_TRANSITION_COMMENT }, actor);
}

export async function seedPreviewFixture(now: Date, feedOrigin: string): Promise<SeedSummary> {
  await deleteAllDomainRows();
  const bootstrap = await bootstrapAuth(SEED_ADMIN_PASSWORD, now);
  await rotatePassword(SEED_ADMIN_PASSWORD, now);
  const instrumentIdByName = await seedInstruments();
  const memberIdByName = await seedMembers(instrumentIdByName);
  const songIds = await seedSongs(memberIdByName, instrumentIdByName);
  const songIdByTitle = new Map(
    SEED_SONGS.map((seed, index) => [seed.title, songIds[index] ?? '']),
  );
  await seedTasks(memberIdByName, songIdByTitle, now);
  await seedPresences(memberIdByName, now);
  const seedActor = selectSeedActor(memberIdByName, now);
  await seedConcertGear(await seedConcertSetlist(songIds, seedActor), memberIdByName);
  await seedTransitionComment(songIds, seedActor);
  await seedFormerMemberInspiration(now);
  const calendarFeeds = await seedCalendarFeeds(memberIdByName, feedOrigin, now);
  const assistantClientId = await seedAssistantGrant(memberIdByName, now);

  return {
    instruments: SEED_INSTRUMENTS.length,
    members: SEED_MEMBERS.length,
    songs: SEED_SONGS.length,
    tasks: SEED_TASKS.length,
    setlistEntries: songIds.length,
    adminPassword: SEED_ADMIN_PASSWORD,
    adminCredentials: selectAdminCredentialsState(bootstrap.kind),
    calendarFeeds,
    assistantClientId,
  };
}

export async function probeProductionBoundary(): Promise<SchemaBoundary> {
  return classifySchemaBoundary(await tryReadingProductionMembers());
}

export async function resetRateLimits(): Promise<void> {
  await resetAllRateLimits();
}
