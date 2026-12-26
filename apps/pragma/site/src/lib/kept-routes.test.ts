import { expect, it, describe } from 'vitest';
import { buildBody, listKeptRoutes } from '../../../test/kept-routes-utils';
import type { KeptChange } from './outbox.core';
import { selectNextChange, selectReplacedRefusals } from './outbox-rows.core';
import { buildKeptChange } from './outbox.test-utils';
import { listTypedTexts, TYPED_NUMBERS } from './typed-texts.core';

const WORDS = 'Words';
const [ONE, TWO] = ['1', '2'].map((digit) => `${digit.repeat(8)}-0000-4000-8000-000000000000`);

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

function readName(path: readonly string[]): string {
  return path.findLast((name) => name !== '0') ?? '';
}

function isShown(path: readonly string[]): boolean {
  return listTypedTexts(buildBody(path, WORDS)).some((text) => text.includes(WORDS));
}

const routes = await listKeptRoutes();

// @FollowsBlueprint test-pure-unit
describe('the texts of every change the site keeps', () => {
  const fields = routes.flatMap((route) => route.fields);

  it('shows a text a member types, unless it is hidden with a reason', () => {
    const hidden = fields.filter(({ path, isChosen }) => !isChosen && !isShown(path));
    expect([...new Set(hidden.map(({ path }) => readName(path)))].toSorted()).toEqual(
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

describe('the row a kept change names in its body', () => {
  const named = routes
    .filter(({ method, path }) => method !== 'POST' && !path.includes(':'))
    .flatMap(({ method, path, fields }) =>
      fields
        .filter((field) => field.isChosen && field.path.length === 1)
        .map((field) => ({ method, path, name: readName(field.path) })),
    );

  it('is read on the routes that name their row there', () => {
    expect(named.map(({ path, name }) => `${path} ${name}`)).toContain(
      '/api/mastery/defaults instrumentId',
    );
  });

  it.each(named)('tells two rows of $method $path apart by $name', ({ method, path, name }) => {
    const build = (row: string | undefined, over: Partial<KeptChange>): KeptChange =>
      buildKeptChange({ method, path, body: JSON.stringify({ [name]: row, score: 3 }), ...over });
    const refused = build(ONE, { key: 'refused', state: 'refused', canSendAgain: true });
    const sameRow = build(ONE, { key: 'same', sequence: 2 });
    const otherRow = build(TWO, { key: 'other', sequence: 2 });
    expect(selectReplacedRefusals([refused], sameRow)).toEqual([refused]);
    expect(selectReplacedRefusals([refused], otherRow)).toEqual([]);
    expect(selectNextChange([refused, sameRow], 'member-1', 'tasks').kind).toBe('blocked');
    expect(selectNextChange([refused, otherRow], 'member-1', 'tasks').kind).toBe('next');
  });
});

describe('the row a kept change names in its path', () => {
  const corrected = routes
    .filter(({ method, path }) => method !== 'POST' && path.includes(':'))
    .flatMap(({ method, path, fields }) =>
      fields
        .filter((field) => field.path.length === 1)
        .map((field) => ({ method, path, name: readName(field.path) })),
    );

  it.each(corrected)(
    'forgets the refusal of $method $path once the row is saved with another $name',
    ({ method, path, name }) => {
      const row = path.replaceAll(/:\w+/gu, String(ONE));
      const build = (value: string, over: Partial<KeptChange>): KeptChange =>
        buildKeptChange({ method, path: row, body: JSON.stringify({ [name]: value }), ...over });
      const refused = build('one', { key: 'refused', state: 'refused' });
      const accepted = build('two', { key: 'accepted', sequence: 2 });
      expect(selectReplacedRefusals([refused], accepted)).toEqual([refused]);
    },
  );
});
