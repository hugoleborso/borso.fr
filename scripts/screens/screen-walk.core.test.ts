import { describe, expect, it } from 'vitest';
import {
  emptyLists,
  findAnswer,
  listDeclaredRoutes,
  listLiveFaults,
  listMemberFaults,
  listLoadingTexts,
  listRouteFaults,
  planVisits,
  selectVisits,
  selectLongestTexts,
  stretchTexts,
} from './screen-walk.core';
import type { ScreenWalk } from './screen-walk.types';

const WALK: ScreenWalk = {
  now: '2026-10-15T10:00:00.000Z',
  screens: [{ name: 'home', address: '/home' }],
  leftOut: [],
  answers: { 'GET /api/songs': () => 'walk' },
  device: { session: '1' },
  longestTexts: {},
  wrongScreens: [],
};

// @FollowsBlueprint test-pure-unit
describe('listDeclaredRoutes', () => {
  it('reads each route once, in order', () => {
    const source = '<Route path="/b" element={<B />} /><Route element={<A />} path="/a" />';
    expect(listDeclaredRoutes([source, '<Route path="/b" />', '<Route index />'])).toEqual([
      '/a',
      '/b',
    ]);
  });

  it('gives a route declared by an expression the text of that expression', () => {
    const source =
      '<Route path={TALK_PATH} element={<Talk />} /><Route path={`${LIST.main}/:id`} element={<One />} />';
    expect(listDeclaredRoutes([source])).toEqual(['TALK_PATH', '`${LIST.main}/:id`']);
  });
});

describe('listLoadingTexts', () => {
  it('reads each text whose key says loading, at any depth, once', () => {
    const nested = {
      loading: { openings: 'Chargement des ouvertures…' },
      games: { loading: 'Je range…', title: 'Parties' },
      'load-failure': 'Impossible',
    };
    const flat = { 'common.loading': 'Je range…', 'common.error': 'Raté', loading: [null, 3] };
    expect(listLoadingTexts([nested, flat])).toEqual(['Chargement des ouvertures…', 'Je range…']);
  });
});

describe('listRouteFaults', () => {
  it('names the routes nobody walks, the ones gone and the ones left out without a reason', () => {
    const screens = [
      { name: 'home', route: '/', address: '/' },
      { name: 'gone', route: '/gone', address: '/gone' },
      { name: 'no route', address: '/x' },
    ];
    const leftOut = [
      { route: '/vote', because: ' ' },
      { route: '/old', because: 'it only redirects' },
    ];
    expect(listRouteFaults(['/', '/new', '/old', '/vote'], { screens, leftOut })).toEqual([
      'the site declares the route /new and the walk does not name it',
      'the walk names the route /gone and the site declares no such route',
      'the route /vote is left out without a reason',
    ]);
  });
});

describe('listRouteFaults for a site without <Route>', () => {
  const screens = [
    { name: 'home', address: '/' },
    { name: 'race, live', address: '/live?race=1' },
  ];

  it('asks for the routes of the walk, and is content once each names a screen', () => {
    expect(listRouteFaults([], { screens, leftOut: [] })).toEqual([
      'the site declares no <Route>, so its walk lists its routes itself',
    ]);
    const routes = { home: 'home', '/live': '/live' };
    expect(listRouteFaults([], { screens, leftOut: [], routes })).toEqual([]);
  });

  it('names a route whose screen nobody walks', () => {
    const routes = { home: 'home', '/privacy': '/privacy' };
    expect(listRouteFaults([], { screens, leftOut: [], routes })).toEqual([
      'the route /privacy is opened by /privacy, which no screen is',
    ]);
  });
});

describe('listLiveFaults', () => {
  const live = { name: 'race', address: '/live', isLive: true };

  it('refuses a walk that marks every screen, whatever the connection follows', () => {
    expect(listLiveFaults({ screens: [live, { ...live, name: 'privacy' }] })).toEqual([
      'the walk marks every screen isLive, so its connection follows no screen',
    ]);
  });

  it('accepts a walk with a screen that needs no connection, or with no screen', () => {
    expect(listLiveFaults({ screens: [live, { name: 'privacy', address: '/privacy' }] })).toEqual(
      [],
    );
    expect(listLiveFaults({ screens: [] })).toEqual([]);
  });
});

describe('selectVisits', () => {
  const visits = planVisits({
    ...WALK,
    screens: ['home', 'songs', 'song'].map((name) => ({
      name,
      address: '/',
      data: ['usual'] as const,
    })),
  });
  const listNames = (options: Parameters<typeof selectVisits>[1]) =>
    selectVisits(visits, options).map(({ name }) => name);

  it('keeps the screens whose name matches, or all of them', () => {
    expect(listNames({ shard: '1/1' })).toEqual(['home', 'songs', 'song']);
    expect(listNames({ only: '^song', shard: '1/1' })).toEqual(['songs', 'song']);
    expect(listNames({ only: String.raw`^\p{L}{5}$`, shard: '1/1' })).toEqual(['songs']);
  });

  it('gives each shard its part, and loses none', () => {
    expect(listNames({ shard: '1/2' })).toEqual(['home', 'song']);
    expect(listNames({ shard: '2/2' })).toEqual(['songs']);
    expect(listNames({ shard: '1' })).toEqual(['home', 'songs', 'song']);
  });
});

describe('planVisits', () => {
  it('opens a screen with each data, and in each condition when it has data', () => {
    const visits = planVisits({ ...WALK, banner: { steps: ['button'], shows: '#banner' } });
    expect(visits.map(({ data, conditions }) => [data, conditions])).toEqual([
      ['usual', ['plain', 'banner', 'offline', 'new version']],
      ['extreme', ['plain', 'banner', 'offline']],
      ['none', ['plain', 'banner', 'offline']],
    ]);
    expect(visits[0]).toMatchObject({
      name: 'home',
      address: '/home',
      landsOn: '/home',
      now: WALK.now,
      steps: [],
      shows: null,
      isLoading: false,
      isFailed: false,
      isLive: false,
      member: null,
      device: { session: '1' },
      keptFull: [],
    });
  });

  it('opens as the member, on his answers, only the screens marked for him', () => {
    const member = {
      opensFirst: '/app',
      answers: { 'GET /api/me': () => 'member', 'GET /api/songs': () => 'member' },
      query: ['session'],
      isSignedIn: () => true,
    };
    const answers = { 'GET /api/songs': () => 'screen' };
    const home = { name: 'home', address: '/', data: ['usual'], answers } as const;
    const screens = [home, { ...home, isOpenedByMember: true }];
    const [visitor, opened] = planVisits({ ...WALK, member, screens });
    const asked = { params: {}, query: new URLSearchParams(), body: null, data: 'usual' } as const;
    expect(visitor?.member).toBeNull();
    expect(visitor?.answers['GET /api/me']).toBeUndefined();
    expect(opened?.member).toBe(member);
    expect(opened?.answers['GET /api/me']?.(asked)).toBe('member');
    expect(opened?.answers['GET /api/songs']?.(asked)).toBe('screen');
  });

  it('names a screen opened by a member the walk does not describe', () => {
    const screens = [{ name: 'home', address: '/', isOpenedByMember: true }];
    expect(listMemberFaults({ screens })).toEqual([
      'home is opened by a member, and the walk describes no member',
    ]);
    const member = { opensFirst: '/app', query: ['session'], isSignedIn: () => true };
    expect(listMemberFaults({ screens, member })).toEqual([]);
    expect(listMemberFaults({ screens: [{ name: 'home', address: '/' }] })).toEqual([]);
  });

  it('keeps full the routes the walk and the screen name', () => {
    const [visit] = planVisits({
      ...WALK,
      keptFull: ['GET /api/me'],
      screens: [{ name: 'home', address: '/', keptFull: ['GET /api/songs'] }],
    });
    expect(visit?.keptFull).toEqual(['GET /api/me', 'GET /api/songs']);
  });

  it('has no banner to raise when the walk names none', () => {
    expect(planVisits(WALK)[0]?.conditions).toEqual(['plain', 'offline', 'new version']);
  });

  it('offers no new version on a screen the walk does not measure', () => {
    const home = { name: 'home', address: '/', conditions: [] };
    const visits = planVisits({ ...WALK, screens: [home] });
    expect(visits.map(({ conditions }) => conditions)).toEqual([[], [], []]);
  });

  it('opens each sheet from its screen, and waits for a dialog', () => {
    const [, sheet, viewer, ...rest] = planVisits({
      ...WALK,
      screens: [
        {
          name: 'home',
          address: '/home',
          landsOn: '/app',
          now: '2027-01-02T10:00:00.000Z',
          shows: 'h1',
          isLoading: true,
          isFailed: true,
          isLive: true,
          steps: ['tab'],
          data: ['usual'],
          conditions: ['plain'],
          answers: { 'GET /api/songs': () => 'screen' },
          device: { theme: 'dark' },
          sheets: [
            { name: 'new', steps: ['button'], answers: { 'GET /api/songs': () => 'sheet' } },
            { name: 'chart', steps: [], shows: 'pre', data: ['extreme'] },
          ],
        },
      ],
    });
    expect(sheet).toMatchObject({
      name: 'home > new',
      landsOn: '/app',
      now: '2027-01-02T10:00:00.000Z',
      steps: ['tab', 'button'],
      shows: '[role=dialog], [role=alertdialog], dialog[open]',
      isLoading: true,
      isFailed: true,
      isLive: true,
      device: { session: '1', theme: 'dark' },
      data: 'usual',
      conditions: ['plain', 'new version'],
    });
    const asked = { params: {}, query: new URLSearchParams(), body: null, data: 'usual' } as const;
    expect(sheet?.answers['GET /api/songs']?.(asked)).toBe('sheet');
    expect(viewer?.answers['GET /api/songs']?.(asked)).toBe('screen');
    expect(viewer).toMatchObject({ name: 'home > chart', shows: 'pre', data: 'extreme' });
    expect(rest).toEqual([]);
  });
});

describe('stretchTexts', () => {
  const longest = { title: 30, note: 5 };

  it('stretches the named fields to their longest, the first item in one word that keeps its own text, the next in words', () => {
    const stretched = stretchTexts(
      {
        songs: [
          { title: 'My Song', id: 'a 1' },
          { title: 'Song', id: 'b' },
        ],
        note: '',
        count: 2,
      },
      longest,
    );
    expect(stretched).toEqual({
      songs: [
        { title: 'MySongAnticonstitutionnellemen', id: 'a 1' },
        { title: 'Song Maximilien-Alexandre Gran', id: 'b' },
      ],
      note: '',
      count: 2,
    });
  });

  it('stretches the texts of a list of texts, and leaves null alone', () => {
    expect(stretchTexts({ note: ['ab', 'cd', 'ef', null] }, longest)).toEqual({
      note: ['abAnt', 'cd Ma', 'efAnt', null],
    });
  });

  it('ends on no space, and gives words to an item outside a list', () => {
    expect(stretchTexts({ note: 'Song' }, { note: 5 })).toEqual({ note: 'Song' });
    expect(stretchTexts({ title: 'Song' }, longest)).toEqual({
      title: 'Song Maximilien-Alexandre Gran',
    });
  });

  it('repeats the words as often as the length asks', () => {
    expect(stretchTexts({ note: 'a' }, { note: 300 })).toMatchObject({
      note: expect.stringMatching(/^.{299,300}$/u),
    });
  });
});

describe('selectLongestTexts', () => {
  it('lets a route name its own longest text', () => {
    const longest = { name: 10, 'GET /api/bars name': 20, 'GET /api/bars/:id name': 30 };
    expect(selectLongestTexts('GET /api/bars', longest)).toMatchObject({ name: 20 });
    expect(selectLongestTexts('GET /api/songs', longest)).toEqual(longest);
  });
});

describe('emptyLists', () => {
  it('empties every list and keeps the rest', () => {
    expect(emptyLists({ songs: [1], band: { members: [2], name: 'x' }, last: null })).toEqual({
      songs: [],
      band: { members: [], name: 'x' },
      last: null,
    });
  });
});

describe('findAnswer', () => {
  const answers = {
    'GET /api/songs/search': () => 'search',
    'GET /api/songs/:id': () => 'song',
    'POST /api/songs/:id': () => 'written',
  };

  it('finds the first route that fits, with what its names hold', () => {
    const found = findAnswer(answers, 'GET', '/api/songs/a%20b');
    expect(found?.route).toBe('GET /api/songs/:id');
    expect(found?.params).toEqual({ id: 'a b' });
    expect(findAnswer(answers, 'GET', '/api/songs/search')?.route).toBe('GET /api/songs/search');
    expect(findAnswer(answers, 'POST', '/api/songs/a')?.route).toBe('POST /api/songs/:id');
  });

  it('answers every address under a star, and not the address above it', () => {
    const pages = { 'GET /api/pages/*': () => 'page' };
    expect(findAnswer(pages, 'GET', '/api/pages/a')?.params).toEqual({});
    expect(findAnswer(pages, 'GET', '/api/pages/a/b/c')?.route).toBe('GET /api/pages/*');
    expect(findAnswer(pages, 'GET', '/api/pages')).toBeNull();
    expect(findAnswer(pages, 'GET', '/api/songs/a')).toBeNull();
  });

  it.each([
    ['GET', '/api/songs'],
    ['GET', '/api/songs/a/b'],
    ['GET', '/api/bars/a'],
    ['DELETE', '/api/songs/a'],
  ])('has no answer for %s %s', (method, path) => {
    expect(findAnswer({ ...answers, broken: () => null }, method, path)).toBeNull();
  });
});
