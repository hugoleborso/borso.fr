import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import type { z } from 'zod';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { mintBallotToken } from '../audience/ballot-token.utils';
import { parisCalendarDayOf, parisInstantAt } from '../helpers/paris-time/paris-time.core';
import {
  type AllowedPosterContentType,
  type MemberNameView,
  POSTER_OBJECT_PREFIX,
  refuse,
  type Refused,
  type RegistrationListEntry,
  type WishedSongView,
} from './concert-registrations.types';
import { readConcertPrizeIcon } from '@domain/concert-prize.core';
import type {
  AnnouncementUpdateShape,
  ConcertAnnouncementRow,
} from './concert-registrations.repository';
import type { announcementPatchSchema } from './concert-registrations.schema';

const MIDNIGHT_HOUR = 0;

const EXTENSION_BY_POSTER_CONTENT_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const satisfies Readonly<Record<AllowedPosterContentType, string>>;

export const EDIT_TOKEN_BYTES = 24;

export function encodeEditToken(randomBytes: Uint8Array): string {
  return mintBallotToken(randomBytes);
}

export function hashEditToken(editToken: string): string {
  return hashTokenHex(editToken);
}

// @FollowsBlueprint core-decision
export function startOfParisDay(now: Date): Date {
  return parisInstantAt(parisCalendarDayOf(now), MIDNIGHT_HOUR);
}

export interface ConcertCandidate {
  readonly kind: string;
  readonly date: Date;
}

export function isUpcomingConcert(session: ConcertCandidate | null, now: Date): boolean {
  if (session === null) return false;
  if (session.kind !== CONCERT_KIND) return false;
  return session.date.getTime() >= startOfParisDay(now).getTime();
}

export function isConcert<Session extends ConcertCandidate>(
  session: Session | null,
): session is Session {
  return session?.kind === CONCERT_KIND;
}

export interface BuildPosterObjectKeyParams {
  readonly sessionId: string;
  readonly contentType: AllowedPosterContentType;
  readonly randomId: string;
}

export function buildPosterObjectKey(params: BuildPosterObjectKeyParams): string {
  const extension = EXTENSION_BY_POSTER_CONTENT_TYPE[params.contentType];
  return `${POSTER_OBJECT_PREFIX}/${params.sessionId}/${params.randomId}.${extension}`;
}

export function buildPosterAddress(sessionId: string, objectKey: string | null): string | null {
  if (objectKey === null) return null;
  const fileName = objectKey.slice(objectKey.lastIndexOf('/') + 1);
  return `/api/concert-registrations/concerts/${sessionId}/poster?file=${encodeURIComponent(fileName)}`;
}

export function isPosterKeyAcceptable(
  objectKey: string | null | undefined,
  sessionId: string,
): boolean {
  if (objectKey === undefined || objectKey === null) return true;
  return objectKey.startsWith(`${POSTER_OBJECT_PREFIX}/${sessionId}/`);
}

export interface SongCandidate {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
}

export function projectWishedSong(song: SongCandidate | null): WishedSongView | null {
  if (song === null) return null;
  return { id: song.id, title: song.title, artist: song.artist };
}

export interface RegistrationCandidate {
  readonly id: string;
  readonly firstName: string;
  readonly email: string;
  readonly registeredAt: Date;
  readonly drawnAt: Date | null;
  readonly comingForMemberId: string | null;
  readonly wishedSongId: string | null;
}

function pickById<Item extends { readonly id: string }>(
  items: readonly Item[],
  id: string | null,
): Item | null {
  return items.find((item) => item.id === id) ?? null;
}

export function projectRegistrationList(
  registrations: readonly RegistrationCandidate[],
  members: readonly MemberNameView[],
  songs: readonly SongCandidate[],
): RegistrationListEntry[] {
  return registrations.map((registration) => {
    const member = pickById(members, registration.comingForMemberId);
    return {
      id: registration.id,
      firstName: registration.firstName,
      email: registration.email,
      registeredAt: registration.registeredAt.toISOString(),
      drawnAt: registration.drawnAt?.toISOString() ?? null,
      comingFor: member === null ? null : { id: member.id, firstName: member.firstName },
      wishedSong: projectWishedSong(pickById(songs, registration.wishedSongId)),
    };
  });
}

export const DRAW_WINNER_COUNT = 3;

export function pickDrawWinners<Entrant>(
  entrants: readonly Entrant[],
  random: () => number,
): readonly Entrant[] {
  const pool = [...entrants];
  const winners: Entrant[] = [];
  while (winners.length < DRAW_WINNER_COUNT && pool.length > 0) {
    const index = Math.floor(random() * pool.length);
    winners.push(...pool.splice(index, 1));
  }
  return winners;
}

export interface DrawParams {
  readonly registrations: readonly Pick<RegistrationCandidate, 'id' | 'drawnAt'>[];
  readonly replacesWinners: boolean;
  readonly random: () => number;
}

export interface Draw {
  readonly kind: 'ok';
  readonly entrantCount: number;
  readonly replacedWinnerIds: readonly string[];
  readonly winnerIds: readonly string[];
}

export function decideDraw(params: DrawParams): Draw | Refused {
  const { registrations, replacesWinners, random } = params;
  const currentWinners = registrations.filter(({ drawnAt }) => drawnAt !== null);
  if (currentWinners.length > 0 && !replacesWinners) return refuse('already-drawn');
  return {
    kind: 'ok',
    entrantCount: registrations.length,
    replacedWinnerIds: currentWinners.map(({ id }) => id),
    winnerIds: pickDrawWinners(registrations, random).map(({ id }) => id),
  };
}

// @FollowsBlueprint core-projection
export function describeAnnouncement(concert: ConcertAnnouncementRow) {
  return {
    message: concert.publicMessage,
    posterS3Key: concert.posterS3Key,
    prizeLabel: concert.prizeLabel,
    prizeIcon: readConcertPrizeIcon(concert.prizeIcon),
  };
}

export type AnnouncementChanges = Readonly<z.infer<typeof announcementPatchSchema>>;

export function toAnnouncementUpdate({
  message,
  ...columnsNamedAlike
}: Omit<AnnouncementChanges, 'seen'>): AnnouncementUpdateShape {
  return {
    ...columnsNamedAlike,
    ...(message === undefined ? {} : { publicMessage: message }),
  };
}
