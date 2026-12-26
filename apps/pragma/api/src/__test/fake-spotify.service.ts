import { randomUUID } from 'node:crypto';
import { readSpotifyRedirectUri } from '../spotify/spotify.environment';
import {
  type ApprovalRequest,
  buildApprovalPage,
  buildFakeConnection,
  createFakePlaylist,
  editFakePlaylist,
  type FakeAnswer,
  type FakePlaylist,
  type FakePlaylistEdit,
  type FakePlaylistOutcome,
  selectApprovalChoices,
} from './fake-spotify.core';
import type { FakeConnectionStatus } from './fake-spotify.schema';
import { replaceSpotifyConnection } from './test-seed.repository';

export { answerFakeProfile, answerFakeSearch, answerFakeToken } from './fake-spotify.core';
export type { FakeAnswer } from './fake-spotify.core';

const playlistsById = new Map<string, FakePlaylist>();

function settle({ answer, playlist }: FakePlaylistOutcome): FakeAnswer {
  if (playlist !== null) playlistsById.set(playlist.id, playlist);
  return answer;
}

// @FollowsBlueprint service-passthrough
export function findApprovalPage(
  request: ApprovalRequest,
): ReturnType<typeof buildApprovalPage> | null {
  const choices = selectApprovalChoices(request, readSpotifyRedirectUri());
  return choices === null ? null : buildApprovalPage(choices);
}

export function addFakePlaylist(
  authorization: string,
  requested: Pick<FakePlaylist, 'name' | 'isPublic'>,
): FakeAnswer {
  const id = randomUUID().replaceAll('-', '');
  return settle(createFakePlaylist(authorization, { id, ...requested }));
}

export function changeFakePlaylist(
  authorization: string,
  playlistId: string,
  edit: FakePlaylistEdit,
): FakeAnswer {
  return settle(editFakePlaylist(authorization, playlistsById.get(playlistId) ?? null, edit));
}

export function listFakePlaylists(): FakePlaylist[] {
  return [...playlistsById.values()];
}

export async function setFakeConnection(status: FakeConnectionStatus, now: Date): Promise<void> {
  await replaceSpotifyConnection(buildFakeConnection(status, now));
}
