import { describe, expect, it } from 'vitest';
import {
  describeWalkFault,
  findLinkedId,
  listDeclaredRoutes,
  listRouteFaults,
  planVisits,
  stretchAnswerText,
  stretchTexts,
  WALKED_TEXTS,
} from './screen-walk.core';

const NO_IDS = new Map<string, string>();

// @FollowsBlueprint test-pure-unit
describe('listDeclaredRoutes', () => {
  it('reads each path once, in order, over several lines and files', () => {
    expect(
      listDeclaredRoutes([
        '<Route path="/songs/:songId" element={<Song />} />\n<Route\n  element={x}\n  path="*"\n/>',
        '<Route path="/songs" /><Route path="*" /><Router basepath="/no" /><Route index />',
      ]),
    ).toEqual(['*', '/songs', '/songs/:songId']);
  });
});

describe('listRouteFaults', () => {
  const home = { route: '/' };

  it('says nothing when every declared route is walked or left out with a reason', () => {
    const leftOut = [{ route: '/poster', because: 'the operator designed it to scroll' }];
    expect(listRouteFaults(['/', '/poster'], { screens: [home, home], leftOut })).toEqual([]);
  });

  it('reports the route no walk names, the unknown one once, and the one left out for nothing', () => {
    const leftOut = [{ route: '/poster', because: ' ' }];
    const gone = { route: '/gone' };
    expect(
      listRouteFaults(['/', '/poster', '/new'], { screens: [home, gone, gone], leftOut }),
    ).toEqual([
      'the route /new is declared and the walk does not name it',
      'the walk names the route /gone and the site declares no such route',
      'the route /poster is left out without a reason',
    ]);
  });
});

describe('findLinkedId', () => {
  const declared = ['/songs/:songId', '/songs/new'];

  it('reads the id of the first link to the route, past the declared addresses', () => {
    const addresses = ['/songs/new?from=home', '/setlists/9', '/songs/12?tab=notes', '/songs/13'];
    expect(findLinkedId('/songs/:songId', addresses, declared)).toBe('12');
  });

  it.each([
    ['a longer address', '/songs/12/edit'],
    ['an address that ends the same', 'https://other/songs/12'],
  ])('does not take %s', (_shape, address) => {
    expect(findLinkedId('/songs/:songId', [address], declared)).toBeNull();
  });

  it.each(['/songs/12#top', '/songs/12'])('stops the id of %s before its anchor', (address) => {
    expect(findLinkedId('/songs/:songId', [address], declared)).toBe('12');
  });

  it('skips a declared address that carries an anchor', () => {
    expect(findLinkedId('/songs/:songId', ['/songs/new#top'], declared)).toBeNull();
  });

  it('takes the id of a route that goes on', () => {
    expect(findLinkedId('/songs/:songId/takes/:takeId', ['/songs/12/takes/3'], declared)).toBe(
      '12',
    );
  });
});

describe('planVisits', () => {
  it('opens a bare route as itself', () => {
    expect(planVisits({ screens: [{ route: '/' }] }, NO_IDS)).toEqual([
      { name: '/', path: '/', steps: [], shows: null, isSheet: false, isSignedOut: false },
    ]);
  });

  it('fills the address, renames an id and leaves an unknown one readable', () => {
    const ids = new Map([['concertId', '7']]);
    const screens = [
      { route: '/s/:sessionId', name: 'concert', ids: { sessionId: 'concertId' } },
      { route: '/s/:sessionId', address: '/s/:concertId?tab=a' },
      { route: '/t/:takeId' },
    ];
    expect(planVisits({ screens }, ids).map(({ name, path }) => [name, path])).toEqual([
      ['/s/:sessionId (concert)', '/s/7'],
      ['/s/:sessionId', '/s/7?tab=a'],
      ['/t/:takeId', '/t/:takeId'],
    ]);
  });

  it('opens each sheet after the steps of its screen, and expects a sheet', () => {
    const sheets = [{ name: 'edit', steps: ['b'] }];
    const screens = [{ route: '/', steps: ['a'], shows: 'main', isSignedOut: true, sheets }];
    expect(planVisits({ screens }, NO_IDS)).toEqual([
      { name: '/', path: '/', steps: ['a'], shows: 'main', isSheet: false, isSignedOut: true },
      {
        name: '/, sheet edit',
        path: '/',
        steps: ['a', 'b'],
        shows: null,
        isSheet: true,
        isSignedOut: true,
      },
    ]);
  });
});

describe('stretchTexts', () => {
  it('lengthens the named texts only, at any depth, and keeps the rest', () => {
    const answer = { songs: [{ title: 'Afterglow', id: 'a1 ', bars: 4, note: null }], tags: ['x'] };
    const stretched = stretchTexts(answer, { title: 12, tags: 5, bars: 9 });
    expect(stretched).toEqual({
      songs: [{ title: 'Afterglow Ma', id: 'a1 ', bars: 4, note: null }],
      tags: ['x Max'],
    });
  });

  it('reaches the length asked with several words, and cuts no space at its end', () => {
    const { title } = JSON.parse(JSON.stringify(stretchTexts({ title: 'A' }, { title: 500 })));
    expect(title.length).toBeGreaterThanOrEqual(499);
    expect(title.startsWith('A Maximilien-Alexandre Grandchampagne')).toBe(true);
    expect(stretchTexts({ title: 'Seven' }, { title: 6 })).toEqual({ title: 'Seven' });
  });

  it('keeps an empty text empty', () => {
    expect(stretchTexts({ title: '' }, { title: 60 })).toEqual({ title: '' });
    expect(stretchTexts('alone', {})).toBe('alone');
  });
});

describe('describeWalkFault', () => {
  it('names the application, the screen, the size, the texts and the fault', () => {
    const size = { width: 375, height: 667 };
    expect(describeWalkFault('pragma', { name: '/account' }, size, 'long', 'scrolls')).toBe(
      'pragma /account at 375 x 667, long texts: scrolls',
    );
    expect(WALKED_TEXTS).toEqual(['seeded', 'long']);
  });
});

describe('stretchAnswerText', () => {
  const longTexts = { title: 12, body: 30 };

  it('lengthens the texts of a lone answer, a field named answers included', () => {
    expect(JSON.parse(stretchAnswerText('{"title":"Tide"}', false, longTexts))).toEqual({
      title: 'Tide Maximil',
    });
    expect(
      JSON.parse(stretchAnswerText('{"answers":[{"title":"Tide"}]}', false, longTexts)),
    ).toEqual({ answers: [{ title: 'Tide Maximil' }] });
  });

  it('lengthens the texts inside each answer of a batch and leaves its envelope', () => {
    const batch = JSON.stringify({ answers: [{ status: 200, body: '{"title":"Tide"}' }] });
    expect(JSON.parse(stretchAnswerText(batch, true, longTexts))).toEqual({
      answers: [{ status: 200, body: '{"title":"Tide Maximil"}' }],
    });
  });

  it.each(['{"error":"refused"}', 'null', '"refused"'])(
    'reads %s, a batch refused whole',
    (text) => {
      expect(stretchAnswerText(text, true, longTexts)).toBe(text);
    },
  );
});
