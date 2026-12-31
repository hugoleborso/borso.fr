import { describe, expect, it } from 'vitest';
import {
  type AnswerShapes,
  isReadAnswerUnder,
  isShapedAs,
  selectAnsweredRoute,
} from './answer-shape.core';

const SHAPES: AnswerShapes = {
  composed: [
    { fields: { songs: 1 } },
    { list: 2 },
    { fields: { id: 'string', note: 'string' }, optional: ['note'] },
    { oneOf: ['null', 'number'] },
    { record: 'boolean' },
  ],
  routes: {
    'GET /api/songs': 0,
    'GET /api/songs/:id': 2,
    'GET /api/songs/search': 1,
    'GET /api/songs-of-friends': 3,
    'POST /api/votes': 4,
    'GET /api/pages/:path{.+}': 1,
  },
};

// @FollowsBlueprint test-pure-unit
describe('isShapedAs', () => {
  it.each([
    ['any', undefined, true],
    ['null', null, true],
    ['null', 0, false],
    ['string', 'a', true],
    ['string', null, false],
    ['number', '1', false],
    ['boolean', false, true],
    [0, { songs: [{ id: 'a' }] }, true],
    [0, { songs: [{ id: 'a' }, { note: 'b' }] }, false],
    [0, {}, false],
    [0, null, false],
    [0, [], false],
    [1, { length: 0 }, false],
    [2, { id: 'a', note: 1 }, false],
    [2, { id: 'a', note: 'b', other: 1 }, true],
    [3, null, true],
    [3, 4, true],
    [3, 'a', false],
    [4, { a: true }, true],
    [4, { a: true, b: 1 }, false],
    [4, 'a', false],
    [9, 'a shape the build never wrote', true],
  ] as const)('reads %s against %j as %s', (reference, value, expected) => {
    expect(isShapedAs(SHAPES, reference, value)).toBe(expected);
  });
});

describe('isReadAnswerUnder', () => {
  it('finds the answer of a read under the path, never of a write or of a longer name', () => {
    expect(isReadAnswerUnder(SHAPES, ['/api/songs'], { songs: [] })).toBe(true);
    expect(isReadAnswerUnder(SHAPES, ['/api/songs'], { id: 'a' })).toBe(true);
    expect(isReadAnswerUnder(SHAPES, ['/api/none', '/api/songs'], [])).toBe(true);
    expect(isReadAnswerUnder(SHAPES, ['/api/songs'], 4)).toBe(false);
    expect(isReadAnswerUnder(SHAPES, ['/api/votes'], {})).toBe(false);
    expect(isReadAnswerUnder(SHAPES, [], { songs: [] })).toBe(false);
  });
});

describe('selectAnsweredRoute', () => {
  it.each([
    ['get', '/api/songs?q=a', 'GET /api/songs'],
    ['GET', 'https://api.borso.fr/api/songs/42#top', 'GET /api/songs/:id'],
    ['GET', '/api/songs/search', 'GET /api/songs/search'],
    ['GET', '/api/songs/42/preview', null],
    ['POST', '/api/songs', null],
    ['GET', '/api/pages/concepts', 'GET /api/pages/:path{.+}'],
    ['GET', '/api/pages', null],
  ])('reads %s %s as %s', (method, url, route) => {
    expect(selectAnsweredRoute(SHAPES, method, url)).toBe(route);
  });

  it('finds the route of an address of several segments', () => {
    expect(selectAnsweredRoute(SHAPES, 'GET', '/api/pages/concepts/bruit/doux')).toBe(
      'GET /api/pages/:path{.+}',
    );
  });

  it('prefers the written path to the parameter, whatever the order of the routes', () => {
    const routes = Object.fromEntries(Object.entries(SHAPES.routes).toReversed());
    expect(selectAnsweredRoute({ ...SHAPES, routes }, 'GET', '/api/songs/search')).toBe(
      'GET /api/songs/search',
    );
  });
});
