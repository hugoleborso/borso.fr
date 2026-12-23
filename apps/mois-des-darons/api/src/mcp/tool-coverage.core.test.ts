import { describe, expect, it } from 'vitest';
import { compareRoutesWithTools } from './tool-coverage.core';

const ROUTES = [
  { method: 'ALL', path: '/*' },
  { method: 'GET', path: '/api/tasks' },
  { method: 'POST', path: '/api/tasks' },
  { method: 'GET', path: '/api/photos' },
  { method: 'POST', path: '/api/photos/sign' },
];

// @FollowsBlueprint test-pure-unit
describe('compareRoutesWithTools', () => {
  it('finds nothing to say when each route has a tool or an exclusion', () => {
    expect(
      compareRoutesWithTools(ROUTES, ['GET /api/tasks', 'POST /api/tasks'], ['* /api/photos/*']),
    ).toEqual({ routesWithoutTool: [], toolsWithoutRoute: [], staleExclusions: [] });
  });

  it('names a route with neither a tool nor an exclusion, and never a middleware', () => {
    expect(compareRoutesWithTools(ROUTES, ['GET /api/tasks'], []).routesWithoutTool).toEqual([
      'POST /api/tasks',
      'GET /api/photos',
      'POST /api/photos/sign',
    ]);
  });

  it('names a tool whose route is not mounted', () => {
    expect(compareRoutesWithTools(ROUTES, ['PUT /api/tasks'], []).toolsWithoutRoute).toEqual([
      'PUT /api/tasks',
    ]);
  });

  it.each([
    ['another method', 'PUT /api/tasks'],
    ['another path', 'GET /api/task'],
    ['a longer name than the folder', '* /api/phot/*'],
    ['the inside of a path matched exactly', 'POST /api/photos'],
  ])('names an exclusion that matches %s only', (_label, exclusion) => {
    expect(compareRoutesWithTools(ROUTES, [], [exclusion]).staleExclusions).toEqual([exclusion]);
  });

  it('excludes one method of a route and leaves the other', () => {
    const { routesWithoutTool } = compareRoutesWithTools(
      ROUTES,
      [],
      ['GET /api/tasks', '* /api/photos/*'],
    );
    expect(routesWithoutTool).toEqual(['POST /api/tasks']);
  });
});
