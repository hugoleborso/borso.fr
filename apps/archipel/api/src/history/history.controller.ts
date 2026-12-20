import { Hono } from 'hono';

// @FollowsBlueprint controller-dispatch
export function buildHistoryRouter() {
  return new Hono();
}
