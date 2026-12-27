import type { BandCollectionName } from '@domain/read-group.core';
import { sumSourceDurations } from '@domain/source-track.core';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { z } from 'zod';
import { toLineupPayload } from '../../components/molecules/lineup-editor.core';
import { sourceTrackSchema } from '../../routes/catalog/song-draft.core';
import { pickFields } from '../form-values.utils';
import type { BandRow } from '../band/band-lists.setup';
import type { ChangeToSend } from '../band/change-runner.setup';

const practiceInput = z.object({ origin: z.enum(['free_slot']).nullable() });
const friendsCounts = z.record(z.string(), z.number()).catch({});

const openedInput = z.object({ seen: z.record(z.string(), z.unknown()) });

const sentSourceTracks = z.array(sourceTrackSchema);

interface SentRow<Name extends BandCollectionName> {
  readonly id: string;
  readonly row: BandRow<Name>;
  readonly changes: Record<string, unknown>;
  readonly original: Record<string, unknown>;
}

type TypedRow<Name extends BandCollectionName> = Omit<SentRow<Name>, 'original'>;

function isRowOf<Name extends BandCollectionName>(
  collection: string,
  name: Name,
  row: object,
): row is BandRow<Name> {
  return collection === name && Object.keys(row).length > 0;
}

// @FollowsBlueprint core-projection
export function readSubject<Name extends BandCollectionName>(
  { mutations: [subject], input }: ChangeToSend,
  name: Name,
): SentRow<Name> {
  if (subject === undefined) throw new Error(`a change of ${name} holds no row`);
  const { collection, type, key, original, modified, changes } = subject;
  const drawn = Object.entries(type === 'delete' ? original : modified);
  const row = Object.fromEntries(drawn.filter(([field]) => field in original || field in changes));
  if (!isRowOf(collection, name, row)) throw new Error(`a change of ${name} holds no row`);
  const opened = openedInput.safeParse(input);
  return { id: key, row, changes, original: opened.data?.seen ?? original };
}

// @FollowsBlueprint core-projection
export function nameWhatWasSeen<Body extends object>(
  { original }: Pick<SentRow<BandCollectionName>, 'original'>,
  body: Body,
): Body & { seen: Record<string, unknown> } {
  return { ...body, seen: pickFields(original, body) };
}

// @FollowsBlueprint core-projection
export function nameValueSeen(
  { original }: Pick<SentRow<BandCollectionName>, 'original'>,
  field: string,
): { seen: Record<string, unknown> } {
  return { seen: { [field]: original[field] ?? null } };
}

type HeldPoster = Pick<BandRow<'announcements'>, 'posterS3Key' | 'posterUrl'>;

// @FollowsBlueprint core-projection
export function namePosterSeen(held: HeldPoster | undefined): {
  seen?: { posterS3Key: string | null };
} {
  const isKeyHeld = held !== undefined && (held.posterS3Key === null) === (held.posterUrl === null);
  return isKeyHeld ? { seen: { posterS3Key: held.posterS3Key } } : {};
}

// @FollowsBlueprint dto-mapper
export function describeSessionBody(row: BandRow<'sessions'>, input: unknown) {
  const { id, date, preparedConcertId } = row;
  if (row.kind === CONCERT_KIND) {
    return {
      id,
      kind: 'concert' as const,
      date,
      venue: row.venue ?? '',
      capacity: row.capacity ?? 0,
      friendsCountPerMember: friendsCounts.parse(row.friendsCountPerMember),
    };
  }
  const { origin } = practiceInput.parse(input);
  return { id, kind: 'practice' as const, date, preparedConcertId, origin };
}

// @FollowsBlueprint core-projection
export function selectHolding({ row, changes }: TypedRow<'gearItems'>) {
  const isHoldingChanged = 'status' in changes || 'memberId' in changes;
  return isHoldingChanged ? { status: row.status, memberId: row.memberId } : {};
}

// @FollowsBlueprint core-projection
export function selectPassage({ row, changes }: TypedRow<'inspirations'>) {
  const isPassageChanged = 'startSeconds' in changes || 'endSeconds' in changes;
  return isPassageChanged ? { startSeconds: row.startSeconds, endSeconds: row.endSeconds } : {};
}

// @FollowsBlueprint dto-mapper
export function describeSongBody({ row }: TypedRow<'songs'>) {
  const tracks = sentSourceTracks.safeParse(row.sourceTracks);
  return {
    ...row,
    defaultLineup: toLineupPayload(row.defaultLineup),
    sourceTracks: tracks.success ? tracks.data : undefined,
  };
}

// @FollowsBlueprint core-projection
export function selectSourceTracks({ changes }: TypedRow<'songs'>) {
  const tracks = sentSourceTracks.safeParse(changes.sourceTracks);
  return tracks.success ? { sourceTracks: tracks.data } : {};
}

function selectTypedDuration({ row, changes }: TypedRow<'songs'>, wasDurationTyped: unknown) {
  const tracks = sentSourceTracks.safeParse(row.sourceTracks);
  const isSeen = typeof wasDurationTyped === 'boolean';
  if (!('durationSeconds' in changes) || !isSeen || !tracks.success) return {};
  const isSourced = 'sourceTracks' in changes || tracks.data.length > 0;
  const isSum = row.durationSeconds === sumSourceDurations(tracks.data);
  if (!isSourced || !isSum) return {};
  return { durationSeconds: wasDurationTyped ? null : undefined };
}

// @FollowsBlueprint core-projection
export function selectSongChanges(song: TypedRow<'songs'>, wasDurationTyped: unknown) {
  const duration = selectTypedDuration(song, wasDurationTyped);
  return { ...song.changes, ...selectSourceTracks(song), ...duration };
}

const songUpdateInput = z.looseObject({
  seen: z
    .object({
      seen: z.record(z.string(), z.unknown()),
      sourceTracksSeen: z.array(z.string()).optional(),
    })
    .optional(),
});

// @FollowsBlueprint core-projection
export function selectSongBody(song: TypedRow<'songs'>, input: unknown) {
  const described = songUpdateInput.safeParse(input);
  if (!described.success) return selectSongChanges(song, input);
  const { seen, ...body } = described.data;
  const sent = pickFields(body, song.changes);
  if (seen === undefined) return sent;
  const { sourceTracksSeen } = 'sourceTracks' in sent ? seen : {};
  const { sourceTracks: _sourceTracks, ...namedByField } = sent;
  return { ...sent, seen: pickFields(seen.seen, namedByField), sourceTracksSeen };
}
