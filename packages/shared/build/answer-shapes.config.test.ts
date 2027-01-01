import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isShapedAs } from '../http/browser/answer-shape.core';
import { buildAnswerShapes, readAnswerShapes } from './answer-shapes.config';

const FIXTURE = join(import.meta.dirname, 'answer-shapes-fixture');

const SONG = {
  id: 'song-1',
  status: 'idea',
  deezerAlbumId: null,
  energy: 3,
  isPlayed: true,
  createdAt: '2026-12-31',
  lineup: { member: 1 },
  chart: { kind: 'text' },
};

// @FollowsBlueprint test-node-adapter
describe('buildAnswerShapes', () => {
  const shapes = buildAnswerShapes(FIXTURE, 'AppRouter');
  const isAnswerOf = (route: string, answer: unknown) =>
    isShapedAs(shapes, shapes.routes[route] ?? 'null', answer);

  it('names each route that answers JSON on a success', () => {
    expect(Object.keys(shapes.routes)).toEqual([
      'GET /api/folders',
      'GET /api/songs',
      'GET /api/songs/:id',
      'POST /api/songs',
    ]);
  });

  it('accepts what the API of this version sends, with or without the fields it may leave out', () => {
    expect(isAnswerOf('GET /api/songs', { songs: [SONG, { ...SONG, note: 'x', wish: 'y' }] })).toBe(
      true,
    );
    expect(isAnswerOf('GET /api/songs/:id', { song: { ...SONG, addedLater: 1 } })).toBe(true);
    expect(isAnswerOf('POST /api/songs', { id: 'known' })).toBe(true);
    expect(isAnswerOf('POST /api/songs', { created: true })).toBe(true);
    expect(
      isAnswerOf('GET /api/folders', { name: 'a', folders: [{ name: 'b', folders: [] }] }),
    ).toBe(true);
  });

  it.each([
    ['renamed', { ...SONG, deezerAlbumId: undefined, releaseId: null }],
    ['given another type', { ...SONG, energy: '3' }],
    ['left out of a nested record', { ...SONG, lineup: { member: null } }],
    ['sent as an object', { ...SONG, createdAt: {} }],
    ['sent in none of its forms', { ...SONG, chart: {} }],
    ['given a value added to its list later', { ...SONG, status: 'to_play' }],
    ['given a form added later', { ...SONG, chart: { kind: 'image' } }],
  ])('refuses a song with a field %s', (_change, song) => {
    const sent: unknown = JSON.parse(JSON.stringify({ songs: [song] }));
    expect(isAnswerOf('GET /api/songs', sent)).toBe(false);
  });

  it('refuses a failure read as a success, and a change deep in a tree', () => {
    expect(isAnswerOf('GET /api/songs/:id', { error: 'unknown' })).toBe(false);
    expect(isAnswerOf('GET /api/folders', { name: 'a', folders: [{ name: 'b' }] })).toBe(false);
  });

  it('stops the build when the router type is missing or answers nothing', () => {
    expect(() => buildAnswerShapes(FIXTURE, 'Nowhere')).toThrow('Nowhere');
    expect(() => buildAnswerShapes(FIXTURE, 'EmptyRouter')).toThrow('answers no route');
  });

  it('hands the shapes to the built site alone', () => {
    const plugin = readAnswerShapes(FIXTURE);
    expect(plugin.apply).toBe('build');
    expect(JSON.parse(plugin.config().define.__ANSWER_SHAPES__)).toEqual(shapes);
  });
});
