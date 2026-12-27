import { expect, it, describe } from 'vitest';
import {
  buildBody,
  KEPT_ROUTES_FILE,
  writeRoutesAsText,
} from '../../../test/kept-routes-file-utils';
import { listKeptRoutes } from '../../../test/kept-routes-utils';
import { listTypedTexts, TYPED_NUMBERS } from './typed-texts.core';

const WORDS = 'Words';

const FREE_TEXTS_NEVER_SHOWN = {
  avatarS3Key: 'the address of a file in the store',
  color: 'a colour picked in a palette',
  date: 'a day picked in a calendar',
  deezerAlbumId: 'the number of an album picked in a search',
  deezerTrackId: 'the number of a track picked in a search',
  dueDate: 'a day picked in a calendar',
  isrcs: 'the codes of a recording picked in a search',
  posterS3Key: 'the address of a file in the store',
  s3Key: 'the address of a file in the store',
  sourceTracks: 'the tracks picked in a search, with their titles and artists',
  sourceTracksSeen: 'the numbers of the tracks the member saw',
  spotifyTrackId: 'the number of a track picked in a search',
  trackId: 'the number of a track picked in a search',
  wishedTrackId: 'the number of a track picked in a search',
} as const;

const NUMBERS_NEVER_SHOWN = {
  atSeconds: 'the moment of the take the player is at',
  baseEnergy: 'a level picked on a scale',
  durationSeconds: 'the length of a track picked in a search',
  energy: 'a level picked on a scale',
  index: 'a place in a list',
  offsetSeconds: 'a place on the timeline',
  points: 'a vote picked on a scale',
  position: 'a place in a list',
  sourceTracks: 'the length of each track picked in a search',
} as const;

function isShown(path: readonly string[]): boolean {
  return listTypedTexts(buildBody(path, WORDS)).some((text) => text.includes(WORDS));
}

function readHiddenName(path: readonly string[]): string {
  const depth = path.findIndex((_, index) => !isShown(path.slice(0, index + 1)));
  return path.slice(0, depth + 1).findLast((name) => name !== '0') ?? '';
}

const routes = await listKeptRoutes();

// @FollowsBlueprint test-pure-unit
describe('the texts of every change the site keeps', () => {
  const fields = routes.flatMap((route) => route.fields);

  it('are the ones the walks of the screens read from the file beside this test', async () => {
    await expect(writeRoutesAsText(routes)).toMatchFileSnapshot(KEPT_ROUTES_FILE);
  });

  it('shows a text a member types, unless it is hidden with a reason', () => {
    const hidden = fields.filter(({ path, isChosen }) => !isChosen && !isShown(path));
    expect([...new Set(hidden.map(({ path }) => readHiddenName(path)))].toSorted()).toEqual(
      Object.keys(FREE_TEXTS_NEVER_SHOWN),
    );
  });

  it('shows a number a member types, unless it is hidden with a reason', () => {
    const names = routes.flatMap(({ numbers }) => numbers.map(({ path }) => String(path[0])));
    expect([...new Set(names)].toSorted()).toEqual(
      [...TYPED_NUMBERS, ...Object.keys(NUMBERS_NEVER_SHOWN)].toSorted(),
    );
  });

  it('never shows an identifier or a closed choice', () => {
    const chosen = fields.filter(({ isChosen }) => isChosen);
    expect(chosen.length).toBeGreaterThan(0);
    expect(chosen.filter(({ path }) => isShown(path))).toEqual([]);
  });
});
